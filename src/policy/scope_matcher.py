"""Product-scope applicability gate (e.g., on-prem vs SaaS managed)."""

from __future__ import annotations

from src.core.schemas import Asset, ProductScopeMatch


def match_product_scope(
    asset: Asset | None,
    *,
    unaffected_saas_only: bool = False,
    target_product: str | None = None,
) -> tuple[ProductScopeMatch, str]:
    if asset is None:
        return "unknown", "Asset record not found in inventory; manual scope check required."

    if unaffected_saas_only and asset.deployment_type == "saas_managed":
        return (
            "unaffected",
            f"Vendor advisory excludes managed SaaS deployments ({asset.product}).",
        )

    if target_product and target_product.strip():
        tp = target_product.strip().lower()
        ap = asset.product.lower()
        if tp not in ap and ap not in tp:
            return (
                "unknown",
                f"Advisory targets '{target_product}', asset is '{asset.product}' — verify applicability.",
            )

    return (
        "affected",
        f"Deployment '{asset.deployment_type}' ({asset.product} {asset.version}) matches affected scope.",
    )
