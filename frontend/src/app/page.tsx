"use client";

import { useMemo, useState } from "react";
import Link from "next/link";
import {
  Activity,
  AlertTriangle,
  ArrowRight,
  ArrowUpRight,
  Flame,
  Plus,
  Search,
  ShieldAlert,
  SlidersHorizontal,
} from "lucide-react";
import { useAppState } from "@/lib/store";
import { sortFindingsByPolicy } from "@/lib/policy-engine";
import { formatPct, formatScore, cn, isResidualFindingOpen } from "@/lib/utils";
import type { AttributionStatus, PolicyTier } from "@/lib/types";
import {
  AttributionBadge,
  ConflictPill,
  CvssPill,
  RemediationBadge,
  SignalDivergenceBar,
  TierBadge,
} from "@/components/SignalBadges";
import { PolicySimulatorDrawer } from "@/components/PolicySimulatorDrawer";
import { SignalMatrix } from "@/components/SignalMatrix";

const TIER_FILTERS: Array<{ value: PolicyTier | "ALL"; label: string }> = [
  { value: "ALL", label: "All Active" },
  { value: "P0_EMERGENCY", label: "P0" },
  { value: "P1_URGENT", label: "P1" },
  { value: "P2_SCHEDULED_HIGH", label: "P2" },
  { value: "P3_MONITOR", label: "P3" },
  { value: "OUT_OF_SCOPE", label: "Out of Scope" },
];

