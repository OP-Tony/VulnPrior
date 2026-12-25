"""Findings triage queue, ingest, detail reconciliation, and guarded remediation routes."""

from __future__ import annotations

import json
import uuid

from fastapi import APIRouter, Depends, HTTPException, Query, status
from sqlalchemy.orm import Session

from src.api.repository import (
    append_audit_log,
    asset_row_to_schema,
    load_all_findings,
    load_finding_by_id,
    save_finding,
    utc_now_iso,
)
from src.core.db import get_db
from src.core.models_db import AssetRow, FindingRow
from src.core.schemas import (
    AuditLogEntry,
    Finding,
    FindingIngestRequest,
    MlPrediction,
    PolicyTier,
    RemediationStatus,
    RemediationUpdateRequest,
    SignalConflictCode,
)
from src.explain.template_explainer import build_grounded_narrative
from src.policy.conflicts import detect_signal_conflicts
from src.policy.ranker import evaluate_policy
from src.policy.residual_risk import build_residual_checklist, has_uncompleted_required
from src.policy.scope_matcher import match_product_scope

router = APIRouter(prefix="/findings", tags=["findings"])


@router.get("", response_model=list[Finding])
def list_findings(
    tier: PolicyTier | None = Query(default=None),
    asset_id: str | None = Query(default=None),
    conflict: SignalConflictCode | None = Query(default=None),
    uncertainty: str | None = Query(default=None),
    remediation_status: RemediationStatus | None = Query(default=None, alias="status"),
    residual_only: bool = Query(default=False),
    db: Session = Depends(get_db),
) -> list[Finding]:
    findings = load_all_findings(db)
    if tier is not None:
        findings = [f for f in findings if f.policy_tier == tier]
    if asset_id is not None:
        findings = [f for f in findings if f.asset_id == asset_id]
    if conflict is not None:
        findings = [f for f in findings if any(c.code == conflict for c in f.signal_conflicts)]
    if uncertainty is not None:
        findings = [f for f in findings if f.attribution_status == uncertainty]
    if remediation_status is not None:
        findings = [f for f in findings if f.remediation_status == remediation_status]
    if residual_only:
        findings = [f for f in findings if f.residual_risk_flag]
    return findings


@router.get("/{finding_id}", response_model=Finding)
def get_finding(finding_id: str, db: Session = Depends(get_db)) -> Finding:
    finding = load_finding_by_id(db, finding_id)
    if finding is None:
        raise HTTPException(
            status_code=status.HTTP_404_NOT_FOUND,
            detail=f"Finding '{finding_id}' not found",
        )
    return finding


@router.post("/ingest", response_model=list[Finding], status_code=status.HTTP_201_CREATED)
def ingest_findings(payload: FindingIngestRequest, db: Session = Depends(get_db)) -> list[Finding]:
    created: list[Finding] = []
    now = utc_now_iso()

    for item in payload.findings:
        asset_row = db.get(AssetRow, item.asset_id)
        if asset_row is None:
            raise HTTPException(
                status_code=status.HTTP_404_NOT_FOUND,
                detail=f"Referenced asset '{item.asset_id}' not found",
            )
        asset = asset_row_to_schema(asset_row)

        scope_match, scope_reason = match_product_scope(
            asset,
            unaffected_saas_only=item.unaffected_saas_only,
            target_product=item.product,
        )
        conflicts = detect_signal_conflicts(item.raw_signals, item.attribution_status)

        confirmed = item.attribution_status == "CONFIRMED_CVE_EXPLOITED"
        ml_prob = None if confirmed else (
            item.ml_prob_kev_horizon
            if item.ml_prob_kev_horizon is not None
            else min(0.95, round(item.raw_signals.epss_score * 0.92, 3))
        )
        ml_pred = MlPrediction(
            model_version="preview-policy-proxy-v0",
            horizon_days=180,
            status="bypassed_confirmed_kev" if confirmed else "scored",
            prob_kev_horizon=ml_prob,
            base_rate=0.0082,
            note=(
                "Bypassed because confirmed in-the-wild exploitation is already recorded."
                if confirmed
                else "Estimated proxy probability until Phase 2 calibrated GBDT artifact is attached."
            ),
            shap_top=[],
        )

        evaluated = evaluate_policy(
            product_scope_match=scope_match,
            scope_reason=scope_reason,
            raw_signals=item.raw_signals,
            ml_prob_kev_horizon=ml_prob,
            attribution_status=item.attribution_status,
            exposure_window_days=item.exposure_window_days,
            asset=asset,
        )

        finding_id = f"fnd_{uuid.uuid4().hex[:10]}"
        residual_flag, checklist = build_residual_checklist(
            finding_prefix=finding_id,
            product_scope_match=scope_match,
            raw_signals=item.raw_signals,
            attribution_status=item.attribution_status,
            exposure_window_days=item.exposure_window_days,
            patch_available=item.patch_available,
            hotfix_version=item.hotfix_version,
            asset=asset,
        )

        narrative = build_grounded_narrative(
            cve_id=item.cve_id,
            asset=asset,
            raw_signals=item.raw_signals,
            ml_prob_kev_horizon=ml_prob,
            attribution_status=item.attribution_status,
            policy_tier=evaluated.tier,
            signal_conflicts=conflicts,
            residual_risk_flag=residual_flag,
        )

        finding = Finding(
            finding_id=finding_id,
            cve_id=item.cve_id,
            title=item.title,
            summary=item.summary or item.title,
            asset_id=item.asset_id,
            product_scope_match=scope_match,
            scope_reason=scope_reason,
            exposure_window_days=item.exposure_window_days,
            patch_available=item.patch_available,
            hotfix_version=item.hotfix_version,
            raw_signals=item.raw_signals,
            ml_prediction=ml_pred,
            attribution_status=item.attribution_status,
            attribution_note=item.attribution_note,
            related_cves=item.related_cves,
            policy_tier=evaluated.tier,
            within_tier_score=evaluated.within_tier_score,
            rule_trace=evaluated.rule_trace,
            signal_conflicts=conflicts,
            remediation_status="DETECTED",
            patch_verified=False,
            residual_risk_flag=residual_flag,
            checklist=checklist,
            audit_logs=[
                AuditLogEntry(
                    id=f"aud_{uuid.uuid4().hex[:10]}",
                    actor=payload.actor,
                    action="INGESTED_AND_SCORED",
                    to_value=evaluated.tier,
                    reason=f"Dual-track scoring completed (scope={scope_match}).",
                    created_at=now,
                )
            ],
            grounded_narrative=narrative,
        )
        save_finding(db, finding)
        created.append(finding)

    db.commit()
    return created


