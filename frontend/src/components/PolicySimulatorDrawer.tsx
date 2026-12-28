"use client";

import { useEffect, useMemo } from "react";
import { RotateCcw, SlidersHorizontal, X, ArrowUpRight, ArrowDownRight } from "lucide-react";
import {
  DEFAULT_POLICY_WEIGHTS,
  evaluatePolicy,
  sortFindingsByPolicy,
} from "@/lib/policy-engine";
import { useAppState } from "@/lib/store";
import type { PolicyWeights } from "@/lib/types";
import { TierBadge } from "./SignalBadges";

interface SliderRowProps {
  label: string;
  hint: string;
  value: number;
  min: number;
  max: number;
  step: number;
  unit?: "pct" | "w";
  onChange: (v: number) => void;
}

function SliderRow({
  label,
  hint,
  value,
  min,
  max,
  step,
  unit = "w",
  onChange,
}: SliderRowProps) {
  return (
    <div className="space-y-1.5">
      <div className="flex items-center justify-between gap-2">
        <div>
          <div className="text-xs font-semibold text-fg">{label}</div>
          <div className="text-[10.5px] text-fg-subtle">{hint}</div>
        </div>
        <span className="rounded border border-border bg-surface-2 px-1.5 py-0.5 font-mono text-[11px] font-bold tabular-nums text-fg">
          {unit === "pct" ? `${Math.round(value * 100)}%` : value.toFixed(2)}
        </span>
      </div>
      <input
        type="range"
        className="vp-slider w-full"
        min={min}
        max={max}
        step={step}
        value={value}
        onChange={(e) => onChange(parseFloat(e.target.value))}
      />
    </div>
  );
}

/**
 * Non-blocking What-If Policy Dock: light overlay lets you literally watch
 * the Risk Exchange, Radar, and Board re-rank live while dragging sliders.
 */
