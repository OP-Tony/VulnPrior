"use client";

import React, { useMemo } from "react";
import Link from "next/link";
import { AlertTriangle, Flame, TrendingUp } from "lucide-react";
import { useAppState } from "@/lib/store";
import { sortFindingsByPolicy } from "@/lib/policy-engine";
import { formatPct, isResidualFindingOpen } from "@/lib/utils";

/**
 * Wall Street-inspired live risk ticker tape.
 * Pauses on hover; clicking any moving CVE jumps directly to its case file.
 */
export function RiskTicker() {
  const { findings, assetsById, policyWeights } = useAppState();

  const items = useMemo(() => {
    const ranked = sortFindingsByPolicy(findings, assetsById, policyWeights).filter(
      (r) => r.evaluated.tier !== "OUT_OF_SCOPE"
    );
    const residualOpen = findings.filter(isResidualFindingOpen).length;
    const p0Count = ranked.filter((r) => r.evaluated.tier === "P0_EMERGENCY").length;

    const tickerEntries = ranked.slice(0, 10).map(({ finding, evaluated }) => {
      const delta30 = finding.raw_signals.epss_delta_30d;
      const isKev = finding.attribution_status === "CONFIRMED_CVE_EXPLOITED";
      const isUncertain =
        finding.attribution_status === "PRODUCT_EXPLOITED_CVE_UNCERTAIN";
      return {
        id: finding.finding_id,
        href: `/findings/${finding.finding_id}`,
        cve: finding.cve_id,
        tag: finding.case_study_tag,
        cvss: finding.raw_signals.cvss_v31_score,
        epss: finding.raw_signals.epss_score,
        delta30,
        tier: evaluated.tier,
        isKev,
        isUncertain,
        hasConflict: finding.signal_conflicts.length > 0,
      };
    });

    return { tickerEntries, residualOpen, p0Count };
  }, [findings, assetsById, policyWeights]);

  const renderStrip = (prefix: string) => (
    <div className="flex shrink-0 items-center gap-6 pr-6">
      {/* Desk Pulse Stamp */}
      <span className="inline-flex items-center gap-1.5 font-mono text-[10px] font-bold uppercase tracking-[0.14em] text-amber-400">
        <span className="h-1.5 w-1.5 rounded-full bg-rose-500 animate-scan-pulse" />
        DESK LIVE
      </span>
      <span className="font-mono text-[10px] text-slate-400">
        P0: <strong className="text-rose-400">{items.p0Count}</strong>
        <span className="mx-2 text-slate-600">|</span>
        RESIDUAL OPEN: <strong className="text-amber-300">{items.residualOpen}</strong>
      </span>
      <span className="h-3 w-px bg-white/10" aria-hidden="true" />

      {items.tickerEntries.map((item) => (
        <Link
          key={`${prefix}-${item.id}`}
          href={item.href}
          className="group inline-flex items-center gap-2 font-mono text-[10.5px] transition hover:opacity-100 opacity-90"
        >
          {item.isKev ? (
            <Flame className="h-3 w-3 text-rose-400 shrink-0" />
          ) : item.hasConflict ? (
            <AlertTriangle className="h-3 w-3 text-amber-400 shrink-0" />
          ) : (
            <TrendingUp className="h-3 w-3 text-cyan-400 shrink-0" />
          )}
          <span className="font-bold text-white group-hover:text-amber-300 transition-colors">
            {item.cve}
          </span>
          {item.tag && (
            <span className="rounded bg-amber-400/15 px-1 py-px text-[9px] font-bold text-amber-300">
              {item.tag}
            </span>
          )}
          <span className="text-slate-400">
            CVSS <span className="text-slate-200">{item.cvss.toFixed(1)}</span>
          </span>
          <span className="text-slate-400">
            EPSS <span className="text-cyan-300">{formatPct(item.epss, 0)}</span>
          </span>
          {item.delta30 > 0.005 ? (
            <span className="font-bold text-rose-400 tabular-nums">
              ▲+{formatPct(item.delta30, 0)}
            </span>
          ) : item.isKev ? (
            <span className="font-bold text-rose-400">KEV</span>
          ) : item.isUncertain ? (
            <span className="font-bold text-amber-300">UNCERTAIN</span>
          ) : (
            <span className="text-emerald-400 tabular-nums">
              {item.delta30 < 0 ? `▼${formatPct(item.delta30, 0)}` : "FLAT"}
            </span>
          )}
          <span className="ml-2 h-3 w-px bg-white/10" aria-hidden="true" />
        </Link>
      ))}
    </div>
  );

  return (
    <div
      className="ticker-shell relative h-8 w-full overflow-hidden flex items-center select-none"
      aria-label="Live risk market ticker (pauses on hover)"
    >
      <div className="ticker-track flex w-max animate-marquee will-change-transform">
        {renderStrip("a")}
        {renderStrip("b")}
      </div>
    </div>
  );
}
