"use client";

import React from "react";
import Link from "next/link";
import {
  AlertTriangle,
  ArrowUpRight,
  CalendarClock,
  CheckCircle2,
  Circle,
  Crosshair,
  Lock,
  Sparkles,
  X,
} from "lucide-react";
import { useAppState } from "@/lib/store";
import { evaluatePolicy } from "@/lib/policy-engine";
import { cn, formatScore, formatShortDate } from "@/lib/utils";
import {
  AttributionBadge,
  ConflictPill,
  RemediationBadge,
  TierBadge,
} from "./SignalBadges";
import { SignalTugOfWar } from "./SignalTugOfWar";

/**
 * Docked CRM/JARVIS Dossier Inspector (or slide-over peek drawer on Board/mobile).
 * Lets visitors explore any CVE deeply without losing their place in the queue.
 */
export function DossierInspector({
  findingId,
  variant = "docked",
  onClose,
}: {
  findingId: string | null;
  variant?: "docked" | "drawer";
  onClose?: () => void;
}) {
  const { findings, assetsById, policyWeights, toggleChecklistItem } = useAppState();
  const finding = findings.find((f) => f.finding_id === findingId) ?? null;

  if (!finding) {
    if (variant === "drawer") return null;
    return (
      <div className="desk-panel rounded-lg p-8 flex flex-col items-center justify-center text-center gap-2 min-h-[420px]">
        <Crosshair className="h-6 w-6 text-accent-2 opacity-70" />
        <div className="font-display text-sm font-bold text-fg">No finding locked</div>
        <p className="text-xs text-fg-subtle max-w-[240px]">
          Select any row, board card, or radar node to open its live signal dossier.
        </p>
      </div>
    );
  }

  const asset = assetsById[finding.asset_id];
  const evaluated = evaluatePolicy(finding, asset, policyWeights);
  const reqTotal = finding.checklist.filter((c) => c.required).length;
  const reqDone = finding.checklist.filter((c) => c.required && c.done).length;
  const topShap = finding.ml_prediction.shap_top.slice(0, 4);
  const maxAbsShap = Math.max(
    0.05,
    ...topShap.map((s) => Math.abs(s.contribution))
  );

  const inner = (
    <div className="flex h-full flex-col">
      {/* Specimen Header */}
      <div className="flex items-start justify-between gap-3 border-b border-border px-4 py-3.5 bg-surface-2/50">
        <div className="min-w-0 space-y-1.5">
          <div className="flex flex-wrap items-center gap-1.5">
            <span className="inline-flex items-center gap-1 font-mono text-[9.5px] font-bold uppercase tracking-widest text-accent-2">
              <Crosshair className="h-3 w-3" />
              Dossier Lock
            </span>
            <span className="font-mono text-xs font-bold text-fg">{finding.cve_id}</span>
            {finding.case_study_tag && (
              <span className="rounded border border-accent-border bg-accent-soft px-1.5 py-0.5 font-mono text-[9px] font-bold text-accent">
                {finding.case_study_tag}
              </span>
            )}
          </div>
          <h3 className="font-display text-[15px] font-bold leading-snug text-fg">
            {finding.title}
          </h3>
          <div className="flex flex-wrap items-center gap-1.5">
            <TierBadge tier={evaluated.tier} short />
            <RemediationBadge status={finding.remediation_status} />
            <AttributionBadge status={finding.attribution_status} compact />
          </div>
        </div>

        <div className="flex flex-col items-end gap-1.5 shrink-0">
          {onClose && (
            <button
              type="button"
              onClick={onClose}
              className="rounded p-1 text-fg-subtle hover:bg-surface-3 hover:text-fg"
              aria-label="Close dossier"
            >
              <X className="h-4 w-4" />
            </button>
          )}
          <div className="text-right">
            <div className="font-mono text-[9px] uppercase tracking-wider text-fg-subtle">
              Score
            </div>
            <div className="font-display text-2xl font-bold leading-none tabular-nums text-accent">
              {evaluated.tier === "OUT_OF_SCOPE"
                ? "—"
                : formatScore(evaluated.within_tier_score, 1)}
            </div>
          </div>
        </div>
      </div>

      {/* Scrollable Body */}
      <div className="flex-1 overflow-y-auto px-4 py-4 space-y-4">
        {/* Asset Context Strip */}
        <div className="flex flex-wrap items-center justify-between gap-2 rounded border border-border bg-surface-2/60 px-3 py-2 text-[11px]">
          <div className="min-w-0">
            <span className="font-semibold text-fg">{asset?.name ?? finding.asset_id}</span>
            <span className="text-fg-subtle font-mono ml-1.5">
              {asset?.deployment_type}
            </span>
          </div>
          <span
            className={cn(
              "rounded px-1.5 py-0.5 font-mono text-[9.5px] font-bold uppercase",
              asset?.internet_exposed
                ? "bg-rose-500/14 text-rose-700 dark:text-rose-300"
                : "bg-emerald-500/12 text-emerald-700 dark:text-emerald-300"
            )}
          >
            {asset?.internet_exposed ? "Internet-Facing" : "Internal Only"}
          </span>
        </div>

        {/* Signature Uncollapsed Signal Tug-of-War */}
        <div className="rounded border border-border bg-surface p-3">
          <SignalTugOfWar finding={finding} compact />
        </div>

        {/* Human Evidence Summary */}
        <div className="rounded border border-accent-2-border bg-accent-2-soft px-3 py-2.5 space-y-1">
          <div className="flex items-center gap-1.5 font-mono text-[9.5px] font-bold uppercase tracking-wider text-accent-2">
            <Sparkles className="h-3 w-3" />
            Grounded Evidence Brief
          </div>
          <p className="text-[11.5px] leading-relaxed text-fg-muted">
            {finding.grounded_narrative}
          </p>
        </div>

        {/* Active Signal Conflicts */}
        {finding.signal_conflicts.length > 0 && (
          <div className="space-y-2">
            <div className="flex items-center gap-1.5 font-mono text-[9.5px] font-bold uppercase tracking-[0.14em] text-fg-subtle">
              <AlertTriangle className="h-3 w-3 text-accent" />
              Disagreements ({finding.signal_conflicts.length})
            </div>
            <div className="space-y-1.5">
              {finding.signal_conflicts.map((c) => (
                <div
                  key={c.code}
                  className="rounded border border-border bg-surface-2/50 p-2.5 space-y-1"
                >
                  <ConflictPill code={c.code} />
                  <p className="text-[11px] leading-snug text-fg-muted">{c.message}</p>
                </div>
              ))}
            </div>
          </div>
        )}

        {/* Micro SHAP Readout */}
        {topShap.length > 0 && (
          <div className="space-y-2">
            <div className="flex items-center justify-between font-mono text-[9.5px] font-bold uppercase tracking-[0.14em] text-fg-subtle">
              <span>Top ML Drivers (SHAP)</span>
              <span className="font-normal">KEV proxy</span>
            </div>
            <div className="space-y-1.5">
              {topShap.map((s) => {
                const pct = Math.max(6, Math.round((Math.abs(s.contribution) / maxAbsShap) * 100));
                const pos = s.contribution >= 0;
                return (
                  <div key={s.feature} className="space-y-0.5 text-[10.5px]">
                    <div className="flex items-center justify-between gap-2">
                      <span className="truncate text-fg-muted">{s.label}</span>
                      <span
                        className={cn(
                          "font-mono font-bold tabular-nums shrink-0",
                          pos
                            ? "text-rose-600 dark:text-rose-400"
                            : "text-emerald-600 dark:text-emerald-400"
                        )}
                      >
                        {pos ? "+" : ""}
                        {(s.contribution * 100).toFixed(1)}pp
                      </span>
                    </div>
                    <div className="h-1.5 w-full overflow-hidden rounded-[2px] bg-surface-3">
                      <div
                        className={cn(
                          "h-full rounded-[2px]",
                          pos ? "bg-rose-500" : "bg-emerald-500"
                        )}
                        style={{ width: `${pct}%` }}
                      />
                    </div>
                  </div>
                );
              })}
            </div>
          </div>
        )}

        {/* Quick Timestamps */}
        <div className="space-y-1.5">
          <div className="flex items-center justify-between font-mono text-[9.5px] font-bold uppercase tracking-[0.14em] text-fg-subtle">
            <span className="inline-flex items-center gap-1">
              <CalendarClock className="h-3 w-3" /> Key Dates
            </span>
            <span>Exposure: {finding.exposure_window_days}d</span>
          </div>
          <div className="grid grid-cols-2 gap-1.5 font-mono text-[10px]">
            <div className="rounded border border-border bg-surface-2/50 px-2.5 py-1.5">
              <div className="text-[9px] text-fg-subtle">FIRST EXPLOIT</div>
              <div className="font-semibold text-fg">
                {formatShortDate(finding.raw_signals.timestamps.first_known_exploitation_date)}
              </div>
            </div>
            <div className="rounded border border-border bg-surface-2/50 px-2.5 py-1.5">
              <div className="text-[9px] text-fg-subtle">KEV ADDED</div>
              <div className="font-semibold text-fg">
                {formatShortDate(finding.raw_signals.timestamps.kev_date_added)}
              </div>
            </div>
          </div>
        </div>

        {/* Inline Residual Checklist Peek */}
        {finding.checklist.length > 0 && (
          <div className="space-y-1.5">
            <div className="flex items-center justify-between font-mono text-[9.5px] font-bold uppercase tracking-[0.14em] text-fg-subtle">
              <span className="inline-flex items-center gap-1">
                {reqDone < reqTotal && <Lock className="h-3 w-3 text-rose-500" />}
                Residual Checks
              </span>
              <span>
                {reqDone}/{reqTotal} required
              </span>
            </div>
            <div className="space-y-1">
              {finding.checklist.slice(0, 3).map((item) => (
                <button
                  key={item.id}
                  type="button"
                  onClick={() => toggleChecklistItem(finding.finding_id, item.id)}
                  className={cn(
                    "flex w-full items-start gap-2 rounded border px-2.5 py-1.5 text-left text-[11px] transition",
                    item.done
                      ? "border-emerald-500/30 bg-emerald-500/[0.06] text-fg-muted"
                      : "border-border bg-surface-2/40 hover:border-border-strong text-fg"
                  )}
                >
                  {item.done ? (
                    <CheckCircle2 className="h-3.5 w-3.5 shrink-0 text-emerald-500 mt-0.5" />
                  ) : (
                    <Circle className="h-3.5 w-3.5 shrink-0 text-fg-subtle mt-0.5" />
                  )}
                  <span className={cn("line-clamp-2", item.done && "line-through")}>
                    {item.label}
                  </span>
                </button>
              ))}
            </div>
          </div>
        )}
      </div>

      {/* Action Footer */}
      <div className="flex items-center justify-between gap-2 border-t border-border bg-surface-2/60 px-4 py-3">
        <span className="font-mono text-[10px] text-fg-subtle truncate">
          Vendor: <strong className="text-fg">{finding.raw_signals.vendor_priority_raw ?? "—"}</strong>
        </span>
        <Link
          href={`/findings/${finding.finding_id}`}
          className="btn-accent inline-flex items-center gap-1.5 rounded px-3 py-1.5 text-[11px] font-bold shrink-0"
        >
          Open Case File
          <ArrowUpRight className="h-3.5 w-3.5" />
        </Link>
      </div>
    </div>
  );

  if (variant === "drawer") {
    return (
      <div className="fixed inset-0 z-50 flex justify-end" role="dialog" aria-modal="true">
        <div
          className="fixed inset-0 bg-black/45 backdrop-blur-[1px]"
          onClick={onClose}
        />
        <aside className="relative z-10 h-full w-full max-w-[420px] border-l border-border-strong bg-surface shadow-2xl animate-slide-in-right">
          {inner}
        </aside>
      </div>
    );
  }

  return (
    <aside className="desk-panel hud-plate rounded-lg overflow-hidden sticky top-[52px] max-h-[calc(100vh-76px)] flex flex-col">
      {inner}
    </aside>
  );
}