export default function TriageQueuePage() {
  const { findings, assetsById, policyWeights } = useAppState();
  const [search, setSearch] = useState("");
  const [tierFilter, setTierFilter] = useState<PolicyTier | "ALL">("ALL");
  const [conflictOnly, setConflictOnly] = useState(false);
  const [attributionFilter, setAttributionFilter] = useState<AttributionStatus | "ALL">("ALL");
  const [simOpen, setSimOpen] = useState(false);

  const ranked = useMemo(
    () => sortFindingsByPolicy(findings, assetsById, policyWeights),
    [findings, assetsById, policyWeights]
  );

  const kpis = useMemo(() => {
    const p0 = ranked.filter((r) => r.evaluated.tier === "P0_EMERGENCY").length;
    const p1 = ranked.filter((r) => r.evaluated.tier === "P1_URGENT").length;
    const p2 = ranked.filter((r) => r.evaluated.tier === "P2_SCHEDULED_HIGH").length;
    const p3 = ranked.filter((r) => r.evaluated.tier === "P3_MONITOR").length;
    const oos = ranked.filter((r) => r.evaluated.tier === "OUT_OF_SCOPE").length;
    const exploited = ranked.filter(
      (r) =>
        r.evaluated.tier !== "OUT_OF_SCOPE" &&
        r.finding.attribution_status !== "NO_CONFIRMED_EXPLOITATION_EVIDENCE"
    ).length;
    const uncertain = ranked.filter(
      (r) => r.finding.attribution_status === "PRODUCT_EXPLOITED_CVE_UNCERTAIN"
    ).length;
    const conflicts = ranked.filter((r) => r.finding.signal_conflicts.length > 0).length;
    const residual = ranked.filter((r) => isResidualFindingOpen(r.finding)).length;
    return { p0, p1, p2, p3, oos, exploited, uncertain, conflicts, residual };
  }, [ranked]);

  const filtered = useMemo(() => {
    const q = search.trim().toLowerCase();
    return ranked.filter(({ finding, evaluated }) => {
      if (tierFilter === "ALL" && evaluated.tier === "OUT_OF_SCOPE") return false;
      if (tierFilter !== "ALL" && evaluated.tier !== tierFilter) return false;
      if (conflictOnly && finding.signal_conflicts.length === 0) return false;
      if (attributionFilter !== "ALL" && finding.attribution_status !== attributionFilter) {
        return false;
      }
      if (!q) return true;
      const asset = assetsById[finding.asset_id];
      return (
        finding.cve_id.toLowerCase().includes(q) ||
        finding.title.toLowerCase().includes(q) ||
        (asset?.name.toLowerCase().includes(q) ?? false) ||
        (finding.case_study_tag?.toLowerCase().includes(q) ?? false)
      );
    });
  }, [ranked, search, tierFilter, conflictOnly, attributionFilter, assetsById]);

  const totalAll = Math.max(1, ranked.length);

  return (
    <div className="space-y-5 animate-fade-up">
      {/* Observatory Hero */}
      <section className="glass-card instrument-frame rounded-2xl p-6 space-y-5">
        <div className="flex flex-col gap-4 lg:flex-row lg:items-end lg:justify-between">
          <div className="space-y-2 max-w-2xl">
            <div className="inline-flex items-center gap-2 font-mono text-[10px] font-semibold uppercase tracking-[0.16em] text-accent">
              <span className="h-1.5 w-1.5 rounded-full bg-accent" />
              Dual-Track Signal-Separated Workbench
            </div>
            <h1 className="font-display text-2xl sm:text-3xl font-bold tracking-tight text-fg">
              Web-App Vulnerability <span className="gradient-text">Triage Queue</span>
            </h1>
            <p className="text-[13px] text-fg-muted leading-relaxed">
              Raw signals stay uncollapsed — <span className="font-mono text-fg">CVSS</span>,{" "}
              <span className="font-mono text-fg">EPSS</span>, calibrated{" "}
              <span className="font-mono text-fg">ML P(KEV)</span>, and{" "}
              <span className="font-mono text-fg">KEV</span> are reconciled transparently rather than merged into a black box.
            </p>
          </div>
          <div className="flex flex-wrap items-center gap-2.5 shrink-0">
            <button
              type="button"
              onClick={() => setSimOpen(true)}
              className="inline-flex items-center gap-2 rounded-xl border border-border-strong bg-surface-2 px-3.5 py-2 text-xs font-semibold text-fg transition hover:border-accent-border"
            >
              <SlidersHorizontal className="h-3.5 w-3.5 text-accent" />
              What-If Policy
            </button>
            <Link
              href="/assets"
              className="btn-accent inline-flex items-center gap-2 rounded-xl px-4 py-2 text-xs font-semibold"
            >
              <Plus className="h-3.5 w-3.5" />
              Ingest Finding
            </Link>
          </div>
        </div>

        {/* Live Posture Distribution Bar */}
        <div className="space-y-1.5 pt-2 border-t border-border">
          <div className="flex flex-wrap items-center justify-between gap-2 font-mono text-[10px] text-fg-subtle">
            <span>QUEUE TIER POSTURE ({ranked.length} TOTAL)</span>
            <span className="flex flex-wrap gap-3">
              <span className="text-rose-700 dark:text-rose-300">P0: {kpis.p0}</span>
              <span className="text-amber-800 dark:text-amber-300">P1: {kpis.p1}</span>
              <span className="text-sky-800 dark:text-sky-300">P2: {kpis.p2}</span>
              <span className="text-accent">P3: {kpis.p3}</span>
              <span>OOS: {kpis.oos}</span>
            </span>
          </div>
          <div className="flex h-2 w-full overflow-hidden rounded-full bg-surface-3 gap-[1px]">
            {kpis.p0 > 0 && (
              <div
                className="bg-rose-500 transition-all duration-300"
                style={{ width: `${(kpis.p0 / totalAll) * 100}%` }}
                title={`P0 Emergency: ${kpis.p0}`}
              />
            )}
            {kpis.p1 > 0 && (
              <div
                className="bg-amber-500 transition-all duration-300"
                style={{ width: `${(kpis.p1 / totalAll) * 100}%` }}
                title={`P1 Urgent: ${kpis.p1}`}
              />
            )}
            {kpis.p2 > 0 && (
              <div
                className="bg-sky-500 transition-all duration-300"
                style={{ width: `${(kpis.p2 / totalAll) * 100}%` }}
                title={`P2 High: ${kpis.p2}`}
              />
            )}
            {kpis.p3 > 0 && (
              <div
                className="bg-accent transition-all duration-300"
                style={{ width: `${(kpis.p3 / totalAll) * 100}%` }}
                title={`P3 Monitor: ${kpis.p3}`}
              />
            )}
            {kpis.oos > 0 && (
              <div
                className="bg-slate-400/60 transition-all duration-300"
                style={{ width: `${(kpis.oos / totalAll) * 100}%` }}
                title={`Out of Scope: ${kpis.oos}`}
              />
            )}
          </div>
        </div>
      </section>

      {/* KPI Strip */}
      <section className="grid grid-cols-2 gap-3.5 xl:grid-cols-4">
        <div className="glass-card glass-card-hover rounded-2xl p-4">
          <div className="flex items-center justify-between">
            <span className="font-mono text-[10px] uppercase tracking-wider text-fg-subtle">
              P0 Emergency
            </span>
            <Flame className="h-4 w-4 text-rose-600 dark:text-rose-400" />
          </div>
          <div className="mt-2 font-display text-3xl font-bold tabular-nums text-rose-700 dark:text-rose-400">
            {kpis.p0}
          </div>
          <p className="mt-0.5 text-[11px] text-fg-subtle">
            Exposed or critical affected assets
          </p>
        </div>

        <div className="glass-card glass-card-hover rounded-2xl p-4">
          <div className="flex items-center justify-between">
            <span className="font-mono text-[10px] uppercase tracking-wider text-fg-subtle">
              Active / Uncertain
            </span>
            <ShieldAlert className="h-4 w-4 text-amber-600 dark:text-amber-400" />
          </div>
          <div className="mt-2 flex items-baseline gap-2">
            <span className="font-display text-3xl font-bold tabular-nums text-fg">
              {kpis.exploited}
            </span>
            <span className="font-mono text-[11px] text-amber-800 dark:text-amber-300">
              {kpis.uncertain} uncertain
            </span>
          </div>
          <p className="mt-0.5 text-[11px] text-fg-subtle">
            3-state exploitation attribution
          </p>
        </div>

        <div className="glass-card glass-card-hover rounded-2xl p-4">
          <div className="flex items-center justify-between">
            <span className="font-mono text-[10px] uppercase tracking-wider text-fg-subtle">
              Signal Conflicts
            </span>
            <AlertTriangle className="h-4 w-4 text-sky-600 dark:text-sky-400" />
          </div>
          <div className="mt-2 font-display text-3xl font-bold tabular-nums text-fg">
            {kpis.conflicts}
          </div>
          <p className="mt-0.5 text-[11px] text-fg-subtle">
            CVSS vs EPSS / attribution flags
          </p>
        </div>

        <Link
          href="/residual"
          className="glass-card glass-card-hover group rounded-2xl p-4 block"
        >
          <div className="flex items-center justify-between">
            <span className="font-mono text-[10px] uppercase tracking-wider text-fg-subtle">
              Residual Risk Open
            </span>
            <Activity className="h-4 w-4 text-accent" />
          </div>
          <div className="mt-2 flex items-center justify-between">
            <span className="font-display text-3xl font-bold tabular-nums text-fg">
              {kpis.residual}
            </span>
            <ArrowUpRight className="h-4 w-4 text-fg-subtle transition group-hover:translate-x-0.5 group-hover:-translate-y-0.5 group-hover:text-accent" />
          </div>
          <p className="mt-0.5 text-[11px] text-fg-subtle">
            Post-patch checks blocking closure
          </p>
        </Link>
      </section>

      {/* Signature Visual: Interactive Signal Divergence Matrix */}
      <SignalMatrix items={filtered} assetsById={assetsById} />

      {/* Filter Toolbar */}
      <section className="glass-card rounded-2xl p-4 space-y-3">
        <div className="flex flex-col gap-3 lg:flex-row lg:items-center lg:justify-between">
          <div className="relative flex-1 max-w-md">
            <Search className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-fg-subtle" />
            <input
              type="text"
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              placeholder="Search CVE, title, asset, or CS1–CS4..."
              className="w-full rounded-xl border border-border bg-surface-2 py-2 pl-9 pr-3 text-xs text-fg placeholder:text-fg-subtle focus:border-accent-border focus:outline-none"
            />
          </div>

          <div className="flex flex-wrap items-center gap-2">
            <button
              type="button"
              onClick={() => setConflictOnly((v) => !v)}
              className={cn(
                "rounded-xl border px-3 py-1.5 text-xs font-medium transition",
                conflictOnly
                  ? "border-amber-500/45 bg-amber-500/14 text-amber-800 dark:text-amber-300"
                  : "border-border bg-surface-2 text-fg-muted hover:text-fg"
              )}
            >
              Conflicts only
            </button>

            <select
              value={attributionFilter}
              onChange={(e) =>
                setAttributionFilter(e.target.value as AttributionStatus | "ALL")
              }
              aria-label="Filter by attribution status"
              className="rounded-xl border border-border bg-surface-2 px-3 py-1.5 text-xs font-medium text-fg focus:border-accent-border focus:outline-none"
            >
              <option value="ALL">All Attribution States</option>
              <option value="CONFIRMED_CVE_EXPLOITED">Confirmed Exploited</option>
              <option value="PRODUCT_EXPLOITED_CVE_UNCERTAIN">Product Exploited (Uncertain)</option>
              <option value="NO_CONFIRMED_EXPLOITATION_EVIDENCE">No Confirmed Evidence</option>
            </select>
          </div>
        </div>

        <div className="flex flex-wrap items-center gap-1.5 pt-1">
          {TIER_FILTERS.map((tf) => {
            const active = tierFilter === tf.value;
            return (
              <button
                key={tf.value}
                type="button"
                onClick={() => setTierFilter(tf.value)}
                className={cn(
                  "rounded-md border px-2.5 py-1 font-mono text-[11px] font-medium transition",
                  active
                    ? "border-accent-border bg-accent-soft text-accent"
                    : "border-border bg-transparent text-fg-muted hover:bg-surface-2 hover:text-fg"
                )}
              >
                {tf.label}
              </button>
            );
          })}
          <span className="ml-auto font-mono text-[11px] text-fg-subtle">
            Showing {filtered.length} of {ranked.length}
          </span>
        </div>
      </section>

      {/* Queue Table */}
      <section className="glass-card overflow-hidden rounded-2xl">
        <div className="overflow-x-auto">
          <table className="w-full min-w-[1040px] border-collapse text-left text-xs">
            <thead>
              <tr className="border-b border-border bg-surface-2 font-mono text-[10px] uppercase tracking-wider text-fg-subtle">
                <th className="py-3 pl-5 pr-3">Policy Tier</th>
                <th className="py-3 px-3">CVE &amp; Affected Asset</th>
                <th className="py-3 px-2.5 text-center">CVSS</th>
                <th className="py-3 px-2.5 text-right">EPSS</th>
                <th className="py-3 px-2.5 text-right">ML P(KEV)</th>
                <th className="py-3 px-3">Divergence</th>
                <th className="py-3 px-3">Attribution / KEV</th>
                <th className="py-3 px-3">Conflicts</th>
                <th className="py-3 px-3">Status</th>
                <th className="py-3 pl-2 pr-5 text-right">Score</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-border">
              {filtered.map(({ finding, evaluated }) => {
                const asset = assetsById[finding.asset_id];
                return (
                  <tr
                    key={finding.finding_id}
                    className="group transition-colors hover:bg-accent-soft/50"
                  >
                    <td className="py-3.5 pl-5 pr-3 align-top">
                      <TierBadge tier={evaluated.tier} />
                    </td>
                    <td className="py-3.5 px-3 align-top max-w-[270px]">
                      <Link
                        href={`/findings/${finding.finding_id}`}
                        className="block space-y-1"
                      >
                        <div className="flex flex-wrap items-center gap-1.5">
                          <span className="font-mono text-xs font-semibold text-fg group-hover:text-accent transition-colors">
                            {finding.cve_id}
                          </span>
                          {finding.case_study_tag && (
                            <span className="rounded border border-accent-border bg-accent-soft px-1.5 py-0.5 font-mono text-[9px] font-semibold text-accent">
                              {finding.case_study_tag}
                            </span>
                          )}
                          <ArrowRight className="h-3 w-3 opacity-0 -translate-x-1 transition group-hover:opacity-100 group-hover:translate-x-0 text-accent" />
                        </div>
                        <div className="line-clamp-1 font-medium text-fg-muted">
                          {finding.title}
                        </div>
                        <div className="flex flex-wrap items-center gap-1.5 text-[10px] text-fg-subtle">
                          <span>{asset?.name ?? finding.asset_id}</span>
                          <span>·</span>
                          <span className="font-mono">
                            {asset?.internet_exposed ? "Internet" : "Internal"}
                          </span>
                        </div>
                      </Link>
                    </td>
                    <td className="py-3.5 px-2.5 align-top text-center">
                      <CvssPill score={finding.raw_signals.cvss_v31_score} />
                    </td>
                    <td className="py-3.5 px-2.5 align-top text-right font-mono tabular-nums">
                      <div className="font-semibold text-fg">
                        {formatPct(finding.raw_signals.epss_score, 1)}
                      </div>
                      {finding.raw_signals.epss_delta_30d > 0.05 && (
                        <div className="text-[10px] text-rose-600 dark:text-rose-400">
                          +{formatPct(finding.raw_signals.epss_delta_30d, 0)} 30d
                        </div>
                      )}
                    </td>
                    <td className="py-3.5 px-2.5 align-top text-right font-mono tabular-nums">
                      {finding.ml_prediction.status === "bypassed_confirmed_kev" ? (
                        <span className="rounded border border-rose-500/30 bg-rose-500/12 px-1.5 py-0.5 text-[10px] font-semibold text-rose-700 dark:text-rose-300">
                          KEV Bypass
                        </span>
                      ) : (
                        <span className="font-semibold text-sky-700 dark:text-sky-300">
                          {formatPct(finding.ml_prediction.prob_kev_horizon, 1)}
                        </span>
                      )}
                    </td>
                    <td className="py-3.5 px-3 align-top">
                      <SignalDivergenceBar
                        cvss={finding.raw_signals.cvss_v31_score}
                        epss={finding.raw_signals.epss_score}
                        mlProb={finding.ml_prediction.prob_kev_horizon}
                        kev={finding.attribution_status === "CONFIRMED_CVE_EXPLOITED"}
                      />
                    </td>
                    <td className="py-3.5 px-3 align-top">
                      <AttributionBadge status={finding.attribution_status} compact />
                    </td>
                    <td className="py-3.5 px-3 align-top">
                      {finding.signal_conflicts.length === 0 ? (
                        <span className="text-[11px] text-fg-subtle">None</span>
                      ) : (
                        <div className="flex flex-col gap-1 items-start">
                          {finding.signal_conflicts.slice(0, 2).map((c) => (
                            <ConflictPill key={c.code} code={c.code} />
                          ))}
                        </div>
                      )}
                    </td>
                    <td className="py-3.5 px-3 align-top">
                      <RemediationBadge status={finding.remediation_status} />
                    </td>
                    <td className="py-3.5 pl-2 pr-5 align-top text-right font-mono text-sm font-bold tabular-nums text-fg">
                      {evaluated.tier === "OUT_OF_SCOPE"
                        ? "—"
                        : formatScore(evaluated.within_tier_score, 1)}
                    </td>
                  </tr>
                );
              })}
              {filtered.length === 0 && (
                <tr>
                  <td colSpan={10} className="py-12 text-center text-sm text-fg-muted">
                    No findings match your current filters.
                  </td>
                </tr>
              )}
            </tbody>
          </table>
        </div>
      </section>

      <PolicySimulatorDrawer open={simOpen} onClose={() => setSimOpen(false)} />
    </div>
  );
}
