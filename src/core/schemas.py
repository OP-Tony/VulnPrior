"""Strict Pydantic v2 domain and API schemas mirroring frontend/src/lib/types.ts."""

from __future__ import annotations

from typing import Literal, Optional

from pydantic import BaseModel, Field

DeploymentType = Literal["on_prem", "self_hosted", "saas_managed"]
DataSensitivity = Literal["low", "medium", "high", "critical"]
ProductScopeMatch = Literal["affected", "unaffected", "unknown"]
InteractionSubtype = Literal["none", "passive_view", "active_click", "local"]
AuthSurface = Literal["public", "authenticated", "admin_only", "internal"]

AttributionStatus = Literal[
    "CONFIRMED_CVE_EXPLOITED",
    "PRODUCT_EXPLOITED_CVE_UNCERTAIN",
    "NO_CONFIRMED_EXPLOITATION_EVIDENCE",
]

PolicyTier = Literal[
    "P0_EMERGENCY",
    "P1_URGENT",
    "P2_SCHEDULED_HIGH",
    "P3_MONITOR",
    "OUT_OF_SCOPE",
]

RemediationStatus = Literal[
    "DETECTED",
    "TRIAGED",
    "PATCH_PENDING",
    "PATCHED_UNVERIFIED",
    "RESIDUAL_CHECKS_PENDING",
    "CLOSED",
]

SignalConflictCode = Literal[
    "HIGH_CVSS_LOW_EPSS",
    "LOWER_CVSS_ACTIVE_EXPLOIT",
    "CVSS_EPSS_DISAGREE_TREND",
    "VENDOR_PRIORITY_MISMATCH",
    "ATTRIBUTION_AMBIGUOUS",
    "UNCONFIRMED_IMPACT_VIEW_TRIGGERED",
]

ChecklistCategory = Literal["hotfix", "forensics", "secrets", "sessions", "scope"]


class Asset(BaseModel):
    id: str
    name: str
    product: str
    version: str
    deployment_type: DeploymentType
    internet_exposed: bool
    data_sensitivity: DataSensitivity
    is_management_plane: bool
    criticality: Literal[1, 2, 3, 4, 5]
    auth_surface: AuthSurface
    compensating_controls: list[str] = Field(default_factory=list)
    owner: str
    url: Optional[str] = None


class AdvisoryRef(BaseModel):
    label: str
    url: str
    published: str


class SignalTimestamps(BaseModel):
    published_date: str
    nvd_modified_date: str
    first_known_exploitation_date: Optional[str] = None
    advisory_date: Optional[str] = None
    public_poc_date: Optional[str] = None
    epss_snapshot_date: str
    kev_date_added: Optional[str] = None


class RawSignals(BaseModel):
    cvss_v31_score: float = Field(ge=0.0, le=10.0)
    cvss_vector: str
    cwe_id: str
    cwe_name: str
    epss_score: float = Field(ge=0.0, le=1.0)
    epss_percentile: float = Field(ge=0.0, le=1.0)
    epss_delta_7d: float = 0.0
    epss_delta_30d: float = 0.0
    kev_listed: bool = False
    poc_available: bool = False
    is_unauth_network_rce: bool = False
    interaction_subtype: InteractionSubtype = "none"
    vendor_exploit_confirmed: bool = False
    vendor_priority_raw: Optional[str] = None
    advisory_refs: list[AdvisoryRef] = Field(default_factory=list)
    timestamps: SignalTimestamps


class ShapContribution(BaseModel):
    feature: str
    label: str
    value: str
    contribution: float


class MlPrediction(BaseModel):
    model_version: str
    horizon_days: int = 180
    status: Literal["scored", "bypassed_confirmed_kev"] = "scored"
    prob_kev_horizon: Optional[float] = Field(default=None, ge=0.0, le=1.0)
    base_rate: float = Field(ge=0.0, le=1.0)
    note: str
    label_proxy_warning: str = (
        "Predicted probability of CISA KEV addition in horizon — KEV is an incomplete proxy, not proof of safety."
    )
    shap_top: list[ShapContribution] = Field(default_factory=list)


class SignalConflict(BaseModel):
    code: SignalConflictCode
    severity: Literal["high", "medium", "info"]
    title: str
    message: str


class ChecklistItem(BaseModel):
    id: str
    label: str
    category: ChecklistCategory
    required: bool = True
    done: bool = False
    completed_at: Optional[str] = None
    completed_by: Optional[str] = None


