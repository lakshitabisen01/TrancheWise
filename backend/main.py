import json
from datetime import datetime, timezone
from typing import Any, Dict, List, Optional

from fastapi import FastAPI, HTTPException
from fastapi.middleware.cors import CORSMiddleware
from pydantic import BaseModel, Field

from agents import compute_reallocation_proposal, execute_full_agent_pipeline
from database import get_connection, init_db, log_activity, row_to_dict
from ml_model import ml_engine
from nl_parser import handle_copilot_query, parse_natural_language_campaign
from seed_data import seed_database_if_empty

app = FastAPI(title="TrancheWise AI Investment Platform", version="1.0.0")

app.add_middleware(
    CORSMiddleware,
    allow_origins=["*"],
    allow_credentials=True,
    allow_methods=["*"],
    allow_headers=["*"],
)


def _now_iso() -> str:
    return datetime.now(timezone.utc).isoformat()


class ParsePromptRequest(BaseModel):
    prompt: str


class CreateCampaignRequest(BaseModel):
    name: str
    brand: str
    objective: str
    target_audience: str
    category: str
    target_location: str
    total_budget: float = Field(gt=0)
    duration_days: int = Field(gt=0, default=30)
    platforms: List[str] = ["Instagram", "YouTube"]
    initial_tranche_pct: float = Field(ge=10, le=80, default=30.0)
    raw_prompt: Optional[str] = None


class UpdateTrancheRequest(BaseModel):
    initial_tranche_pct: float = Field(ge=10, le=80)
    total_budget: Optional[float] = Field(default=None, gt=0)


class LogPerformanceRequest(BaseModel):
    creator_id: str
    actual_views: int = Field(ge=0)
    actual_engagement_rate: float = Field(ge=0, le=100)
    actual_conversions: int = Field(ge=0, default=0)
    actual_spend_inr: float = Field(ge=0)
    notes: Optional[str] = ""


class CopilotRequest(BaseModel):
    campaign_id: Optional[int] = None
    message: str


@app.on_event("startup")
def startup_event() -> None:
    init_db()
    seed_database_if_empty()
    ml_engine.ensure_loaded()

    # Ensure at least one realistic demo campaign exists on first launch
    conn = get_connection()
    count = conn.execute("SELECT COUNT(*) FROM campaigns").fetchone()[0]
    if count == 0:
        cur = conn.execute(
            """
            INSERT INTO campaigns (
                name, brand, objective, target_audience, category, target_location,
                total_budget, duration_days, platforms, initial_tranche_pct,
                reserved_tranche_pct, spent_budget, status, raw_prompt, created_at
            ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
            """,
            (
                "Sunscreen Campus Launch",
                "SunShield Labs",
                "Product Launch Awareness & Trial",
                "College Students (18–24)",
                "Skincare & Beauty",
                "Pan-India Metro & Tier-1 Campuses",
                1000000.0,
                30,
                json.dumps(["Instagram", "YouTube"]),
                30.0,
                70.0,
                0.0,
                "active",
                "We are launching a sunscreen product for college students with a budget of ₹10 lakh.",
                _now_iso(),
            ),
        )
        demo_id = cur.lastrowid
        conn.commit()
        conn.close()
        execute_full_agent_pipeline(demo_id)
    else:
        conn.close()


@app.get("/api/health")
def health() -> Dict[str, Any]:
    return {"status": "ok", "model_loaded": ml_engine.central_model is not None}


@app.get("/api/ml/metrics")
def get_ml_metrics() -> Dict[str, Any]:
    ml_engine.ensure_loaded()
    return ml_engine.metrics


@app.post("/api/ml/retrain")
def retrain_ml_model() -> Dict[str, Any]:
    metrics = ml_engine.train()
    return {"status": "retrained", "metrics": metrics}


@app.get("/api/creators")
def list_creators() -> List[Dict[str, Any]]:
    conn = get_connection()
    rows = [row_to_dict(r) for r in conn.execute("SELECT * FROM creators ORDER BY id").fetchall()]
    conn.close()
    for r in rows:
        r["audience_demographics"] = json.loads(r["audience_demographics"])
    return rows


@app.get("/api/campaigns")
def list_campaigns() -> List[Dict[str, Any]]:
    conn = get_connection()
    rows = [row_to_dict(r) for r in conn.execute("SELECT * FROM campaigns ORDER BY id DESC").fetchall()]
    conn.close()
    for r in rows:
        r["platforms"] = json.loads(r["platforms"])
    return rows


