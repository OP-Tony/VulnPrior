"""Policy config inspection and read-only What-If ranking simulation."""

from __future__ import annotations

from fastapi import APIRouter, Depends
from sqlalchemy.orm import Session

from src.api.repository import load_all_assets, load_all_findings
from src.core.db import get_db
from src.core.schemas import PolicySimulateItem, PolicySimulateResponse, PolicyWeights
from src.policy.ranker import TIER_ORDER, evaluate_policy, get_default_weights

router = APIRouter(prefix="/policy", tags=["policy"])


@router.get("/config", response_model=PolicyWeights)
def get_policy_defaults() -> PolicyWeights:
    return get_default_weights()


@router.post("/simulate", response_model=PolicySimulateResponse)
def simulate_policy(weights: PolicyWeights, db: Session = Depends(get_db)) -> PolicySimulateResponse:
    assets_by_id = {a.id: a for a in load_all_assets(db)}
    findings = load_all_findings(db)

    baseline_rank = {f.finding_id: idx for idx, f in enumerate(findings)}

    evaluated = []
    for f in findings:
        ev = evaluate_policy(
            product_scope_match=f.product_scope_match,
            scope_reason=f.scope_reason,
            raw_signals=f.raw_signals,
            ml_prob_kev_horizon=f.ml_prediction.prob_kev_horizon,
            attribution_status=f.attribution_status,
            exposure_window_days=f.exposure_window_days,
            asset=assets_by_id.get(f.asset_id),
            weights=weights,
        )
        evaluated.append((f, ev))

    evaluated.sort(key=lambda pair: (TIER_ORDER[pair[1].tier], -pair[1].within_tier_score))

    results = [
        PolicySimulateItem(
            finding_id=f.finding_id,
            cve_id=f.cve_id,
            asset_id=f.asset_id,
            previous_tier=f.policy_tier,
            previous_score=f.within_tier_score,
            simulated_tier=ev.tier,
            simulated_score=ev.within_tier_score,
            rank_delta=baseline_rank[f.finding_id] - sim_idx,
            rule_trace=ev.rule_trace,
        )
        for sim_idx, (f, ev) in enumerate(evaluated)
    ]
    return PolicySimulateResponse(weights=weights, results=results)
