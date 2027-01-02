import json
from datetime import datetime, timezone
from typing import Any, Dict, List, Tuple

import numpy as np

from database import get_connection, log_activity, row_to_dict
from ml_model import ml_engine


def _now_iso() -> str:
    return datetime.now(timezone.utc).isoformat()


def _compute_audience_relevance(creator: Dict[str, Any], campaign: Dict[str, Any]) -> float:
    demo = json.loads(creator["audience_demographics"])
    target = (campaign["target_audience"] + " " + campaign["name"] + " " + (campaign.get("raw_prompt") or "")).lower()
    cat = campaign["category"].lower()

    score = 0.50
    if any(k in target for k in ["college", "student", "youth", "gen-z", "campus"]):
        student_pct = demo.get("student_pct", 30) / 100.0
        age_18_24 = demo.get("age_18_24", 40) / 100.0
        score = 0.55 * student_pct + 0.45 * age_18_24
    else:
        score = 0.45 + 0.35 * (demo.get("age_18_24", 40) + demo.get("age_25_34", 30)) / 100.0

    # Category match boost
    creator_cat = creator["category"].lower()
    if any(word in creator_cat for word in cat.split() if len(word) > 3):
        score = min(0.98, score + 0.22)
    elif "lifestyle" in creator_cat and any(k in target for k in ["college", "student", "daily"]):
        score = min(0.95, score + 0.14)
    elif "tech" in creator_cat and "skincare" in cat:
        score = max(0.22, score - 0.22)

    # Platform preference match
    platforms = json.loads(campaign["platforms"]) if isinstance(campaign["platforms"], str) else campaign["platforms"]
    if platforms and creator["platform"] in platforms:
        score = min(0.99, score + 0.06)

    return round(float(score), 3)


