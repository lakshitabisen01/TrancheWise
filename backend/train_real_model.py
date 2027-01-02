import json
from bisect import bisect_left
from collections import defaultdict
from datetime import datetime
from pathlib import Path
from typing import Any, Dict, List

import joblib
import numpy as np
import pandas as pd
from sklearn.ensemble import HistGradientBoostingRegressor
from sklearn.metrics import mean_absolute_error, mean_squared_error, median_absolute_error, r2_score

DATA_DIR = Path(__file__).parent / "data"
CREATORS_PATH = DATA_DIR / "youtube_creators.json"
VIDEOS_PATH = DATA_DIR / "youtube_videos.json"

MODEL_DIR = Path(__file__).parent / "models"
MODEL_DIR.mkdir(exist_ok=True)
CANDIDATE_METRICS_PATH = MODEL_DIR / "candidate_v2_metrics.json"

MIN_PRIOR_VIDEOS = 5

FEATURE_COLS = [
    "prior_video_count",
    "prior_median_log_views",
    "prior_mean_log_views",
    "prior_recent5_median_log_views",
    "prior_std_log_views",
    "prior_momentum_log",
    "days_since_prev_post",
    "prior_short_ratio",
    "prior_category_median_log_views",
    "duration_sec",
    "is_short",
    "title_len",
    "has_question",
    "has_number",
    "tag_count",
    "day_of_week",
    "publish_month",
    "cat_skincare",
    "cat_college",
    "cat_tech",
    "cat_fitness",
]


def build_prepublish_dataset() -> pd.DataFrame:
    creators: Dict[str, Dict[str, Any]] = json.loads(CREATORS_PATH.read_text(encoding="utf-8"))
    videos_by_channel: Dict[str, List[Dict[str, Any]]] = json.loads(VIDEOS_PATH.read_text(encoding="utf-8"))

    # First pass: collect all videos globally sorted by post_date to compute causal category trend medians
    all_global_vids: List[Dict[str, Any]] = []
    for cid, vids in videos_by_channel.items():
        for v in vids:
            all_global_vids.append(v)
    all_global_vids.sort(key=lambda x: x["published_at"])

    # Precompute daily cumulative category median log-views strictly BEFORE each date
    cat_dates: Dict[str, List[str]] = defaultdict(list)
    cat_cum_medians: Dict[str, List[float]] = defaultdict(list)
    cat_running_vals: Dict[str, List[float]] = defaultdict(list)

    # Group by (category, post_date)
    by_cat_date: Dict[str, Dict[str, List[float]]] = defaultdict(lambda: defaultdict(list))
    for v in all_global_vids:
        by_cat_date[v["category"]][v["post_date"]].append(float(np.log1p(v["views_as_measured_today"])))

    for cat, date_map in by_cat_date.items():
        for d in sorted(date_map.keys()):
            cat_running_vals[cat].extend(date_map[d])
            cat_dates[cat].append(d)
            cat_cum_medians[cat].append(float(np.median(cat_running_vals[cat])))

    global_fallback_log = float(np.median([np.log1p(v["views_as_measured_today"]) for v in all_global_vids]))

    def prior_category_median(cat: str, post_date: str) -> float:
        dates = cat_dates.get(cat)
        if not dates:
            return global_fallback_log
        idx = bisect_left(dates, post_date) - 1  # strictly earlier date (< post_date)
        if idx < 0:
            return global_fallback_log
        return cat_cum_medians[cat][idx]

    rows: List[Dict[str, Any]] = []
    for cid, vids in videos_by_channel.items():
        ch = creators.get(cid)
        if not ch:
            continue
        sorted_vids = sorted(vids, key=lambda x: x["published_at"])
        prior_log_views: List[float] = []
        prior_shorts: List[int] = []
        prev_dt: datetime | None = None

        for v in sorted_vids:
            pub_dt = datetime.fromisoformat(v["published_at"])
            cur_log_v = float(np.log1p(v["views_as_measured_today"]))

            if len(prior_log_views) >= MIN_PRIOR_VIDEOS and prev_dt is not None:
                p_med = float(np.median(prior_log_views))
                p_mean = float(np.mean(prior_log_views))
                p_rec5 = float(np.median(prior_log_views[-5:]))
                p_std = float(np.std(prior_log_views))
                days_since = max(0.0, (pub_dt - prev_dt).total_seconds() / 86400.0)
                short_ratio = float(np.mean(prior_shorts))
                cat = v["category"]

                rows.append({
                    "channel_id": cid,
                    "follower_band": ch["follower_band"],
                    "published_at": v["published_at"],
                    "post_date": v["post_date"],
                    "target_views": int(v["views_as_measured_today"]),
                    "target_log_views": cur_log_v,
                    "baseline_pred_views": float(np.expm1(p_med)),
                    "prior_video_count": float(len(prior_log_views)),
                    "prior_median_log_views": p_med,
                    "prior_mean_log_views": p_mean,
                    "prior_recent5_median_log_views": p_rec5,
                    "prior_std_log_views": p_std,
                    "prior_momentum_log": p_rec5 - p_med,
                    "days_since_prev_post": min(365.0, days_since),
                    "prior_short_ratio": short_ratio,
                    "prior_category_median_log_views": prior_category_median(cat, v["post_date"]),
                    "duration_sec": float(v["duration_sec"]),
                    "is_short": float(v["is_short"]),
                    "title_len": float(v["title_len"]),
                    "has_question": float(v["has_question"]),
                    "has_number": float(v["has_number"]),
                    "tag_count": float(v["tag_count"]),
                    "day_of_week": float(v["day_of_week"]),
                    "publish_month": float(pub_dt.month),
                    "cat_skincare": 1.0 if "Skincare" in cat else 0.0,
                    "cat_college": 1.0 if "College" in cat else 0.0,
                    "cat_tech": 1.0 if "Tech" in cat else 0.0,
                    "cat_fitness": 1.0 if "Fitness" in cat else 0.0,
                })

            prior_log_views.append(cur_log_v)
            prior_shorts.append(int(v["is_short"]))
            prev_dt = pub_dt

    df = pd.DataFrame(rows)
    df.sort_values("published_at", inplace=True)
    df.reset_index(drop=True, inplace=True)
    return df


