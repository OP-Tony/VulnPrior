"""Signal-conflict and disagreement detector implementing all 6 PRD Section 7.3 rules."""

from __future__ import annotations

from src.core.config import get_policy_config
from src.core.schemas import AttributionStatus, RawSignals, SignalConflict


def detect_signal_conflicts(
    raw_signals: RawSignals,
    attribution_status: AttributionStatus,
) -> list[SignalConflict]:
    cfg = get_policy_config().get("conflicts", {})
    high_cvss = float(cfg.get("high_cvss_threshold", 9.0))
    low_epss = float(cfg.get("low_epss_threshold", 0.05))
    lower_cvss = float(cfg.get("lower_cvss_threshold", 7.0))
    spike_30d = float(cfg.get("epss_spike_30d_threshold", 0.15))

    conflicts: list[SignalConflict] = []
    actively_exploited = raw_signals.kev_listed or raw_signals.vendor_exploit_confirmed

    if raw_signals.cvss_v31_score >= high_cvss and raw_signals.epss_score < low_epss:
        conflicts.append(
            SignalConflict(
                code="HIGH_CVSS_LOW_EPSS",
                severity="medium",
                title="High CVSS, Low EPSS",
                message=(
                    f"CVSS {raw_signals.cvss_v31_score:.1f} indicates high theoretical severity, "
                    f"while EPSS {raw_signals.epss_score * 100:.1f}% reflects low observed exploit probability."
                ),
            )
        )

    if raw_signals.cvss_v31_score < lower_cvss and actively_exploited:
        conflicts.append(
            SignalConflict(
                code="LOWER_CVSS_ACTIVE_EXPLOIT",
                severity="high",
                title="Lower CVSS, Active Exploitation",
                message=(
                    f"CVSS {raw_signals.cvss_v31_score:.1f} is below {lower_cvss:.1f}, "
                    "yet confirmed exploitation evidence exists (e.g., exploit-chain component)."
                ),
            )
        )

    if raw_signals.epss_delta_30d >= spike_30d:
        conflicts.append(
            SignalConflict(
                code="CVSS_EPSS_DISAGREE_TREND",
                severity="high",
                title="Rapid EPSS Spike",
                message=(
                    f"EPSS rose by +{raw_signals.epss_delta_30d * 100:.1f} pts in 30 days "
                    "even though static CVSS severity has not changed."
                ),
            )
        )

    if raw_signals.vendor_priority_raw:
        vp = raw_signals.vendor_priority_raw.lower()
        vendor_urgent = any(k in vp for k in ("priority 1", "p1", "critical", "urgent"))
        if vendor_urgent and (raw_signals.cvss_v31_score < high_cvss or raw_signals.epss_score < 0.2):
            conflicts.append(
                SignalConflict(
                    code="VENDOR_PRIORITY_MISMATCH",
                    severity="medium",
                    title="Vendor Priority Mismatch",
                    message=(
                        f"Vendor label '{raw_signals.vendor_priority_raw}' diverges from "
                        f"CVSS {raw_signals.cvss_v31_score:.1f} / EPSS {raw_signals.epss_score * 100:.1f}%. "
                        "Signals are retained separately."
                    ),
                )
            )

    if attribution_status == "PRODUCT_EXPLOITED_CVE_UNCERTAIN":
        conflicts.append(
            SignalConflict(
                code="ATTRIBUTION_AMBIGUOUS",
                severity="high",
                title="Ambiguous CVE Attribution",
                message=(
                    "Active exploitation of the product is confirmed, but initial-access attribution "
                    "remains unresolved across candidate CVEs."
                ),
            )
        )

    if raw_signals.interaction_subtype == "passive_view":
        conflicts.append(
            SignalConflict(
                code="UNCONFIRMED_IMPACT_VIEW_TRIGGERED",
                severity="medium",
                title="Passive View-Triggered Interaction",
                message=(
                    "Exploitation may trigger on passive viewing (e.g., previewing an email/page), "
                    "which standard CVSS UI:R flags can understate."
                ),
            )
        )

    return conflicts
