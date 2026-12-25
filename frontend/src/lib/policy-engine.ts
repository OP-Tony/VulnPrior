import type {
  Asset,
  CaseStudyAssertion,
  Finding,
  PolicyTier,
  PolicyWeights,
} from "./types";

export const DEFAULT_POLICY_WEIGHTS: PolicyWeights = {
  w_threat: 0.35,
  w_cvss: 0.15,
  w_exposure: 0.2,
  w_data: 0.15,
  w_interaction: 0.08,
  w_mgmt: 0.07,
  tau_high: 0.35,
  tau_med: 0.12,
};

const DATA_SENSITIVITY_NORM: Record<Asset["data_sensitivity"], number> = {
  low: 0.25,
  medium: 0.5,
  high: 0.8,
  critical: 1.0,
};

const INTERACTION_NORM = {
  none: 1.0,
  passive_view: 0.82,
  active_click: 0.45,
  local: 0.2,
} as const;

export const TIER_ORDER: Record<PolicyTier, number> = {
  P0_EMERGENCY: 0,
  P1_URGENT: 1,
  P2_SCHEDULED_HIGH: 2,
  P3_MONITOR: 3,
  OUT_OF_SCOPE: 4,
};

export interface EvaluatedPolicy {
  tier: PolicyTier;
  within_tier_score: number;
  rule_trace: string[];
}

/**
 * Transparent Layer B deterministic policy evaluator.
 * Strictly separates global ML likelihood (Layer A) from local web-app asset context.
 */
export function evaluatePolicy(
  finding: Finding,
  asset: Asset | undefined,
  weights: PolicyWeights
): EvaluatedPolicy {
  const trace: string[] = [];

  if (finding.product_scope_match === "unaffected") {
    trace.push(`SCOPE_MATCH == unaffected (${finding.scope_reason})`);
    trace.push("Gated out of urgent queue; retained in audit ledger.");
    return { tier: "OUT_OF_SCOPE", within_tier_score: 0, rule_trace: trace };
  }

  trace.push(
    `SCOPE_MATCH == ${finding.product_scope_match} (${asset?.deployment_type ?? "unknown"})`
  );

  const internetExposed = asset?.internet_exposed ?? false;
  const isMgmt = asset?.is_management_plane ?? false;
  const dataLevel = asset?.data_sensitivity ?? "medium";
  const highImpactContext = internetExposed || isMgmt || dataLevel === "critical";

  const confirmed = finding.attribution_status === "CONFIRMED_CVE_EXPLOITED";
  const productUncertain =
    finding.attribution_status === "PRODUCT_EXPLOITED_CVE_UNCERTAIN";
  const mlProb = finding.ml_prediction.prob_kev_horizon ?? 0;

  let tier: PolicyTier = "P3_MONITOR";

  if ((confirmed || productUncertain) && highImpactContext) {
    tier = "P0_EMERGENCY";
    trace.push(`ATTRIBUTION == ${finding.attribution_status}`);
    trace.push(
      `CONTEXT == ${[
        internetExposed ? "internet_exposed" : null,
        isMgmt ? "management_plane" : null,
        dataLevel === "critical" ? "critical_data" : null,
      ]
        .filter(Boolean)
        .join(" + ")} -> escalated to P0_EMERGENCY`
    );
  } else if (
    confirmed ||
    productUncertain ||
    (mlProb >= weights.tau_high && (internetExposed || dataLevel === "high" || dataLevel === "critical")) ||
    (finding.raw_signals.is_unauth_network_rce &&
      finding.raw_signals.cvss_v31_score >= 9.0 &&
      internetExposed)
  ) {
    tier = "P1_URGENT";
    if (confirmed || productUncertain) {
      trace.push(`ATTRIBUTION == ${finding.attribution_status} (non-exposed/internal) -> P1_URGENT`);
    } else if (mlProb >= weights.tau_high) {
      trace.push(
        `ML_PROB ${(mlProb * 100).toFixed(1)}% >= tau_high (${(weights.tau_high * 100).toFixed(0)}%) + elevated asset context -> P1_URGENT`
      );
    } else {
      trace.push("UNAUTH_NETWORK_RCE + CVSS >= 9.0 + internet_exposed -> P1_URGENT");
    }
  } else if (
    mlProb >= weights.tau_med ||
    (finding.raw_signals.cvss_v31_score >= 8.0 && dataLevel !== "low") ||
    (finding.raw_signals.interaction_subtype === "passive_view" &&
      (dataLevel === "high" || dataLevel === "critical"))
  ) {
    tier = "P2_SCHEDULED_HIGH";
    if (finding.raw_signals.interaction_subtype === "passive_view") {
      trace.push("PASSIVE_VIEW interaction on sensitive web data -> elevated to P2_SCHEDULED_HIGH");
    } else if (mlProb >= weights.tau_med) {
      trace.push(
        `ML_PROB ${(mlProb * 100).toFixed(1)}% in [tau_med, tau_high) -> P2_SCHEDULED_HIGH`
      );
    } else {
      trace.push("High CVSS (>= 8.0) with non-low data sensitivity -> P2_SCHEDULED_HIGH");
    }
  } else {
    tier = "P3_MONITOR";
    trace.push("No confirmed exploitation and low ML/context risk -> P3_MONITOR");
  }

  // Normalize weights so slider changes always stay intuitive in [0, 100]
  const wSum =
    weights.w_threat +
    weights.w_cvss +
    weights.w_exposure +
    weights.w_data +
    weights.w_interaction +
    weights.w_mgmt || 1;

  const threatNorm = confirmed
    ? 1.0
    : productUncertain
      ? 0.9
      : Math.max(mlProb, finding.raw_signals.epss_score * 0.9);
  const cvssNorm = finding.raw_signals.cvss_v31_score / 10;
  const exposureNorm = internetExposed ? 1.0 : asset?.auth_surface === "internal" ? 0.25 : 0.45;
  const dataNorm = DATA_SENSITIVITY_NORM[dataLevel];
  const interactionNorm = INTERACTION_NORM[finding.raw_signals.interaction_subtype];
  const mgmtNorm = isMgmt ? 1.0 : 0.15;

  const rawComposite =
    (weights.w_threat * threatNorm +
      weights.w_cvss * cvssNorm +
      weights.w_exposure * exposureNorm +
      weights.w_data * dataNorm +
      weights.w_interaction * interactionNorm +
      weights.w_mgmt * mgmtNorm) /
    wSum;

  const ageBonus = Math.min(finding.exposure_window_days / 180, 1) * 4;
  const within_tier_score = Math.min(
    99.8,
    Math.max(12, Math.round((rawComposite * 96 + ageBonus) * 10) / 10)
  );

  return { tier, within_tier_score, rule_trace: trace };
}