def run_trend_scout(campaign: Dict[str, Any], creators: List[Dict[str, Any]]) -> Dict[str, Any]:
    text = f"{campaign['name']} {campaign['brand']} {campaign['category']} {campaign['target_audience']} {campaign['target_location']}".lower()

    # Compute real historical category momentum from SQLite historical_posts
    conn = get_connection()
    cat_stats = conn.execute(
        """
        SELECT category,
               AVG(trend_alignment) AS avg_align,
               AVG(CASE WHEN roas > 0 THEN roas END) AS avg_roas,
               COUNT(*) AS post_count
        FROM historical_posts
        GROUP BY category
        """
    ).fetchall()
    conn.close()
    cat_perf = {r["category"]: dict(r) for r in cat_stats}

    skincare_roas = cat_perf.get("Skincare & Beauty", {}).get("avg_roas")
    college_roas = cat_perf.get("College & Youth Lifestyle", {}).get("avg_roas")

    emerging_topics = []
    if any(k in text for k in ["sunscreen", "spf", "skincare", "uv", "beauty"]):
        skincare_mom = f"+{int(round(skincare_roas * 38))}%" if skincare_roas else "High Fit"
        skincare_ins = (
            f"Skincare & Beauty posts average {skincare_roas:.2f}x historical ROAS with strong student reel retention."
            if skincare_roas
            else "High-intent category for student creator demos (verified ROAS data not yet recorded)."
        )
        college_mom = f"+{int(round(college_roas * 31))}%" if college_roas else "Growing"
        college_ins = (
            f"College & Youth Lifestyle creators average {college_roas:.2f}x ROAS on authentic campus routines."
            if college_roas
            else "Campus routine formats align well with 18–24 audiences (verified ROAS data not yet recorded)."
        )
        emerging_topics = [
            {"topic": "Zero-White-Cast Invisible SPF 50+", "momentum": skincare_mom, "relevance": 0.96, "insight": skincare_ins},
            {"topic": "Campus Morning 2-Step Skincare", "momentum": college_mom, "relevance": 0.89, "insight": college_ins},
            {"topic": "UV Index & Humidity Sweat-Proof Tests", "momentum": "High Intent", "relevance": 0.84, "insight": "Outdoor proof-of-performance demos drive strong viewer retention."},
            {"topic": "Dermatologist Ingredient Breakdown", "momentum": "Trust Builder", "relevance": 0.81, "insight": "Credibility-first creators build trust and lower brand-safety risk."},
        ]
    else:
        cat_entry = cat_perf.get(campaign["category"], {})
        cat_roas = cat_entry.get("avg_roas")
        cat_posts = cat_entry.get("post_count", 0)
        cat_mom = f"+{int(round(cat_roas * 32))}%" if cat_roas else "High Fit"
        cat_ins = (
            f"Category posts average {cat_roas:.2f}x ROAS across {cat_posts} historical posts."
            if cat_roas
            else f"Tracked across {cat_posts} recent posts (verified ROAS data not yet recorded)."
        )
        emerging_topics = [
            {"topic": f"Authentic {campaign['category']} Day-in-Life", "momentum": cat_mom, "relevance": 0.87, "insight": cat_ins},
            {"topic": f"{campaign['target_audience']} Value Comparisons", "momentum": "High Intent", "relevance": 0.82, "insight": "Side-by-side utility breakdowns increase purchase intent."},
            {"topic": "Regional Micro-Community Challenges", "momentum": "Growing", "relevance": 0.76, "insight": "Localized hooks outperform generic national creative."},
        ]

    creator_trends: Dict[str, Dict[str, Any]] = {}
    for c in creators:
        c_cat = c["category"].lower()
        base_rel = 0.45
        matched_topic = emerging_topics[0]["topic"]
        if "skincare" in c_cat and any(k in text for k in ["sunscreen", "skincare", "spf", "beauty"]):
            base_rel = 0.88 if c["platform"] == "Instagram" else 0.84
            matched_topic = emerging_topics[0]["topic"] if "Derm" not in c["handle_anon"] else emerging_topics[3]["topic"]
        elif "college" in c_cat and any(k in text for k in ["college", "student", "campus", "youth"]):
            base_rel = 0.83
            matched_topic = emerging_topics[1]["topic"]
        elif "fitness" in c_cat or "outdoor" in c_cat:
            base_rel = 0.74
            matched_topic = emerging_topics[2]["topic"]
        elif "shopping" in c_cat or "comedy" in c_cat:
            base_rel = 0.34
            matched_topic = "Broad Viral / Discount Content (Low Brand Depth)"
        elif "tech" in c_cat:
            base_rel = 0.30
            matched_topic = "Tech Reviews (Off-category for Skincare)"

        creator_trends[c["id"]] = {
            "trend_relevance": round(base_rel, 3),
            "matched_topic": matched_topic,
        }

    return {
        "agent": "trend_scout",
        "emerging_topics": emerging_topics,
        "creator_trends": creator_trends,
        "category_benchmarks": cat_perf,
        "summary": f"Analyzed {sum(v['post_count'] for v in cat_perf.values())} historical posts; identified {len(emerging_topics)} high-velocity trends for {campaign['category']}.",
    }


def run_influencer_intel(
    campaign: Dict[str, Any],
    creators: List[Dict[str, Any]],
    trend_output: Dict[str, Any],
) -> Dict[str, Any]:
    ml_engine.ensure_loaded()
    predictions: Dict[str, Dict[str, Any]] = {}

    for c in creators:
        t_rel = trend_output["creator_trends"][c["id"]]["trend_relevance"]
        pred_l, pred_c, pred_h, uncertainty_pct, confidence = ml_engine.predict_creator(c, t_rel, has_video=1)
        hist_avg = c["avg_views"]
        delta_vs_hist_pct = round(((pred_c - hist_avg) / max(1, hist_avg)) * 100.0, 1)

        predictions[c["id"]] = {
            "pred_low": pred_l,
            "pred_central": pred_c,
            "pred_high": pred_h,
            "uncertainty_pct": uncertainty_pct,
            "model_confidence": confidence,
            "historical_avg_views": hist_avg,
            "delta_vs_historical_pct": delta_vs_hist_pct,
        }

    return {
        "agent": "influencer_intel",
        "model_metrics": ml_engine.metrics,
        "predictions": predictions,
        "summary": (
            f"Trained {ml_engine.metrics.get('model_type', 'GradientBoostingRegressor')} on "
            f"{ml_engine.metrics.get('total_historical_posts', 0)} historical posts "
            f"(Validation R²={ml_engine.metrics.get('r2_score', 0)}, MAE={ml_engine.metrics.get('mae_views', 0):,} views). "
            f"Generated low/central/high intervals for {len(creators)} creators."
        ),
    }


