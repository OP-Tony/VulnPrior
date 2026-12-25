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
  Sparkles,
} from "lucide-react";
import { useAppState } from "@/lib/store";
import { sortFindingsByPolicy } from "@/lib/policy-engine";
import { formatPct, formatScore, cn } from "@/lib/utils";
import type { AttributionStatus, PolicyTier } from "@/lib/types";
import {
  AttributionBadge,
  ConflictPill,
  CvssPill,
  RemediationBadge,
  TierBadge,
} from "@/components/SignalBadges";
import { PolicySimulatorDrawer } from "@/components/PolicySimulatorDrawer";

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
    const exploited = ranked.filter(
      (r) =>
        r.evaluated.tier !== "OUT_OF_SCOPE" &&
        r.finding.attribution_status !== "NO_CONFIRMED_EXPLOITATION_EVIDENCE"
    ).length;
    const uncertain = ranked.filter(
      (r) => r.finding.attribution_status === "PRODUCT_EXPLOITED_CVE_UNCERTAIN"
    ).length;
    const conflicts = ranked.filter((r) => r.finding.signal_conflicts.length > 0).length;
    const residual = ranked.filter(
      (r) =>
        r.finding.residual_risk_flag ||
        r.finding.remediation_status === "PATCHED_UNVERIFIED" ||
        r.finding.remediation_status === "RESIDUAL_CHECKS_PENDING"
    ).length;
    return { p0, exploited, uncertain, conflicts, residual };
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

  return (
    <div className="space-y-6 animate-fade-up">
      {/* Hero Header */}
      <section className="glass-card relative overflow-hidden rounded-2xl p-6 sm:p-7">
        <div className="pointer-events-none absolute -right-16 -top-20 h-64 w-64 rounded-full bg-gradient-to-br from-indigo-500/25 via-cyan-400/20 to-emerald-400/10 blur-3xl" />
        <div className="relative flex flex-col gap-5 lg:flex-row lg:items-end lg:justify-between">
          <div className="space-y-2 max-w-2xl">
            <div className="inline-flex items-center gap-2 rounded-full border border-indigo-500/30 bg-indigo-500/10 px-3 py-1 font-mono text-[10px] font-semibold uppercase tracking-widest text-indigo-600 dark:text-cyan-300">
              <Sparkles className="h-3 w-3" />
              Dual-Track Signal-Separated Workbench
            </div>
            <h1 className="font-display text-2xl sm:text-3xl font-bold tracking-tight">
              Web-App Vulnerability{" "}
              <span className="gradient-text">Triage Queue</span>
            </h1>
            <p className="text-sm text-fg-muted leading-relaxed">
              Every raw signal stays visible — <span className="font-mono text-fg">CVSS</span>,{" "}
              <span className="font-mono text-fg">EPSS</span>, calibrated{" "}
              <span className="font-mono text-fg">ML P(KEV)</span>, and{" "}
              <span className="font-mono text-fg">KEV</span> are never collapsed into a black-box score.
            </p>
          </div>
          <div className="flex flex-wrap items-center gap-2.5">
            <button
              type="button"
              onClick={() => setSimOpen(true)}
              className="inline-flex items-center gap-2 rounded-xl border border-border-strong bg-surface-2 px-4 py-2.5 text-xs font-semibold text-fg transition hover:border-indigo-500/50 hover:shadow-md"
            >
              <SlidersHorizontal className="h-3.5 w-3.5 text-indigo-500 dark:text-cyan-300" />
              What-If Policy
            </button>
            <Link
              href="/assets"
              className="inline-flex items-center gap-2 rounded-xl bg-gradient-to-r from-indigo-500 via-indigo-500 to-cyan-500 px-4 py-2.5 text-xs font-semibold text-white shadow-[0_10px_24px_-10px_rgba(79,70,229,0.75)] transition hover:opacity-95"
            >
              <Plus className="h-3.5 w-3.5" />
              Ingest Finding
            </Link>
          </div>
        </div>
      </section>

      {/* KPI Cards */}
      <section className="grid grid-cols-2 gap-4 xl:grid-cols-4">
        <div className="glass-card glass-card-hover rounded-2xl p-4 sm:p-5">
          <div className="flex items-center justify-between">
            <span className="text-xs font-medium text-fg-muted">P0 Emergency</span>
            <span className="rounded-lg bg-rose-500/15 p-2 text-rose-500">
              <Flame className="h-4 w-4" />
            </span>
          </div>
          <div className="mt-3 font-display text-3xl font-bold tabular-nums text-rose-600 dark:text-rose-400">
            {kpis.p0}
          </div>
          <p className="mt-1 text-[11px] text-fg-subtle">
            Affected exposed or critical assets
          </p>
        </div>

        <div className="glass-card glass-card-hover rounded-2xl p-4 sm:p-5">
          <div className="flex items-center justify-between">
            <span className="text-xs font-medium text-fg-muted">Active / Uncertain</span>
            <span className="rounded-lg bg-amber-500/15 p-2 text-amber-500">
              <ShieldAlert className="h-4 w-4" />
            </span>
          </div>
          <div className="mt-3 flex items-baseline gap-2">
            <span className="font-display text-3xl font-bold tabular-nums">
              {kpis.exploited}
            </span>
            <span className="font-mono text-[11px] text-amber-600 dark:text-amber-300">
              {kpis.uncertain} uncertain
            </span>
          </div>
          <p className="mt-1 text-[11px] text-fg-subtle">
            3-state exploitation attribution
          </p>
        </div>

        <div className="glass-card glass-card-hover rounded-2xl p-4 sm:p-5">
          <div className="flex items-center justify-between">
            <span className="text-xs font-medium text-fg-muted">Signal Conflicts</span>
            <span className="rounded-lg bg-indigo-500/15 p-2 text-indigo-500 dark:text-cyan-300">
              <AlertTriangle className="h-4 w-4" />
            </span>
          </div>
          <div className="mt-3 font-display text-3xl font-bold tabular-nums">
            {kpis.conflicts}
          </div>
          <p className="mt-1 text-[11px] text-fg-subtle">
            CVSS vs EPSS / attribution flags
          </p>
        </div>

        <Link
          href="/residual"
          className="glass-card glass-card-hover group rounded-2xl p-4 sm:p-5 block"
        >
          <div className="flex items-center justify-between">
            <span className="text-xs font-medium text-fg-muted">Residual Risk Open</span>
            <span className="rounded-lg bg-emerald-500/15 p-2 text-emerald-500">
              <Activity className="h-4 w-4" />
            </span>
          </div>
          <div className="mt-3 flex items-center justify-between">
            <span className="font-display text-3xl font-bold tabular-nums">
              {kpis.residual}
            </span>
            <ArrowUpRight className="h-4 w-4 text-fg-subtle transition group-hover:translate-x-0.5 group-hover:-translate-y-0.5 group-hover:text-emerald-500" />
          </div>
          <p className="mt-1 text-[11px] text-fg-subtle">
            Post-patch checks blocking closure
          </p>
        </Link>
      </section>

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
              className="w-full rounded-xl border border-border bg-surface-2/60 py-2 pl-9 pr-3 text-xs text-fg placeholder:text-fg-subtle focus:border-indigo-500/50 focus:outline-none"
            />
          </div>

          <div className="flex flex-wrap items-center gap-2">
            <button
              type="button"
              onClick={() => setConflictOnly((v) => !v)}
              className={cn(
                "rounded-xl border px-3 py-1.5 text-xs font-medium transition",
                conflictOnly
                  ? "border-amber-500/50 bg-amber-500/15 text-amber-700 dark:text-amber-300"
                  : "border-border bg-surface-2/60 text-fg-muted hover:text-fg"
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
              className="rounded-xl border border-border bg-surface-2/60 px-3 py-1.5 text-xs font-medium text-fg focus:border-indigo-500/50 focus:outline-none"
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
                  "rounded-full border px-3 py-1 font-mono text-[11px] font-medium transition",
                  active
                    ? "border-indigo-500/45 bg-indigo-500/15 text-indigo-700 dark:text-cyan-200"
                    : "border-border bg-transparent text-fg-muted hover:bg-surface-2 hover:text-fg"
                )}
              >
                {tf.label}
              </button>
            );
          })}
          <span className="ml-auto font-mono text-[11px] text-fg-subtle">
            Showing {filtered.length} of {ranked.length} findings
          </span>
        </div>
      </section>

      {/* Queue Table */}
      <section className="glass-card overflow-hidden rounded-2xl">
        <div className="overflow-x-auto">
          <table className="w-full min-w-[980px] border-collapse text-left text-xs">
            <thead>
              <tr className="border-b border-border bg-surface-2/60 font-mono text-[10px] uppercase tracking-wider text-fg-subtle">
                <th className="py-3 pl-5 pr-3">Policy Tier</th>
                <th className="py-3 px-3">CVE &amp; Affected Asset</th>
                <th className="py-3 px-2.5 text-center">CVSS</th>
                <th className="py-3 px-2.5 text-right">EPSS</th>
                <th className="py-3 px-2.5 text-right">ML P(KEV)</th>
                <th className="py-3 px-3">Attribution / KEV</th>
                <th className="py-3 px-3">Conflicts</th>
                <th className="py-3 px-3">Status</th>
                <th className="py-3 pl-2 pr-5 text-right">Tier Score</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-border">
              {filtered.map(({ finding, evaluated }) => {
                const asset = assetsById[finding.asset_id];
                return (
                  <tr
                    key={finding.finding_id}
                    className="group transition-colors hover:bg-indigo-500/[0.045]"
                  >
                    <td className="py-3.5 pl-5 pr-3 align-top">
                      <TierBadge tier={evaluated.tier} />
                    </td>
                    <td className="py-3.5 px-3 align-top max-w-[290px]">
                      <Link
                        href={`/findings/${finding.finding_id}`}
                        className="block space-y-1"
                      >
                        <div className="flex flex-wrap items-center gap-1.5">
                          <span className="font-mono text-xs font-semibold text-fg group-hover:text-indigo-500 dark:group-hover:text-cyan-300 transition-colors">
                            {finding.cve_id}
                          </span>
                          {finding.case_study_tag && (
                            <span className="rounded bg-cyan-500/15 px-1.5 py-0.5 font-mono text-[9px] font-semibold text-cyan-700 dark:text-cyan-300">
                              {finding.case_study_tag}
                            </span>
                          )}
                          <ArrowRight className="h-3 w-3 opacity-0 -translate-x-1 transition group-hover:opacity-100 group-hover:translate-x-0 text-indigo-500 dark:text-cyan-300" />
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
                          <span>·</span>
                          <span className="font-mono">{asset?.deployment_type}</span>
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
                        <div className="text-[10px] text-rose-500 dark:text-rose-400">
                          +{formatPct(finding.raw_signals.epss_delta_30d, 0)} 30d
                        </div>
                      )}
                    </td>
                    <td className="py-3.5 px-2.5 align-top text-right font-mono tabular-nums">
                      {finding.ml_prediction.status === "bypassed_confirmed_kev" ? (
                        <span className="rounded bg-rose-500/12 px-1.5 py-0.5 text-[10px] font-semibold text-rose-600 dark:text-rose-300">
                          KEV Bypass
                        </span>
                      ) : (
                        <span className="font-semibold text-indigo-600 dark:text-cyan-300">
                          {formatPct(finding.ml_prediction.prob_kev_horizon, 1)}
                        </span>
                      )}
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
                  <td colSpan={9} className="py-12 text-center text-sm text-fg-muted">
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