@app.post("/api/campaigns/parse-prompt")
def parse_prompt(req: ParsePromptRequest) -> Dict[str, Any]:
    return parse_natural_language_campaign(req.prompt)


@app.post("/api/campaigns")
def create_campaign(req: CreateCampaignRequest) -> Dict[str, Any]:
    res_pct = round(100.0 - req.initial_tranche_pct, 1)
    conn = get_connection()
    cur = conn.execute(
        """
        INSERT INTO campaigns (
            name, brand, objective, target_audience, category, target_location,
            total_budget, duration_days, platforms, initial_tranche_pct,
            reserved_tranche_pct, spent_budget, status, raw_prompt, created_at
        ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
        """,
        (
            req.name,
            req.brand,
            req.objective,
            req.target_audience,
            req.category,
            req.target_location,
            req.total_budget,
            req.duration_days,
            json.dumps(req.platforms),
            req.initial_tranche_pct,
            res_pct,
            0.0,
            "active",
            req.raw_prompt,
            _now_iso(),
        ),
    )
    cid = cur.lastrowid
    conn.commit()
    conn.close()

    log_activity(cid, "campaign_created", f"Created campaign '{req.name}' with ₹{int(req.total_budget):,} budget.", _now_iso())
    pipeline_res = execute_full_agent_pipeline(cid)
    return {"campaign_id": cid, "pipeline": pipeline_res}


@app.patch("/api/campaigns/{campaign_id}/tranche")
def update_tranche(campaign_id: int, req: UpdateTrancheRequest) -> Dict[str, Any]:
    conn = get_connection()
    row = conn.execute("SELECT * FROM campaigns WHERE id = ?", (campaign_id,)).fetchone()
    if not row:
        conn.close()
        raise HTTPException(status_code=404, detail="Campaign not found")

    res_pct = round(100.0 - req.initial_tranche_pct, 1)
    if req.total_budget is not None:
        conn.execute(
            "UPDATE campaigns SET initial_tranche_pct = ?, reserved_tranche_pct = ?, total_budget = ? WHERE id = ?",
            (req.initial_tranche_pct, res_pct, req.total_budget, campaign_id),
        )
    else:
        conn.execute(
            "UPDATE campaigns SET initial_tranche_pct = ?, reserved_tranche_pct = ? WHERE id = ?",
            (req.initial_tranche_pct, res_pct, campaign_id),
        )
    conn.commit()
    conn.close()

    pipeline_res = execute_full_agent_pipeline(campaign_id)
    log_activity(
        campaign_id,
        "tranche_updated",
        f"Updated tranche split to {req.initial_tranche_pct:.0f}% testing / {res_pct:.0f}% reserved.",
        _now_iso(),
    )
    return {"status": "updated", "pipeline": pipeline_res}


@app.post("/api/campaigns/{campaign_id}/run-agents")
def trigger_agents(campaign_id: int) -> Dict[str, Any]:
    try:
        return execute_full_agent_pipeline(campaign_id)
    except ValueError as e:
        raise HTTPException(status_code=404, detail=str(e))


