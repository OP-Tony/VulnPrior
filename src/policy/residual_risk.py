"""Post-patch residual-risk rule engine and guarded closure enforcement (PRD Section 7.4)."""

from __future__ import annotations

from src.core.config import get_policy_config
from src.core.schemas import (
    Asset,
    AttributionStatus,
    ChecklistItem,
    ProductScopeMatch,
    RawSignals,
)


def build_residual_checklist(
    *,
    finding_prefix: str,
    product_scope_match: ProductScopeMatch,
    raw_signals: RawSignals,
    attribution_status: AttributionStatus,
    exposure_window_days: int,
    patch_available: bool,
    hotfix_version: str | None,
    asset: Asset | None,
) -> tuple[bool, list[ChecklistItem]]:
    if product_scope_match == "unaffected":
        return False, [
            ChecklistItem(
                id=f"{finding_prefix}_scope",
                label="Verify deployment remains excluded from affected product scope",
                category="scope",
                required=False,
                done=True,
            )
        ]

    cfg = get_policy_config().get("residual_risk", {})
    long_campaign_days = int(cfg.get("long_campaign_days", 30))
    rce_cwes = set(cfg.get("rce_cwe_ids", ["CWE-77", "CWE-78", "CWE-94", "CWE-502", "CWE-1336"]))

    items: list[ChecklistItem] = []
    actively_exploited = attribution_status in (
        "CONFIRMED_CVE_EXPLOITED",
        "PRODUCT_EXPLOITED_CVE_UNCERTAIN",
    )
    internet_exposed = asset.internet_exposed if asset else False
    is_rce_like = raw_signals.is_unauth_network_rce or raw_signals.cwe_id in rce_cwes

    if patch_available:
        hv = f" ({hotfix_version})" if hotfix_version else ""
        items.append(
            ChecklistItem(
                id=f"{finding_prefix}_hotfix",
                label=f"Confirm deployed hotfix/build version{hv} and restart affected services",
                category="hotfix",
                required=True,
            )
        )

    if actively_exploited and is_rce_like and internet_exposed:
        items.extend(
            [
                ChecklistItem(
                    id=f"{finding_prefix}_webshell",
                    label="Scan application directories for web shells and unauthorized files",
                    category="forensics",
                    required=True,
                ),
                ChecklistItem(
                    id=f"{finding_prefix}_keys",
                    label="Rotate application secrets, machine keys, and signing keys",
                    category="secrets",
                    required=True,
                ),
                ChecklistItem(
                    id=f"{finding_prefix}_sessions",
                    label="Invalidate active user/admin sessions and API tokens",
                    category="sessions",
                    required=True,
                ),
                ChecklistItem(
                    id=f"{finding_prefix}_logs",
                    label=f"Review HTTP/auth logs across the {exposure_window_days}-day exposure window for IOCs",
                    category="forensics",
                    required=True,
                ),
            ]
        )

    if attribution_status == "PRODUCT_EXPLOITED_CVE_UNCERTAIN":
        items.extend(
            [
                ChecklistItem(
                    id=f"{finding_prefix}_candidates",
                    label="Patch all candidate CVEs implicated in the product advisory",
                    category="hotfix",
                    required=True,
                ),
                ChecklistItem(
                    id=f"{finding_prefix}_lateral",
                    label="Audit identity-access and lateral-movement logs before incident sign-off",
                    category="forensics",
                    required=True,
                ),
            ]
        )

    if (
        raw_signals.interaction_subtype == "passive_view"
        or exposure_window_days >= long_campaign_days
    ) and asset and asset.data_sensitivity in ("high", "critical"):
        existing_cats = {i.category for i in items}
        if "sessions" not in existing_cats:
            items.append(
                ChecklistItem(
                    id=f"{finding_prefix}_sessions_long",
                    label="Revoke sessions and reset credentials for accounts exposed during campaign window",
                    category="sessions",
                    required=True,
                )
            )
        if "forensics" not in existing_cats:
            items.append(
                ChecklistItem(
                    id=f"{finding_prefix}_ioc_long",
                    label=f"Hunt campaign IOCs across the {exposure_window_days}-day window",
                    category="forensics",
                    required=True,
                )
            )

    has_required_open = any(i.required and not i.done for i in items)
    return has_required_open, items


def has_uncompleted_required(checklist: list[ChecklistItem]) -> list[ChecklistItem]:
    return [item for item in checklist if item.required and not item.done]
