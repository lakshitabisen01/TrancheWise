import json
from datetime import datetime, timezone
from pathlib import Path
from typing import Any, Dict, List, Tuple

import joblib
import numpy as np
import pandas as pd

from database import get_connection
from train_real_model import FEATURE_COLS, train_and_evaluate

MODEL_DIR = Path(__file__).parent / "models"
MODEL_DIR.mkdir(exist_ok=True)
CENTRAL_PATH = MODEL_DIR / "candidate_v2_central.joblib"
LOW_PATH = MODEL_DIR / "candidate_v2_low.joblib"
HIGH_PATH = MODEL_DIR / "candidate_v2_high.joblib"
METRICS_PATH = MODEL_DIR / "candidate_v2_metrics.json"


class CreatorPerformanceModel:
    def __init__(self) -> None:
        self.central_model: Any = None
        self.low_model: Any = None
        self.high_model: Any = None
        self.metrics: Dict[str, Any] = {}

    def train(self) -> Dict[str, Any]:
        from train_real_model import CREATORS_PATH
        if not CREATORS_PATH.exists():
            raise RuntimeError("Real YouTube dataset (backend/data/youtube_creators.json) is not present on this server.")
        report = train_and_evaluate()
        self._load_artifacts()
        return self.metrics

    def _load_artifacts(self) -> None:
        raw_metrics = json.loads(METRICS_PATH.read_text(encoding="utf-8"))
        self.central_model = joblib.load(CENTRAL_PATH)
        self.low_model = joblib.load(LOW_PATH)
        self.high_model = joblib.load(HIGH_PATH)

        ml = raw_metrics.get("ml_model", {})
        ds = raw_metrics.get("dataset", {})
        self.metrics = {
            "model_type": "HistGradientBoostingRegressor + Quantile Intervals (15th/85th) on Real YouTube Posts",
            "training_samples": ds.get("train_rows", 0),
            "validation_samples": ds.get("test_rows", 0),
            "total_historical_posts": ds.get("total_eligible_rows_with_prior_5", 0),
            "total_channels": ds.get("total_channels", 0),
            "train_date_range": ds.get("train_date_range", ""),
            "test_date_range": ds.get("test_date_range", ""),
            "r2_score": ml.get("r2_views", 0.0),
            "r2_log_views": ml.get("r2_log_views", 0.0),
            "cv_r2_mean": ml.get("r2_log_views", 0.0),
            "mae_views": ml.get("mae_views", 0),
            "mdae_views": ml.get("mdae_views", 0),
            "rmse_views": ml.get("rmse_views", 0),
            "interval_coverage": ml.get("interval_coverage_15_85", 0.0),
            "baseline": raw_metrics.get("baseline", {}),
            "by_follower_band": raw_metrics.get("by_follower_band", {}),
            "limitations": raw_metrics.get("limitations", []),
            "feature_importances": raw_metrics.get("top_feature_importances", {}),
        }

    def ensure_loaded(self) -> None:
        if self.central_model is not None and self.metrics:
            return
        if CENTRAL_PATH.exists() and LOW_PATH.exists() and HIGH_PATH.exists() and METRICS_PATH.exists():
            self._load_artifacts()
        else:
            self.train()

    def predict_creator(
        self, creator: Dict[str, Any], trend_alignment: float, has_video: int = 1
    ) -> Tuple[int, int, int, float, float]:
        self.ensure_loaded()
        assert self.central_model is not None and self.low_model is not None and self.high_model is not None

        # Fetch creator's prior historical_posts from DB to compute genuine pre-publish stats
        rows = []
        try:
            conn = get_connection()
            rows = conn.execute(
                "SELECT views, post_date, has_video FROM historical_posts WHERE creator_id = ? ORDER BY post_date ASC",
                (creator["id"],),
            ).fetchall()
            conn.close()
        except Exception:
            rows = []

        prior_views: List[float] = []
        prior_shorts: List[int] = []
        last_date_str = None
        for r in rows:
            v = float(r["views"] if isinstance(r, dict) else r[0])
            pd_str = r["post_date"] if isinstance(r, dict) else r[1]
            if v > 0:
                prior_views.append(np.log1p(v))
                prior_shorts.append(0)
                last_date_str = pd_str

        if prior_views:
            p_med = float(np.median(prior_views))
            p_mean = float(np.mean(prior_views))
            p_rec5 = float(np.median(prior_views[-5:]))
            p_std = float(np.std(prior_views))
            p_cnt = float(len(prior_views))
            p_short_ratio = float(np.mean(prior_shorts))
        else:
            fallback_v = max(100.0, float(creator.get("avg_views") or 10000.0))
            log_v = float(np.log1p(fallback_v))
            p_med = log_v
            p_mean = log_v
            p_rec5 = log_v
            p_std = float(creator.get("engagement_volatility") or 0.25)
            p_cnt = 5.0
            p_short_ratio = 0.0

        days_since = 7.0
        if last_date_str:
            try:
                last_dt = datetime.fromisoformat(last_date_str[:10])
                days_since = min(365.0, max(1.0, (datetime.now() - last_dt).days))
            except Exception:
                days_since = 7.0

        cat = str(creator.get("category") or "")
        now = datetime.now(timezone.utc)
        row = pd.DataFrame([{
            "prior_video_count": p_cnt,
            "prior_median_log_views": p_med,
            "prior_mean_log_views": p_mean,
            "prior_recent5_median_log_views": p_rec5,
            "prior_std_log_views": p_std,
            "prior_momentum_log": p_rec5 - p_med,
            "days_since_prev_post": days_since,
            "prior_short_ratio": p_short_ratio,
            "prior_category_median_log_views": p_med,
            "duration_sec": 300.0 if has_video else 45.0,
            "is_short": 0.0 if has_video else 1.0,
            "title_len": 48.0,
            "has_question": 0.0,
            "has_number": 0.0,
            "tag_count": 8.0,
            "day_of_week": float(now.weekday()),
            "publish_month": float(now.month),
            "cat_skincare": 1.0 if "Skincare" in cat else 0.0,
            "cat_college": 1.0 if "College" in cat else 0.0,
            "cat_tech": 1.0 if "Tech" in cat else 0.0,
            "cat_fitness": 1.0 if "Fitness" in cat else 0.0,
        }])[FEATURE_COLS]

        pred_c = int(round(max(0.0, np.expm1(self.central_model.predict(row)[0]))))
        pred_l = int(round(max(0.0, np.expm1(self.low_model.predict(row)[0]))))
        pred_h = int(round(max(0.0, np.expm1(self.high_model.predict(row)[0]))))

        pred_l = min(pred_l, int(pred_c * 0.9))
        pred_h = max(pred_h, int(pred_c * 1.1))

        spread_ratio = (pred_h - pred_l) / max(1.0, float(pred_c))
        uncertainty_pct = round(min(65.0, max(10.0, spread_ratio * 25.0)), 1)
        confidence = round(max(0.35, min(0.95, 1.0 - (uncertainty_pct / 100.0) * 0.85)), 2)

        missing_ctr = float(creator.get("historical_ctr") or 0.0) <= 0.0
        if missing_ctr:
            uncertainty_pct = round(min(75.0, uncertainty_pct + 10.0), 1)
            confidence = round(max(0.25, confidence - 0.12), 2)

        return pred_l, pred_c, pred_h, uncertainty_pct, confidence


ml_engine = CreatorPerformanceModel()
