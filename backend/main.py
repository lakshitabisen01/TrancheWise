import json
import os
from datetime import datetime, timezone
from typing import Any, Dict, List, Optional

from fastapi import FastAPI, HTTPException, Query, Request, Response
from fastapi.middleware.cors import CORSMiddleware
from pydantic import BaseModel, Field

from agents import compute_reallocation_proposal, execute_full_agent_pipeline
from auth import (
    get_auth_status,
    login_admin,
    logout_admin,
    setup_first_admin,
    verify_admin_session,
)
from database import get_connection, init_db, log_activity, row_to_dict
from ml_model import ml_engine
from nl_parser import handle_copilot_query, parse_natural_language_campaign
from seed_data import clear_sample_data, load_sample_data
from youtube_service import (
    check_rate_limit,
    fetch_youtube_thumbnail,
    get_client_ip,
    get_youtube_channel_details,
    search_youtube_channels,
)

app = FastAPI(title="TrancheWise AI Investment Platform", version="1.1.0")

_default_origins = [
    "https://tranche-wise.vercel.app",
    "http://localhost:5173",
    "http://127.0.0.1:5173",
]
_env_origins = [o.strip() for o in os.getenv("ALLOWED_ORIGINS", "").split(",") if o.strip()]

app.add_middleware(
    CORSMiddleware,
    allow_origins=list(dict.fromkeys(_default_origins + _env_origins)),
    allow_origin_regex=r"^https://tranche-wise(-[a-z0-9-]+)?\.vercel\.app$",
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
    replace_existing: bool = False


class CopilotRequest(BaseModel):
    campaign_id: Optional[int] = None
    message: str


@app.on_event("startup")
def startup_event() -> None:
    init_db()
    ml_engine.ensure_loaded()


@app.get("/api/health")
def health() -> Dict[str, Any]:
    return {"status": "ok", "model_loaded": ml_engine.central_model is not None}


@app.get("/api/ml/metrics")
def get_ml_metrics() -> Dict[str, Any]:
    ml_engine.ensure_loaded()
    return ml_engine.metrics


class AuthCredentialsRequest(BaseModel):
    username: str = Field(min_length=3, max_length=64)
    password: str = Field(min_length=8, max_length=128)


@app.get("/api/auth/status")
def auth_status(request: Request) -> Dict[str, Any]:
    return get_auth_status(request)


@app.post("/api/auth/setup")
def auth_setup(req: AuthCredentialsRequest) -> Dict[str, Any]:
    return setup_first_admin(req.username, req.password)


@app.post("/api/auth/login")
def auth_login(req: AuthCredentialsRequest) -> Dict[str, Any]:
    return login_admin(req.username, req.password)


@app.post("/api/auth/logout")
def auth_logout(request: Request) -> Dict[str, Any]:
    return logout_admin(request)


@app.post("/api/ml/retrain")
def retrain_ml_model(request: Request) -> Dict[str, Any]:
    verify_admin_session(request)
    metrics = ml_engine.train()
    return {"status": "retrained", "metrics": metrics}


@app.get("/api/creators")
def list_creators(include_sample: bool = Query(False)) -> List[Dict[str, Any]]:
    conn = get_connection()
    if include_sample:
        rows = [row_to_dict(r) for r in conn.execute("SELECT * FROM creators ORDER BY id").fetchall()]
    else:
        rows = [row_to_dict(r) for r in conn.execute("SELECT * FROM creators WHERE source != 'sample' ORDER BY id").fetchall()]
    conn.close()
    for r in rows:
        r["audience_demographics"] = json.loads(r["audience_demographics"])
    return rows


@app.get("/api/campaigns")
def list_campaigns(include_sample: bool = Query(False)) -> List[Dict[str, Any]]:
    conn = get_connection()
    if include_sample:
        rows = [row_to_dict(r) for r in conn.execute("SELECT * FROM campaigns ORDER BY id DESC").fetchall()]
    else:
        rows = [row_to_dict(r) for r in conn.execute("SELECT * FROM campaigns WHERE is_sample = 0 ORDER BY id DESC").fetchall()]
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


@app.post("/api/campaigns/{campaign_id}/approve-plan")
def approve_campaign_plan(campaign_id: int) -> Dict[str, Any]:
    conn = get_connection()
    row = conn.execute("SELECT id, name FROM campaigns WHERE id = ?", (campaign_id,)).fetchone()
    if not row:
        conn.close()
        raise HTTPException(status_code=404, detail="Campaign not found")
    camp = row_to_dict(row)
    now_ts = _now_iso()
    conn.execute(
        "UPDATE campaigns SET plan_approved = 1, plan_approved_at = ? WHERE id = ?",
        (now_ts, campaign_id),
    )
    conn.commit()
    conn.close()
    log_activity(
        campaign_id,
        "plan_approved",
        f"Brand Manager approved initial Tranche 1 plan for '{camp['name']}'.",
        now_ts,
    )
    return {"status": "approved", "campaign_id": campaign_id, "plan_approved_at": now_ts}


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
                   c.historical_reliability, c.brand_safety_score, c.source
            FROM creator_recommendations cr
            JOIN creators c ON cr.creator_id = c.id
            WHERE cr.campaign_id = ?
            ORDER BY cr.decision_score DESC
            """,
            (campaign_id,),
        ).fetchall()
    ]
    seen_ids = set()
    for rec in recommendations:
        rec["risk_flags"] = json.loads(rec["risk_flags"])
        rec["has_enough_data"] = bool(rec["followers"] > 0 and rec["avg_views"] > 0)
        seen_ids.add(rec["creator_id"])

    # Also include real imported/manual creators that haven't been scored by AI agents yet
    extra_filter = "" if campaign.get("is_sample") else "WHERE source != 'sample'"
    all_creators = [row_to_dict(c) for c in conn.execute(f"SELECT * FROM creators {extra_filter} ORDER BY id DESC").fetchall()]
    for c in all_creators:
        if c["id"] in seen_ids:
            continue
        recommendations.append({
            "id": 0,
            "campaign_id": campaign_id,
            "creator_id": c["id"],
            "handle_anon": c["handle_anon"],
            "display_name": c["display_name"],
            "photo_url": c["photo_url"],
            "category": c["category"],
            "platform": c["platform"],
            "followers": c["followers"],
            "avg_engagement_rate": c["avg_engagement_rate"],
            "avg_views": c["avg_views"],
            "historical_ctr": c["historical_ctr"],
            "historical_roi": c["historical_roi"],
            "location_focus": c["location_focus"],
            "simulated_cost_inr": c["simulated_cost_inr"],
            "historical_reliability": c["historical_reliability"],
            "brand_safety_score": c["brand_safety_score"],
            "source": c.get("source", "manual"),
            "predicted_views": 0,
            "pred_low": 0,
            "pred_central": 0,
            "pred_high": 0,
            "uncertainty_pct": 0.0,
            "model_confidence": 0.0,
            "trend_relevance": 0.0,
            "brand_suitability": c["brand_safety_score"],
            "audience_relevance": 0.0,
            "risk_level": "medium",
            "risk_flags": ["Not scored yet — run AI Agents to compute estimates"],
            "decision_score": 0.0,
            "recommended": 0,
            "allocation_tier": "reserved",
            "initial_allocation_inr": 0.0,
            "reserved_allocation_inr": 0.0,
            "reasoning": "Creator imported. Run AI Agents in the AI Agent Centre when ready to score.",
            "created_at": _now_iso(),
            "has_enough_data": False,
        })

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
        SELECT cr.pred_central, cr.allocation_tier, cr.initial_allocation_inr, c.avg_views, c.handle_anon
        FROM creator_recommendations cr
        JOIN creators c ON cr.creator_id = c.id
        WHERE cr.campaign_id = ? AND cr.creator_id = ?
        """,
        (campaign_id, req.creator_id),
    ).fetchone()

    if not rec_row:
        conn.close()
        raise HTTPException(status_code=404, detail="Creator recommendation not found for this campaign")

    rec_dict = row_to_dict(rec_row)
    if rec_dict["allocation_tier"] != "testing" or float(rec_dict["initial_allocation_inr"] or 0) <= 0:
        conn.close()
        raise HTTPException(
            status_code=400,
            detail="Only creators funded in Tranche 1 (testing) are eligible for test-post performance tracking.",
        )

    existing_log = conn.execute(
        "SELECT id FROM performance_logs WHERE campaign_id = ? AND creator_id = ? ORDER BY id DESC LIMIT 1",
        (campaign_id, req.creator_id),
    ).fetchone()

    if existing_log and not req.replace_existing:
        conn.close()
        raise HTTPException(
            status_code=409,
            detail="Test-post performance is already recorded for this creator. Enable update mode to revise it.",
        )

    pred_central = int(rec_dict["pred_central"])
    hist_avg = int(rec_dict["avg_views"])
    err_pct = round(((req.actual_views - pred_central) / max(1, pred_central)) * 100.0, 1)
    now_ts = _now_iso()

    if existing_log and req.replace_existing:
        log_id = existing_log["id"] if isinstance(existing_log, dict) else existing_log[0]
        conn.execute(
            """
            UPDATE performance_logs
            SET predicted_central = ?, actual_views = ?, actual_engagement_rate = ?,
                actual_conversions = ?, actual_spend_inr = ?, prediction_error_pct = ?,
                historical_avg_views = ?, notes = ?, logged_at = ?
            WHERE id = ?
            """,
            (
                pred_central,
                req.actual_views,
                req.actual_engagement_rate,
                req.actual_conversions,
                req.actual_spend_inr,
                err_pct,
                hist_avg,
                req.notes,
                now_ts,
                log_id,
            ),
        )
    else:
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
                now_ts,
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
        f"Logged actual test result for {rec_dict['handle_anon']}: {req.actual_views:,} views (vs {pred_central:,} predicted, {err_pct:+.1f}%).",
        now_ts,
    )

    # Automatically refresh pending Tranche 2 reallocation proposal (never auto-approves)
    proposal = compute_reallocation_proposal(campaign_id)
    return {
        "status": "updated" if (existing_log and req.replace_existing) else "logged",
        "prediction_error_pct": err_pct,
        "proposal_id": proposal["id"],
    }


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

    if req.allocation_tier == "testing" and float(rec["simulated_cost_inr"]) <= 0:
        conn.close()
        raise HTTPException(
            status_code=400,
            detail="Cannot fund creator in Tranche 1 without a price quote.",
        )

    new_init = float(rec["simulated_cost_inr"]) if req.allocation_tier == "testing" else 0.0
    recommended = 0 if req.allocation_tier == "rejected" else 1
    override_reason = (
        f"Moved to {req.allocation_tier.upper()} by Brand Manager override "
        f"(Score {rec['decision_score']}/100, Risk: {rec['risk_level']}, ML Central: {int(rec['pred_central']):,} views)."
    )
    conn.execute(
        "UPDATE creator_recommendations SET allocation_tier = ?, initial_allocation_inr = ?, recommended = ?, reasoning = ? WHERE campaign_id = ? AND creator_id = ?",
        (req.allocation_tier, new_init, recommended, override_reason, campaign_id, creator_id),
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


class ImportYouTubeRequest(BaseModel):
    channel_id: str = Field(min_length=10, max_length=64)
    category: str = Field(default="Skincare & Beauty", min_length=2, max_length=80)
    location_focus: str = Field(default="Pan-India", min_length=2, max_length=100)
    quoted_cost_inr: Optional[float] = Field(default=None, ge=0)
    campaign_id: Optional[int] = None


@app.get("/api/youtube/thumbnail")
def youtube_thumbnail(url: str = Query(..., min_length=12, max_length=512)) -> Response:
    data, ctype = fetch_youtube_thumbnail(url)
    return Response(
        content=data,
        media_type=ctype,
        headers={"Cache-Control": "public, max-age=3600"},
    )


@app.get("/api/youtube/search")
def youtube_search(
    request: Request,
    q: str = Query(..., min_length=2, max_length=80),
    max_results: int = Query(5, ge=1, le=5),
) -> Dict[str, Any]:
    client_ip = get_client_ip(request)
    check_rate_limit(client_ip, "yt_search", max_requests=10, window_sec=60)
    results = search_youtube_channels(q, max_results=max_results)
    return {"query": q.strip(), "results": results, "cached_ttl_sec": 900}


@app.post("/api/youtube/import", status_code=201)
def youtube_import(request: Request, req: ImportYouTubeRequest) -> Dict[str, Any]:
    verify_admin_session(request)
    client_ip = get_client_ip(request)
    check_rate_limit(client_ip, "yt_import", max_requests=5, window_sec=60)

    channel_id = req.channel_id.strip()
    creator_id = f"YT-{channel_id}"

    conn = get_connection()
    existing = conn.execute("SELECT id FROM creators WHERE id = ?", (creator_id,)).fetchone()
    if existing:
        conn.close()
        raise HTTPException(status_code=409, detail="This YouTube creator is already imported.")

    details = get_youtube_channel_details(channel_id)
    followers = details["subscribers"] if details["subscribers"] is not None else 0
    avg_views = details["estimated_avg_views"] if details["estimated_avg_views"] is not None else 0
    avg_er = details["estimated_engagement_rate"] if details["estimated_engagement_rate"] is not None else 0.0
    cost_inr = float(req.quoted_cost_inr) if req.quoted_cost_inr is not None else 0.0

    # Compute dispersion from real recent videos if available
    vid_views = [v["views"] for v in details["recent_videos"] if v.get("views") is not None and v["views"] > 0]
    if len(vid_views) >= 2:
        mean_v = sum(vid_views) / len(vid_views)
        variance = sum((x - mean_v) ** 2 for x in vid_views) / len(vid_views)
        volatility = round(min(0.95, (variance ** 0.5) / max(1.0, mean_v)), 2)
    else:
        volatility = 0.25

    handle_label = details["handle"] or details["channel_id"]
    conn.execute(
        """
        INSERT INTO creators (
            id, handle_anon, display_name, photo_url, category, platform,
            followers, avg_engagement_rate, avg_views, historical_ctr, historical_roi,
            audience_demographics, location_focus, simulated_cost_inr,
            historical_reliability, brand_safety_score, engagement_volatility, is_flagged_anomaly
        ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
        """,
        (
            creator_id,
            f"{handle_label} (YouTube API)",
            details["title"],
            details["thumbnail_url"] or "",
            req.category.strip(),
            "YouTube",
            followers,
            avg_er,
            avg_views,
            0.0,  # Private CTR not available from YouTube Data API
            0.0,  # Private ROI not available from YouTube Data API
            json.dumps({"age_18_24": 50, "age_25_34": 35, "female_pct": 50, "student_pct": 40}),
            req.location_focus.strip(),
            cost_inr,
            0.85,
            0.90,
            volatility,
            0,
        ),
    )

    for v in details["recent_videos"]:
        views = v.get("views") or 0
        likes = v.get("likes") or 0
        comments = v.get("comments") or 0
        er = round(((likes + comments) / views) * 100.0, 2) if views > 0 else 0.0
        pub = (v.get("published_at") or _now_iso())[:10]
        conn.execute(
            """
            INSERT INTO historical_posts (
                creator_id, post_date, category, platform, followers_at_post,
                engagement_rate, impressions, views, clicks, conversions,
                revenue_inr, cost_inr, roas, day_of_week, has_video, trend_alignment
            ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
            """,
            (
                creator_id,
                pub,
                req.category.strip(),
                "YouTube",
                followers,
                er,
                views,
                views,
                0,
                0,
                0.0,
                0.0,
                0.0,
                4,
                1,
                0.75,
            ),
        )

    conn.commit()
    conn.close()

    if req.campaign_id is not None:
        log_activity(
            req.campaign_id,
            "youtube_import",
            f"Imported real YouTube channel {details['title']} ({creator_id}) via YouTube Data API. Re-run AI Agents to score.",
            _now_iso(),
        )

    return {
        "status": "imported",
        "creator_id": creator_id,
        "title": details["title"],
        "agent_pipeline_ran": False,
        "channel": details,
    }


class ManualCreatorRequest(BaseModel):
    display_name: str = Field(min_length=2, max_length=80)
    handle: str = Field(min_length=2, max_length=60)
    platform: str = Field(default="Instagram", pattern="^(Instagram|YouTube)$")
    category: str = Field(default="Skincare & Beauty", min_length=2, max_length=80)
    location_focus: str = Field(default="Pan-India", min_length=2, max_length=100)
    followers: int = Field(ge=0)
    avg_views: int = Field(ge=0)
    avg_engagement_rate: float = Field(ge=0, le=100)
    quoted_cost_inr: Optional[float] = Field(default=None, ge=0)


class UpdateCreatorPriceRequest(BaseModel):
    quoted_cost_inr: Optional[float] = Field(default=None, ge=0)


@app.get("/api/sample-data/status")
def sample_data_status() -> Dict[str, Any]:
    conn = get_connection()
    c_row = conn.execute("SELECT COUNT(*) AS cnt FROM campaigns WHERE is_sample = 1").fetchone()
    cr_row = conn.execute("SELECT COUNT(*) AS cnt FROM creators WHERE source = 'sample'").fetchone()
    conn.close()
    c_cnt = c_row["cnt"] if isinstance(c_row, dict) else c_row[0]
    cr_cnt = cr_row["cnt"] if isinstance(cr_row, dict) else cr_row[0]
    return {"has_sample_data": (c_cnt > 0 or cr_cnt > 0), "sample_campaigns": c_cnt, "sample_creators": cr_cnt}


@app.post("/api/sample-data/load")
def api_load_sample_data(request: Request) -> Dict[str, Any]:
    verify_admin_session(request)
    res = load_sample_data()
    conn = get_connection()
    existing_camp = conn.execute("SELECT id FROM campaigns WHERE is_sample = 1 ORDER BY id DESC LIMIT 1").fetchone()
    if existing_camp:
        demo_id = existing_camp["id"] if isinstance(existing_camp, dict) else existing_camp[0]
        conn.close()
    else:
        cur = conn.execute(
            """
            INSERT INTO campaigns (
                name, brand, objective, target_audience, category, target_location,
                total_budget, duration_days, platforms, initial_tranche_pct,
                reserved_tranche_pct, spent_budget, status, raw_prompt, is_sample, created_at
            ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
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
                1,
                _now_iso(),
            ),
        )
        demo_id = cur.lastrowid
        conn.commit()
        conn.close()
        execute_full_agent_pipeline(demo_id)
    return {"status": "loaded", "campaign_id": demo_id, **res}


@app.post("/api/sample-data/clear")
def api_clear_sample_data(request: Request) -> Dict[str, Any]:
    verify_admin_session(request)
    res = clear_sample_data()
    return {"status": "cleared", **res}


@app.post("/api/creators/manual", status_code=201)
def create_manual_creator(request: Request, req: ManualCreatorRequest) -> Dict[str, Any]:
    verify_admin_session(request)
    client_ip = get_client_ip(request)
    check_rate_limit(client_ip, "manual_creator", max_requests=20, window_sec=60)

    clean_handle = req.handle.strip().lstrip("@")
    creator_id = f"MAN-{req.platform[:2].upper()}-{clean_handle[:24]}"
    conn = get_connection()
    if conn.execute("SELECT id FROM creators WHERE id = ?", (creator_id,)).fetchone():
        conn.close()
        raise HTTPException(status_code=409, detail="This manual creator is already added.")

    cost = float(req.quoted_cost_inr) if req.quoted_cost_inr is not None else 0.0
    conn.execute(
        """
        INSERT INTO creators (
            id, handle_anon, display_name, photo_url, category, platform,
            followers, avg_engagement_rate, avg_views, historical_ctr, historical_roi,
            audience_demographics, location_focus, simulated_cost_inr,
            historical_reliability, brand_safety_score, engagement_volatility, is_flagged_anomaly, source
        ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
        """,
        (
            creator_id,
            f"@{clean_handle} (Entered manually)",
            req.display_name.strip(),
            "",
            req.category.strip(),
            req.platform,
            req.followers,
            req.avg_engagement_rate,
            req.avg_views,
            0.0,
            0.0,
            json.dumps({"age_18_24": 50, "age_25_34": 35, "female_pct": 50, "student_pct": 40}),
            req.location_focus.strip(),
            cost,
            0.85,
            0.90,
            0.20,
            0,
            "manual",
        ),
    )
    conn.commit()
    conn.close()
    return {"status": "created", "creator_id": creator_id, "source": "manual"}


@app.patch("/api/creators/{creator_id}/price")
def update_creator_price(request: Request, creator_id: str, req: UpdateCreatorPriceRequest) -> Dict[str, Any]:
    verify_admin_session(request)
    cost = float(req.quoted_cost_inr) if req.quoted_cost_inr is not None else 0.0
    conn = get_connection()
    row = conn.execute("SELECT id FROM creators WHERE id = ?", (creator_id,)).fetchone()
    if not row:
        conn.close()
        raise HTTPException(status_code=404, detail="Creator not found.")
    conn.execute("UPDATE creators SET simulated_cost_inr = ? WHERE id = ?", (cost, creator_id))
    if cost <= 0:
        conn.execute(
            "UPDATE creator_recommendations SET allocation_tier = 'reserved', initial_allocation_inr = 0.0, recommended = 0 WHERE creator_id = ? AND allocation_tier = 'testing'",
            (creator_id,),
        )
    else:
        conn.execute(
            "UPDATE creator_recommendations SET initial_allocation_inr = ? WHERE creator_id = ? AND allocation_tier = 'testing'",
            (cost, creator_id),
        )
    conn.commit()
    conn.close()
    return {"status": "updated", "creator_id": creator_id, "quoted_cost_inr": cost}


@app.post("/api/copilot")
def copilot_chat(req: CopilotRequest) -> Dict[str, Any]:
    return handle_copilot_query(req.campaign_id, req.message)
