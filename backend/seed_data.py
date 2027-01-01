import json
import random
from datetime import datetime, timedelta
from typing import Dict, List

import numpy as np

from database import get_connection, init_db

CREATORS_SEED: List[Dict] = [
    {
        "id": "CR-101",
        "handle_anon": "Creator #101 (Campus Skincare)",
        "display_name": "Ananya Verma",
        "photo_url": "https://images.unsplash.com/photo-1534528741775-53994a69daeb?auto=format&fit=crop&w=256&q=80",
        "category": "Skincare & Beauty",
        "platform": "Instagram",
        "followers": 145000,
        "avg_engagement_rate": 5.8,
        "avg_views": 68000,
        "historical_ctr": 2.9,
        "historical_roi": 3.4,
        "audience_demographics": json.dumps({"age_18_24": 68, "age_25_34": 24, "female_pct": 74, "student_pct": 62}),
        "location_focus": "Delhi NCR, Mumbai, Pune",
        "simulated_cost_inr": 65000,
        "historical_reliability": 0.91,
        "brand_safety_score": 0.94,
        "engagement_volatility": 0.14,
        "is_flagged_anomaly": 0,
    },
    {
        "id": "CR-102",
        "handle_anon": "Creator #102 (Derm Science)",
        "display_name": "Dr. Kabir Mehta",
        "photo_url": "https://images.unsplash.com/photo-1507003211169-0a1dd7228f2d?auto=format&fit=crop&w=256&q=80",
        "category": "Skincare & Beauty",
        "platform": "YouTube",
        "followers": 320000,
        "avg_engagement_rate": 4.9,
        "avg_views": 118000,
        "historical_ctr": 3.5,
        "historical_roi": 3.9,
        "audience_demographics": json.dumps({"age_18_24": 44, "age_25_34": 42, "female_pct": 66, "student_pct": 41}),
        "location_focus": "Pan-India Metro",
        "simulated_cost_inr": 110000,
        "historical_reliability": 0.95,
        "brand_safety_score": 0.98,
        "engagement_volatility": 0.10,
        "is_flagged_anomaly": 0,
    },
    {
        "id": "CR-103",
        "handle_anon": "Creator #103 (College Lifestyle)",
        "display_name": "Riya Nair",
        "photo_url": "https://images.unsplash.com/photo-1517841905240-472988babdf9?auto=format&fit=crop&w=256&q=80",
        "category": "College & Youth Lifestyle",
        "platform": "Instagram",
        "followers": 92000,
        "avg_engagement_rate": 6.4,
        "avg_views": 49000,
        "historical_ctr": 2.6,
        "historical_roi": 3.1,
        "audience_demographics": json.dumps({"age_18_24": 79, "age_25_34": 15, "female_pct": 68, "student_pct": 76}),
        "location_focus": "Bengaluru, Chennai, Pune",
        "simulated_cost_inr": 45000,
        "historical_reliability": 0.87,
        "brand_safety_score": 0.91,
        "engagement_volatility": 0.18,
        "is_flagged_anomaly": 0,
    },
    {
        "id": "CR-104",
        "handle_anon": "Creator #104 (Outdoor & Sports)",
        "display_name": "Vikramaditya Singh",
        "photo_url": "https://images.unsplash.com/photo-1500648767791-00dcc994a43e?auto=format&fit=crop&w=256&q=80",
        "category": "Fitness & Outdoor",
        "platform": "YouTube",
        "followers": 210000,
        "avg_engagement_rate": 4.2,
        "avg_views": 84000,
        "historical_ctr": 2.2,
        "historical_roi": 2.7,
        "audience_demographics": json.dumps({"age_18_24": 55, "age_25_34": 33, "female_pct": 38, "student_pct": 49}),
        "location_focus": "Delhi NCR, Chandigarh, Jaipur",
        "simulated_cost_inr": 78000,
        "historical_reliability": 0.84,
        "brand_safety_score": 0.89,
        "engagement_volatility": 0.21,
        "is_flagged_anomaly": 0,
    },
    {
        "id": "CR-105",
        "handle_anon": "Creator #105 (Minimalist Beauty)",
        "display_name": "Meera Kulkarni",
        "photo_url": "https://images.unsplash.com/photo-1494790108377-be9c29b29330?auto=format&fit=crop&w=256&q=80",
        "category": "Skincare & Beauty",
        "platform": "Instagram",
        "followers": 175000,
        "avg_engagement_rate": 5.3,
        "avg_views": 74000,
        "historical_ctr": 3.0,
        "historical_roi": 3.5,
        "audience_demographics": json.dumps({"age_18_24": 58, "age_25_34": 32, "female_pct": 79, "student_pct": 52}),
        "location_focus": "Mumbai, Pune, Ahmedabad",
        "simulated_cost_inr": 72000,
        "historical_reliability": 0.90,
        "brand_safety_score": 0.95,
        "engagement_volatility": 0.13,
        "is_flagged_anomaly": 0,
    },
    {
        "id": "CR-106",
        "handle_anon": "Creator #106 (Viral Reels Hub)",
        "display_name": "Zaid Khan",
        "photo_url": "https://images.unsplash.com/photo-1506794778202-cad84cf45f1d?auto=format&fit=crop&w=256&q=80",
        "category": "Entertainment & Comedy",
        "platform": "Instagram",
        "followers": 540000,
        "avg_engagement_rate": 8.9,
        "avg_views": 195000,
        "historical_ctr": 0.9,
        "historical_roi": 1.3,
        "audience_demographics": json.dumps({"age_18_24": 65, "age_25_34": 22, "female_pct": 42, "student_pct": 58}),
        "location_focus": "Pan-India",
        "simulated_cost_inr": 145000,
        "historical_reliability": 0.52,
        "brand_safety_score": 0.64,
        "engagement_volatility": 0.48,
        "is_flagged_anomaly": 1,
    },
    {
        "id": "CR-107",
        "handle_anon": "Creator #107 (Hostel & Campus)",
        "display_name": "Ishaan Chatterjee",
        "photo_url": "https://images.unsplash.com/photo-1539571696357-5a69c17a67c6?auto=format&fit=crop&w=256&q=80",
        "category": "College & Youth Lifestyle",
        "platform": "YouTube",
        "followers": 128000,
        "avg_engagement_rate": 5.5,
        "avg_views": 56000,
        "historical_ctr": 2.4,
        "historical_roi": 2.9,
        "audience_demographics": json.dumps({"age_18_24": 82, "age_25_34": 12, "female_pct": 46, "student_pct": 80}),
        "location_focus": "Kolkata, Delhi NCR, Hyderabad",
        "simulated_cost_inr": 52000,
        "historical_reliability": 0.88,
        "brand_safety_score": 0.92,
        "engagement_volatility": 0.16,
        "is_flagged_anomaly": 0,
    },
    {
        "id": "CR-108",
        "handle_anon": "Creator #108 (Clean Grooming)",
        "display_name": "Arjun Malhotra",
        "photo_url": "https://images.unsplash.com/photo-1519085360753-af0119f7cbe7?auto=format&fit=crop&w=256&q=80",
        "category": "Skincare & Beauty",
        "platform": "Instagram",
        "followers": 86000,
        "avg_engagement_rate": 6.1,
        "avg_views": 42000,
        "historical_ctr": 2.8,
        "historical_roi": 3.2,
        "audience_demographics": json.dumps({"age_18_24": 64, "age_25_34": 28, "female_pct": 35, "student_pct": 55}),
        "location_focus": "Delhi NCR, Gurugram, Chandigarh",
        "simulated_cost_inr": 40000,
        "historical_reliability": 0.89,
        "brand_safety_score": 0.93,
        "engagement_volatility": 0.15,
        "is_flagged_anomaly": 0,
    },
    {
        "id": "CR-109",
        "handle_anon": "Creator #109 (Flash Promo Page)",
        "display_name": "Deals & Drops Daily",
        "photo_url": "https://images.unsplash.com/photo-1560250097-0b93528c311a?auto=format&fit=crop&w=256&q=80",
        "category": "Shopping & Deals",
        "platform": "Instagram",
        "followers": 410000,
        "avg_engagement_rate": 1.2,
        "avg_views": 31000,
        "historical_ctr": 1.1,
        "historical_roi": 1.4,
        "audience_demographics": json.dumps({"age_18_24": 40, "age_25_34": 45, "female_pct": 51, "student_pct": 32}),
        "location_focus": "Tier 1 & Tier 2 India",
        "simulated_cost_inr": 95000,
        "historical_reliability": 0.48,
        "brand_safety_score": 0.72,
        "engagement_volatility": 0.42,
        "is_flagged_anomaly": 1,
    },
    {
        "id": "CR-110",
        "handle_anon": "Creator #110 (Wellness & Sun Care)",
        "display_name": "Sanaaya Kapoor",
        "photo_url": "https://images.unsplash.com/photo-1524504388940-b1c1722653e1?auto=format&fit=crop&w=256&q=80",
        "category": "Skincare & Beauty",
        "platform": "YouTube",
        "followers": 195000,
        "avg_engagement_rate": 5.1,
        "avg_views": 79000,
        "historical_ctr": 3.1,
        "historical_roi": 3.6,
        "audience_demographics": json.dumps({"age_18_24": 60, "age_25_34": 30, "female_pct": 72, "student_pct": 54}),
        "location_focus": "Mumbai, Bengaluru, Delhi NCR",
        "simulated_cost_inr": 80000,
        "historical_reliability": 0.92,
        "brand_safety_score": 0.96,
        "engagement_volatility": 0.12,
        "is_flagged_anomaly": 0,
    },
    {
        "id": "CR-111",
        "handle_anon": "Creator #111 (Tech & Campus)",
        "display_name": "Rohan Deshmukh",
        "photo_url": "https://images.unsplash.com/photo-1472099645785-5658abf4ff4e?auto=format&fit=crop&w=256&q=80",
        "category": "Tech & Gadgets",
        "platform": "YouTube",
        "followers": 260000,
        "avg_engagement_rate": 3.8,
        "avg_views": 95000,
        "historical_ctr": 1.8,
        "historical_roi": 1.9,
        "audience_demographics": json.dumps({"age_18_24": 58, "age_25_34": 34, "female_pct": 22, "student_pct": 56}),
        "location_focus": "Pune, Bengaluru, Hyderabad",
        "simulated_cost_inr": 90000,
        "historical_reliability": 0.86,
        "brand_safety_score": 0.94,
        "engagement_volatility": 0.17,
        "is_flagged_anomaly": 0,
    },
    {
        "id": "CR-112",
        "handle_anon": "Creator #112 (Micro Derm Reviewer)",
        "display_name": "Neha Joshi",
        "photo_url": "https://images.unsplash.com/photo-1544005313-94ddf0286df2?auto=format&fit=crop&w=256&q=80",
        "category": "Skincare & Beauty",
        "platform": "Instagram",
        "followers": 64000,
        "avg_engagement_rate": 7.2,
        "avg_views": 38000,
        "historical_ctr": 3.4,
        "historical_roi": 3.8,
        "audience_demographics": json.dumps({"age_18_24": 71, "age_25_34": 22, "female_pct": 81, "student_pct": 66}),
        "location_focus": "Pune, Mumbai, Indore",
        "simulated_cost_inr": 32000,
        "historical_reliability": 0.90,
        "brand_safety_score": 0.95,
        "engagement_volatility": 0.15,
        "is_flagged_anomaly": 0,
    },
]


