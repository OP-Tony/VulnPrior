"""Unit tests for scope gating, policy tiering, all 6 signal conflicts, and template explainer."""

from __future__ import annotations

import unittest

from src.core.schemas import Asset, PolicyWeights, RawSignals, SignalTimestamps
from src.explain.template_explainer import build_grounded_narrative
from src.policy.conflicts import detect_signal_conflicts
from src.policy.ranker import evaluate_policy
from src.policy.scope_matcher import match_product_scope


def _make_asset(**overrides) -> Asset:
    base = dict(
        id="ast_test",
        name="Test Portal",
        product="Apache Tomcat",
        version="10.1.0",
        deployment_type="on_prem",
        internet_exposed=True,
        data_sensitivity="critical",
        is_management_plane=False,
        criticality=5,
        auth_surface="public",
        compensating_controls=[],
        owner="AppSec",
    )
    base.update(overrides)
    return Asset(**base)


def _make_signals(**overrides) -> RawSignals:
    base = dict(
        cvss_v31_score=9.8,
        cvss_vector="CVSS:3.1/AV:N/AC:L/PR:N/UI:N/S:U/C:H/I:H/A:H",
        cwe_id="CWE-502",
        cwe_name="Deserialization of Untrusted Data",
        epss_score=0.02,
        epss_percentile=0.45,
        epss_delta_7d=0.0,
        epss_delta_30d=0.0,
        kev_listed=False,
        poc_available=False,
        is_unauth_network_rce=True,
        interaction_subtype="none",
        vendor_exploit_confirmed=False,
        vendor_priority_raw=None,
        advisory_refs=[],
        timestamps=SignalTimestamps(
            published_date="2025-07-01",
            nvd_modified_date="2025-07-02",
            epss_snapshot_date="2025-07-02",
        ),
    )
    base.update(overrides)
    return RawSignals(**base)


