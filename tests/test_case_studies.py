"""Executable CS1–CS4 case-study acceptance suite (PRD Section 8.5)."""

from __future__ import annotations

import json
import unittest

from src.core.config import FIXTURES_DIR
from src.core.schemas import Asset, Finding
from src.policy.ranker import evaluate_policy


class CaseStudyAcceptanceTests(unittest.TestCase):
    @classmethod
    def setUpClass(cls) -> None:
        payload = json.loads((FIXTURES_DIR / "demo_seed.json").read_text(encoding="utf-8"))
        cls.assets = {a["id"]: Asset.model_validate(a) for a in payload["assets"]}
        cls.findings = {f["finding_id"]: Finding.model_validate(f) for f in payload["findings"]}

    def _eval(self, finding_id: str):
        f = self.findings[finding_id]
        return evaluate_policy(
            product_scope_match=f.product_scope_match,
            scope_reason=f.scope_reason,
            raw_signals=f.raw_signals,
            ml_prob_kev_horizon=f.ml_prediction.prob_kev_horizon,
            attribution_status=f.attribution_status,
            exposure_window_days=f.exposure_window_days,
            asset=self.assets.get(f.asset_id),
        )

    def test_cs1_sharepoint_toolshell(self) -> None:
        cs1a = self.findings["fnd_cs1_53770"]
        cs1b = self.findings["fnd_cs1_53771"]
        self.assertEqual(self._eval("fnd_cs1_53770").tier, "P0_EMERGENCY")
        self.assertEqual(self._eval("fnd_cs1_saas").tier, "OUT_OF_SCOPE")
        self.assertIn(
            "LOWER_CVSS_ACTIVE_EXPLOIT",
            [c.code for c in cs1b.signal_conflicts],
        )
        self.assertTrue(cs1a.residual_risk_flag)
        labels = " ".join(i.label.lower() for i in cs1a.checklist)
        self.assertIn("machine key", labels)
        self.assertIn("web shell", labels)

    def test_cs2_solarwinds_whd_attribution_uncertainty(self) -> None:
        cs2 = self.findings["fnd_cs2_whd_40551"]
        self.assertEqual(cs2.attribution_status, "PRODUCT_EXPLOITED_CVE_UNCERTAIN")
        self.assertIn("ATTRIBUTION_AMBIGUOUS", [c.code for c in cs2.signal_conflicts])
        labels = " ".join(i.label.lower() for i in cs2.checklist)
        self.assertIn("candidate", labels)
        self.assertIn("lateral", labels)
        self.assertTrue(cs2.related_cves)

    def test_cs3_zimbra_passive_view_and_separate_dates(self) -> None:
        cs3 = self.findings["fnd_cs3_zimbra"]
        ts = cs3.raw_signals.timestamps
        self.assertIsNotNone(ts.first_known_exploitation_date)
        self.assertNotEqual(ts.first_known_exploitation_date, ts.advisory_date)
        self.assertEqual(cs3.raw_signals.interaction_subtype, "passive_view")
        self.assertIn(
            "UNCONFIRMED_IMPACT_VIEW_TRIGGERED",
            [c.code for c in cs3.signal_conflicts],
        )
        self.assertGreaterEqual(cs3.exposure_window_days, 30)
        self.assertTrue(any("session" in i.label.lower() for i in cs3.checklist))

    def test_cs4_adobe_commerce_hotfix_verification(self) -> None:
        cs4 = self.findings["fnd_cs4_adobe"]
        self.assertEqual(self._eval("fnd_cs4_adobe").tier, "P0_EMERGENCY")
        self.assertIsNotNone(cs4.raw_signals.vendor_priority_raw)
        self.assertTrue(cs4.residual_risk_flag)
        self.assertFalse(cs4.patch_verified)
        self.assertTrue(any(i.required and "hotfix" in i.label.lower() for i in cs4.checklist))


if __name__ == "__main__":
    unittest.main()