def run_campaign_auditor(
    campaign: Dict[str, Any],
    creators: List[Dict[str, Any]],
    intel_output: Dict[str, Any],
) -> Dict[str, Any]:
    conn = get_connection()
    posts_rows = conn.execute("SELECT creator_id, views, roas FROM historical_posts").fetchall()
    conn.close()

    views_by_creator: Dict[str, List[int]] = {}
    for row in posts_rows:
        views_by_creator.setdefault(row["creator_id"], []).append(int(row["views"]))

    audits: Dict[str, Dict[str, Any]] = {}
    flagged_count = 0

    for c in creators:
        flags: List[str] = []
        risk_score = 0.0
        v_list = views_by_creator.get(c["id"], [])
        spike_ratio = 1.0
        cv = 0.0
        if len(v_list) >= 5:
            arr = np.array(v_list, dtype=float)
            med = float(np.median(arr)) or 1.0
            spike_ratio = round(float(np.max(arr) / med), 2)
            cv = round(float(np.std(arr) / (np.mean(arr) or 1.0)), 2)

        if spike_ratio > 2.6 or c["is_flagged_anomaly"]:
            flags.append(f"View spike anomaly detected ({spike_ratio}x max/median ratio) — requires human verification")
            risk_score += 0.45
        if cv > 0.36 or c["engagement_volatility"] > 0.30:
            flags.append(f"High historical performance dispersion (CV={cv}, volatility {int(c['engagement_volatility']*100)}%)")
            risk_score += 0.25
        if c["historical_reliability"] < 0.70:
            flags.append(f"Low historical campaign reliability ({int(c['historical_reliability']*100)}%)")
            risk_score += 0.25
        if c["brand_safety_score"] < 0.80:
            flags.append("Brand suitability below enterprise threshold (0.80)")
            risk_score += 0.30
        if c["historical_ctr"] <= 0:
            flags.append("Historical CTR unavailable — ML prediction is less reliable")
            risk_score += 0.10
        elif c["historical_ctr"] < 1.5:
            flags.append(f"Weak historical click-through rate ({c['historical_ctr']}%) despite reach")
            risk_score += 0.15

        pred = intel_output["predictions"][c["id"]]
        if pred["uncertainty_pct"] > 35.0:
            flags.append(f"Wide ML prediction interval (±{pred['uncertainty_pct']}% uncertainty)")
            risk_score += 0.15

        if risk_score >= 0.50:
            risk_level = "high"
            flagged_count += 1
        elif risk_score >= 0.22:
            risk_level = "medium"
        else:
            risk_level = "low"

        missing_ctr = float(c.get("historical_ctr") or 0.0) <= 0.0
        uncertainty_reasons: List[str] = []
        if missing_ctr:
            uncertainty_reasons.append("Historical CTR is not available from public APIs")
        if pred["uncertainty_pct"] > 35.0:
            uncertainty_reasons.append(f"wide quantile spread (±{pred['uncertainty_pct']}%)")
        if cv > 0.36 or c["engagement_volatility"] > 0.30:
            uncertainty_reasons.append("high historical view/engagement dispersion")
        uncertainty_explanation = (
            "ML forecast reliability reduced due to " + "; ".join(uncertainty_reasons) + "."
            if uncertainty_reasons
            else "Consistent historical metrics support tighter ML quantile bounds."
        )

        audits[c["id"]] = {
            "display_name": c["display_name"],
            "handle_anon": c["handle_anon"],
            "platform": c["platform"],
            "brand_suitability": round(float(c["brand_safety_score"]), 2),
            "risk_level": risk_level,
            "risk_score": round(min(1.0, risk_score), 2),
            "spike_ratio": spike_ratio,
            "coeff_variation": cv,
            "engagement_volatility": round(float(c["engagement_volatility"]), 2),
            "historical_reliability": round(float(c["historical_reliability"]), 2),
            "historical_ctr": round(float(c["historical_ctr"]), 2) if not missing_ctr else None,
            "uncertainty_pct": pred["uncertainty_pct"],
            "model_confidence": pred["model_confidence"],
            "uncertainty_explanation": uncertainty_explanation,
            "risk_flags": flags,
        }

    return {
        "agent": "campaign_auditor",
        "flagged_creators": flagged_count,
        "audits": audits,
        "summary": f"Statistically audited {len(creators)} creators across {len(posts_rows)} historical posts: {flagged_count} high-risk profiles flagged.",
    }