@app.get("/api/campaigns/{campaign_id}/dashboard")
def get_campaign_dashboard(campaign_id: int) -> Dict[str, Any]:
    conn = get_connection()
    camp_row = conn.execute("SELECT * FROM campaigns WHERE id = ?", (campaign_id,)).fetchone()
    if not camp_row:
        conn.close()
        raise HTTPException(status_code=404, detail="Campaign not found")

    campaign = row_to_dict(camp_row)
    campaign["platforms"] = json.loads(campaign["platforms"])

    agent_runs = [
        row_to_dict(r)
        for r in conn.execute("SELECT * FROM agent_runs WHERE campaign_id = ? ORDER BY id", (campaign_id,)).fetchall()
    ]
    for a in agent_runs:
        a["output_json"] = json.loads(a["output_json"])

    recommendations = [
        row_to_dict(r)
        for r in conn.execute(
            """
            SELECT cr.*, c.handle_anon, c.display_name, c.photo_url, c.category, c.platform,
                   c.followers, c.avg_engagement_rate, c.avg_views, c.historical_ctr,
                   c.historical_roi, c.location_focus, c.simulated_cost_inr,
                   c.historical_reliability, c.brand_safety_score
            FROM creator_recommendations cr
            JOIN creators c ON cr.creator_id = c.id
            WHERE cr.campaign_id = ?
            ORDER BY cr.decision_score DESC
            """,
            (campaign_id,),
        ).fetchall()
    ]
    for rec in recommendations:
        rec["risk_flags"] = json.loads(rec["risk_flags"])

    perf_logs = [
        row_to_dict(p)
        for p in conn.execute(
            """
            SELECT pl.*, c.handle_anon, c.display_name, c.photo_url, c.platform
            FROM performance_logs pl
            JOIN creators c ON pl.creator_id = c.id
            WHERE pl.campaign_id = ?
            ORDER BY pl.id DESC
            """,
            (campaign_id,),
        ).fetchall()
    ]

    proposals = [
        row_to_dict(pr)
        for pr in conn.execute(
            "SELECT * FROM reallocation_proposals WHERE campaign_id = ? ORDER BY id DESC",
            (campaign_id,),
        ).fetchall()
    ]
    for pr in proposals:
        pr["proposed_allocations"] = json.loads(pr["proposed_allocations"])

    activity_logs = [
        row_to_dict(al)
        for al in conn.execute(
            "SELECT * FROM activity_logs WHERE campaign_id = ? OR campaign_id IS NULL ORDER BY id DESC LIMIT 30",
            (campaign_id,),
        ).fetchall()
    ]

    conn.close()
    ml_engine.ensure_loaded()

    return {
        "campaign": campaign,
        "agent_runs": agent_runs,
        "recommendations": recommendations,
        "performance_logs": perf_logs,
        "reallocation_proposals": proposals,
        "activity_logs": activity_logs,
        "ml_metrics": ml_engine.metrics,
    }


@app.post("/api/campaigns/{campaign_id}/performance")
def log_performance(campaign_id: int, req: LogPerformanceRequest) -> Dict[str, Any]:
    conn = get_connection()
    rec_row = conn.execute(
        """
        SELECT cr.pred_central, c.avg_views, c.handle_anon
        FROM creator_recommendations cr
        JOIN creators c ON cr.creator_id = c.id
        WHERE cr.campaign_id = ? AND cr.creator_id = ?
        """,
        (campaign_id, req.creator_id),
    ).fetchone()

    if not rec_row:
        conn.close()
        raise HTTPException(status_code=404, detail="Creator recommendation not found for this campaign")

    pred_central = int(rec_row["pred_central"])
    hist_avg = int(rec_row["avg_views"])
    err_pct = round(((req.actual_views - pred_central) / max(1, pred_central)) * 100.0, 1)

    conn.execute(
        """
        INSERT INTO performance_logs (
            campaign_id, creator_id, predicted_central, actual_views,
            actual_engagement_rate, actual_conversions, actual_spend_inr,
            prediction_error_pct, historical_avg_views, notes, logged_at
        ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
        """,
        (
            campaign_id,
            req.creator_id,
            pred_central,
            req.actual_views,
            req.actual_engagement_rate,
            req.actual_conversions,
            req.actual_spend_inr,
            err_pct,
            hist_avg,
            req.notes,
            _now_iso(),
        ),
    )
    conn.execute(
        """
        UPDATE campaigns
        SET spent_budget = (
            SELECT COALESCE(SUM(actual_spend_inr), 0) FROM performance_logs WHERE campaign_id = ?
        )
        WHERE id = ?
        """,
        (campaign_id, campaign_id),
    )
    conn.commit()
    conn.close()

    log_activity(
        campaign_id,
        "performance_logged",
        f"Logged actual test result for {rec_row['handle_anon']}: {req.actual_views:,} views (vs {pred_central:,} predicted, {err_pct:+.1f}%).",
        _now_iso(),
    )
    return {"status": "logged", "prediction_error_pct": err_pct}


@app.post("/api/campaigns/{campaign_id}/reallocation/propose")
def propose_reallocation(campaign_id: int) -> Dict[str, Any]:
    try:
        return compute_reallocation_proposal(campaign_id)
    except ValueError as e:
        raise HTTPException(status_code=400, detail=str(e))