class PolicyAndConflictsTests(unittest.TestCase):
    def test_scope_matcher_gates_saas_unaffected(self) -> None:
        saas = _make_asset(deployment_type="saas_managed", product="SharePoint Online")
        match, reason = match_product_scope(saas, unaffected_saas_only=True)
        self.assertEqual(match, "unaffected")
        self.assertIn("saas", reason.lower())

        ev = evaluate_policy(
            product_scope_match=match,
            scope_reason=reason,
            raw_signals=_make_signals(kev_listed=True),
            ml_prob_kev_horizon=None,
            attribution_status="CONFIRMED_CVE_EXPLOITED",
            exposure_window_days=10,
            asset=saas,
        )
        self.assertEqual(ev.tier, "OUT_OF_SCOPE")
        self.assertEqual(ev.within_tier_score, 0.0)

    def test_all_six_signal_conflicts_detected(self) -> None:
        # 1. HIGH_CVSS_LOW_EPSS
        c1 = detect_signal_conflicts(
            _make_signals(cvss_v31_score=9.5, epss_score=0.01),
            "NO_CONFIRMED_EXPLOITATION_EVIDENCE",
        )
        self.assertIn("HIGH_CVSS_LOW_EPSS", [c.code for c in c1])

        # 2. LOWER_CVSS_ACTIVE_EXPLOIT
        c2 = detect_signal_conflicts(
            _make_signals(cvss_v31_score=6.3, kev_listed=True, epss_score=0.5),
            "CONFIRMED_CVE_EXPLOITED",
        )
        self.assertIn("LOWER_CVSS_ACTIVE_EXPLOIT", [c.code for c in c2])

        # 3. CVSS_EPSS_DISAGREE_TREND
        c3 = detect_signal_conflicts(
            _make_signals(cvss_v31_score=7.5, epss_score=0.25, epss_delta_30d=0.20),
            "NO_CONFIRMED_EXPLOITATION_EVIDENCE",
        )
        self.assertIn("CVSS_EPSS_DISAGREE_TREND", [c.code for c in c3])

        # 4. VENDOR_PRIORITY_MISMATCH
        c4 = detect_signal_conflicts(
            _make_signals(cvss_v31_score=7.8, epss_score=0.05, vendor_priority_raw="Priority 1"),
            "NO_CONFIRMED_EXPLOITATION_EVIDENCE",
        )
        self.assertIn("VENDOR_PRIORITY_MISMATCH", [c.code for c in c4])

        # 5. ATTRIBUTION_AMBIGUOUS
        c5 = detect_signal_conflicts(
            _make_signals(cvss_v31_score=8.8, epss_score=0.4),
            "PRODUCT_EXPLOITED_CVE_UNCERTAIN",
        )
        self.assertIn("ATTRIBUTION_AMBIGUOUS", [c.code for c in c5])

        # 6. UNCONFIRMED_IMPACT_VIEW_TRIGGERED
        c6 = detect_signal_conflicts(
            _make_signals(cvss_v31_score=7.2, epss_score=0.1, interaction_subtype="passive_view"),
            "NO_CONFIRMED_EXPLOITATION_EVIDENCE",
        )
        self.assertIn("UNCONFIRMED_IMPACT_VIEW_TRIGGERED", [c.code for c in c6])

    def test_confirmed_internal_ranks_p1_while_exposed_ranks_p0(self) -> None:
        sig = _make_signals(kev_listed=True, epss_score=0.9)
        exposed = _make_asset(internet_exposed=True, data_sensitivity="high")
        internal = _make_asset(internet_exposed=False, is_management_plane=False, data_sensitivity="medium", auth_surface="internal")

        ev_exp = evaluate_policy(
            product_scope_match="affected",
            scope_reason="match",
            raw_signals=sig,
            ml_prob_kev_horizon=None,
            attribution_status="CONFIRMED_CVE_EXPLOITED",
            exposure_window_days=5,
            asset=exposed,
        )
        ev_int = evaluate_policy(
            product_scope_match="affected",
            scope_reason="match",
            raw_signals=sig,
            ml_prob_kev_horizon=None,
            attribution_status="CONFIRMED_CVE_EXPLOITED",
            exposure_window_days=5,
            asset=internal,
        )
        self.assertEqual(ev_exp.tier, "P0_EMERGENCY")
        self.assertEqual(ev_int.tier, "P1_URGENT")

    def test_thresholds_control_ml_tiering_and_narrative_is_grounded(self) -> None:
        asset = _make_asset(internet_exposed=True, data_sensitivity="high")
        sig = _make_signals(cvss_v31_score=7.5, is_unauth_network_rce=False, epss_score=0.18)
        ev_default = evaluate_policy(
            product_scope_match="affected",
            scope_reason="match",
            raw_signals=sig,
            ml_prob_kev_horizon=0.25,
            attribution_status="NO_CONFIRMED_EXPLOITATION_EVIDENCE",
            exposure_window_days=10,
            asset=asset,
            weights=PolicyWeights(tau_high=0.35, tau_med=0.12),
        )
        ev_strict = evaluate_policy(
            product_scope_match="affected",
            scope_reason="match",
            raw_signals=sig,
            ml_prob_kev_horizon=0.25,
            attribution_status="NO_CONFIRMED_EXPLOITATION_EVIDENCE",
            exposure_window_days=10,
            asset=asset,
            weights=PolicyWeights(tau_high=0.20, tau_med=0.10),
        )
        self.assertEqual(ev_default.tier, "P2_SCHEDULED_HIGH")
        self.assertEqual(ev_strict.tier, "P1_URGENT")

        narrative = build_grounded_narrative(
            cve_id="CVE-2025-99999",
            asset=asset,
            raw_signals=sig,
            ml_prob_kev_horizon=0.25,
            attribution_status="NO_CONFIRMED_EXPLOITATION_EVIDENCE",
            policy_tier=ev_default.tier,
            signal_conflicts=[],
            residual_risk_flag=False,
        )
        self.assertIn("CVE-2025-99999", narrative)
        self.assertIn("incomplete proxy", narrative)


if __name__ == "__main__":
    unittest.main()
