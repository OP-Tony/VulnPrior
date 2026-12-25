"use client";

import React, { createContext, useContext, useEffect, useMemo, useState } from "react";
import { INITIAL_ASSETS, INITIAL_FINDINGS, MOCK_BENCHMARK } from "./mock-data";
import {
  DEFAULT_POLICY_WEIGHTS,
  evaluatePolicy,
} from "./policy-engine";
import type {
  Asset,
  BenchmarkPayload,
  Finding,
  PolicyWeights,
  ProductScopeMatch,
  RemediationStatus,
} from "./types";
import { generateId } from "./utils";

const STORAGE_KEY = "vulnprior_state_v1";

interface PersistedState {
  assets: Asset[];
  findings: Finding[];
  policyWeights: PolicyWeights;
}

export interface IngestFindingInput {
  cve_id: string;
  title: string;
  asset_id: string;
  cvss_v31_score: number;
  epss_score: number;
  kev_listed: boolean;
  cwe_id: string;
  product_scope_match: ProductScopeMatch;
  scope_reason?: string;
}

interface AppStateContextValue {
  hydrated: boolean;
  assets: Asset[];
  assetsById: Record<string, Asset>;
  findings: Finding[];
  policyWeights: PolicyWeights;
  benchmark: BenchmarkPayload;
  setPolicyWeights: (next: PolicyWeights) => void;
  resetPolicyWeights: () => void;
  toggleChecklistItem: (findingId: string, itemId: string, actor?: string) => void;
  updateRemediationStatus: (
    findingId: string,
    status: RemediationStatus,
    actor?: string,
    reason?: string
  ) => { ok: boolean; error?: string };
  addAsset: (asset: Omit<Asset, "id">) => Asset;
  updateAsset: (asset: Asset) => void;
  ingestFinding: (input: IngestFindingInput) => Finding;
  resetDemoState: () => void;
}

const AppStateContext = createContext<AppStateContextValue | null>(null);

function loadPersisted(): PersistedState | null {
  if (typeof window === "undefined") return null;
  try {
    const raw = window.localStorage.getItem(STORAGE_KEY);
    if (!raw) return null;
    const parsed = JSON.parse(raw) as Partial<PersistedState>;
    if (!Array.isArray(parsed.assets) || !Array.isArray(parsed.findings)) return null;
    return {
      assets: parsed.assets,
      findings: parsed.findings,
      policyWeights: { ...DEFAULT_POLICY_WEIGHTS, ...(parsed.policyWeights ?? {}) },
    };
  } catch {
    return null;
  }
}

