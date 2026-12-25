"""Layer B deterministic context-aware priority tiering & continuous within-tier scorer."""

from __future__ import annotations

from dataclasses import dataclass

from src.core.config import get_policy_config
from src.core.schemas import (
    Asset,
    AttributionStatus,
    PolicyTier,
    PolicyWeights,
    ProductScopeMatch,
    RawSignals,
)

TIER_ORDER: dict[PolicyTier, int] = {
    "P0_EMERGENCY": 0,
    "P1_URGENT": 1,
    "P2_SCHEDULED_HIGH": 2,
    "P3_MONITOR": 3,
    "OUT_OF_SCOPE": 4,
}

DATA_SENSITIVITY_NORM: dict[str, float] = {
    "low": 0.25,
    "medium": 0.50,
    "high": 0.80,
    "critical": 1.00,
}

INTERACTION_NORM: dict[str, float] = {
    "none": 1.00,
    "passive_view": 0.82,
    "active_click": 0.45,
    "local": 0.20,
}


@dataclass(frozen=True)
class PolicyEvaluation:
    tier: PolicyTier
    within_tier_score: float
    rule_trace: list[str]


def get_default_weights() -> PolicyWeights:
    cfg = get_policy_config()
    w = cfg.get("weights", {})
    t = cfg.get("thresholds", {})
    return PolicyWeights(
        w_threat=float(w.get("w_threat", 0.35)),
        w_cvss=float(w.get("w_cvss", 0.15)),
        w_exposure=float(w.get("w_exposure", 0.20)),
        w_data=float(w.get("w_data", 0.15)),
        w_interaction=float(w.get("w_interaction", 0.08)),
        w_mgmt=float(w.get("w_mgmt", 0.07)),
        tau_high=float(t.get("tau_high", 0.35)),
        tau_med=float(t.get("tau_med", 0.12)),
    )


def evaluate_policy(
    *,
    product_scope_match: ProductScopeMatch,
    scope_reason: str,
    raw_signals: RawSignals,
    ml_prob_kev_horizon: float | None,
    attribution_status: AttributionStatus,
    exposure_window_days: int,
    asset: Asset | None,
    weights: PolicyWeights | None = None,
) -> PolicyEvaluation:
    w = weights or get_default_weights()
    trace: list[str] = []

    if product_scope_match == "unaffected":
        trace.append(f"SCOPE_MATCH == unaffected ({scope_reason})")
        trace.append("Gated out of urgent queue; retained in audit ledger.")
        return PolicyEvaluation(tier="OUT_OF_SCOPE", within_tier_score=0.0, rule_trace=trace)

    deployment = asset.deployment_type if asset else "unknown"
    trace.append(f"SCOPE_MATCH == {product_scope_match} ({deployment})")

    internet_exposed = asset.internet_exposed if asset else False
    is_mgmt = asset.is_management_plane if asset else False
    data_level = asset.data_sensitivity if asset else "medium"
    high_impact_context = internet_exposed or is_mgmt or data_level == "critical"

    confirmed = attribution_status == "CONFIRMED_CVE_EXPLOITED"
    product_uncertain = attribution_status == "PRODUCT_EXPLOITED_CVE_UNCERTAIN"
    ml_prob = ml_prob_kev_horizon if ml_prob_kev_horizon is not None else 0.0

    if (confirmed or product_uncertain) and high_impact_context:
        tier: PolicyTier = "P0_EMERGENCY"
        parts = [
            "internet_exposed" if internet_exposed else None,
            "management_plane" if is_mgmt else None,
            "critical_data" if data_level == "critical" else None,
        ]
        trace.append(f"ATTRIBUTION == {attribution_status}")
        trace.append(
            f"CONTEXT == {' + '.join(p for p in parts if p)} -> escalated to P0_EMERGENCY"
        )
    elif (
        confirmed
        or product_uncertain
        or (ml_prob >= w.tau_high and (internet_exposed or data_level in ("high", "critical")))
        or (raw_signals.is_unauth_network_rce and raw_signals.cvss_v31_score >= 9.0 and internet_exposed)
    ):
        tier = "P1_URGENT"
        if confirmed or product_uncertain:
            trace.append(f"ATTRIBUTION == {attribution_status} (non-exposed/internal) -> P1_URGENT")
        elif ml_prob >= w.tau_high:
            trace.append(
                f"ML_PROB {ml_prob * 100:.1f}% >= tau_high ({w.tau_high * 100:.0f}%) "
                "+ elevated asset context -> P1_URGENT"
            )
        else:
            trace.append("UNAUTH_NETWORK_RCE + CVSS >= 9.0 + internet_exposed -> P1_URGENT")
    elif (
        ml_prob >= w.tau_med
        or (raw_signals.cvss_v31_score >= 8.0 and data_level != "low")
        or (raw_signals.interaction_subtype == "passive_view" and data_level in ("high", "critical"))
    ):
        tier = "P2_SCHEDULED_HIGH"
        if raw_signals.interaction_subtype == "passive_view":
            trace.append("PASSIVE_VIEW interaction on sensitive web data -> elevated to P2_SCHEDULED_HIGH")
        elif ml_prob >= w.tau_med:
            trace.append(f"ML_PROB {ml_prob * 100:.1f}% in [tau_med, tau_high) -> P2_SCHEDULED_HIGH")
        else:
            trace.append("High CVSS (>= 8.0) with non-low data sensitivity -> P2_SCHEDULED_HIGH")
    else:
        tier = "P3_MONITOR"
        trace.append("No confirmed exploitation and low ML/context risk -> P3_MONITOR")

    w_sum = (
        w.w_threat + w.w_cvss + w.w_exposure + w.w_data + w.w_interaction + w.w_mgmt
    ) or 1.0

    threat_norm = (
        1.0
        if confirmed
        else 0.9
        if product_uncertain
        else max(ml_prob, raw_signals.epss_score * 0.9)
    )
    cvss_norm = raw_signals.cvss_v31_score / 10.0
    exposure_norm = (
        1.0
        if internet_exposed
        else 0.25
        if (asset and asset.auth_surface == "internal")
        else 0.45
    )
    data_norm = DATA_SENSITIVITY_NORM.get(data_level, 0.5)
    interaction_norm = INTERACTION_NORM.get(raw_signals.interaction_subtype, 0.45)
    mgmt_norm = 1.0 if is_mgmt else 0.15

    raw_composite = (
        w.w_threat * threat_norm
        + w.w_cvss * cvss_norm
        + w.w_exposure * exposure_norm
        + w.w_data * data_norm
        + w.w_interaction * interaction_norm
        + w.w_mgmt * mgmt_norm
    ) / w_sum

    age_bonus = min(exposure_window_days / 180.0, 1.0) * 4.0
    score = min(99.8, max(12.0, round(raw_composite * 96.0 + age_bonus, 1)))
    return PolicyEvaluation(tier=tier, within_tier_score=score, rule_trace=trace)