def load_sample_data() -> Dict[str, int]:
    """Explicitly load demo creators and sample campaign (never called automatically on startup)."""
    conn = get_connection()
    rng = random.Random(42)
    np_rng = np.random.default_rng(42)
    creators_added = 0

    for c in CREATORS_SEED:
        exists = conn.execute("SELECT id FROM creators WHERE id = ?", (c["id"],)).fetchone()
        if exists:
            continue
        creators_added += 1
        conn.execute(
            """
            INSERT INTO creators (
                id, handle_anon, display_name, photo_url, category, platform, followers,
                avg_engagement_rate, avg_views, historical_ctr, historical_roi,
                audience_demographics, location_focus, simulated_cost_inr,
                historical_reliability, brand_safety_score, engagement_volatility,
                is_flagged_anomaly, source
            ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
            """,
            (
                c["id"], c["handle_anon"], c["display_name"], c["photo_url"], c["category"], c["platform"],
                c["followers"], c["avg_engagement_rate"], c["avg_views"],
                c["historical_ctr"], c["historical_roi"], c["audience_demographics"],
                c["location_focus"], c["simulated_cost_inr"], c["historical_reliability"],
                c["brand_safety_score"], c["engagement_volatility"], c["is_flagged_anomaly"],
                "sample",
            ),
        )

        # Generate 36 realistic historical posts per creator (432 total posts) for genuine ML training
        base_date = datetime(2026, 1, 15)
        for i in range(36):
            post_dt = base_date + timedelta(days=i * 8 + rng.randint(0, 3))
            day_of_week = post_dt.weekday()
            has_video = 1 if (c["platform"] == "YouTube" or rng.random() < 0.78) else 0
            trend_alignment = float(np.clip(np_rng.normal(0.68 if "Skincare" in c["category"] else 0.55, 0.16), 0.15, 0.98))
            follower_growth = 0.85 + (i / 36.0) * 0.18
            followers_at_post = int(c["followers"] * follower_growth)

            volatility = c["engagement_volatility"]
            noise_factor = float(np.clip(np_rng.normal(1.0, volatility), 0.45, 1.85))
            if c["is_flagged_anomaly"] and i % 7 == 0:
                noise_factor *= 2.15  # artificial spike anomaly for Campaign Auditor to catch

            video_boost = 1.24 if has_video else 0.82
            trend_boost = 0.75 + 0.55 * trend_alignment
            weekend_boost = 1.08 if day_of_week >= 4 else 0.97

            views = int(max(4500, c["avg_views"] * follower_growth * noise_factor * video_boost * trend_boost * weekend_boost))
            impressions = int(views * rng.uniform(1.18, 1.45))
            eng_rate = round(float(np.clip(c["avg_engagement_rate"] * np_rng.normal(1.0, 0.14), 0.6, 14.5)), 2)
            clicks = int(views * (c["historical_ctr"] / 100.0) * rng.uniform(0.85, 1.18))
            conversions = int(max(1, clicks * rng.uniform(0.035, 0.085)))
            cost_inr = round(c["simulated_cost_inr"] * rng.uniform(0.92, 1.08), 2)
            revenue_inr = round(conversions * rng.uniform(750, 1150), 2)
            roas = round(revenue_inr / max(1.0, cost_inr), 2)

            conn.execute(
                """
                INSERT INTO historical_posts (
                    creator_id, post_date, category, platform, followers_at_post,
                    engagement_rate, impressions, views, clicks, conversions,
                    revenue_inr, cost_inr, roas, day_of_week, has_video, trend_alignment
                ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
                """,
                (
                    c["id"], post_dt.strftime("%Y-%m-%d"), c["category"], c["platform"],
                    followers_at_post, eng_rate, impressions, views, clicks, conversions,
                    revenue_inr, cost_inr, roas, day_of_week, has_video, round(trend_alignment, 3)
                ),
            )

    conn.commit()
    conn.close()
    return {"creators_added": creators_added}


