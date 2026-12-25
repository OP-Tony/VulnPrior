"""Unit tests for post-patch residual-risk checklist generation."""

from __future__ import annotations

import unittest

from src.core.schemas import Asset, RawSignals, SignalTimestamps
from src.policy.residual_risk import build_residual_checklist, has_uncompleted_required


class ResidualRiskTests(unittest.TestCase):
    def _asset(self, **overrides) -> Asset:
        data = dict(
            id="ast_1",
            name="SharePoint On-Prem",
            product="Microsoft SharePoint Server",
            version="2019",
            deployment_type="on_prem",
            internet_exposed=True,
            data_sensitivity="critical",
            is_management_plane=False,
            criticality=5,
            auth_surface="public",
            compensating_controls=[],
            owner="IT Security",
        )
        data.update(overrides)
        return Asset(**data)

    def _signals(self, **overrides) -> RawSignals:
        data = dict(
            cvss_v31_score=9.8,
            cvss_vector="CVSS:3.1/AV:N/AC:L/PR:N/UI:N/S:U/C:H/I:H/A:H",
            cwe_id="CWE-502",
            cwe_name="Deserialization of Untrusted Data",
            epss_score=0.92,
            epss_percentile=0.99,
            kev_listed=True,
            poc_available=True,
            is_unauth_network_rce=True,
            interaction_subtype="none",
            vendor_exploit_confirmed=True,
            timestamps=SignalTimestamps(
                published_date="2025-07-19",
                nvd_modified_date="2025-07-22",
                epss_snapshot_date="2025-07-22",
                kev_date_added="2025-07-20",
            ),
        )
        data.update(overrides)
        return RawSignals(**data)

    def test_active_rce_emits_hotfix_webshell_key_and_session_checks(self) -> None:
        flag, items = build_residual_checklist(
            finding_prefix="t1",
            product_scope_match="affected",
            raw_signals=self._signals(),
            attribution_status="CONFIRMED_CVE_EXPLOITED",
            exposure_window_days=12,
            patch_available=True,
            hotfix_version="KB5002768",
            asset=self._asset(),
        )
        self.assertTrue(flag)
        labels = " ".join(i.label.lower() for i in items)
        self.assertIn("hotfix", labels)
        self.assertIn("web shell", labels)
        self.assertIn("machine key", labels)
        self.assertIn("sessions", labels)
        self.assertEqual(len(has_uncompleted_required(items)), len([i for i in items if i.required]))

    def test_uncertain_attribution_requires_candidate_cves_and_lateral_audit(self) -> None:
        flag, items = build_residual_checklist(
            finding_prefix="t2",
            product_scope_match="affected",
            raw_signals=self._signals(cwe_id="CWE-287", is_unauth_network_rce=False),
            attribution_status="PRODUCT_EXPLOITED_CVE_UNCERTAIN",
            exposure_window_days=14,
            patch_available=True,
            hotfix_version="12.8.8",
            asset=self._asset(),
        )
        self.assertTrue(flag)
        labels = " ".join(i.label.lower() for i in items)
        self.assertIn("candidate cves", labels)
        self.assertIn("lateral-movement", labels)

    def test_unaffected_scope_has_no_blocking_residual_risk(self) -> None:
        flag, items = build_residual_checklist(
            finding_prefix="t3",
            product_scope_match="unaffected",
            raw_signals=self._signals(),
            attribution_status="CONFIRMED_CVE_EXPLOITED",
            exposure_window_days=10,
            patch_available=False,
            hotfix_version=None,
            asset=self._asset(deployment_type="saas_managed"),
        )
        self.assertFalse(flag)
        self.assertEqual(has_uncompleted_required(items), [])


if __name__ == "__main__":
    unittest.main()