class AuditLogEntry(BaseModel):
    id: str
    actor: str
    action: str
    from_value: Optional[str] = None
    to_value: Optional[str] = None
    reason: str
    created_at: str


class Finding(BaseModel):
    finding_id: str
    cve_id: str
    title: str
    summary: str
    case_study_tag: Optional[Literal["CS1", "CS2", "CS3", "CS4"]] = None
    asset_id: str
    product_scope_match: ProductScopeMatch
    scope_reason: str
    exposure_window_days: int = Field(ge=0, default=0)
    patch_available: bool = False
    hotfix_version: Optional[str] = None
    raw_signals: RawSignals
    ml_prediction: MlPrediction
    attribution_status: AttributionStatus
    attribution_note: str
    related_cves: Optional[list[str]] = None
    policy_tier: PolicyTier
    within_tier_score: float = Field(ge=0.0, le=100.0)
    rule_trace: list[str] = Field(default_factory=list)
    signal_conflicts: list[SignalConflict] = Field(default_factory=list)
    remediation_status: RemediationStatus = "DETECTED"
    patch_verified: bool = False
    residual_risk_flag: bool = False
    checklist: list[ChecklistItem] = Field(default_factory=list)
    audit_logs: list[AuditLogEntry] = Field(default_factory=list)
    grounded_narrative: str = ""


class PolicyWeights(BaseModel):
    w_threat: float = Field(default=0.35, ge=0.0, le=1.0)
    w_cvss: float = Field(default=0.15, ge=0.0, le=1.0)
    w_exposure: float = Field(default=0.20, ge=0.0, le=1.0)
    w_data: float = Field(default=0.15, ge=0.0, le=1.0)
    w_interaction: float = Field(default=0.08, ge=0.0, le=1.0)
    w_mgmt: float = Field(default=0.07, ge=0.0, le=1.0)
    tau_high: float = Field(default=0.35, ge=0.0, le=1.0)
    tau_med: float = Field(default=0.12, ge=0.0, le=1.0)


class RemediationUpdateRequest(BaseModel):
    actor: str = "analyst"
    reason: str = ""
    remediation_status: Optional[RemediationStatus] = None
    patch_verified: Optional[bool] = None
    checklist_updates: dict[str, bool] = Field(default_factory=dict)
    override_residual_guard: bool = False


class FindingIngestItem(BaseModel):
    cve_id: str
    title: str
    summary: str = ""
    asset_id: str
    product: Optional[str] = None
    exposure_window_days: int = Field(default=0, ge=0)
    patch_available: bool = False
    hotfix_version: Optional[str] = None
    raw_signals: RawSignals
    attribution_status: AttributionStatus = "NO_CONFIRMED_EXPLOITATION_EVIDENCE"
    attribution_note: str = "No confirmed exploitation evidence recorded as of ingest."
    ml_prob_kev_horizon: Optional[float] = Field(default=None, ge=0.0, le=1.0)
    related_cves: Optional[list[str]] = None
    unaffected_saas_only: bool = False


class FindingIngestRequest(BaseModel):
    findings: list[FindingIngestItem]
    actor: str = "ingest_api"


class PolicySimulateItem(BaseModel):
    finding_id: str
    cve_id: str
    asset_id: str
    previous_tier: PolicyTier
    previous_score: float
    simulated_tier: PolicyTier
    simulated_score: float
    rank_delta: int
    rule_trace: list[str]


class PolicySimulateResponse(BaseModel):
    weights: PolicyWeights
    results: list[PolicySimulateItem]


class SyncRequest(BaseModel):
    source: Literal["fixtures", "nvd", "kev", "epss", "cwe"] = "fixtures"


class SyncResponse(BaseModel):
    source: str
    status: str
    assets_loaded: int
    findings_loaded: int
    message: str


class BenchmarkModelResult(BaseModel):
    id: str
    name: str
    family: Literal["baseline", "ml"]
    reference: str
    pr_auc: float
    pr_auc_ci: list[float]
    roc_auc: float
    recall_1pct: float
    recall_5pct: float
    ndcg_50: float
    brier: Optional[float] = None
    ece: Optional[float] = None
    workload_reduction_80: float
    notes: str


class BenchmarkPayload(BaseModel):
    is_preview_mock: bool
    run_id: str
    cohort: str
    horizon_days: int
    decision_window: str
    base_rate: float
    disclaimer: str
    models: list[BenchmarkModelResult]
    pr_curve: list[dict[str, float]]
    calibration_curve: list[dict[str, float]]
    recall_at_k: list[dict[str, float]]
