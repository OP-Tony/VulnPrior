export type DeploymentType = "on_prem" | "self_hosted" | "saas_managed";
export type DataSensitivity = "low" | "medium" | "high" | "critical";
export type ProductScopeMatch = "affected" | "unaffected" | "unknown";
export type InteractionSubtype = "none" | "passive_view" | "active_click" | "local";

export type AttributionStatus =
  | "CONFIRMED_CVE_EXPLOITED"
  | "PRODUCT_EXPLOITED_CVE_UNCERTAIN"
  | "NO_CONFIRMED_EXPLOITATION_EVIDENCE";

export type PolicyTier =
  | "P0_EMERGENCY"
  | "P1_URGENT"
  | "P2_SCHEDULED_HIGH"
  | "P3_MONITOR"
  | "OUT_OF_SCOPE";

export type RemediationStatus =
  | "DETECTED"
  | "TRIAGED"
  | "PATCH_PENDING"
  | "PATCHED_UNVERIFIED"
  | "RESIDUAL_CHECKS_PENDING"
  | "CLOSED";

export type SignalConflictCode =
  | "HIGH_CVSS_LOW_EPSS"
  | "LOWER_CVSS_ACTIVE_EXPLOIT"
  | "CVSS_EPSS_DISAGREE_TREND"
  | "VENDOR_PRIORITY_MISMATCH"
  | "ATTRIBUTION_AMBIGUOUS"
  | "UNCONFIRMED_IMPACT_VIEW_TRIGGERED";

export interface Asset {
  id: string;
  name: string;
  product: string;
  version: string;
  deployment_type: DeploymentType;
  internet_exposed: boolean;
  data_sensitivity: DataSensitivity;
  is_management_plane: boolean;
  criticality: 1 | 2 | 3 | 4 | 5;
  auth_surface: "public" | "authenticated" | "admin_only" | "internal";
  compensating_controls: string[];
  owner: string;
  url?: string;
}

export interface SignalTimestamps {
  published_date: string;
  nvd_modified_date: string;
  first_known_exploitation_date: string | null;
  advisory_date: string | null;
  public_poc_date: string | null;
  epss_snapshot_date: string;
  kev_date_added: string | null;
}

export interface RawSignals {
  cvss_v31_score: number;
  cvss_vector: string;
  cwe_id: string;
  cwe_name: string;
  epss_score: number;
  epss_percentile: number;
  epss_delta_7d: number;
  epss_delta_30d: number;
  kev_listed: boolean;
  poc_available: boolean;
  is_unauth_network_rce: boolean;
  interaction_subtype: InteractionSubtype;
  vendor_exploit_confirmed: boolean;
  vendor_priority_raw: string | null;
  advisory_refs: { label: string; url: string; published: string }[];
  timestamps: SignalTimestamps;
}

export interface ShapContribution {
  feature: string;
  label: string;
  value: string;
  contribution: number; // positive increases KEV probability
}

export interface MlPrediction {
  model_version: string;
  horizon_days: number;
  status: "scored" | "bypassed_confirmed_kev";
  prob_kev_horizon: number | null; // 0..1
  base_rate: number;
  note: string;
  label_proxy_warning: string;
  shap_top: ShapContribution[];
}

export interface SignalConflict {
  code: SignalConflictCode;
  severity: "high" | "medium" | "info";
  title: string;
  message: string;
}

export interface ChecklistItem {
  id: string;
  label: string;
  category: "hotfix" | "forensics" | "secrets" | "sessions" | "scope";
  required: boolean;
  done: boolean;
  completed_at: string | null;
  completed_by: string | null;
}

export interface AuditLogEntry {
  id: string;
  actor: string;
  action: string;
  from_value?: string;
  to_value?: string;
  reason: string;
  created_at: string;
}

export interface Finding {
  finding_id: string;
  cve_id: string;
  title: string;
  summary: string;
  case_study_tag?: "CS1" | "CS2" | "CS3" | "CS4";
  asset_id: string;
  product_scope_match: ProductScopeMatch;
  scope_reason: string;
  exposure_window_days: number;
  patch_available: boolean;
  hotfix_version?: string;
  raw_signals: RawSignals;
  ml_prediction: MlPrediction;
  attribution_status: AttributionStatus;
  attribution_note: string;
  related_cves?: string[];
  policy_tier: PolicyTier;
  within_tier_score: number;
  rule_trace: string[];
  signal_conflicts: SignalConflict[];
  remediation_status: RemediationStatus;
  patch_verified: boolean;
  residual_risk_flag: boolean;
  checklist: ChecklistItem[];
  audit_logs: AuditLogEntry[];
  grounded_narrative: string;
}

export interface PolicyWeights {
  w_threat: number;      // default 0.35
  w_cvss: number;        // default 0.15
  w_exposure: number;    // default 0.20
  w_data: number;        // default 0.15
  w_interaction: number; // default 0.08
  w_mgmt: number;        // default 0.07
  tau_high: number;      // default 0.35
  tau_med: number;       // default 0.12
}

export interface BenchmarkModelResult {
  id: string;
  name: string;
  family: "baseline" | "ml";
  reference: string;
  pr_auc: number;
  pr_auc_ci: [number, number];
  roc_auc: number;
  recall_1pct: number;
  recall_5pct: number;
  ndcg_50: number;
  brier: number | null;
  ece: number | null;
  workload_reduction_80: number;
  notes: string;
}

export interface BenchmarkPayload {
  is_preview_mock: boolean;
  run_id: string;
  cohort: string;
  horizon_days: number;
  decision_window: string;
  base_rate: number;
  disclaimer: string;
  models: BenchmarkModelResult[];
  pr_curve: { recall: number; cvss: number; epss: number; ref1: number; m5_lgbm: number }[];
  calibration_curve: { predicted: number; observed_raw: number; observed_cal: number; ideal: number }[];
  recall_at_k: { budget_pct: number; cvss: number; epss: number; ref1: number; ref2: number; m5_lgbm: number }[];
}

export interface CaseStudyAssertion {
  id: "CS1" | "CS2" | "CS3" | "CS4";
  name: string;
  incident_ref: string;
  description: string;
  finding_ids: string[];
  checks: { label: string; passed: boolean; detail: string }[];
}
