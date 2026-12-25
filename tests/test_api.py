"""FastAPI integration tests using an isolated temporary SQLite database."""

from __future__ import annotations

import tempfile
import unittest
from pathlib import Path

from fastapi.testclient import TestClient
from sqlalchemy.orm import sessionmaker

from src.api.main import create_app
from src.api.repository import seed_from_fixture
from src.core.db import build_engine, get_db, init_db


class ApiIntegrationTests(unittest.TestCase):
    def setUp(self) -> None:
        self._tmpdir = tempfile.TemporaryDirectory()
        db_path = Path(self._tmpdir.name) / "test.db"
        self.engine = build_engine(f"sqlite:///{db_path.as_posix()}")
        init_db(self.engine)
        self.Session = sessionmaker(bind=self.engine, autoflush=False, autocommit=False, expire_on_commit=False)

        with self.Session() as db:
            seed_from_fixture(db, only_if_empty=True)

        app = create_app()

        def override_get_db():
            db = self.Session()
            try:
                yield db
            finally:
                db.close()

        app.dependency_overrides[get_db] = override_get_db
        self.client = TestClient(app)

    def tearDown(self) -> None:
        self.engine.dispose()
        self._tmpdir.cleanup()

    def test_health_and_seeded_reads(self) -> None:
        r = self.client.get("/health")
        self.assertEqual(r.status_code, 200)
        self.assertEqual(r.json()["status"], "ok")

        assets = self.client.get("/api/v1/assets")
        self.assertEqual(assets.status_code, 200)
        self.assertEqual(len(assets.json()), 12)

        findings = self.client.get("/api/v1/findings")
        self.assertEqual(findings.status_code, 200)
        self.assertEqual(len(findings.json()), 13)

        p0 = self.client.get("/api/v1/findings?tier=P0_EMERGENCY")
        self.assertEqual(p0.status_code, 200)
        self.assertGreaterEqual(len(p0.json()), 1)

        bench = self.client.get("/api/v1/experiments/latest")
        self.assertEqual(bench.status_code, 200)
        self.assertTrue(bench.json()["is_preview_mock"])

    def test_asset_crud(self) -> None:
        new_asset = {
            "id": "ast_new_demo",
            "name": "Demo API",
            "product": "Django REST",
            "version": "5.1",
            "deployment_type": "self_hosted",
            "internet_exposed": True,
            "data_sensitivity": "high",
            "is_management_plane": False,
            "criticality": 4,
            "auth_surface": "authenticated",
            "compensating_controls": ["WAF"],
            "owner": "Platform Team",
        }
        r = self.client.post("/api/v1/assets", json=new_asset)
        self.assertEqual(r.status_code, 201)

        new_asset["version"] = "5.1.4"
        upd = self.client.put("/api/v1/assets/ast_new_demo", json=new_asset)
        self.assertEqual(upd.status_code, 200)
        self.assertEqual(upd.json()["version"], "5.1.4")

    def test_remediation_guard_blocks_silent_closure_and_allows_logged_override(self) -> None:
        blocked = self.client.patch(
            "/api/v1/findings/fnd_cs1_53770/remediation",
            json={"actor": "tester", "remediation_status": "CLOSED", "reason": "patched"},
        )
        self.assertEqual(blocked.status_code, 409)

        overridden = self.client.patch(
            "/api/v1/findings/fnd_cs1_53770/remediation",
            json={
                "actor": "lead_sec",
                "remediation_status": "CLOSED",
                "override_residual_guard": True,
                "reason": "Temporary accepted risk approved in CAB-2026-12",
            },
        )
        self.assertEqual(overridden.status_code, 200)
        body = overridden.json()
        self.assertEqual(body["remediation_status"], "CLOSED")
        self.assertTrue(any(a["action"] == "RESIDUAL_GUARD_OVERRIDDEN" for a in body["audit_logs"]))

    def test_ingest_and_policy_simulate(self) -> None:
        ingest = self.client.post(
            "/api/v1/findings/ingest",
            json={
                "actor": "scanner_ci",
                "findings": [
                    {
                        "cve_id": "CVE-2026-00042",
                        "title": "Test Deserialization RCE",
                        "asset_id": self.client.get("/api/v1/assets").json()[0]["id"],
                        "exposure_window_days": 5,
                        "patch_available": True,
                        "raw_signals": {
                            "cvss_v31_score": 9.8,
                            "cvss_vector": "CVSS:3.1/AV:N/AC:L/PR:N/UI:N/S:U/C:H/I:H/A:H",
                            "cwe_id": "CWE-502",
                            "cwe_name": "Deserialization",
                            "epss_score": 0.03,
                            "epss_percentile": 0.65,
                            "epss_delta_7d": 0.01,
                            "epss_delta_30d": 0.02,
                            "kev_listed": False,
                            "poc_available": False,
                            "is_unauth_network_rce": True,
                            "interaction_subtype": "none",
                            "vendor_exploit_confirmed": False,
                            "advisory_refs": [],
                            "timestamps": {
                                "published_date": "2026-10-01",
                                "nvd_modified_date": "2026-10-02",
                                "epss_snapshot_date": "2026-10-02",
                            },
                        },
                    }
                ],
            },
        )
        self.assertEqual(ingest.status_code, 201)
        item = ingest.json()[0]
        self.assertIn("HIGH_CVSS_LOW_EPSS", [c["code"] for c in item["signal_conflicts"]])
        self.assertIn("CVE-2026-00042", item["grounded_narrative"])

        sim = self.client.post(
            "/api/v1/policy/simulate",
            json={
                "w_threat": 0.5,
                "w_cvss": 0.1,
                "w_exposure": 0.15,
                "w_data": 0.15,
                "w_interaction": 0.05,
                "w_mgmt": 0.05,
                "tau_high": 0.30,
                "tau_med": 0.10,
            },
        )
        self.assertEqual(sim.status_code, 200)
        self.assertEqual(len(sim.json()["results"]), 14)

    def test_sync_offline_ok_and_live_not_implemented(self) -> None:
        ok = self.client.post("/api/v1/sync", json={"source": "fixtures"})
        self.assertEqual(ok.status_code, 200)
        self.assertEqual(ok.json()["assets_loaded"], 12)

        pending = self.client.post("/api/v1/sync", json={"source": "nvd"})
        self.assertEqual(pending.status_code, 501)


if __name__ == "__main__":
    unittest.main()
