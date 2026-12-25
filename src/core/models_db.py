"""SQLAlchemy ORM tables storing assets, findings (with separated signals), and immutable audit logs."""

from __future__ import annotations

from sqlalchemy import Boolean, Float, ForeignKey, Integer, String, Text
from sqlalchemy.orm import DeclarativeBase, Mapped, mapped_column


class Base(DeclarativeBase):
    pass


class AssetRow(Base):
    __tablename__ = "assets"

    id: Mapped[str] = mapped_column(String(64), primary_key=True)
    name: Mapped[str] = mapped_column(String(200), nullable=False)
    product: Mapped[str] = mapped_column(String(200), nullable=False)
    version: Mapped[str] = mapped_column(String(80), nullable=False)
    deployment_type: Mapped[str] = mapped_column(String(32), nullable=False)
    internet_exposed: Mapped[bool] = mapped_column(Boolean, nullable=False, default=False)
    data_sensitivity: Mapped[str] = mapped_column(String(16), nullable=False)
    is_management_plane: Mapped[bool] = mapped_column(Boolean, nullable=False, default=False)
    criticality: Mapped[int] = mapped_column(Integer, nullable=False, default=3)
    auth_surface: Mapped[str] = mapped_column(String(32), nullable=False)
    compensating_controls_json: Mapped[str] = mapped_column(Text, nullable=False, default="[]")
    owner: Mapped[str] = mapped_column(String(120), nullable=False)
    url: Mapped[str | None] = mapped_column(String(400), nullable=True)


class FindingRow(Base):
    __tablename__ = "findings"

    finding_id: Mapped[str] = mapped_column(String(64), primary_key=True)
    cve_id: Mapped[str] = mapped_column(String(32), index=True, nullable=False)
    title: Mapped[str] = mapped_column(String(300), nullable=False)
    summary: Mapped[str] = mapped_column(Text, nullable=False, default="")
    case_study_tag: Mapped[str | None] = mapped_column(String(8), nullable=True)
    asset_id: Mapped[str] = mapped_column(String(64), ForeignKey("assets.id"), index=True, nullable=False)
    product_scope_match: Mapped[str] = mapped_column(String(24), nullable=False)
    scope_reason: Mapped[str] = mapped_column(Text, nullable=False, default="")
    exposure_window_days: Mapped[int] = mapped_column(Integer, nullable=False, default=0)
    patch_available: Mapped[bool] = mapped_column(Boolean, nullable=False, default=False)
    hotfix_version: Mapped[str | None] = mapped_column(String(120), nullable=True)

    # Strictly separated JSON blobs so signals never collapse into one number
    raw_signals_json: Mapped[str] = mapped_column(Text, nullable=False)
    ml_prediction_json: Mapped[str] = mapped_column(Text, nullable=False)
    attribution_status: Mapped[str] = mapped_column(String(48), index=True, nullable=False)
    attribution_note: Mapped[str] = mapped_column(Text, nullable=False, default="")
    related_cves_json: Mapped[str | None] = mapped_column(Text, nullable=True)

    policy_tier: Mapped[str] = mapped_column(String(32), index=True, nullable=False)
    within_tier_score: Mapped[float] = mapped_column(Float, nullable=False, default=0.0)
    rule_trace_json: Mapped[str] = mapped_column(Text, nullable=False, default="[]")
    signal_conflicts_json: Mapped[str] = mapped_column(Text, nullable=False, default="[]")

    remediation_status: Mapped[str] = mapped_column(String(32), index=True, nullable=False, default="DETECTED")
    patch_verified: Mapped[bool] = mapped_column(Boolean, nullable=False, default=False)
    residual_risk_flag: Mapped[bool] = mapped_column(Boolean, nullable=False, default=False)
    checklist_json: Mapped[str] = mapped_column(Text, nullable=False, default="[]")
    grounded_narrative: Mapped[str] = mapped_column(Text, nullable=False, default="")


class AuditLogRow(Base):
    __tablename__ = "audit_logs"

    id: Mapped[str] = mapped_column(String(64), primary_key=True)
    finding_id: Mapped[str] = mapped_column(String(64), ForeignKey("findings.finding_id"), index=True, nullable=False)
    actor: Mapped[str] = mapped_column(String(120), nullable=False)
    action: Mapped[str] = mapped_column(String(120), nullable=False)
    from_value: Mapped[str | None] = mapped_column(String(200), nullable=True)
    to_value: Mapped[str | None] = mapped_column(String(200), nullable=True)
    reason: Mapped[str] = mapped_column(Text, nullable=False, default="")
    created_at: Mapped[str] = mapped_column(String(64), nullable=False)
