"use client";

import React from "react";
import type { Finding } from "@/lib/types";
import { cn, formatPct } from "@/lib/utils";

/**
 * Signature visual: shows all raw signals uncollapsed on the same 0-100 axis
 * so anyone — professor, recruiter, or student — instantly sees when CVSS, EPSS,
 * ML P(KEV), and KEV disagree.
 */
export function SignalTugOfWar({
  finding,
  compact = false,
}: {
  finding: Finding;
  compact?: boolean;
}) {
  const cvssNorm = Math.round(finding.raw_signals.cvss_v31_score * 10);
  const epssNorm = Math.round(finding.raw_signals.epss_score * 100);
  const mlNorm =
    finding.ml_prediction.prob_kev_horizon !== null
      ? Math.round(finding.ml_prediction.prob_kev_horizon * 100)
      : null;
  const kevActive = finding.attribution_status === "CONFIRMED_CVE_EXPLOITED";
  const uncertain =
    finding.attribution_status === "PRODUCT_EXPLOITED_CVE_UNCERTAIN";

  const threatAnchor = kevActive
    ? 100
    : uncertain
      ? 85
      : Math.max(epssNorm, mlNorm ?? 0);
  const gap = threatAnchor - cvssNorm;

  const verdict =
    gap >= 18
      ? { label: "BLIND SPOT", cls: "text-rose-600 dark:text-rose-400 border-rose-500/35 bg-rose-500/12" }
      : gap <= -40
        ? { label: "FATIGUE SIGNAL", cls: "text-accent-2 border-accent-2-border bg-accent-2-soft" }
        : kevActive
          ? { label: "ACTIVE CONVERGENCE", cls: "text-rose-600 dark:text-rose-400 border-rose-500/35 bg-rose-500/12" }
          : { label: "SIGNALS ALIGNED", cls: "text-emerald-700 dark:text-emerald-300 border-emerald-500/30 bg-emerald-500/10" };

  const tracks = [
    {
      label: "CVSS v3.1",
      raw: finding.raw_signals.cvss_v31_score.toFixed(1),
      pct: cvssNorm,
      barCls: "bg-slate-500 dark:bg-slate-400",
      sub: "Technical severity",
    },
    {
      label: "FIRST EPSS",
      raw: formatPct(finding.raw_signals.epss_score, 1),
      pct: epssNorm,
      barCls: finding.raw_signals.epss_delta_30d > 0.05 ? "bg-amber-500" : "bg-cyan-500",
      sub: `30d ${finding.raw_signals.epss_delta_30d >= 0 ? "+" : ""}${formatPct(finding.raw_signals.epss_delta_30d, 1)}`,
    },
    {
      label: `ML P(KEV)`,
      raw:
        finding.ml_prediction.status === "bypassed_confirmed_kev"
          ? "BYPASS"
          : formatPct(finding.ml_prediction.prob_kev_horizon, 1),
      pct: kevActive ? 100 : (mlNorm ?? 0),
      barCls: kevActive ? "bg-rose-500" : "bg-cyan-500",
      sub: finding.ml_prediction.status === "bypassed_confirmed_kev" ? "Already in KEV" : `${finding.ml_prediction.horizon_days}d calibrated`,
    },
  ];

  return (
    <div className={cn("space-y-2.5", compact ? "text-[11px]" : "text-xs")}>
      <div className="flex flex-wrap items-center justify-between gap-2">
        <span className="font-mono text-[9.5px] font-semibold uppercase tracking-[0.16em] text-fg-subtle">
          Uncollapsed Signal Battle (0–100 scale)
        </span>
        <span className={cn("rounded border px-1.5 py-0.5 font-mono text-[9px] font-bold tracking-wider", verdict.cls)}>
          {verdict.label} · Δ{gap >= 0 ? "+" : ""}{gap}
        </span>
      </div>

      <div className="space-y-2">
        {tracks.map((t) => (
          <div key={t.label} className="space-y-1">
            <div className="flex items-center justify-between font-mono text-[10.5px]">
              <span className="flex items-center gap-2">
                <span className="font-bold text-fg">{t.label}</span>
                {!compact && <span className="text-[9.5px] text-fg-subtle">{t.sub}</span>}
              </span>
              <span className="font-bold tabular-nums text-fg">{t.raw}</span>
            </div>
            <div className="relative h-2 w-full overflow-hidden rounded-[2px] bg-surface-3">
              {/* Midpoint tick */}
              <span
                aria-hidden="true"
                className="pointer-events-none absolute left-1/2 top-0 bottom-0 w-px bg-border-strong z-10"
              />
              <div
                className={cn("h-full rounded-[2px] transition-all duration-300", t.barCls)}
                style={{ width: `${Math.max(3, Math.min(100, t.pct))}%` }}
              />
            </div>
          </div>
        ))}
      </div>

      <div className="flex items-center justify-between pt-1 border-t border-border font-mono text-[10px]">
        <span className="text-fg-subtle">CISA KEV / Attribution</span>
        <span
          className={cn(
            "font-bold",
            kevActive
              ? "text-rose-600 dark:text-rose-400"
              : uncertain
                ? "text-accent"
                : "text-fg-muted"
          )}
        >
          {kevActive ? "CONFIRMED ACTIVE" : uncertain ? "PRODUCT UNCERTAIN" : "NOT LISTED"}
        </span>
      </div>
    </div>
  );
}
