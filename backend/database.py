import os
import re
import sqlite3
from pathlib import Path
from typing import Any, Iterable, Optional

DB_PATH = Path(__file__).parent / "tranchewise.db"


def _load_database_url() -> str:
    url = os.getenv("DATABASE_URL", "").strip()
    if url:
        return url
    env_path = Path(__file__).parent / ".env"
    if env_path.exists():
        for line in env_path.read_text(encoding="utf-8").splitlines():
            stripped = line.strip()
            if not stripped or stripped.startswith("#") or "=" not in stripped:
                continue
            k, v = stripped.split("=", 1)
            if k.strip() == "DATABASE_URL":
                return v.strip().strip('"').strip("'")
    return ""


def is_postgres() -> bool:
    url = _load_database_url()
    return url.startswith("postgres://") or url.startswith("postgresql://")


def _translate_qmarks(sql: str) -> str:
    """Replace SQLite '?' placeholders with psycopg '%s' outside single-quoted literals."""
    out = []
    in_quote = False
    i = 0
    while i < len(sql):
        ch = sql[i]
        if ch == "'":
            in_quote = not in_quote
            out.append(ch)
        elif ch == "?" and not in_quote:
            out.append("%s")
        else:
            out.append(ch)
        i += 1
    return "".join(out)


class _PgCursorWrapper:
    def __init__(self, cur: Any, lastrowid: Optional[int] = None) -> None:
        self._cur = cur
        self.lastrowid = lastrowid

    def fetchone(self) -> Any:
        return self._cur.fetchone()

    def fetchall(self) -> list:
        return self._cur.fetchall()

    def __getattr__(self, name: str) -> Any:
        return getattr(self._cur, name)


class _PgConnectionWrapper:
    def __init__(self, conn: Any) -> None:
        self._conn = conn

    def execute(self, sql: str, params: Iterable[Any] = ()) -> _PgCursorWrapper:
        pg_sql = _translate_qmarks(sql.strip())
        cur = self._conn.cursor()
        is_insert = pg_sql.upper().startswith("INSERT INTO")
        needs_id = is_insert and "RETURNING" not in pg_sql.upper() and (
            "INTO campaigns" in pg_sql
            or "INTO agent_runs" in pg_sql
            or "INTO creator_recommendations" in pg_sql
            or "INTO performance_logs" in pg_sql
            or "INTO reallocation_proposals" in pg_sql
            or "INTO activity_logs" in pg_sql
            or "INTO historical_posts" in pg_sql
            or "INTO admin_users" in pg_sql
            or "INTO admin_sessions" in pg_sql
        )
        if needs_id:
            pg_sql = pg_sql.rstrip(";") + " RETURNING id"
        params_tuple = tuple(params)
        if params_tuple:
            cur.execute(pg_sql, params_tuple)
        else:
            cur.execute(pg_sql)
        last_id = None
        if needs_id:
            row = cur.fetchone()
            if row:
                last_id = row["id"] if isinstance(row, dict) else row[0]
        return _PgCursorWrapper(cur, lastrowid=last_id)

    def executescript(self, script: str) -> None:
        for stmt in script.split(";"):
            s = stmt.strip()
            if s:
                self._conn.execute(s)

    def commit(self) -> None:
        self._conn.commit()

    def close(self) -> None:
        self._conn.close()


def get_connection() -> Any:
    if is_postgres():
        import psycopg
        from psycopg.rows import dict_row

        url = _load_database_url()
        if url.startswith("postgres://"):
            url = "postgresql://" + url[len("postgres://"):]
        conn = psycopg.connect(url, row_factory=dict_row)
        return _PgConnectionWrapper(conn)

    conn = sqlite3.connect(str(DB_PATH), check_same_thread=False)
    conn.row_factory = sqlite3.Row
    conn.execute("PRAGMA foreign_keys = ON;")
    return conn


