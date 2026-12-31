import json
import sqlite3
from pathlib import Path
from typing import Any, Dict, List, Optional

DB_PATH = Path(__file__).parent / "tranchewise.db"


def get_connection() -> sqlite3.Connection:
    conn = sqlite3.connect(str(DB_PATH), check_same_thread=False)
    conn.row_factory = sqlite3.Row
    conn.execute("PRAGMA foreign_keys = ON;")
    return conn


def init_db() -> None:
    conn = get_connection()
    cur = conn.cursor()

    cur.executescript(
        """
        CREATE TABLE IF NOT EXISTS campaigns (
            id INTEGER PRIMARY KEY AUTOINCREMENT,
            name TEXT NOT NULL,
            brand TEXT NOT NULL,
            objective TEXT NOT NULL,
            target_audience TEXT NOT NULL,
            category TEXT NOT NULL,
            target_location TEXT NOT NULL,
            total_budget REAL NOT NULL,
            duration_days INTEGER NOT NULL,
            platforms TEXT NOT NULL,
            initial_tranche_pct REAL NOT NULL DEFAULT 30.0,
            reserved_tranche_pct REAL NOT NULL DEFAULT 70.0,
            spent_budget REAL NOT NULL DEFAULT 0.0,
            status TEXT NOT NULL DEFAULT 'active',
            raw_prompt TEXT,
            created_at TEXT NOT NULL
        );

        CREATE TABLE IF NOT EXISTS creators (
            id TEXT PRIMARY KEY,
            handle_anon TEXT NOT NULL,
            display_name TEXT NOT NULL,
            photo_url TEXT NOT NULL DEFAULT '',
            category TEXT NOT NULL,
            platform TEXT NOT NULL,
            followers INTEGER NOT NULL,
            avg_engagement_rate REAL NOT NULL,
            avg_views INTEGER NOT NULL,
            historical_ctr REAL NOT NULL,
            historical_roi REAL NOT NULL,
            audience_demographics TEXT NOT NULL,
            location_focus TEXT NOT NULL,
            simulated_cost_inr REAL NOT NULL,
            historical_reliability REAL NOT NULL,
            brand_safety_score REAL NOT NULL,
            engagement_volatility REAL NOT NULL,
            is_flagged_anomaly INTEGER NOT NULL DEFAULT 0
        );

        CREATE TABLE IF NOT EXISTS historical_posts (
            id INTEGER PRIMARY KEY AUTOINCREMENT,
            creator_id TEXT NOT NULL,
            post_date TEXT NOT NULL,
            category TEXT NOT NULL,
            platform TEXT NOT NULL,
            followers_at_post INTEGER NOT NULL,
            engagement_rate REAL NOT NULL,
            impressions INTEGER NOT NULL,
            views INTEGER NOT NULL,
            clicks INTEGER NOT NULL,
            conversions INTEGER NOT NULL,
            revenue_inr REAL NOT NULL,
            cost_inr REAL NOT NULL,
            roas REAL NOT NULL,
            day_of_week INTEGER NOT NULL,
            has_video INTEGER NOT NULL,
            trend_alignment REAL NOT NULL,
            FOREIGN KEY (creator_id) REFERENCES creators(id)
        );

        CREATE TABLE IF NOT EXISTS agent_runs (
            id INTEGER PRIMARY KEY AUTOINCREMENT,
            campaign_id INTEGER NOT NULL,
            agent_name TEXT NOT NULL,
            status TEXT NOT NULL,
            summary TEXT,
            output_json TEXT NOT NULL,
            started_at TEXT NOT NULL,
            completed_at TEXT,
            FOREIGN KEY (campaign_id) REFERENCES campaigns(id) ON DELETE CASCADE
        );

        CREATE TABLE IF NOT EXISTS creator_recommendations (
            id INTEGER PRIMARY KEY AUTOINCREMENT,
            campaign_id INTEGER NOT NULL,
            creator_id TEXT NOT NULL,
            predicted_views INTEGER NOT NULL,
            pred_low INTEGER NOT NULL,
            pred_central INTEGER NOT NULL,
            pred_high INTEGER NOT NULL,
            uncertainty_pct REAL NOT NULL,
            model_confidence REAL NOT NULL,
            trend_relevance REAL NOT NULL,
            brand_suitability REAL NOT NULL,
            audience_relevance REAL NOT NULL,
            risk_level TEXT NOT NULL,
            risk_flags TEXT NOT NULL,
            decision_score REAL NOT NULL,
            recommended INTEGER NOT NULL,
            allocation_tier TEXT NOT NULL,
            initial_allocation_inr REAL NOT NULL DEFAULT 0.0,
            reserved_allocation_inr REAL NOT NULL DEFAULT 0.0,
            reasoning TEXT NOT NULL,
            created_at TEXT NOT NULL,
            FOREIGN KEY (campaign_id) REFERENCES campaigns(id) ON DELETE CASCADE,
            FOREIGN KEY (creator_id) REFERENCES creators(id)
        );

        CREATE TABLE IF NOT EXISTS performance_logs (
            id INTEGER PRIMARY KEY AUTOINCREMENT,
            campaign_id INTEGER NOT NULL,
            creator_id TEXT NOT NULL,
            predicted_central INTEGER NOT NULL,
            actual_views INTEGER NOT NULL,
            actual_engagement_rate REAL NOT NULL,
            actual_conversions INTEGER NOT NULL,
            actual_spend_inr REAL NOT NULL,
            prediction_error_pct REAL NOT NULL,
            historical_avg_views INTEGER NOT NULL,
            notes TEXT,
            logged_at TEXT NOT NULL,
            FOREIGN KEY (campaign_id) REFERENCES campaigns(id) ON DELETE CASCADE,
            FOREIGN KEY (creator_id) REFERENCES creators(id)
        );

        CREATE TABLE IF NOT EXISTS reallocation_proposals (
            id INTEGER PRIMARY KEY AUTOINCREMENT,
            campaign_id INTEGER NOT NULL,
            status TEXT NOT NULL DEFAULT 'pending',
            summary_reason TEXT NOT NULL,
            proposed_allocations TEXT NOT NULL,
            created_at TEXT NOT NULL,
            applied_at TEXT,
            FOREIGN KEY (campaign_id) REFERENCES campaigns(id) ON DELETE CASCADE
        );

        CREATE TABLE IF NOT EXISTS activity_logs (
            id INTEGER PRIMARY KEY AUTOINCREMENT,
            campaign_id INTEGER,
            action_type TEXT NOT NULL,
            description TEXT NOT NULL,
            timestamp TEXT NOT NULL
        );
        """
    )
    conn.commit()
    conn.close()


def row_to_dict(row: sqlite3.Row) -> Dict[str, Any]:
    return dict(row)


def log_activity(campaign_id: Optional[int], action_type: str, description: str, timestamp: str) -> None:
    conn = get_connection()
    conn.execute(
        "INSERT INTO activity_logs (campaign_id, action_type, description, timestamp) VALUES (?, ?, ?, ?)",
        (campaign_id, action_type, description, timestamp),
    )
    conn.commit()
    conn.close()
