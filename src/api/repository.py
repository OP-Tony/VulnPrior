"""Repository helpers converting between SQLAlchemy rows and strict Pydantic domain models."""

from __future__ import annotations

import json
import uuid
from datetime import datetime, timezone
from pathlib import Path

from sqlalchemy import select
from sqlalchemy.orm import Session

from src.core.config import FIXTURES_DIR
from src.core.models_db import AssetRow, AuditLogRow, FindingRow
from src.core.schemas import (
    Asset,
    AuditLogEntry,
    ChecklistItem,
    Finding,
    MlPrediction,
    RawSignals,
    SignalConflict,
)
from src.policy.ranker import TIER_ORDER


def utc_now_iso() -> str:
    return datetime.now(timezone.utc).isoformat(timespec="seconds").replace("+00:00", "Z")


def asset_row_to_schema(row: AssetRow) -> Asset:
    return Asset(
        id=row.id,
        name=row.name,
        product=row.product,
        version=row.version,
        deployment_type=row.deployment_type,  # type: ignore[arg-type]
        internet_exposed=row.internet_exposed,
        data_sensitivity=row.data_sensitivity,  # type: ignore[arg-type]
        is_management_plane=row.is_management_plane,
        criticality=row.criticality,  # type: ignore[arg-type]
        auth_surface=row.auth_surface,  # type: ignore[arg-type]
        compensating_controls=json.loads(row.compensating_controls_json or "[]"),
        owner=row.owner,
        url=row.url,
    )


def asset_schema_to_row(asset: Asset) -> AssetRow:
    return AssetRow(
        id=asset.id,
        name=asset.name,
        product=asset.product,
        version=asset.version,
        deployment_type=asset.deployment_type,
        internet_exposed=asset.internet_exposed,
        data_sensitivity=asset.data_sensitivity,
        is_management_plane=asset.is_management_plane,
        criticality=asset.criticality,
        auth_surface=asset.auth_surface,
        compensating_controls_json=json.dumps(asset.compensating_controls),
        owner=asset.owner,
        url=asset.url,
    )


def audit_row_to_schema(row: AuditLogRow) -> AuditLogEntry:
    return AuditLogEntry(
        id=row.id,
        actor=row.actor,
        action=row.action,
        from_value=row.from_value,
        to_value=row.to_value,
        reason=row.reason,
        created_at=row.created_at,
    )


def finding_row_to_schema(row: FindingRow, audit_rows: list[AuditLogRow]) -> Finding:
    return Finding(
        finding_id=row.finding_id,
        cve_id=row.cve_id,
        title=row.title,
        summary=row.summary,
        case_study_tag=row.case_study_tag,  # type: ignore[arg-type]
        asset_id=row.asset_id,
        product_scope_match=row.product_scope_match,  # type: ignore[arg-type]
        scope_reason=row.scope_reason,
        exposure_window_days=row.exposure_window_days,
        patch_available=row.patch_available,
        hotfix_version=row.hotfix_version,
        raw_signals=RawSignals.model_validate_json(row.raw_signals_json),
        ml_prediction=MlPrediction.model_validate_json(row.ml_prediction_json),
        attribution_status=row.attribution_status,  # type: ignore[arg-type]
        attribution_note=row.attribution_note,
        related_cves=json.loads(row.related_cves_json) if row.related_cves_json else None,
        policy_tier=row.policy_tier,  # type: ignore[arg-type]
        within_tier_score=row.within_tier_score,
        rule_trace=json.loads(row.rule_trace_json or "[]"),
        signal_conflicts=[
            SignalConflict.model_validate(item)
            for item in json.loads(row.signal_conflicts_json or "[]")
        ],
        remediation_status=row.remediation_status,  # type: ignore[arg-type]
        patch_verified=row.patch_verified,
        residual_risk_flag=row.residual_risk_flag,
        checklist=[
            ChecklistItem.model_validate(item)
            for item in json.loads(row.checklist_json or "[]")
        ],
        audit_logs=[audit_row_to_schema(a) for a in audit_rows],
        grounded_narrative=row.grounded_narrative,
    )