def init_db() -> None:
    conn = get_connection()
    pg = is_postgres()
    pk_auto = "SERIAL PRIMARY KEY" if pg else "INTEGER PRIMARY KEY AUTOINCREMENT"
    real_type = "DOUBLE PRECISION" if pg else "REAL"

    schema = f"""
        CREATE TABLE IF NOT EXISTS campaigns (
            id {pk_auto},
            name TEXT NOT NULL,
            brand TEXT NOT NULL,
            objective TEXT NOT NULL,
            target_audience TEXT NOT NULL,
            category TEXT NOT NULL,
            target_location TEXT NOT NULL,
            total_budget {real_type} NOT NULL,
            duration_days INTEGER NOT NULL,
            platforms TEXT NOT NULL,
            initial_tranche_pct {real_type} NOT NULL DEFAULT 30.0,
            reserved_tranche_pct {real_type} NOT NULL DEFAULT 70.0,
            spent_budget {real_type} NOT NULL DEFAULT 0.0,
            status TEXT NOT NULL DEFAULT 'active',
            raw_prompt TEXT,
            is_sample INTEGER NOT NULL DEFAULT 0,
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
            avg_engagement_rate {real_type} NOT NULL,
            avg_views INTEGER NOT NULL,
            historical_ctr {real_type} NOT NULL,
            historical_roi {real_type} NOT NULL,
            audience_demographics TEXT NOT NULL,
            location_focus TEXT NOT NULL,
            simulated_cost_inr {real_type} NOT NULL,
            historical_reliability {real_type} NOT NULL,
            brand_safety_score {real_type} NOT NULL,
            engagement_volatility {real_type} NOT NULL,
            is_flagged_anomaly INTEGER NOT NULL DEFAULT 0,
            source TEXT NOT NULL DEFAULT 'manual'
        );

        CREATE TABLE IF NOT EXISTS historical_posts (
            id {pk_auto},
            creator_id TEXT NOT NULL,
            post_date TEXT NOT NULL,
            category TEXT NOT NULL,
            platform TEXT NOT NULL,
            followers_at_post INTEGER NOT NULL,
            engagement_rate {real_type} NOT NULL,
            impressions INTEGER NOT NULL,
            views INTEGER NOT NULL,
            clicks INTEGER NOT NULL,
            conversions INTEGER NOT NULL,
            revenue_inr {real_type} NOT NULL,
            cost_inr {real_type} NOT NULL,
            roas {real_type} NOT NULL,
            day_of_week INTEGER NOT NULL,
            has_video INTEGER NOT NULL,
            trend_alignment {real_type} NOT NULL,
            FOREIGN KEY (creator_id) REFERENCES creators(id) ON DELETE CASCADE
        );

        CREATE TABLE IF NOT EXISTS agent_runs (
            id {pk_auto},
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
            id {pk_auto},
            campaign_id INTEGER NOT NULL,
            creator_id TEXT NOT NULL,
            predicted_views INTEGER NOT NULL,
            pred_low INTEGER NOT NULL,
            pred_central INTEGER NOT NULL,
            pred_high INTEGER NOT NULL,
            uncertainty_pct {real_type} NOT NULL,
            model_confidence {real_type} NOT NULL,
            trend_relevance {real_type} NOT NULL,
            brand_suitability {real_type} NOT NULL,
            audience_relevance {real_type} NOT NULL,
            risk_level TEXT NOT NULL,
            risk_flags TEXT NOT NULL,
            decision_score {real_type} NOT NULL,
            recommended INTEGER NOT NULL,
            allocation_tier TEXT NOT NULL,
            initial_allocation_inr {real_type} NOT NULL DEFAULT 0.0,
            reserved_allocation_inr {real_type} NOT NULL DEFAULT 0.0,
            reasoning TEXT NOT NULL,
            created_at TEXT NOT NULL,
            FOREIGN KEY (campaign_id) REFERENCES campaigns(id) ON DELETE CASCADE,
            FOREIGN KEY (creator_id) REFERENCES creators(id) ON DELETE CASCADE
        );

        CREATE TABLE IF NOT EXISTS performance_logs (
            id {pk_auto},
            campaign_id INTEGER NOT NULL,
            creator_id TEXT NOT NULL,
            predicted_central INTEGER NOT NULL,
            actual_views INTEGER NOT NULL,
            actual_engagement_rate {real_type} NOT NULL,
            actual_conversions INTEGER NOT NULL,
            actual_spend_inr {real_type} NOT NULL,
            prediction_error_pct {real_type} NOT NULL,
            historical_avg_views INTEGER NOT NULL,
            notes TEXT,
            logged_at TEXT NOT NULL,
            FOREIGN KEY (campaign_id) REFERENCES campaigns(id) ON DELETE CASCADE,
            FOREIGN KEY (creator_id) REFERENCES creators(id) ON DELETE CASCADE
        );

        CREATE TABLE IF NOT EXISTS reallocation_proposals (
            id {pk_auto},
            campaign_id INTEGER NOT NULL,
            status TEXT NOT NULL DEFAULT 'pending',
            summary_reason TEXT NOT NULL,
            proposed_allocations TEXT NOT NULL,
            created_at TEXT NOT NULL,
            applied_at TEXT,
            FOREIGN KEY (campaign_id) REFERENCES campaigns(id) ON DELETE CASCADE
        );

        CREATE TABLE IF NOT EXISTS activity_logs (
            id {pk_auto},
            campaign_id INTEGER,
            action_type TEXT NOT NULL,
            description TEXT NOT NULL,
            timestamp TEXT NOT NULL
        );

        CREATE TABLE IF NOT EXISTS api_usage_daily (
            usage_date TEXT NOT NULL,
            bucket TEXT NOT NULL,
            count INTEGER NOT NULL DEFAULT 0,
            PRIMARY KEY (usage_date, bucket)
        );

        CREATE TABLE IF NOT EXISTS admin_users (
            id {pk_auto},
            username TEXT UNIQUE NOT NULL,
            password_hash TEXT NOT NULL,
            created_at TEXT NOT NULL
        );

        CREATE TABLE IF NOT EXISTS admin_sessions (
            id {pk_auto},
            user_id INTEGER NOT NULL,
            token_hash TEXT UNIQUE NOT NULL,
            created_at TEXT NOT NULL,
            expires_at TEXT NOT NULL,
            FOREIGN KEY (user_id) REFERENCES admin_users(id) ON DELETE CASCADE
        );
    """

    conn.executescript(schema)

    # Safe additive migrations for existing SQLite/Postgres databases
    if pg:
        conn.execute("ALTER TABLE campaigns ADD COLUMN IF NOT EXISTS is_sample INTEGER NOT NULL DEFAULT 0")
        conn.execute("ALTER TABLE campaigns ADD COLUMN IF NOT EXISTS plan_approved INTEGER NOT NULL DEFAULT 0")
        conn.execute("ALTER TABLE campaigns ADD COLUMN IF NOT EXISTS plan_approved_at TEXT")
        conn.execute("ALTER TABLE creators ADD COLUMN IF NOT EXISTS source TEXT NOT NULL DEFAULT 'manual'")
        conn.execute("ALTER TABLE creator_recommendations ADD COLUMN IF NOT EXISTS trade_off TEXT NOT NULL DEFAULT ''")
    else:
        for alter_sql in [
            "ALTER TABLE campaigns ADD COLUMN is_sample INTEGER NOT NULL DEFAULT 0",
            "ALTER TABLE campaigns ADD COLUMN plan_approved INTEGER NOT NULL DEFAULT 0",
            "ALTER TABLE campaigns ADD COLUMN plan_approved_at TEXT",
            "ALTER TABLE creators ADD COLUMN source TEXT NOT NULL DEFAULT 'manual'",
            "ALTER TABLE creator_recommendations ADD COLUMN trade_off TEXT NOT NULL DEFAULT ''",
        ]:
            try:
                conn.execute(alter_sql)
            except Exception:
                pass

    # Tag existing seeded creators/campaigns as sample if they match known demo IDs
    conn.execute("UPDATE creators SET source = 'sample' WHERE id LIKE ?", ("CR-%",))
    conn.execute("UPDATE creators SET source = 'youtube_api' WHERE id LIKE ?", ("YT-%",))
    conn.execute(
        "UPDATE campaigns SET is_sample = 1 WHERE name = ? AND brand = ?",
        ("Sunscreen Campus Launch", "SunShield Labs"),
    )

    conn.commit()
    conn.close()


def row_to_dict(row: Any) -> dict:
    return dict(row)


def log_activity(campaign_id: Optional[int], action_type: str, description: str, timestamp: str) -> None:
    conn = get_connection()
    conn.execute(
        "INSERT INTO activity_logs (campaign_id, action_type, description, timestamp) VALUES (?, ?, ?, ?)",
        (campaign_id, action_type, description, timestamp),
    )
    conn.commit()
    conn.close()