@app.post("/api/campaigns/{campaign_id}/reallocation/{proposal_id}/approve")
def approve_reallocation(campaign_id: int, proposal_id: int) -> Dict[str, Any]:
    conn = get_connection()
    prop_row = conn.execute(
        "SELECT * FROM reallocation_proposals WHERE id = ? AND campaign_id = ?",
        (proposal_id, campaign_id),
    ).fetchone()
    if not prop_row:
        conn.close()
        raise HTTPException(status_code=404, detail="Proposal not found")

    allocs = json.loads(prop_row["proposed_allocations"])
    total_reserved_committed = 0.0
    for a in allocs:
        amt = float(a["recommended_reserved_inr"])
        total_reserved_committed += amt
        conn.execute(
            """
            UPDATE creator_recommendations
            SET reserved_allocation_inr = ?, decision_score = ?
            WHERE campaign_id = ? AND creator_id = ?
            """,
            (amt, a["adjusted_score"], campaign_id, a["creator_id"]),
        )

    conn.execute(
        "UPDATE reallocation_proposals SET status = 'approved', applied_at = ? WHERE id = ?",
        (_now_iso(), proposal_id),
    )
    conn.commit()
    conn.close()

    log_activity(
        campaign_id,
        "reallocation_approved",
        f"Manager approved adaptive reallocation #{proposal_id} distributing ₹{int(total_reserved_committed):,} from reserved tranche.",
        _now_iso(),
    )
    return {"status": "approved", "reserved_committed_inr": total_reserved_committed}


@app.post("/api/campaigns/{campaign_id}/reallocation/{proposal_id}/reject")
def reject_reallocation(campaign_id: int, proposal_id: int) -> Dict[str, Any]:
    conn = get_connection()
    conn.execute(
        "UPDATE reallocation_proposals SET status = 'rejected', applied_at = ? WHERE id = ? AND campaign_id = ?",
        (_now_iso(), proposal_id),
    )
    conn.commit()
    conn.close()
    log_activity(campaign_id, "reallocation_rejected", f"Manager rejected reallocation proposal #{proposal_id}.", _now_iso())
    return {"status": "rejected"}


class OverrideCreatorRequest(BaseModel):
    allocation_tier: str


@app.get("/api/creators/{creator_id}/posts")
def get_creator_posts(creator_id: str) -> List[Dict[str, Any]]:
    conn = get_connection()
    rows = [
        row_to_dict(r)
        for r in conn.execute(
            "SELECT post_date, views, engagement_rate, roas FROM historical_posts WHERE creator_id = ? ORDER BY post_date DESC LIMIT 12",
            (creator_id,),
        ).fetchall()
    ]
    conn.close()
    rows.reverse()
    return rows


@app.post("/api/campaigns/{campaign_id}/creators/{creator_id}/override")
def override_creator_tier(campaign_id: int, creator_id: str, req: OverrideCreatorRequest) -> Dict[str, Any]:
    if req.allocation_tier not in ("testing", "reserved", "rejected"):
        raise HTTPException(status_code=400, detail="Invalid allocation_tier")
    conn = get_connection()
    rec = conn.execute(
        "SELECT cr.*, c.simulated_cost_inr, c.handle_anon FROM creator_recommendations cr JOIN creators c ON cr.creator_id = c.id WHERE cr.campaign_id = ? AND cr.creator_id = ?",
        (campaign_id, creator_id),
    ).fetchone()
    if not rec:
        conn.close()
        raise HTTPException(status_code=404, detail="Creator recommendation not found")

    new_init = float(rec["simulated_cost_inr"]) if req.allocation_tier == "testing" else 0.0
    recommended = 0 if req.allocation_tier == "rejected" else 1
    conn.execute(
        "UPDATE creator_recommendations SET allocation_tier = ?, initial_allocation_inr = ?, recommended = ? WHERE campaign_id = ? AND creator_id = ?",
        (req.allocation_tier, new_init, recommended, campaign_id, creator_id),
    )
    conn.commit()
    conn.close()
    log_activity(
        campaign_id,
        "manager_override",
        f"Manager manually moved {rec['handle_anon']} to {req.allocation_tier.upper()} tier.",
        _now_iso(),
    )
    return {"status": "updated", "allocation_tier": req.allocation_tier, "initial_allocation_inr": new_init}


@app.post("/api/copilot")
def copilot_chat(req: CopilotRequest) -> Dict[str, Any]:
    return handle_copilot_query(req.campaign_id, req.message)