def run_central_decision_engine(
    campaign: Dict[str, Any],
    creators: List[Dict[str, Any]],
    trend_out: Dict[str, Any],
    intel_out: Dict[str, Any],
    audit_out: Dict[str, Any],
) -> List[Dict[str, Any]]:
    initial_budget = campaign["total_budget"] * (campaign["initial_tranche_pct"] / 100.0)
    reserved_budget = campaign["total_budget"] * (campaign["reserved_tranche_pct"] / 100.0)

    scored: List[Dict[str, Any]] = []
    for c in creators:
        cid = c["id"]
        t = trend_out["creator_trends"][cid]
        p = intel_out["predictions"][cid]
        a = audit_out["audits"][cid]
        aud_rel = _compute_audience_relevance(c, campaign)

        # Cost efficiency: expected views per ₹1,000 (neutral 0.5 when price is unavailable)
        cost = float(c.get("simulated_cost_inr") or 0.0)
        if cost > 0:
            views_per_1k = (p["pred_central"] / cost) * 1000.0
            efficiency_norm = min(1.0, views_per_1k / 1400.0)
        else:
            efficiency_norm = 0.5
            views_per_1k = 0.0

        # Build concise trade-off explanation
        if cost <= 0:
            trade_off = "Price quote missing — reach is predicted, but cost efficiency cannot be verified until a fee is quoted."
        elif a["risk_level"] == "high":
            trade_off = f"High reach ({p['pred_central']:,} views) vs. elevated risk ({'; '.join(a['risk_flags'][:1]) or 'high volatility'})."
        elif p["uncertainty_pct"] > 35.0:
            trade_off = f"Good fit ({int(aud_rel*100)}%) & {views_per_1k:,.0f} views/₹1k, traded off against wider ML uncertainty (±{p['uncertainty_pct']}%)."
        elif efficiency_norm >= 0.7:
            trade_off = f"Strong cost efficiency ({views_per_1k:,.0f} views/₹1k) with low risk; smaller single-creator scale than macro tiers."
        else:
            trade_off = f"Higher fee (₹{int(cost):,}) for {p['pred_central']:,} predicted views ({views_per_1k:,.0f} views/₹1k); prioritized for reliability ({int(c['historical_reliability']*100)}%)."

        # Detect inter-agent disagreements and resolution
        disagreement: Dict[str, Any] | None = None
        if a["risk_level"] == "high" and (p["pred_central"] >= 45000 or t["trend_relevance"] >= 0.70):
            disagreement = {
                "creator_id": c["id"],
                "display_name": c["display_name"],
                "conflict": f"Influencer Intel / Trend Scout signals upside ({p['pred_central']:,} views, {int(t['trend_relevance']*100)}% trend fit) while Campaign Auditor flags High Risk (score {a['risk_score']}).",
                "resolution": "Central Decision Engine prioritized capital protection: rejected from Tranche 1 testing.",
            }
        elif t["trend_relevance"] >= 0.75 and p["uncertainty_pct"] > 35.0 and a["risk_level"] != "high":
            disagreement = {
                "creator_id": c["id"],
                "display_name": c["display_name"],
                "conflict": f"Trend Scout scores strong alignment ({int(t['trend_relevance']*100)}%), but Influencer Intel reports wide uncertainty (±{p['uncertainty_pct']}%).",
                "resolution": "Central Decision Engine applied uncertainty penalty and gated full scale-up behind Tranche 1 verification.",
            }
        elif aud_rel < 0.42 and p["pred_central"] >= 50000:
            disagreement = {
                "creator_id": c["id"],
                "display_name": c["display_name"],
                "conflict": f"Influencer Intel forecasts {p['pred_central']:,} views, but audience relevance is low ({int(aud_rel*100)}%).",
                "resolution": "Central Decision Engine rejected due to off-target audience.",
            }

        # Composite investment score (0 to 100)
        composite = (
            0.24 * aud_rel
            + 0.20 * t["trend_relevance"]
            + 0.18 * a["brand_suitability"]
            + 0.16 * c["historical_reliability"]
            + 0.14 * efficiency_norm
            + 0.08 * p["model_confidence"]
            - 0.28 * a["risk_score"]
        )
        decision_score = round(max(5.0, min(98.0, composite * 100.0)), 1)

        scored.append({
            "creator": c,
            "trend": t,
            "pred": p,
            "audit": a,
            "audience_relevance": aud_rel,
            "decision_score": decision_score,
        })

    # Rank highest decision_score first
    scored.sort(key=lambda x: x["decision_score"], reverse=True)

    # Allocate initial testing budget greedily to top low/medium-risk creators
    remaining_testing = initial_budget
    recommendations: List[Dict[str, Any]] = []

    for item in scored:
        c = item["creator"]
        a = item["audit"]
        p = item["pred"]
        t = item["trend"]
        aud_rel = item["audience_relevance"]
        score = item["decision_score"]
        cost = float(c["simulated_cost_inr"])

        if a["risk_level"] == "high":
            recommended = False
            tier = "rejected"
            init_alloc = 0.0
            res_alloc = 0.0
            reason = (
                f"Not recommended for initial testing: flagged as High Risk ({'; '.join(a['risk_flags'][:2])}). "
                f"Despite {p['pred_central']:,} central predicted views, high volatility and weak reliability pose unacceptable downside."
            )
        elif score < 55.0 or aud_rel < 0.42:
            recommended = False
            tier = "rejected"
            init_alloc = 0.0
            res_alloc = 0.0
            reason = (
                f"Not recommended: low campaign alignment (Audience Relevance {int(aud_rel*100)}%, "
                f"Trend Relevance {int(t['trend_relevance']*100)}%). Better suited for other product categories."
            )
        elif cost <= 0:
            recommended = False
            tier = "reserved"
            init_alloc = 0.0
            res_alloc = 0.0
            reason = (
                f"Price quote unavailable: cannot allocate Tranche 1 funds until creator pricing is provided (not treated as free). "
                f"ML predicts {p['pred_low']:,}–{p['pred_high']:,} views (central {p['pred_central']:,}) with {int(p['model_confidence']*100)}% confidence."
            )
        elif remaining_testing >= cost:
            recommended = True
            tier = "testing"
            init_alloc = cost
            remaining_testing -= cost
            res_alloc = 0.0
            reason = (
                f"Recommended for Tranche 1 Initial Testing (₹{int(cost):,} simulated fee). "
                f"Strong {int(aud_rel*100)}% audience fit and {int(t['trend_relevance']*100)}% trend alignment ({t['matched_topic']}). "
                f"ML predicts {p['pred_low']:,}–{p['pred_high']:,} views (central {p['pred_central']:,}) with {int(p['model_confidence']*100)}% confidence."
            )
        else:
            recommended = True
            tier = "reserved"
            init_alloc = 0.0
            res_alloc = 0.0
            reason = (
                f"Shortlisted for Tranche 2 Reserved Pool (score {score}/100). "
                f"Initial testing tranche (₹{int(initial_budget):,}) is fully committed to higher-ranked creators; "
                f"eligible for reserved ₹{int(reserved_budget):,} pool pending test-post results."
            )

        recommendations.append({
            "creator_id": c["id"],
            "predicted_views": p["pred_central"],
            "pred_low": p["pred_low"],
            "pred_central": p["pred_central"],
            "pred_high": p["pred_high"],
            "uncertainty_pct": p["uncertainty_pct"],
            "model_confidence": p["model_confidence"],
            "trend_relevance": t["trend_relevance"],
            "brand_suitability": a["brand_suitability"],
            "audience_relevance": aud_rel,
            "risk_level": a["risk_level"],
            "risk_flags": a["risk_flags"],
            "decision_score": score,
            "recommended": 1 if recommended else 0,
            "allocation_tier": tier,
            "initial_allocation_inr": round(init_alloc, 2),
            "reserved_allocation_inr": round(res_alloc, 2),
            "reasoning": reason,
            "trade_off": trade_off,
            "disagreement": disagreement,
        })

    return recommendations


