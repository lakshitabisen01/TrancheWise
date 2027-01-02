import json
import re
from datetime import datetime, timezone
from typing import Any, Dict, List, Optional

from agents import execute_full_agent_pipeline
from database import get_connection, log_activity, row_to_dict


def parse_natural_language_campaign(prompt: str) -> Dict[str, Any]:
    text = prompt.strip()
    lower = text.lower()

    # Extract budget (supports lakh, lac, crore, k, raw numbers)
    budget = 1000000.0
    lakh_match = re.search(r"(\d+(?:\.\d+)?)\s*(?:lakh|lakhs|lac|lacs|l)\b", lower)
    crore_match = re.search(r"(\d+(?:\.\d+)?)\s*(?:crore|crores|cr)\b", lower)
    k_match = re.search(r"(\d+(?:\.\d+)?)\s*k\b", lower)
    num_match = re.search(r"(?:₹|rs\.?|inr)?\s*(\d[\d,]{3,})", lower)

    if crore_match:
        budget = float(crore_match.group(1)) * 10_000_000
    elif lakh_match:
        budget = float(lakh_match.group(1)) * 100_000
    elif k_match:
        budget = float(k_match.group(1)) * 1_000
    elif num_match:
        budget = float(num_match.group(1).replace(",", ""))

    # Extract category & product
    category = "Skincare & Beauty"
    brand = "SunShield Labs"
    if any(k in lower for k in ["sunscreen", "spf", "uv", "skincare", "serum", "moisturizer"]):
        category = "Skincare & Beauty"
        product_word = "Sunscreen" if "sunscreen" in lower else "Skincare"
        name = f"{product_word} Campus Launch"
        brand = "DermaLite / Brand"
    elif any(k in lower for k in ["tech", "gadget", "laptop", "app", "saas", "ai"]):
        category = "Tech & Gadgets"
        name = "Tech Product Launch"
        brand = "TechNova"
    elif any(k in lower for k in ["fitness", "protein", "gym", "sports"]):
        category = "Fitness & Outdoor"
        name = "Active Wellness Launch"
        brand = "PulseFit"
    else:
        category = "College & Youth Lifestyle"
        name = "Youth Brand Launch"
        brand = "TrancheBrand"

    # Extract target audience
    if any(k in lower for k in ["college", "student", "university", "campus"]):
        target_audience = "College Students (18–24)"
    elif any(k in lower for k in ["working", "professional", "office"]):
        target_audience = "Young Professionals (24–34)"
    else:
        target_audience = "Gen-Z & Young Adults (18–26)"

    # Extract location
    location = "Pan-India Metro & Tier-1 Campuses"
    for city in ["mumbai", "delhi", "bengaluru", "bangalore", "pune", "hyderabad", "chennai", "kolkata"]:
        if city in lower:
            location = city.title()
            break

    # Extract duration
    duration_days = 30
    dur_match = re.search(r"(\d+)\s*(?:day|days|week|weeks|month|months)", lower)
    if dur_match:
        val = int(dur_match.group(1))
        unit = dur_match.group(0)
        if "week" in unit:
            duration_days = val * 7
        elif "month" in unit:
            duration_days = val * 30
        else:
            duration_days = val

    # Extract objective
    if any(k in lower for k in ["conversion", "sales", "roas", "purchase"]):
        objective = "Conversions & Trial Purchases"
    elif any(k in lower for k in ["awareness", "reach", "launch"]):
        objective = "Product Launch Awareness & Trial"
    else:
        objective = "Product Launch Awareness & Trial"

    platforms = ["Instagram", "YouTube"]
    if "instagram" in lower and "youtube" not in lower:
        platforms = ["Instagram"]
    elif "youtube" in lower and "instagram" not in lower:
        platforms = ["YouTube"]

    return {
        "name": name,
        "brand": brand,
        "objective": objective,
        "target_audience": target_audience,
        "category": category,
        "target_location": location,
        "total_budget": budget,
        "duration_days": duration_days,
        "platforms": platforms,
        "raw_prompt": prompt,
    }


def _find_creator_in_text(text: str, recs: List[Dict[str, Any]]) -> List[Dict[str, Any]]:
    lower = text.lower()
    matched = []
    for r in recs:
        cid = r["creator_id"].lower()
        name = r["display_name"].lower()
        handle = r["handle_anon"].lower()
        num_id = cid.replace("cr-", "")
        if cid in lower or f"#{num_id}" in lower or f"creator {num_id}" in lower or name.split()[0] in lower or name in lower:
            matched.append(r)
        elif any(tok in lower for tok in handle.replace("(", "").replace(")", "").split() if len(tok) > 4 and tok not in ["creator"]):
            matched.append(r)
    return matched