def clear_sample_data() -> Dict[str, int]:
    """Delete ONLY sample campaigns and sample creators; never touch real YouTube/manual data."""
    conn = get_connection()
    sample_camps = conn.execute("SELECT COUNT(*) AS cnt FROM campaigns WHERE is_sample = 1").fetchone()
    sample_creators = conn.execute("SELECT COUNT(*) AS cnt FROM creators WHERE source = 'sample'").fetchone()
    camps_count = sample_camps["cnt"] if isinstance(sample_camps, dict) else sample_camps[0]
    creators_count = sample_creators["cnt"] if isinstance(sample_creators, dict) else sample_creators[0]

    conn.execute("DELETE FROM creator_recommendations WHERE creator_id IN (SELECT id FROM creators WHERE source = 'sample')")
    conn.execute("DELETE FROM performance_logs WHERE creator_id IN (SELECT id FROM creators WHERE source = 'sample')")
    conn.execute("DELETE FROM historical_posts WHERE creator_id IN (SELECT id FROM creators WHERE source = 'sample')")
    conn.execute("DELETE FROM creators WHERE source = 'sample'")
    conn.execute("DELETE FROM activity_logs WHERE campaign_id IN (SELECT id FROM campaigns WHERE is_sample = 1)")
    conn.execute("DELETE FROM campaigns WHERE is_sample = 1")
    conn.commit()
    conn.close()
    return {"campaigns_removed": int(camps_count), "creators_removed": int(creators_count)}