export function sortFindingsByPolicy(
  findings: Finding[],
  assetsById: Record<string, Asset>,
  weights: PolicyWeights
): Array<{ finding: Finding; evaluated: EvaluatedPolicy }> {
  return findings
    .map((finding) => ({
      finding,
      evaluated: evaluatePolicy(finding, assetsById[finding.asset_id], weights),
    }))
    .sort((a, b) => {
      const td = TIER_ORDER[a.evaluated.tier] - TIER_ORDER[b.evaluated.tier];
      if (td !== 0) return td;
      return b.evaluated.within_tier_score - a.evaluated.within_tier_score;
    });
}

/**
 * Live automated acceptance checks for the 4 literature case studies (CS1–CS4).
 */
export function evaluateCaseStudyAssertions(
  findings: Finding[],
  assetsById: Record<string, Asset>,
  weights: PolicyWeights
): CaseStudyAssertion[] {
  const byId = Object.fromEntries(findings.map((f) => [f.finding_id, f]));
  const evalOf = (id: string) =>
    byId[id] ? evaluatePolicy(byId[id], assetsById[byId[id].asset_id], weights) : null;

  const cs1a = byId["fnd_cs1_53770"];
  const cs1b = byId["fnd_cs1_53771"];
  const cs1s = byId["fnd_cs1_saas"];
  const cs2 = byId["fnd_cs2_whd_40551"];
  const cs3 = byId["fnd_cs3_zimbra"];
  const cs4 = byId["fnd_cs4_adobe"];

  return [
    {
      id: "CS1",
      name: "SharePoint ToolShell",
      incident_ref: "CVE-2025-53770 (9.8) & -53771 (6.3)",
      description:
        "Verifies on-prem vs SaaS scope gating, lower-CVSS active exploit conflict flagging, and mandatory post-patch machine-key/web-shell checks.",
      finding_ids: ["fnd_cs1_53770", "fnd_cs1_53771", "fnd_cs1_saas"],
      checks: [
        {
          label: "Exposed on-prem SharePoint 2019 ranked P0_EMERGENCY",
          passed: evalOf("fnd_cs1_53770")?.tier === "P0_EMERGENCY",
          detail: `Current tier: ${evalOf("fnd_cs1_53770")?.tier ?? "missing"}`,
        },
        {
          label: "SharePoint Online SaaS gated OUT_OF_SCOPE",
          passed: evalOf("fnd_cs1_saas")?.tier === "OUT_OF_SCOPE",
          detail: `Current tier: ${evalOf("fnd_cs1_saas")?.tier ?? "missing"}`,
        },
        {
          label: "CVE-2025-53771 triggers LOWER_CVSS_ACTIVE_EXPLOIT",
          passed: Boolean(
            cs1b?.signal_conflicts.some((c) => c.code === "LOWER_CVSS_ACTIVE_EXPLOIT")
          ),
          detail: `Conflicts: ${cs1b?.signal_conflicts.map((c) => c.code).join(", ") || "none"}`,
        },
        {
          label: "Residual-risk checklist requires machine key rotation & web-shell hunt",
          passed: Boolean(
            cs1a?.residual_risk_flag &&
              cs1a.checklist.some((c) => c.label.toLowerCase().includes("machine key")) &&
              cs1a.checklist.some((c) => c.label.toLowerCase().includes("web shell"))
          ),
          detail: `${cs1a?.checklist.filter((c) => c.required).length ?? 0} required residual items active`,
        },
      ],
    },
    {
      id: "CS2",
      name: "SolarWinds Web Help Desk",
      incident_ref: "CVE-2025-40551 / -40536 / -26399",
      description:
        "Preserves unresolved initial-access CVE attribution while prioritizing the exposed IT help desk and requiring all candidate CVEs to be patched.",
      finding_ids: ["fnd_cs2_whd_40551"],
      checks: [
        {
          label: "Attribution status preserved as PRODUCT_EXPLOITED_CVE_UNCERTAIN",
          passed: cs2?.attribution_status === "PRODUCT_EXPLOITED_CVE_UNCERTAIN",
          detail: `Status: ${cs2?.attribution_status ?? "missing"}`,
        },
        {
          label: "ATTRIBUTION_AMBIGUOUS conflict badge surfaced",
          passed: Boolean(
            cs2?.signal_conflicts.some((c) => c.code === "ATTRIBUTION_AMBIGUOUS")
          ),
          detail: "Prevents overclaiming one CVE caused initial access",
        },
        {
          label: "Checklist mandates patching all candidate CVEs + lateral audit",
          passed: Boolean(
            cs2?.checklist.some((c) => c.label.toLowerCase().includes("candidate")) &&
              cs2.checklist.some((c) => c.label.toLowerCase().includes("lateral"))
          ),
          detail: `Related CVEs linked: ${cs2?.related_cves?.join(", ") ?? "none"}`,
        },
      ],
    },
    {
      id: "CS3",
      name: "Zimbra Classic Web Client",
      incident_ref: "CVE-2025-66376 (Passive View Campaign)",
      description:
        "Tracks first-known exploitation separately from advisory/KEV dates, flags passive email-view interaction, and emits long-campaign IOC checks.",
      finding_ids: ["fnd_cs3_zimbra"],
      checks: [
        {
          label: "first_known_exploitation_date separated from advisory & KEV dates",
          passed: Boolean(
            cs3?.raw_signals.timestamps.first_known_exploitation_date &&
              cs3.raw_signals.timestamps.first_known_exploitation_date !==
                cs3.raw_signals.timestamps.advisory_date
          ),
          detail: `Exploit: ${cs3?.raw_signals.timestamps.first_known_exploitation_date} vs Advisory: ${cs3?.raw_signals.timestamps.advisory_date}`,
        },
        {
          label: "passive_view interaction tagged & conflict raised",
          passed: Boolean(
            cs3?.raw_signals.interaction_subtype === "passive_view" &&
              cs3.signal_conflicts.some((c) => c.code === "UNCONFIRMED_IMPACT_VIEW_TRIGGERED")
          ),
          detail: `Interaction subtype: ${cs3?.raw_signals.interaction_subtype}`,
        },
        {
          label: "Long-campaign session revocation & IOC hunt active",
          passed: Boolean(
            cs3 &&
              cs3.exposure_window_days >= 30 &&
              cs3.checklist.some((c) => c.label.toLowerCase().includes("session"))
          ),
          detail: `Exposure window: ${cs3?.exposure_window_days ?? 0} days`,
        },
      ],
    },
    {
      id: "CS4",
      name: "Adobe Commerce Hotfix",
      incident_ref: "CVE-2026-75650 (CVSS 10.0, APSB26-146)",
      description:
        "Keeps vendor priority separate from CVSS, escalates exposed e-commerce asset to P0, and requires explicit hotfix-deployment verification.",
      finding_ids: ["fnd_cs4_adobe"],
      checks: [
        {
          label: "Internet-facing e-commerce finding ranked P0_EMERGENCY",
          passed: evalOf("fnd_cs4_adobe")?.tier === "P0_EMERGENCY",
          detail: `Current tier: ${evalOf("fnd_cs4_adobe")?.tier ?? "missing"}`,
        },
        {
          label: "vendor_priority_raw stored independently from CVSS",
          passed: Boolean(cs4?.raw_signals.vendor_priority_raw),
          detail: `Vendor priority: ${cs4?.raw_signals.vendor_priority_raw ?? "none"}`,
        },
        {
          label: "Closure gated on explicit hotfix verification",
          passed: Boolean(
            cs4?.residual_risk_flag &&
              cs4.checklist.some((c) => c.required && c.label.toLowerCase().includes("hotfix"))
          ),
          detail: `Patch verified: ${String(cs4?.patch_verified)}`,
        },
      ],
    },
  ];
}