def handle_copilot_query(campaign_id: Optional[int], message: str) -> Dict[str, Any]:
    msg = message.strip()
    lower = msg.lower()

    conn = get_connection()
    if campaign_id is None:
        camp_row = conn.execute("SELECT * FROM campaigns ORDER BY id DESC LIMIT 1").fetchone()
    else:
        camp_row = conn.execute("SELECT * FROM campaigns WHERE id = ?", (campaign_id,)).fetchone()

    if not camp_row:
        conn.close()
        return {
            "reply": "No active campaign found yet. Create a campaign first (for example, the ₹10 lakh Sunscreen launch), and I can analyze creators, adjust tranches, and run simulations.",
            "action_taken": None,
            "state_changed": False,
        }

    camp = row_to_dict(camp_row)
    cid = camp["id"]

    recs = [
        row_to_dict(r)
        for r in conn.execute(
            """
            SELECT cr.*, c.handle_anon, c.display_name, c.category, c.platform, c.simulated_cost_inr, c.avg_views, c.historical_reliability
            FROM creator_recommendations cr
            JOIN creators c ON cr.creator_id = c.id
            WHERE cr.campaign_id = ?
            ORDER BY cr.decision_score DESC
            """,
            (cid,),
        ).fetchall()
    ]

    # 1. Change initial testing allocation percentage (e.g. "Increase the initial testing allocation to 40%")
    pct_match = re.search(r"(\d+(?:\.\d+)?)\s*%", lower)
    if pct_match and any(k in lower for k in ["testing", "initial", "allocation", "tranche", "increase", "decrease", "set"]):
        new_pct = float(pct_match.group(1))
        if 10.0 <= new_pct <= 80.0:
            new_res = round(100.0 - new_pct, 1)
            conn.execute(
                "UPDATE campaigns SET initial_tranche_pct = ?, reserved_tranche_pct = ? WHERE id = ?",
                (new_pct, new_res, cid),
            )
            conn.commit()
            conn.close()
            result = execute_full_agent_pipeline(cid)
            init_inr = camp["total_budget"] * (new_pct / 100.0)
            res_inr = camp["total_budget"] * (new_res / 100.0)
            return {
                "reply": (
                    f"Updated **{camp['name']}** tranche split to **{new_pct:.0f}% Initial Testing (₹{int(init_inr):,})** "
                    f"and **{new_res:.0f}% Reserved (₹{int(res_inr):,})**. "
                    f"Re-ran the Central Decision Engine: ₹{int(result['testing_committed_inr']):,} is now committed to Tranche 1 testing creators."
                ),
                "action_taken": "updated_tranche_split",
                "state_changed": True,
                "campaign_id": cid,
            }

    # 1b. Remove / exclude a creator ("Remove <creator>", "Drop <creator>", "Exclude <creator>")
    if any(k in lower for k in ["remove ", "exclude ", "drop "]) and not any(k in lower for k in ["sample", "budget"]):
        matched = _find_creator_in_text(msg, recs)
        if matched:
            target = matched[0]
            conn.execute(
                "UPDATE creator_recommendations SET allocation_tier = 'rejected', initial_allocation_inr = 0.0, recommended = 0 WHERE campaign_id = ? AND creator_id = ?",
                (cid, target["creator_id"]),
            )
            # Re-allocate freed Tranche 1 budget to next eligible reserved creator if any
            initial_budget = camp["total_budget"] * (camp["initial_tranche_pct"] / 100.0)
            updated_recs = [
                row_to_dict(r)
                for r in conn.execute(
                    """
                    SELECT cr.*, c.handle_anon, c.display_name, c.simulated_cost_inr
                    FROM creator_recommendations cr
                    JOIN creators c ON cr.creator_id = c.id
                    WHERE cr.campaign_id = ?
                    ORDER BY cr.decision_score DESC
                    """,
                    (cid,),
                ).fetchall()
            ]
            testing_used = sum(float(r["initial_allocation_inr"]) for r in updated_recs if r["allocation_tier"] == "testing")
            rem_testing = max(0.0, initial_budget - testing_used)
            promoted = []
            for r in updated_recs:
                cost = float(r["simulated_cost_inr"] or 0)
                if r["allocation_tier"] == "reserved" and r["risk_level"] != "high" and r["decision_score"] >= 55.0 and cost > 0 and rem_testing >= cost:
                    conn.execute(
                        "UPDATE creator_recommendations SET allocation_tier = 'testing', initial_allocation_inr = ?, recommended = 1 WHERE campaign_id = ? AND creator_id = ?",
                        (cost, cid, r["creator_id"]),
                    )
                    rem_testing -= cost
                    promoted.append(r["display_name"])
            conn.commit()
            conn.close()
            log_activity(
                cid,
                "copilot_removed_creator",
                f"Co-Pilot removed {target['display_name']} ({target['creator_id']}) from the plan and updated Tranche 1.",
                datetime.now(timezone.utc).isoformat(),
            )
            promo_note = f" Promoted {', '.join(promoted)} into Tranche 1." if promoted else ""
            return {
                "reply": f"Removed **{target['display_name']}** from the campaign plan and updated Tranche 1.{promo_note}",
                "action_taken": "removed_creator",
                "state_changed": True,
                "campaign_id": cid,
            }

    # 2. Budget simulation / update ("What happens if I reduce my budget to ₹6 lakh?")
    if any(k in lower for k in ["budget", "reduce", "increase", "what happens if"]):
        parsed = parse_natural_language_campaign(msg)
        # Only trigger if user explicitly mentioned a number
        if re.search(r"\d", lower):
            new_budget = parsed["total_budget"]
            new_init = new_budget * (camp["initial_tranche_pct"] / 100.0)
            new_res = new_budget * (camp["reserved_tranche_pct"] / 100.0)

            # Check if user wants simulation vs direct apply
            apply_now = any(k in lower for k in ["apply", "set budget", "change budget", "update budget", "cut budget", "reduce budget", "cut the budget", "reduce my budget"])
            # Simulate which creators fit in new_init
            affordable = []
            rem = new_init
            for r in recs:
                if r["simulated_cost_inr"] > 0 and r["risk_level"] != "high" and r["decision_score"] >= 55.0 and rem >= r["simulated_cost_inr"]:
                    affordable.append(r["handle_anon"])
                    rem -= r["simulated_cost_inr"]

            if apply_now:
                conn.execute("UPDATE campaigns SET total_budget = ? WHERE id = ?", (new_budget, cid))
                conn.commit()
                conn.close()
                execute_full_agent_pipeline(cid)
                return {
                    "reply": (
                        f"Applied new budget **₹{int(new_budget):,}** to **{camp['name']}**. "
                        f"Initial testing ({camp['initial_tranche_pct']:.0f}%) is now **₹{int(new_init):,}** and Reserved is **₹{int(new_res):,}**. "
                        f"Tranche 1 now funds {len(affordable)} creators: {', '.join(affordable) if affordable else 'None within single-creator cost'}."
                    ),
                    "action_taken": "updated_budget",
                    "state_changed": True,
                    "campaign_id": cid,
                }
            else:
                conn.close()
                current_testing = [r["handle_anon"] for r in recs if r["allocation_tier"] == "testing"]
                return {
                    "reply": (
                        f"**Budget Scenario Simulation (₹{int(new_budget):,}):**\n"
                        f"- Initial Testing ({camp['initial_tranche_pct']:.0f}%): **₹{int(new_init):,}** (currently ₹{int(camp['total_budget']*camp['initial_tranche_pct']/100):,})\n"
                        f"- Reserved Tranche ({camp['reserved_tranche_pct']:.0f}%): **₹{int(new_res):,}**\n"
                        f"- Creators funded in Tranche 1: **{len(affordable)}** (down from {len(current_testing)}): "
                        f"{', '.join(affordable) if affordable else 'Budget too low for full creator fees'}.\n"
                        f"Say *\"Apply budget ₹{int(new_budget):,}\"* if you want me to commit this change."
                    ),
                    "action_taken": "simulated_budget",
                    "state_changed": False,
                }

    # 3. Compare two creators
    if "compare" in lower:
        matched = _find_creator_in_text(msg, recs)
        if len(matched) < 2 and len(recs) >= 2:
            matched = recs[:2]
        if len(matched) >= 2:
            a, b = matched[0], matched[1]
            conn.close()
            return {
                "reply": (
                    f"**Comparison: {a['handle_anon']} vs {b['handle_anon']}**\n"
                    f"- **Decision Score:** {a['decision_score']}/100 vs {b['decision_score']}/100\n"
                    f"- **ML Predicted Views (Low–Central–High):** {a['pred_low']:,}–**{a['pred_central']:,}**–{a['pred_high']:,} vs {b['pred_low']:,}–**{b['pred_central']:,}**–{b['pred_high']:,}\n"
                    f"- **Uncertainty & Risk:** ±{a['uncertainty_pct']}% ({a['risk_level']}) vs ±{b['uncertainty_pct']}% ({b['risk_level']})\n"
                    f"- **Simulated Cost:** ₹{int(a['simulated_cost_inr']):,} vs ₹{int(b['simulated_cost_inr']):,}\n"
                    f"- **Verdict:** {a['handle_anon']} is in **{a['allocation_tier'].upper()}**; {b['handle_anon']} is in **{b['allocation_tier'].upper()}**."
                ),
                "action_taken": "compared_creators",
                "state_changed": False,
            }

    # 4. Show lower-risk creators
    if "low" in lower and "risk" in lower:
        low_risk = [r for r in recs if r["risk_level"] == "low" and r["recommended"] == 1]
        conn.close()
        if not low_risk:
            return {"reply": "No low-risk recommended creators found for this campaign.", "action_taken": "filtered_low_risk", "state_changed": False}
        lines = [
            f"- **{r['handle_anon']}** ({r['display_name']}): Score {r['decision_score']}/100, Uncertainty ±{r['uncertainty_pct']}%, Cost ₹{int(r['simulated_cost_inr']):,} (simulated)"
            for r in low_risk[:5]
        ]
        return {
            "reply": "**Lowest-Risk Recommended Creators:**\n" + "\n".join(lines),
            "action_taken": "filtered_low_risk",
            "state_changed": False,
        }

    # 5. Explain proposed reallocation
    if "reallocation" in lower or "reallocate" in lower:
        prop = conn.execute(
            "SELECT * FROM reallocation_proposals WHERE campaign_id = ? ORDER BY id DESC LIMIT 1",
            (cid,),
        ).fetchone()
        conn.close()
        if not prop:
            return {
                "reply": "No adaptive reallocation proposal has been generated yet. Log actual test-post results in **Performance Tracking**, then click **Generate Reallocation Proposal**.",
                "action_taken": None,
                "state_changed": False,
            }
        p_dict = row_to_dict(prop)
        allocs = json.loads(p_dict["proposed_allocations"])
        top_lines = [f"- **{a['handle_anon']}** ({a['status_tag']}): ₹{int(a['recommended_reserved_inr']):,} ({a['share_pct']}%)" for a in allocs[:4]]
        return {
            "reply": f"**Latest Reallocation Proposal ({p_dict['status'].upper()}):**\n{p_dict['summary_reason']}\n\n" + "\n".join(top_lines),
            "action_taken": "explained_reallocation",
            "state_changed": False,
        }

    # 6. Why recommended / Why rejected / Why not this creator
    if any(k in lower for k in ["why", "recommend", "reject", "flagged"]):
        matched = _find_creator_in_text(msg, recs)
        if not matched:
            if any(k in lower for k in ["reject", "why not", "not ", "flagged", "skip", "exclude"]):
                matched = [r for r in recs if r["allocation_tier"] == "rejected"][:2]
            else:
                matched = [r for r in recs if r["allocation_tier"] == "testing"][:2]
            if not matched:
                matched = recs[:2]
        conn.close()
        if matched:
            replies = []
            for r in matched:
                flags = json.loads(r["risk_flags"]) if isinstance(r.get("risk_flags"), str) else (r.get("risk_flags") or [])
                flags_note = f" Risk flags: {'; '.join(flags)}." if flags else ""
                replies.append(
                    f"**{r['display_name']}** ({r['handle_anon']}) [{r['allocation_tier'].upper()} | Score {r['decision_score']}/100 | "
                    f"Risk: {r['risk_level']} | Audience Fit: {int(r['audience_relevance']*100)}% | "
                    f"ML Views: {r['pred_low']:,}–{r['pred_high']:,}]: {r['reasoning']}{flags_note}"
                )
            return {
                "reply": "\n\n".join(replies),
                "action_taken": "explained_decision",
                "state_changed": False,
            }

    conn.close()
    return {
        "reply": (
            f"I'm connected to **{camp['name']}** (Budget: ₹{int(camp['total_budget']):,}, "
            f"Testing: {camp['initial_tranche_pct']:.0f}% / Reserved: {camp['reserved_tranche_pct']:.0f}%). "
            "Try asking:\n"
            "- *\"Why did you recommend Creator #101?\"*\n"
            "- *\"Why was Creator #106 rejected?\"*\n"
            "- *\"What happens if I reduce my budget to ₹6 lakh?\"*\n"
            "- *\"Increase the initial testing allocation to 40%\"*\n"
            "- *\"Show me lower-risk creators\"*\n"
            "- *\"Compare Creator #101 and Creator #102\"*"
        ),
        "action_taken": None,
        "state_changed": False,
    }