def save_finding(db: Session, finding: Finding) -> None:
    row = FindingRow(
        finding_id=finding.finding_id,
        cve_id=finding.cve_id,
        title=finding.title,
        summary=finding.summary,
        case_study_tag=finding.case_study_tag,
        asset_id=finding.asset_id,
        product_scope_match=finding.product_scope_match,
        scope_reason=finding.scope_reason,
        exposure_window_days=finding.exposure_window_days,
        patch_available=finding.patch_available,
        hotfix_version=finding.hotfix_version,
        raw_signals_json=finding.raw_signals.model_dump_json(),
        ml_prediction_json=finding.ml_prediction.model_dump_json(),
        attribution_status=finding.attribution_status,
        attribution_note=finding.attribution_note,
        related_cves_json=json.dumps(finding.related_cves) if finding.related_cves is not None else None,
        policy_tier=finding.policy_tier,
        within_tier_score=finding.within_tier_score,
        rule_trace_json=json.dumps(finding.rule_trace),
        signal_conflicts_json=json.dumps([c.model_dump() for c in finding.signal_conflicts]),
        remediation_status=finding.remediation_status,
        patch_verified=finding.patch_verified,
        residual_risk_flag=finding.residual_risk_flag,
        checklist_json=json.dumps([c.model_dump() for c in finding.checklist]),
        grounded_narrative=finding.grounded_narrative,
    )
    db.merge(row)
    for entry in finding.audit_logs:
        db.merge(
            AuditLogRow(
                id=entry.id,
                finding_id=finding.finding_id,
                actor=entry.actor,
                action=entry.action,
                from_value=entry.from_value,
                to_value=entry.to_value,
                reason=entry.reason,
                created_at=entry.created_at,
            )
        )


def append_audit_log(
    db: Session,
    *,
    finding_id: str,
    actor: str,
    action: str,
    reason: str,
    from_value: str | None = None,
    to_value: str | None = None,
) -> AuditLogEntry:
    entry = AuditLogEntry(
        id=f"aud_{uuid.uuid4().hex[:10]}",
        actor=actor,
        action=action,
        from_value=from_value,
        to_value=to_value,
        reason=reason,
        created_at=utc_now_iso(),
    )
    db.add(
        AuditLogRow(
            id=entry.id,
            finding_id=finding_id,
            actor=entry.actor,
            action=entry.action,
            from_value=entry.from_value,
            to_value=entry.to_value,
            reason=entry.reason,
            created_at=entry.created_at,
        )
    )
    return entry


def load_all_assets(db: Session) -> list[Asset]:
    rows = db.scalars(select(AssetRow).order_by(AssetRow.id)).all()
    return [asset_row_to_schema(r) for r in rows]


def load_all_findings(db: Session) -> list[Finding]:
    finding_rows = db.scalars(select(FindingRow)).all()
    audit_rows = db.scalars(select(AuditLogRow).order_by(AuditLogRow.created_at)).all()
    audits_by_finding: dict[str, list[AuditLogRow]] = {}
    for a in audit_rows:
        audits_by_finding.setdefault(a.finding_id, []).append(a)

    findings = [
        finding_row_to_schema(r, audits_by_finding.get(r.finding_id, []))
        for r in finding_rows
    ]
    findings.sort(key=lambda f: (TIER_ORDER[f.policy_tier], -f.within_tier_score))
    return findings


def load_finding_by_id(db: Session, finding_id: str) -> Finding | None:
    row = db.get(FindingRow, finding_id)
    if row is None:
        return None
    audits = db.scalars(
        select(AuditLogRow)
        .where(AuditLogRow.finding_id == finding_id)
        .order_by(AuditLogRow.created_at)
    ).all()
    return finding_row_to_schema(row, list(audits))


def seed_from_fixture(db: Session, fixture_path: Path | None = None, *, only_if_empty: bool = False) -> tuple[int, int]:
    if only_if_empty and db.scalars(select(AssetRow.id).limit(1)).first() is not None:
        return 0, 0

    path = fixture_path or (FIXTURES_DIR / "demo_seed.json")
    if not path.exists():
        return 0, 0

    payload = json.loads(path.read_text(encoding="utf-8"))
    assets = [Asset.model_validate(a) for a in payload.get("assets", [])]
    findings = [Finding.model_validate(f) for f in payload.get("findings", [])]

    for asset in assets:
        db.merge(asset_schema_to_row(asset))
    db.flush()

    for finding in findings:
        save_finding(db, finding)

    db.commit()
    return len(assets), len(findings)
