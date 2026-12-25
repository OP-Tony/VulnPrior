"""Assembles verifiable, factual rationale text strictly from computed domain fields."""

from __future__ import annotations

from src.core.schemas import (
    Asset,
    AttributionStatus,
    PolicyTier,
    RawSignals,
    SignalConflict,
)


def build_grounded_narrative(
    *,
    cve_id: str,
    asset: Asset | None,
    raw_signals: RawSignals,
    ml_prob_kev_horizon: float | None,
    attribution_status: AttributionStatus,
    policy_tier: PolicyTier,
    signal_conflicts: list[SignalConflict],
    residual_risk_flag: bool,
) -> str:
    asset_label = asset.name if asset else "unknown asset"
    deployment = asset.deployment_type if asset else "unknown"
    exposure = "internet-exposed" if (asset and asset.internet_exposed) else "non-exposed"

    if attribution_status == "CONFIRMED_CVE_EXPLOITED":
        attr_text = f"Confirmed in-the-wild exploitation is recorded for {cve_id}."
    elif attribution_status == "PRODUCT_EXPLOITED_CVE_UNCERTAIN":
        attr_text = (
            f"Active exploitation of the product is confirmed, but initial-access attribution "
            f"to {cve_id} specifically remains unresolved."
        )
    else:
        attr_text = f"No confirmed exploitation evidence is recorded for {cve_id} as of snapshot."

    ml_text = (
        f"Calibrated ML P(KEV in 180d) = {ml_prob_kev_horizon * 100:.1f}% (incomplete proxy)."
        if ml_prob_kev_horizon is not None
        else "ML prediction bypassed because confirmed exploitation is already active."
    )

    conflict_text = (
        f" Signal conflicts flagged: {', '.join(c.code for c in signal_conflicts)}."
        if signal_conflicts
        else " No inter-signal conflicts detected."
    )

    residual_text = (
        " Mandatory post-patch residual-risk checks remain active before closure."
        if residual_risk_flag
        else " No mandatory residual-risk checks are currently blocking closure."
    )

    return (
        f"{cve_id} on {asset_label} ({deployment}, {exposure}) is assigned {policy_tier}. "
        f"CVSS v3.1={raw_signals.cvss_v31_score:.1f}, EPSS={raw_signals.epss_score * 100:.1f}%, "
        f"KEV={'yes' if raw_signals.kev_listed else 'no'}. {attr_text} {ml_text}"
        f"{conflict_text}{residual_text}"
    )