def execute_full_agent_pipeline(campaign_id: int) -> Dict[str, Any]:
    conn = get_connection()
    camp_row = conn.execute("SELECT * FROM campaigns WHERE id = ?", (campaign_id,)).fetchone()
    if not camp_row:
        conn.close()
        raise ValueError(f"Campaign {campaign_id} not found")
    campaign = row_to_dict(camp_row)
    if campaign.get("is_sample"):
        creators = [row_to_dict(r) for r in conn.execute("SELECT * FROM creators").fetchall()]
    else:
        creators = [row_to_dict(r) for r in conn.execute("SELECT * FROM creators WHERE source != 'sample'").fetchall()]

    # Clear previous agent runs & recommendations for this campaign
    conn.execute("DELETE FROM agent_runs WHERE campaign_id = ?", (campaign_id,))
    conn.execute("DELETE FROM creator_recommendations WHERE campaign_id = ?", (campaign_id,))
    conn.commit()

    now = _now_iso()

    # 1. Trend Scout
    trend_out = run_trend_scout(campaign, creators)
    conn.execute(
        "INSERT INTO agent_runs (campaign_id, agent_name, status, summary, output_json, started_at, completed_at) VALUES (?, ?, ?, ?, ?, ?, ?)",
        (campaign_id, "trend_scout", "completed", trend_out["summary"], json.dumps(trend_out), now, _now_iso()),
    )

    # 2. Influencer Intel
    intel_out = run_influencer_intel(campaign, creators, trend_out)
    conn.execute(
        "INSERT INTO agent_runs (campaign_id, agent_name, status, summary, output_json, started_at, completed_at) VALUES (?, ?, ?, ?, ?, ?, ?)",
        (campaign_id, "influencer_intel", "completed", intel_out["summary"], json.dumps(intel_out), now, _now_iso()),
    )

    # 3. Campaign Auditor
    audit_out = run_campaign_auditor(campaign, creators, intel_out)
    conn.execute(
        "INSERT INTO agent_runs (campaign_id, agent_name, status, summary, output_json, started_at, completed_at) VALUES (?, ?, ?, ?, ?, ?, ?)",
        (campaign_id, "campaign_auditor", "completed", audit_out["summary"], json.dumps(audit_out), now, _now_iso()),
    )

    # 4. Central Decision Engine
    recs = run_central_decision_engine(campaign, creators, trend_out, intel_out, audit_out)
    disagreements = [r["disagreement"] for r in recs if r.get("disagreement")]
    if disagreements:
        audit_out["disagreements"] = disagreements
        conn.execute(
            "UPDATE agent_runs SET output_json = ? WHERE campaign_id = ? AND agent_name = ?",
            (json.dumps(audit_out), campaign_id, "campaign_auditor"),
        )
    for r in recs:
        conn.execute(
            """
            INSERT INTO creator_recommendations (
                campaign_id, creator_id, predicted_views, pred_low, pred_central, pred_high,
                uncertainty_pct, model_confidence, trend_relevance, brand_suitability,
                audience_relevance, risk_level, risk_flags, decision_score, recommended,
                allocation_tier, initial_allocation_inr, reserved_allocation_inr, reasoning, trade_off, created_at
            ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
            """,
            (
                campaign_id, r["creator_id"], r["predicted_views"], r["pred_low"],
                r["pred_central"], r["pred_high"], r["uncertainty_pct"], r["model_confidence"],
                r["trend_relevance"], r["brand_suitability"], r["audience_relevance"],
                r["risk_level"], json.dumps(r["risk_flags"]), r["decision_score"],
                r["recommended"], r["allocation_tier"], r["initial_allocation_inr"],
                r["reserved_allocation_inr"], r["reasoning"], r.get("trade_off", ""), _now_iso()
            ),
        )

    # Preserve actual logged spend in spent_budget (testing_committed is returned separately)
    testing_committed = sum(r["initial_allocation_inr"] for r in recs)
    actual_spent_row = conn.execute(
        "SELECT COALESCE(SUM(actual_spend_inr), 0) AS total FROM performance_logs WHERE campaign_id = ?",
        (campaign_id,),
    ).fetchone()
    actual_spent = float((actual_spent_row["total"] if isinstance(actual_spent_row, dict) else actual_spent_row[0]) or 0.0)
    conn.execute("UPDATE campaigns SET spent_budget = ? WHERE id = ?", (actual_spent, campaign_id))
    conn.commit()
    conn.close()

    log_activity(
        campaign_id,
        "agent_pipeline",
        f"Executed Trend Scout, Influencer Intel (ML), and Campaign Auditor; allocated ₹{int(testing_committed):,} to Tranche 1 testing.",
        _now_iso(),
    )

    return {
        "campaign_id": campaign_id,
        "agents": [trend_out, intel_out, audit_out],
        "recommendations_count": len(recs),
        "testing_committed_inr": testing_committed,
    }


