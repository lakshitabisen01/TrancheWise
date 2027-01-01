import json
from pathlib import Path
from typing import Any, Dict, Tuple

import joblib
import numpy as np
import pandas as pd
from sklearn.ensemble import GradientBoostingRegressor
from sklearn.metrics import mean_absolute_error, mean_squared_error, r2_score
from sklearn.model_selection import cross_val_score, train_test_split

from database import get_connection

MODEL_DIR = Path(__file__).parent / "models"
MODEL_DIR.mkdir(exist_ok=True)
METRICS_PATH = MODEL_DIR / "model_metrics.json"

FEATURE_COLS = [
    "log_followers",
    "avg_engagement_rate",
    "creator_avg_views",
    "historical_ctr",
    "historical_reliability",
    "engagement_volatility",
    "has_video",
    "trend_alignment",
    "day_of_week",
    "is_youtube",
    "is_skincare",
]


class CreatorPerformanceModel:
    def __init__(self) -> None:
        self.central_model: GradientBoostingRegressor | None = None
        self.low_model: GradientBoostingRegressor | None = None
        self.high_model: GradientBoostingRegressor | None = None
        self.metrics: Dict[str, Any] = {}

    def _build_feature_frame(self, df: pd.DataFrame) -> pd.DataFrame:
        feats = pd.DataFrame()
        feats["log_followers"] = np.log1p(df["followers_at_post"].astype(float))
        feats["avg_engagement_rate"] = df["engagement_rate"].astype(float)
        feats["creator_avg_views"] = df["creator_avg_views"].astype(float)
        feats["historical_ctr"] = df["historical_ctr"].astype(float)
        feats["historical_reliability"] = df["historical_reliability"].astype(float)
        feats["engagement_volatility"] = df["engagement_volatility"].astype(float)
        feats["has_video"] = df["has_video"].astype(float)
        feats["trend_alignment"] = df["trend_alignment"].astype(float)
        feats["day_of_week"] = df["day_of_week"].astype(float)
        feats["is_youtube"] = (df["platform"] == "YouTube").astype(float)
        feats["is_skincare"] = df["category"].str.contains("Skincare", case=False, na=False).astype(float)
        return feats[FEATURE_COLS]

    def train(self) -> Dict[str, Any]:
        conn = get_connection()
        query = """
            SELECT
                hp.*,
                c.avg_views AS creator_avg_views,
                c.historical_ctr,
                c.historical_reliability,
                c.engagement_volatility
            FROM historical_posts hp
            JOIN creators c ON hp.creator_id = c.id
        """
        df = pd.read_sql_query(query, conn)
        conn.close()

        if len(df) < 30:
            raise RuntimeError("Insufficient historical post data to train ML model.")

        X = self._build_feature_frame(df)
        y = np.log1p(df["views"].astype(float))

        X_train, X_test, y_train, y_test = train_test_split(
            X, y, test_size=0.2, random_state=42
        )

        self.central_model = GradientBoostingRegressor(
            n_estimators=180, max_depth=4, learning_rate=0.06, random_state=42
        )
        self.low_model = GradientBoostingRegressor(
            loss="quantile", alpha=0.15, n_estimators=150, max_depth=3, learning_rate=0.06, random_state=42
        )
        self.high_model = GradientBoostingRegressor(
            loss="quantile", alpha=0.85, n_estimators=150, max_depth=3, learning_rate=0.06, random_state=42
        )

        self.central_model.fit(X_train, y_train)
        self.low_model.fit(X_train, y_train)
        self.high_model.fit(X_train, y_train)

        # 5-fold cross-validation R² on log-views for genuine generalization check
        cv_scores = cross_val_score(
            GradientBoostingRegressor(n_estimators=140, max_depth=4, learning_rate=0.06, random_state=42),
            X,
            y,
            cv=5,
            scoring="r2",
        )

        y_pred_log = self.central_model.predict(X_test)
        y_true_views = np.expm1(y_test)
        y_pred_views = np.expm1(y_pred_log)

        mae = float(mean_absolute_error(y_true_views, y_pred_views))
        rmse = float(np.sqrt(mean_squared_error(y_true_views, y_pred_views)))
        r2 = float(r2_score(y_true_views, y_pred_views))

        low_pred = np.expm1(self.low_model.predict(X_test))
        high_pred = np.expm1(self.high_model.predict(X_test))
        coverage = float(np.mean((y_true_views >= low_pred) & (y_true_views <= high_pred)))

        importances = {
            col: round(float(imp), 4)
            for col, imp in sorted(
                zip(FEATURE_COLS, self.central_model.feature_importances_),
                key=lambda x: x[1],
                reverse=True,
            )
        }

        self.metrics = {
            "model_type": "GradientBoostingRegressor + Quantile Intervals (15th/85th)",
            "training_samples": int(len(X_train)),
            "validation_samples": int(len(X_test)),
            "total_historical_posts": int(len(df)),
            "r2_score": round(r2, 4),
            "cv_r2_mean": round(float(np.mean(cv_scores)), 4),
            "mae_views": int(round(mae)),
            "rmse_views": int(round(rmse)),
            "interval_coverage": round(coverage, 3),
            "feature_importances": importances,
        }

        joblib.dump(self.central_model, MODEL_DIR / "central_gbr.joblib")
        joblib.dump(self.low_model, MODEL_DIR / "low_gbr.joblib")
        joblib.dump(self.high_model, MODEL_DIR / "high_gbr.joblib")
        METRICS_PATH.write_text(json.dumps(self.metrics, indent=2))
        return self.metrics

    def ensure_loaded(self) -> None:
        c_path = MODEL_DIR / "central_gbr.joblib"
        l_path = MODEL_DIR / "low_gbr.joblib"
        h_path = MODEL_DIR / "high_gbr.joblib"
        if c_path.exists() and l_path.exists() and h_path.exists() and METRICS_PATH.exists():
            loaded_metrics = json.loads(METRICS_PATH.read_text())
            if "cv_r2_mean" not in loaded_metrics:
                self.train()
                return
            self.central_model = joblib.load(c_path)
            self.low_model = joblib.load(l_path)
            self.high_model = joblib.load(h_path)
            self.metrics = loaded_metrics
        else:
            self.train()

    def predict_creator(self, creator: Dict[str, Any], trend_alignment: float, has_video: int = 1) -> Tuple[int, int, int, float, float]:
        self.ensure_loaded()
        assert self.central_model is not None and self.low_model is not None and self.high_model is not None

        missing_ctr = float(creator.get("historical_ctr") or 0.0) <= 0.0
        effective_ctr = 2.4 if missing_ctr else float(creator["historical_ctr"])

        row = pd.DataFrame([{
            "followers_at_post": creator["followers"],
            "engagement_rate": creator["avg_engagement_rate"],
            "creator_avg_views": creator["avg_views"],
            "historical_ctr": effective_ctr,
            "historical_reliability": creator["historical_reliability"],
            "engagement_volatility": creator["engagement_volatility"],
            "has_video": has_video,
            "trend_alignment": trend_alignment,
            "day_of_week": 5,
            "platform": creator["platform"],
            "category": creator["category"],
        }])
        X = self._build_feature_frame(row)
        pred_c = int(round(np.expm1(self.central_model.predict(X)[0])))
        pred_l = int(round(np.expm1(self.low_model.predict(X)[0])))
        pred_h = int(round(np.expm1(self.high_model.predict(X)[0])))

        pred_l = min(pred_l, int(pred_c * 0.9))
        pred_h = max(pred_h, int(pred_c * 1.1))

        spread_ratio = (pred_h - pred_l) / max(1.0, float(pred_c))
        uncertainty_pct = round(min(65.0, max(10.0, spread_ratio * 50.0)), 1)
        confidence = round(max(0.35, min(0.95, 1.0 - (uncertainty_pct / 100.0) * 0.85)), 2)

        if missing_ctr:
            uncertainty_pct = round(min(65.0, uncertainty_pct + 10.0), 1)
            confidence = round(max(0.35, confidence - 0.12), 2)

        return pred_l, pred_c, pred_h, uncertainty_pct, confidence


ml_engine = CreatorPerformanceModel()