export function AppStateProvider({ children }: { children: React.ReactNode }) {
  const [hydrated, setHydrated] = useState(false);
  const [assets, setAssets] = useState<Asset[]>(INITIAL_ASSETS);
  const [findings, setFindings] = useState<Finding[]>(INITIAL_FINDINGS);
  const [policyWeights, setPolicyWeightsState] = useState<PolicyWeights>(
    DEFAULT_POLICY_WEIGHTS
  );

  useEffect(() => {
    const saved = loadPersisted();
    if (saved) {
      setAssets(saved.assets);
      setFindings(saved.findings);
      setPolicyWeightsState(saved.policyWeights);
    }
    setHydrated(true);
  }, []);

  useEffect(() => {
    if (!hydrated || typeof window === "undefined") return;
    try {
      const payload: PersistedState = { assets, findings, policyWeights };
      window.localStorage.setItem(STORAGE_KEY, JSON.stringify(payload));
    } catch {
      // Ignore quota / private browsing errors gracefully
    }
  }, [assets, findings, policyWeights, hydrated]);

  const assetsById = useMemo(
    () => Object.fromEntries(assets.map((a) => [a.id, a])),
    [assets]
  );

  const setPolicyWeights = (next: PolicyWeights) => {
    setPolicyWeightsState(next);
  };

  const resetPolicyWeights = () => {
    setPolicyWeightsState(DEFAULT_POLICY_WEIGHTS);
  };

  const toggleChecklistItem = (
    findingId: string,
    itemId: string,
    actor = "Analyst"
  ) => {
    const now = new Date().toISOString();
    setFindings((prev) =>
      prev.map((f) => {
        if (f.finding_id !== findingId) return f;
        const checklist = f.checklist.map((item) => {
          if (item.id !== itemId) return item;
          const done = !item.done;
          return {
            ...item,
            done,
            completed_at: done ? now : null,
            completed_by: done ? actor : null,
          };
        });
        const targetItem = f.checklist.find((i) => i.id === itemId);
        const hotfixComplete = checklist
          .filter((i) => i.category === "hotfix" && i.required)
          .every((i) => i.done);
        const hasRequired = checklist.some((i) => i.required);
        const allReqComplete = checklist
          .filter((i) => i.required)
          .every((i) => i.done);
        const reopenedClosed =
          f.remediation_status === "CLOSED" && hasRequired && !allReqComplete;

        return {
          ...f,
          checklist,
          remediation_status: reopenedClosed
            ? "RESIDUAL_CHECKS_PENDING"
            : f.remediation_status,
          patch_verified: checklist.some((i) => i.category === "hotfix")
            ? hotfixComplete
            : f.patch_verified,
          residual_risk_flag: hasRequired ? !allReqComplete : f.residual_risk_flag,
          audit_logs: [
            {
              id: generateId("aud"),
              actor,
              action: reopenedClosed
                ? "REOPENED_BY_CHECKLIST"
                : targetItem?.done
                  ? "CHECKLIST_REOPENED"
                  : "CHECKLIST_COMPLETED",
              from_value: reopenedClosed ? "CLOSED" : undefined,
              to_value: reopenedClosed
                ? "RESIDUAL_CHECKS_PENDING"
                : targetItem?.label ?? itemId,
              reason: reopenedClosed
                ? `Mandatory item '${targetItem?.label ?? itemId}' reopened; finding returned to RESIDUAL_CHECKS_PENDING.`
                : targetItem?.done
                  ? "Item marked incomplete for re-verification."
                  : "Verification evidence confirmed by operator.",
              created_at: now,
            },
            ...f.audit_logs,
          ],
        };
      })
    );
  };

  const updateRemediationStatus = (
    findingId: string,
    status: RemediationStatus,
    actor = "Analyst",
    reason = "Updated from triage workflow"
  ): { ok: boolean; error?: string } => {
    const target = findings.find((f) => f.finding_id === findingId);
    if (!target) return { ok: false, error: "Finding not found." };

    if (status === "CLOSED") {
      const pendingRequired = target.checklist.filter((i) => i.required && !i.done);
      if (pendingRequired.length > 0) {
        return {
          ok: false,
          error: `Closure blocked: ${pendingRequired.length} required residual-risk check(s) remain incomplete.`,
        };
      }
    }

    const now = new Date().toISOString();
    setFindings((prev) =>
      prev.map((f) => {
        if (f.finding_id !== findingId) return f;
        return {
          ...f,
          remediation_status: status,
          residual_risk_flag: status === "CLOSED" ? false : f.residual_risk_flag,
          audit_logs: [
            {
              id: generateId("aud"),
              actor,
              action: "STATUS_CHANGED",
              from_value: f.remediation_status,
              to_value: status,
              reason,
              created_at: now,
            },
            ...f.audit_logs,
          ],
        };
      })
    );
    return { ok: true };
  };

  const addAsset = (assetInput: Omit<Asset, "id">): Asset => {
    const created: Asset = { ...assetInput, id: generateId("ast") };
    setAssets((prev) => [created, ...prev]);
    return created;
  };

  const updateAsset = (updated: Asset) => {
    setAssets((prev) => prev.map((a) => (a.id === updated.id ? updated : a)));
  };

  const ingestFinding = (input: IngestFindingInput): Finding => {
    const now = new Date().toISOString();
    const today = now.slice(0, 10);
    const asset = assetsById[input.asset_id];
    const cvssScore = Math.min(10, Math.max(0, Number(input.cvss_v31_score) || 0));
    const epssScore = Math.min(1, Math.max(0, Number(input.epss_score) || 0));
    const conflicts: Finding["signal_conflicts"] = [];

    // Parity with configs/policy.yaml and src/policy/conflicts.py (PRD Section 7.3)
    if (cvssScore >= 9.0 && epssScore < 0.05) {
      conflicts.push({
        code: "HIGH_CVSS_LOW_EPSS",
        severity: "medium",
        title: `High CVSS (${cvssScore.toFixed(1)}) with low EPSS (${(epssScore * 100).toFixed(1)}%)`,
        message: "Ingested finding shows high theoretical severity (CVSS >= 9.0) but low near-term EPSS (< 5%).",
      });
    }
    if (cvssScore < 7.0 && input.kev_listed) {
      conflicts.push({
        code: "LOWER_CVSS_ACTIVE_EXPLOIT",
        severity: "high",
        title: `Lower CVSS (${cvssScore.toFixed(1)}) with active exploitation`,
        message: "Preserved above CVSS-only filters due to confirmed CISA KEV listing.",
      });
    }

    const base: Finding = {
      finding_id: generateId("fnd"),
      cve_id: input.cve_id.trim().toUpperCase(),
      title: input.title.trim(),
      summary: `Manually ingested finding mapped to ${asset?.name ?? input.asset_id}.`,
      asset_id: input.asset_id,
      product_scope_match: input.product_scope_match,
      scope_reason:
        input.scope_reason?.trim() ||
        (input.product_scope_match === "unaffected"
          ? "Marked unaffected during ingest scope check."
          : "Product/version matched during manual ingest."),
      exposure_window_days: 0,
      patch_available: true,
      raw_signals: {
        cvss_v31_score: cvssScore,
        cvss_vector: "CVSS:3.1/AV:N/AC:L/PR:N/UI:N/S:U/C:H/I:H/A:H",
        cwe_id: input.cwe_id.trim().toUpperCase() || "CWE-20",
        cwe_name: "Ingested Scanner Finding",
        epss_score: epssScore,
        epss_percentile: Math.min(0.999, Math.max(0.1, epssScore * 0.95 + 0.04)),
        epss_delta_7d: 0,
        epss_delta_30d: 0,
        kev_listed: input.kev_listed,
        poc_available: input.kev_listed,
        is_unauth_network_rce: cvssScore >= 9.0,
        interaction_subtype: "none",
        vendor_exploit_confirmed: input.kev_listed,
        vendor_priority_raw: null,
        advisory_refs: [],
        timestamps: {
          published_date: today,
          nvd_modified_date: today,
          first_known_exploitation_date: input.kev_listed ? today : null,
          advisory_date: today,
          public_poc_date: null,
          epss_snapshot_date: today,
          kev_date_added: input.kev_listed ? today : null,
        },
      },
      ml_prediction: {
        model_version: "lgbm_cal_v1.0",
        horizon_days: 180,
        status: input.kev_listed ? "bypassed_confirmed_kev" : "scored",
        prob_kev_horizon: input.kev_listed
          ? null
          : Math.min(0.95, Math.max(0.015, Number((epssScore * 0.85 + 0.02).toFixed(3)))),
        base_rate: 0.018,
        note: input.kev_listed
          ? "Already KEV-listed; routed directly to Confirmed Exploitation track."
          : "Preview client-side heuristic placeholder until FastAPI ML service is connected.",
        label_proxy_warning:
          "Offline ML probabilities predict KEV inclusion within 180d — KEV is an incomplete proxy for exploitation.",
        shap_top: input.kev_listed
          ? []
          : [
              {
                feature: "epss_score",
                label: "EPSS snapshot",
                value: `${(epssScore * 100).toFixed(1)}%`,
                contribution: Number((epssScore * 0.4).toFixed(2)),
              },
              {
                feature: "cvss_base",
                label: "CVSS base score",
                value: cvssScore.toFixed(1),
                contribution: Number(((cvssScore - 5) * 0.02).toFixed(2)),
              },
            ],
      },
      attribution_status: input.kev_listed
        ? "CONFIRMED_CVE_EXPLOITED"
        : "NO_CONFIRMED_EXPLOITATION_EVIDENCE",
      attribution_note: input.kev_listed
        ? "Confirmed via KEV flag provided at ingest."
        : "No confirmed exploitation evidence recorded yet.",
      policy_tier: "P3_MONITOR",
      within_tier_score: 0,
      rule_trace: [],
      signal_conflicts: conflicts,
      remediation_status: "DETECTED",
      patch_verified: false,
      residual_risk_flag: input.kev_listed,
      checklist: input.kev_listed
        ? [
            {
              id: generateId("chk"),
              label: "Verify emergency patch build deployed on affected asset",
              category: "hotfix",
              required: true,
              done: false,
              completed_at: null,
              completed_by: null,
            },
            {
              id: generateId("chk"),
              label: "Review access logs for exploitation indicators",
              category: "forensics",
              required: true,
              done: false,
              completed_at: null,
              completed_by: null,
            },
          ]
        : [],
      audit_logs: [
        {
          id: generateId("aud"),
          actor: "Ingest Wizard",
          action: "FINDING_INGESTED",
          to_value: input.product_scope_match,
          reason: `Ingested into ${asset?.name ?? input.asset_id} via UI scope matcher.`,
          created_at: now,
        },
      ],
      grounded_narrative: `Ingested ${input.cve_id.toUpperCase()} for ${asset?.name ?? "selected asset"} with separate CVSS (${cvssScore.toFixed(1)}), EPSS (${(epssScore * 100).toFixed(1)}%), and KEV (${String(input.kev_listed)}) signals.`,
    };

    const evaluated = evaluatePolicy(base, asset, policyWeights);
    const created: Finding = {
      ...base,
      policy_tier: evaluated.tier,
      within_tier_score: evaluated.within_tier_score,
      rule_trace: evaluated.rule_trace,
    };

    setFindings((prev) => [created, ...prev]);
    return created;
  };

  const resetDemoState = () => {
    setAssets(INITIAL_ASSETS);
    setFindings(INITIAL_FINDINGS);
    setPolicyWeightsState(DEFAULT_POLICY_WEIGHTS);
    if (typeof window !== "undefined") {
      window.localStorage.removeItem(STORAGE_KEY);
    }
  };

  return (
    <AppStateContext.Provider
      value={{
        hydrated,
        assets,
        assetsById,
        findings,
        policyWeights,
        benchmark: MOCK_BENCHMARK,
        setPolicyWeights,
        resetPolicyWeights,
        toggleChecklistItem,
        updateRemediationStatus,
        addAsset,
        updateAsset,
        ingestFinding,
        resetDemoState,
      }}
    >
      {children}
    </AppStateContext.Provider>
  );
}

export function useAppState(): AppStateContextValue {
  const ctx = useContext(AppStateContext);
  if (!ctx) {
    throw new Error("useAppState must be used inside AppStateProvider");
  }
  return ctx;
}