def compute_reallocation_proposal(campaign_id: int) -> Dict[str, Any]:
    conn = get_connection()
    camp = row_to_dict(conn.execute("SELECT * FROM campaigns WHERE id = ?", (campaign_id,)).fetchone())
    recs = [
        row_to_dict(r)
        for r in conn.execute(
            """
            SELECT cr.*, c.handle_anon, c.display_name, c.photo_url, c.simulated_cost_inr, c.avg_views, c.historical_reliability
            FROM creator_recommendations cr
            JOIN creators c ON cr.creator_id = c.id
            WHERE cr.campaign_id = ?
            """,
            (campaign_id,),
        ).fetchall()
    ]
    logs = [
        row_to_dict(l)
        for l in conn.execute("SELECT * FROM performance_logs WHERE campaign_id = ?", (campaign_id,)).fetchall()
    ]

    if not logs:
        conn.close()
        raise ValueError("Log at least one actual test-post result before generating an adaptive reallocation.")

    logs_by_creator: Dict[str, List[Dict[str, Any]]] = {}
    for l in logs:
        logs_by_creator.setdefault(l["creator_id"], []).append(l)

    reserved_pool = camp["total_budget"] * (camp["reserved_tranche_pct"] / 100.0)

    candidates: List[Dict[str, Any]] = []
    for r in recs:
        if r["risk_level"] == "high":
            continue
        cid = r["creator_id"]
        c_logs = logs_by_creator.get(cid, [])
        base_score = r["decision_score"]

        if c_logs:
            latest = c_logs[-1]
            actual_v = latest["actual_views"]
            pred_c = max(1, latest["predicted_central"])
            perf_ratio = actual_v / pred_c
            error_pct = latest["prediction_error_pct"]

            # Conservative Bayesian-style shrinkage: don't overreact to 1 post, weight reliability & uncertainty
            evidence_weight = 0.38 if r["uncertainty_pct"] < 28 else 0.25
            adjusted_score = base_score * (1.0 - evidence_weight) + (base_score * min(1.35, max(0.55, perf_ratio))) * evidence_weight

            prior_conf = round(float(r["model_confidence"]) * 100.0, 1)
            if abs(error_pct) <= 15.0:
                updated_conf = min(96.0, round(prior_conf + 9.5, 1))
            elif perf_ratio >= 1.10:
                updated_conf = min(95.0, round(prior_conf + 7.0, 1))
            else:
                updated_conf = max(30.0, round(prior_conf - 6.0, 1))

            if perf_ratio >= 1.10:
                status_tag = "Promising Outperformer (Evidence-Backed)"
                explanation = (
                    f"Test post achieved {actual_v:,} views vs {pred_c:,} predicted (+{round((perf_ratio-1)*100,1)}%). "
                    f"Confidence-weighted score rose {base_score:.1f} → {adjusted_score:.1f}. Recommended for Tranche 2 scale-up (not guaranteed; monitor 2nd post)."
                )
            elif perf_ratio >= 0.85:
                status_tag = "On-Target Performer"
                explanation = (
                    f"Test post delivered {actual_v:,} views (within {abs(error_pct):.1f}% of ML central estimate). "
                    f"Maintains steady allocation in reserved tranche."
                )
            else:
                status_tag = "Underperformed Estimate — Reduced"
                explanation = (
                    f"Test post delivered {actual_v:,} views vs {pred_c:,} predicted ({error_pct:+.1f}%). "
                    f"Score adjusted down {base_score:.1f} → {adjusted_score:.1f}; capital shifted to higher-performing peers."
                )
        else:
            adjusted_score = base_score * 0.92  # slight discount for untested creators when proven ones exist
            prior_conf = round(float(r["model_confidence"]) * 100.0, 1)
            updated_conf = max(30.0, round(prior_conf - 3.0, 1))
            status_tag = "Untested Reserve Candidate"
            explanation = "No test-post data yet; held as secondary reserve option behind evidence-verified creators."

        candidates.append({
            "creator_id": cid,
            "handle_anon": r["handle_anon"],
            "display_name": r["display_name"],
            "photo_url": r["photo_url"],
            "simulated_cost_inr": r["simulated_cost_inr"],
            "previous_score": base_score,
            "adjusted_score": round(adjusted_score, 1),
            "prior_confidence": prior_conf,
            "updated_confidence": updated_conf,
            "prior_reserved_inr": float(r.get("reserved_allocation_inr") or 0.0),
            "status_tag": status_tag,
            "explanation": explanation,
            "has_test_data": len(c_logs) > 0,
        })

    # Weight reserved budget across top 4-5 candidates proportional to adjusted_score^2
    candidates.sort(key=lambda x: x["adjusted_score"], reverse=True)
    top_k = candidates[:5]
    weight_sum = sum((c["adjusted_score"] ** 2) for c in top_k) or 1.0

    proposed_allocations = []
    for c in top_k:
        share = (c["adjusted_score"] ** 2) / weight_sum
        alloc_inr = round(reserved_pool * share, -2)  # round to nearest ₹100
        prior_res = c["prior_reserved_inr"]
        if prior_res > 0:
            if alloc_inr > prior_res * 1.03:
                direction = "increased"
            elif alloc_inr < prior_res * 0.97:
                direction = "decreased"
            else:
                direction = "unchanged"
        elif c["adjusted_score"] > c["previous_score"] + 0.5:
            direction = "increased"
        elif c["adjusted_score"] < c["previous_score"] - 0.5:
            direction = "decreased"
        else:
            direction = "unchanged"

        proposed_allocations.append({
            **c,
            "recommended_reserved_inr": alloc_inr,
            "share_pct": round(share * 100.0, 1),
            "allocation_direction": direction,
        })

    summary_reason = (
        f"Evaluated {len(logs)} actual test-post log(s) against ML predictions. "
        f"Reweighted ₹{int(reserved_pool):,} reserved tranche toward creators showing verified post-test traction "
        f"while capping single-post overconfidence via uncertainty shrinkage."
    )

    # Supersede any old pending proposal
    conn.execute("UPDATE reallocation_proposals SET status = 'superseded' WHERE campaign_id = ? AND status = 'pending'", (campaign_id,))
    cur = conn.execute(
        "INSERT INTO reallocation_proposals (campaign_id, status, summary_reason, proposed_allocations, created_at) VALUES (?, 'pending', ?, ?, ?)",
        (campaign_id, summary_reason, json.dumps(proposed_allocations), _now_iso()),
    )
    proposal_id = cur.lastrowid
    conn.commit()
    conn.close()

    log_activity(campaign_id, "reallocation_proposed", summary_reason, _now_iso())

    return {
        "id": proposal_id,
        "campaign_id": campaign_id,
        "status": "pending",
        "summary_reason": summary_reason,
        "proposed_allocations": proposed_allocations,
    }