export function PolicySimulatorDrawer({
  open,
  onClose,
}: {
  open: boolean;
  onClose: () => void;
}) {
  const { findings, assetsById, policyWeights, setPolicyWeights, resetPolicyWeights } =
    useAppState();

  const deltas = useMemo(() => {
    const baseSorted = sortFindingsByPolicy(findings, assetsById, DEFAULT_POLICY_WEIGHTS);
    const liveSorted = sortFindingsByPolicy(findings, assetsById, policyWeights);

    const baseRank = new Map(baseSorted.map((x, idx) => [x.finding.finding_id, idx + 1]));
    const liveRank = new Map(liveSorted.map((x, idx) => [x.finding.finding_id, idx + 1]));

    return findings
      .map((f) => {
        const asset = assetsById[f.asset_id];
        const baseEval = evaluatePolicy(f, asset, DEFAULT_POLICY_WEIGHTS);
        const liveEval = evaluatePolicy(f, asset, policyWeights);
        const rankShift = (baseRank.get(f.finding_id) ?? 0) - (liveRank.get(f.finding_id) ?? 0);
        const scoreShift =
          Math.round((liveEval.within_tier_score - baseEval.within_tier_score) * 10) / 10;
        return { finding: f, baseEval, liveEval, rankShift, scoreShift };
      })
      .filter(
        (d) =>
          d.baseEval.tier !== d.liveEval.tier ||
          Math.abs(d.rankShift) > 0 ||
          Math.abs(d.scoreShift) >= 0.5
      )
      .sort((a, b) => Math.abs(b.scoreShift) - Math.abs(a.scoreShift))
      .slice(0, 6);
  }, [findings, assetsById, policyWeights]);

  useEffect(() => {
    if (!open) return;
    const onKey = (e: KeyboardEvent) => {
      if (e.key === "Escape") onClose();
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [open, onClose]);

  if (!open) return null;

  const setKey = <K extends keyof PolicyWeights>(key: K, val: number) => {
    setPolicyWeights({ ...policyWeights, [key]: val });
  };

  const applyPreset = (preset: "default" | "cvss_heavy" | "threat_first" | "exposed") => {
    if (preset === "default") {
      resetPolicyWeights();
      return;
    }
    if (preset === "cvss_heavy") {
      setPolicyWeights({
        ...DEFAULT_POLICY_WEIGHTS,
        w_threat: 0.15,
        w_cvss: 0.55,
        w_exposure: 0.12,
        w_data: 0.1,
        w_interaction: 0.04,
        w_mgmt: 0.04,
      });
      return;
    }
    if (preset === "exposed") {
      setPolicyWeights({
        ...DEFAULT_POLICY_WEIGHTS,
        w_threat: 0.3,
        w_cvss: 0.05,
        w_exposure: 0.42,
        w_data: 0.13,
        w_interaction: 0.05,
        w_mgmt: 0.05,
      });
      return;
    }
    setPolicyWeights({
      ...DEFAULT_POLICY_WEIGHTS,
      w_threat: 0.58,
      w_cvss: 0.04,
      w_exposure: 0.2,
      w_data: 0.1,
      w_interaction: 0.04,
      w_mgmt: 0.04,
      tau_high: 0.26,
      tau_med: 0.1,
    });
  };

  return (
    <div className="fixed inset-y-0 right-0 z-50 flex pointer-events-none">
      <aside className="pointer-events-auto flex h-full w-full max-w-[390px] flex-col border-l border-border-strong bg-surface shadow-2xl animate-slide-in-right">
        {/* Header */}
        <div className="flex items-start justify-between gap-3 border-b border-border bg-surface-2/60 px-5 py-4">
          <div>
            <div className="flex items-center gap-2 font-display text-base font-bold">
              <SlidersHorizontal className="h-4 w-4 text-accent" />
              Live Policy Dock
            </div>
            <p className="mt-0.5 text-[11px] text-fg-muted">
              Drag any slider — watch the queue and radar shift live on the left.
            </p>
          </div>
          <button
            type="button"
            onClick={onClose}
            className="rounded p-1.5 text-fg-muted hover:bg-surface-3 hover:text-fg"
            aria-label="Close simulator"
          >
            <X className="h-4 w-4" />
          </button>
        </div>

        {/* Body */}
        <div className="flex-1 overflow-y-auto px-5 py-4 space-y-5">
          {/* Quick Presets */}
          <div className="space-y-2">
            <div className="font-mono text-[9.5px] font-bold uppercase tracking-[0.16em] text-fg-subtle">
              Scenario Presets
            </div>
            <div className="grid grid-cols-2 gap-1.5">
              <button
                type="button"
                onClick={() => applyPreset("default")}
                className="rounded border border-border bg-surface-2 px-2.5 py-2 text-[11px] font-semibold text-fg transition hover:border-accent-border"
              >
                Balanced SOC
              </button>
              <button
                type="button"
                onClick={() => applyPreset("threat_first")}
                className="rounded border border-border bg-surface-2 px-2.5 py-2 text-[11px] font-semibold text-fg transition hover:border-accent-border"
              >
                Threat-First
              </button>
              <button
                type="button"
                onClick={() => applyPreset("exposed")}
                className="rounded border border-border bg-surface-2 px-2.5 py-2 text-[11px] font-semibold text-fg transition hover:border-accent-2-border"
              >
                Exposed-First
              </button>
              <button
                type="button"
                onClick={() => applyPreset("cvss_heavy")}
                className="rounded border border-border bg-surface-2 px-2.5 py-2 text-[11px] font-semibold text-fg transition hover:border-rose-500/45"
              >
                CVSS-Heavy
              </button>
            </div>
          </div>

          {/* Weights */}
          <div className="space-y-3.5">
            <div className="font-mono text-[9.5px] font-bold uppercase tracking-[0.16em] text-fg-subtle">
              Within-Tier Weights
            </div>
            <SliderRow
              label="Threat / ML Likelihood"
              hint="KEV / EPSS / calibrated P(KEV)"
              value={policyWeights.w_threat}
              min={0}
              max={0.8}
              step={0.05}
              onChange={(v) => setKey("w_threat", v)}
            />
            <SliderRow
              label="CVSS Technical Severity"
              hint="Raw technical impact baseline"
              value={policyWeights.w_cvss}
              min={0}
              max={0.8}
              step={0.05}
              onChange={(v) => setKey("w_cvss", v)}
            />
            <SliderRow
              label="Internet Exposure"
              hint="Public vs VPN / internal"
              value={policyWeights.w_exposure}
              min={0}
              max={0.5}
              step={0.02}
              onChange={(v) => setKey("w_exposure", v)}
            />
            <SliderRow
              label="Data Sensitivity"
              hint="Asset criticality & data class"
              value={policyWeights.w_data}
              min={0}
              max={0.4}
              step={0.02}
              onChange={(v) => setKey("w_data", v)}
            />
            <SliderRow
              label="Interaction Subtype"
              hint="None / passive view / active click"
              value={policyWeights.w_interaction}
              min={0}
              max={0.3}
              step={0.02}
              onChange={(v) => setKey("w_interaction", v)}
            />
            <SliderRow
              label="Management Plane"
              hint="Admin UI / gateway blast radius"
              value={policyWeights.w_mgmt}
              min={0}
              max={0.3}
              step={0.02}
              onChange={(v) => setKey("w_mgmt", v)}
            />
          </div>

          {/* Thresholds */}
          <div className="space-y-3.5 border-t border-border pt-4">
            <div className="font-mono text-[9.5px] font-bold uppercase tracking-[0.16em] text-fg-subtle">
              Tier Thresholds
            </div>
            <SliderRow
              label="tau_high (P1 Escalation)"
              hint="ML P(KEV 180d) threshold for P1_URGENT"
              value={policyWeights.tau_high}
              min={0.15}
              max={0.8}
              step={0.01}
              unit="pct"
              onChange={(v) => setKey("tau_high", Math.max(v, policyWeights.tau_med + 0.05))}
            />
            <SliderRow
              label="tau_med (P2 Escalation)"
              hint="ML P(KEV 180d) threshold for P2_SCHEDULED_HIGH"
              value={policyWeights.tau_med}
              min={0.03}
              max={0.45}
              step={0.01}
              unit="pct"
              onChange={(v) => setKey("tau_med", Math.min(v, policyWeights.tau_high - 0.05))}
            />
          </div>

          {/* Live Impact Preview */}
          <div className="space-y-2 border-t border-border pt-4">
            <div className="flex items-center justify-between">
              <div className="font-mono text-[9.5px] font-bold uppercase tracking-[0.16em] text-fg-subtle">
                Live Delta Tape
              </div>
              <span className="font-mono text-[10px] font-semibold text-accent-2">
                {deltas.length} moved
              </span>
            </div>
            {deltas.length === 0 ? (
              <div className="rounded border border-dashed border-border p-3 text-center text-[11px] text-fg-muted">
                Using default balanced policy weights.
              </div>
            ) : (
              <div className="space-y-1.5">
                {deltas.map((d) => (
                  <div
                    key={d.finding.finding_id}
                    className="rounded border border-border bg-surface-2/60 p-2.5 text-xs space-y-1"
                  >
                    <div className="flex items-center justify-between gap-2">
                      <span className="font-mono font-bold text-fg">{d.finding.cve_id}</span>
                      <span
                        className={`inline-flex items-center gap-0.5 font-mono text-[11px] font-bold tabular-nums ${
                          d.scoreShift >= 0
                            ? "text-emerald-600 dark:text-emerald-400"
                            : "text-rose-600 dark:text-rose-400"
                        }`}
                      >
                        {d.scoreShift >= 0 ? (
                          <ArrowUpRight className="h-3.5 w-3.5" />
                        ) : (
                          <ArrowDownRight className="h-3.5 w-3.5" />
                        )}
                        {d.scoreShift >= 0 ? "+" : ""}
                        {d.scoreShift.toFixed(1)}
                      </span>
                    </div>
                    <div className="flex items-center justify-between gap-2 text-[10.5px] text-fg-muted">
                      <TierBadge tier={d.liveEval.tier} short />
                      <span>
                        {d.rankShift > 0
                          ? `▲ +${d.rankShift} rank`
                          : d.rankShift < 0
                            ? `▼ ${d.rankShift} rank`
                            : "Same rank"}
                      </span>
                    </div>
                  </div>
                ))}
              </div>
            )}
          </div>
        </div>

        {/* Footer */}
        <div className="flex items-center justify-between border-t border-border bg-surface-2/60 px-5 py-3">
          <button
            type="button"
            onClick={resetPolicyWeights}
            className="inline-flex items-center gap-1.5 rounded border border-border px-2.5 py-1.5 text-xs font-medium text-fg-muted hover:text-fg hover:border-border-strong"
          >
            <RotateCcw className="h-3.5 w-3.5" />
            Reset
          </button>
          <button
            type="button"
            onClick={onClose}
            className="btn-accent rounded px-4 py-1.5 text-xs font-bold"
          >
            Done
          </button>
        </div>
      </aside>
    </div>
  );
}