def train_and_evaluate() -> Dict[str, Any]:
    df = build_prepublish_dataset()
    split_idx = int(len(df) * 0.80)
    cutoff_date = str(df.iloc[split_idx]["post_date"])

    # Enforce strict date boundary: train < cutoff_date, test >= cutoff_date
    train_df = df[df["post_date"] < cutoff_date].copy()
    test_df = df[df["post_date"] >= cutoff_date].copy()

    X_train = train_df[FEATURE_COLS]
    y_train = train_df["target_log_views"]
    X_test = test_df[FEATURE_COLS]
    y_test = test_df["target_log_views"]

    central_model = HistGradientBoostingRegressor(
        max_iter=250, max_depth=6, learning_rate=0.05, random_state=42
    )
    low_model = HistGradientBoostingRegressor(
        loss="quantile", quantile=0.15, max_iter=200, max_depth=5, learning_rate=0.05, random_state=42
    )
    high_model = HistGradientBoostingRegressor(
        loss="quantile", quantile=0.85, max_iter=200, max_depth=5, learning_rate=0.05, random_state=42
    )

    central_model.fit(X_train, y_train)
    low_model.fit(X_train, y_train)
    high_model.fit(X_train, y_train)

    y_true_views = test_df["target_views"].to_numpy(dtype=float)
    y_pred_log = central_model.predict(X_test)
    y_pred_views = np.maximum(0.0, np.expm1(y_pred_log))

    low_views = np.maximum(0.0, np.expm1(low_model.predict(X_test)))
    high_views = np.maximum(0.0, np.expm1(high_model.predict(X_test)))
    coverage = float(np.mean((y_true_views >= low_views) & (y_true_views <= high_views)))

    base_views = test_df["baseline_pred_views"].to_numpy(dtype=float)
    base_log = test_df["prior_median_log_views"].to_numpy(dtype=float)

    ml_metrics = {
        "mae_views": int(round(mean_absolute_error(y_true_views, y_pred_views))),
        "mdae_views": int(round(median_absolute_error(y_true_views, y_pred_views))),
        "rmse_views": int(round(np.sqrt(mean_squared_error(y_true_views, y_pred_views)))),
        "r2_views": round(float(r2_score(y_true_views, y_pred_views)), 4),
        "r2_log_views": round(float(r2_score(y_test, y_pred_log)), 4),
        "interval_coverage_15_85": round(coverage, 3),
    }

    baseline_metrics = {
        "name": "Channel Prior Historical Median Views",
        "mae_views": int(round(mean_absolute_error(y_true_views, base_views))),
        "mdae_views": int(round(median_absolute_error(y_true_views, base_views))),
        "rmse_views": int(round(np.sqrt(mean_squared_error(y_true_views, base_views)))),
        "r2_views": round(float(r2_score(y_true_views, base_views)), 4),
        "r2_log_views": round(float(r2_score(y_test, base_log)), 4),
    }

    band_comparison: Dict[str, Any] = {}
    for band in ("nano_micro", "mid", "macro"):
        mask = (test_df["follower_band"] == band).to_numpy()
        if not np.any(mask):
            continue
        band_comparison[band] = {
            "test_posts": int(np.sum(mask)),
            "ml_mae_views": int(round(mean_absolute_error(y_true_views[mask], y_pred_views[mask]))),
            "baseline_mae_views": int(round(mean_absolute_error(y_true_views[mask], base_views[mask]))),
            "ml_mdae_views": int(round(median_absolute_error(y_true_views[mask], y_pred_views[mask]))),
            "baseline_mdae_views": int(round(median_absolute_error(y_true_views[mask], base_views[mask]))),
            "ml_r2_log": round(float(r2_score(y_test.to_numpy()[mask], y_pred_log[mask])), 4),
            "baseline_r2_log": round(float(r2_score(y_test.to_numpy()[mask], base_log[mask])), 4),
        }

    from sklearn.inspection import permutation_importance
    perm = permutation_importance(central_model, X_test, y_test, n_repeats=3, random_state=42)
    importances = {
        col: round(float(imp), 4)
        for col, imp in sorted(
            zip(FEATURE_COLS, perm.importances_mean),
            key=lambda x: x[1],
            reverse=True,
        )
    }

    report = {
        "status": "candidate_only_not_connected",
        "dataset": {
            "total_channels": int(df["channel_id"].nunique()),
            "total_eligible_rows_with_prior_5": int(len(df)),
            "train_rows": int(len(train_df)),
            "test_rows": int(len(test_df)),
            "train_date_range": f"{train_df['post_date'].min()} -> {train_df['post_date'].max()}",
            "test_date_range": f"{test_df['post_date'].min()} -> {test_df['post_date'].max()}",
            "cutoff_date": cutoff_date,
        },
        "limitations": [
            "Current subscriber count is NOT used as a past feature; it is used only to group channels into follower bands.",
            "Views on earlier videos are as measured at collection time (not point-in-time historical snapshots).",
            "Videos published within 14 days of collection were excluded so still-growing view counts do not distort targets.",
        ],
        "ml_model": ml_metrics,
        "baseline": baseline_metrics,
        "by_follower_band": band_comparison,
        "top_feature_importances": dict(list(importances.items())[:10]),
    }

    joblib.dump(central_model, MODEL_DIR / "candidate_v2_central.joblib")
    joblib.dump(low_model, MODEL_DIR / "candidate_v2_low.joblib")
    joblib.dump(high_model, MODEL_DIR / "candidate_v2_high.joblib")
    CANDIDATE_METRICS_PATH.write_text(json.dumps(report, indent=2), encoding="utf-8")
    return report


if __name__ == "__main__":
    res = train_and_evaluate()
    print(json.dumps(res, indent=2))
