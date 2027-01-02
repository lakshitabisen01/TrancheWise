import os
import tempfile
import unittest
from pathlib import Path
from unittest.mock import patch

from fastapi import HTTPException

import database
from agents import run_campaign_auditor, run_central_decision_engine
from auth import login_admin, logout_admin, setup_first_admin, verify_admin_session
from ml_model import ml_engine
from youtube_service import get_client_ip


class TestYouTubeAndPlannerGuards(unittest.TestCase):
    def test_unknown_price_creator_never_treated_as_free(self) -> None:
        campaign = {
            "id": 1,
            "name": "Test Launch",
            "category": "Skincare & Beauty",
            "target_audience": "College Students",
            "total_budget": 1000000.0,
            "initial_tranche_pct": 30.0,
            "reserved_tranche_pct": 70.0,
            "platforms": '["YouTube"]',
        }
        creators = [
            {
                "id": "YT-UNKNOWN-PRICE",
                "handle_anon": "@unknownprice",
                "display_name": "Unknown Price Creator",
                "category": "Skincare & Beauty",
                "platform": "YouTube",
                "followers": 150000,
                "avg_engagement_rate": 5.0,
                "avg_views": 60000,
                "historical_ctr": 2.4,
                "historical_roi": 0.0,
                "audience_demographics": '{"age_18_24": 65, "student_pct": 60}',
                "simulated_cost_inr": 0.0,
                "historical_reliability": 0.85,
                "brand_safety_score": 0.90,
                "engagement_volatility": 0.15,
                "is_flagged_anomaly": 0,
            }
        ]
        trend_out = {"creator_trends": {"YT-UNKNOWN-PRICE": {"trend_relevance": 0.85, "matched_topic": "SPF"}}}
        intel_out = {
            "predictions": {
                "YT-UNKNOWN-PRICE": {
                    "pred_low": 45000,
                    "pred_central": 60000,
                    "pred_high": 78000,
                    "uncertainty_pct": 24.0,
                    "model_confidence": 0.80,
                }
            }
        }
        audit_out = {
            "audits": {
                "YT-UNKNOWN-PRICE": {
                    "brand_suitability": 0.90,
                    "risk_level": "low",
                    "risk_score": 0.0,
                    "risk_flags": [],
                }
            }
        }

        recs = run_central_decision_engine(campaign, creators, trend_out, intel_out, audit_out)
        self.assertEqual(len(recs), 1)
        rec = recs[0]
        self.assertNotEqual(rec["allocation_tier"], "testing")
        self.assertFalse(rec["recommended"])
        self.assertEqual(rec["initial_allocation_inr"], 0.0)
        self.assertIn("not treated as free", rec["reasoning"].lower())

    def test_missing_ctr_reduces_confidence_and_flags_auditor(self) -> None:
        ml_engine.ensure_loaded()
        base_creator = {
            "id": "YT-MISSING-CTR",
            "display_name": "Test Creator",
            "handle_anon": "@testcreator",
            "followers": 100000,
            "avg_engagement_rate": 4.5,
            "avg_views": 50000,
            "historical_ctr": 2.4,
            "historical_reliability": 0.85,
            "engagement_volatility": 0.20,
            "brand_safety_score": 0.90,
            "is_flagged_anomaly": 0,
            "platform": "YouTube",
            "category": "Skincare & Beauty",
        }
        _, _, _, unc_with_ctr, conf_with_ctr = ml_engine.predict_creator(base_creator, 0.8)

        missing_ctr_creator = {**base_creator, "historical_ctr": 0.0}
        _, _, _, unc_no_ctr, conf_no_ctr = ml_engine.predict_creator(missing_ctr_creator, 0.8)

        self.assertLess(conf_no_ctr, conf_with_ctr)
        self.assertGreater(unc_no_ctr, unc_with_ctr)

        with tempfile.TemporaryDirectory() as tmpdir:
            tmp_db = Path(tmpdir) / "test.db"
            with patch.object(database, "DB_PATH", tmp_db), patch.object(database, "is_postgres", return_value=False):
                database.init_db()
                audit = run_campaign_auditor(
                    {"id": 1},
                    [missing_ctr_creator],
                    {"predictions": {"YT-MISSING-CTR": {"uncertainty_pct": unc_no_ctr, "model_confidence": conf_no_ctr}}},
                )
        entry = audit["audits"]["YT-MISSING-CTR"]
        self.assertIsNone(entry["historical_ctr"])
        flags = entry["risk_flags"]
        self.assertTrue(any("less reliable" in f.lower() for f in flags))

    def test_session_auth_replaces_admin_token(self) -> None:
        class DummyReq:
            def __init__(self, headers: dict):
                self.headers = headers

        with tempfile.TemporaryDirectory() as tmpdir:
            tmp_db = Path(tmpdir) / "auth_test.db"
            with patch.object(database, "DB_PATH", tmp_db), patch.object(database, "is_postgres", return_value=False):
                database.init_db()
                with self.assertRaises(HTTPException) as ctx_missing:
                    verify_admin_session(DummyReq({}))
                self.assertEqual(ctx_missing.exception.status_code, 401)

                setup_res = setup_first_admin("manager", "StrongPass123!")
                token = setup_res["token"]

                user = verify_admin_session(DummyReq({"authorization": f"Bearer {token}"}))
                self.assertEqual(user["username"], "manager")

                with self.assertRaises(HTTPException) as ctx_wrong:
                    verify_admin_session(DummyReq({"authorization": "Bearer invalid-token"}))
                self.assertEqual(ctx_wrong.exception.status_code, 401)

                logout_admin(DummyReq({"authorization": f"Bearer {token}"}))
                with self.assertRaises(HTTPException) as ctx_logged_out:
                    verify_admin_session(DummyReq({"authorization": f"Bearer {token}"}))
                self.assertEqual(ctx_logged_out.exception.status_code, 401)

                login_res = login_admin("manager", "StrongPass123!")
                self.assertTrue(login_res["token"])

    def test_proxy_ip_extraction(self) -> None:
        class DummyClient:
            host = "10.0.0.5"

        class DummyRequest:
            # Leftmost can be spoofed; rightmost is appended by Render's reverse proxy
            headers = {"x-forwarded-for": "198.51.100.99, 203.0.113.42"}
            client = DummyClient()

        self.assertEqual(get_client_ip(DummyRequest()), "203.0.113.42")

    def test_performance_to_reallocation_workflow(self) -> None:
        from main import LogPerformanceRequest, approve_reallocation, get_campaign_dashboard, log_performance

        with tempfile.TemporaryDirectory() as tmpdir:
            tmp_db = Path(tmpdir) / "workflow.db"
            with patch.object(database, "DB_PATH", tmp_db), patch.object(database, "is_postgres", return_value=False):
                database.init_db()
                conn = database.get_connection()
                conn.execute(
                    """
                    INSERT INTO campaigns (
                        name, brand, objective, target_audience, category, target_location,
                        total_budget, duration_days, platforms, initial_tranche_pct,
                        reserved_tranche_pct, spent_budget, status, is_sample, created_at
                    ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
                    """,
                    ("Test Launch", "BrandX", "Awareness", "Students", "Skincare & Beauty", "Mumbai", 1000000.0, 30, '["Instagram"]', 30.0, 70.0, 0.0, "active", 0, "2027-01-01T00:00:00Z"),
                )
                for cid, name, tier, init_amt in [
                    ("MAN-IG-t1", "TrancheOne Creator", "testing", 50000.0),
                    ("MAN-IG-res", "Reserved Creator", "reserved", 0.0),
                ]:
                    conn.execute(
                        """
                        INSERT INTO creators (
                            id, handle_anon, display_name, photo_url, category, platform,
                            followers, avg_engagement_rate, avg_views, historical_ctr, historical_roi,
                            audience_demographics, location_focus, simulated_cost_inr,
                            historical_reliability, brand_safety_score, engagement_volatility, is_flagged_anomaly, source
                        ) VALUES (?, ?, ?, '', 'Skincare & Beauty', 'Instagram', 100000, 5.0, 40000, 2.2, 2.5, '{"age_18_24":60,"student_pct":55}', 'Mumbai', ?, 0.85, 0.9, 0.2, 0, 'manual')
                        """,
                        (cid, f"@{cid}", name, 50000.0),
                    )
                    conn.execute(
                        """
                        INSERT INTO creator_recommendations (
                            campaign_id, creator_id, predicted_views, pred_low, pred_central, pred_high,
                            uncertainty_pct, model_confidence, trend_relevance, brand_suitability,
                            audience_relevance, risk_level, risk_flags, decision_score, recommended,
                            allocation_tier, initial_allocation_inr, reserved_allocation_inr, reasoning, created_at
                        ) VALUES (1, ?, 42000, 34000, 42000, 52000, 21.0, 0.82, 0.85, 0.9, 0.85, 'low', '[]', 78.0, 1, ?, ?, 0.0, 'Test', '2027-01-01T00:00:00Z')
                        """,
                        (cid, tier, init_amt),
                    )
                conn.commit()
                conn.close()

                # Reserved creator cannot be logged
                with self.assertRaises(HTTPException) as ctx_inelig:
                    log_performance(1, LogPerformanceRequest(
                        creator_id="MAN-IG-res", actual_views=45000, actual_engagement_rate=5.0,
                        actual_conversions=10, actual_spend_inr=0, notes=""
                    ))
                self.assertEqual(ctx_inelig.exception.status_code, 400)

                # Log Tranche 1 creator -> auto-generates pending proposal
                res = log_performance(1, LogPerformanceRequest(
                    creator_id="MAN-IG-t1", actual_views=58000, actual_engagement_rate=6.1,
                    actual_conversions=35, actual_spend_inr=50000, notes="Strong reel"
                ))
                self.assertEqual(res["status"], "logged")
                self.assertIn("proposal_id", res)

                # Duplicate blocked unless replace_existing=True
                with self.assertRaises(HTTPException) as ctx_dup:
                    log_performance(1, LogPerformanceRequest(
                        creator_id="MAN-IG-t1", actual_views=59000, actual_engagement_rate=6.2,
                        actual_conversions=36, actual_spend_inr=50000, notes="Dup"
                    ))
                self.assertEqual(ctx_dup.exception.status_code, 409)

                upd = log_performance(1, LogPerformanceRequest(
                    creator_id="MAN-IG-t1", actual_views=60000, actual_engagement_rate=6.3,
                    actual_conversions=40, actual_spend_inr=50000, notes="Updated", replace_existing=True
                ))
                self.assertEqual(upd["status"], "updated")

                dash = get_campaign_dashboard(1)
                self.assertEqual(len(dash["performance_logs"]), 1)
                latest_prop = dash["reallocation_proposals"][0]
                self.assertEqual(latest_prop["status"], "pending")
                item = latest_prop["proposed_allocations"][0]
                self.assertIn("prior_confidence", item)
                self.assertIn("updated_confidence", item)
                self.assertIn(item["allocation_direction"], ("increased", "decreased", "unchanged"))

                appr = approve_reallocation(1, latest_prop["id"])
                self.assertEqual(appr["status"], "approved")
                self.assertGreater(appr["reserved_committed_inr"], 0)


if __name__ == "__main__":
    unittest.main()