@router.patch("/{finding_id}/remediation", response_model=Finding)
def update_remediation(
    finding_id: str,
    payload: RemediationUpdateRequest,
    db: Session = Depends(get_db),
) -> Finding:
    row = db.get(FindingRow, finding_id)
    if row is None:
        raise HTTPException(
            status_code=status.HTTP_404_NOT_FOUND,
            detail=f"Finding '{finding_id}' not found",
        )

    finding = load_finding_by_id(db, finding_id)
    assert finding is not None

    checklist = list(finding.checklist)
    now = utc_now_iso()
    changed_items = 0
    for item in checklist:
        if item.id in payload.checklist_updates:
            new_done = payload.checklist_updates[item.id]
            if new_done != item.done:
                item.done = new_done
                item.completed_at = now if new_done else None
                item.completed_by = payload.actor if new_done else None
                changed_items += 1
                append_audit_log(
                    db,
                    finding_id=finding_id,
                    actor=payload.actor,
                    action="CHECKLIST_UPDATED",
                    from_value=f"{item.id}={not new_done}",
                    to_value=f"{item.id}={new_done}",
                    reason=payload.reason or item.label,
                )

    open_required = has_uncompleted_required(checklist)
    new_patch_verified = finding.patch_verified if payload.patch_verified is None else payload.patch_verified
    new_status = payload.remediation_status or finding.remediation_status

    if new_status == "CLOSED" and open_required:
        if not payload.override_residual_guard or not payload.reason.strip():
            raise HTTPException(
                status_code=status.HTTP_409_CONFLICT,
                detail=(
                    f"Cannot close finding '{finding_id}': {len(open_required)} mandatory "
                    "residual-risk checklist item(s) remain incomplete. Complete them or supply "
                    "override_residual_guard=true with a logged reason."
                ),
            )
        append_audit_log(
            db,
            finding_id=finding_id,
            actor=payload.actor,
            action="RESIDUAL_GUARD_OVERRIDDEN",
            from_value=f"{len(open_required)}_required_open",
            to_value="CLOSED",
            reason=payload.reason.strip(),
        )

    if new_status != finding.remediation_status:
        append_audit_log(
            db,
            finding_id=finding_id,
            actor=payload.actor,
            action="STATUS_CHANGED",
            from_value=finding.remediation_status,
            to_value=new_status,
            reason=payload.reason or "Remediation workflow transition",
        )

    if new_patch_verified != finding.patch_verified:
        append_audit_log(
            db,
            finding_id=finding_id,
            actor=payload.actor,
            action="PATCH_VERIFICATION_CHANGED",
            from_value=str(finding.patch_verified),
            to_value=str(new_patch_verified),
            reason=payload.reason or "Patch verification updated",
        )

    row.checklist_json = json.dumps([c.model_dump() for c in checklist])
    row.residual_risk_flag = bool(open_required)
    row.remediation_status = new_status
    row.patch_verified = new_patch_verified
    db.commit()

    refreshed = load_finding_by_id(db, finding_id)
    assert refreshed is not None
    return refreshed
