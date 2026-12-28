"use client";

import React, { useState } from "react";
import Link from "next/link";
import { useParams } from "next/navigation";
import {
  AlertTriangle,
  ArrowLeft,
  CalendarClock,
  CheckCircle2,
  Circle,
  ExternalLink,
  History,
  Lock,
  ShieldAlert,
  Sparkles,
} from "lucide-react";
import {
  Bar,
  BarChart,
  CartesianGrid,
  Cell,
  ReferenceLine,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from "recharts";
import { useAppState } from "@/lib/store";
import { evaluatePolicy } from "@/lib/policy-engine";
import type { RemediationStatus } from "@/lib/types";
import {
  cn,
  formatPct,
  formatRelativeStamp,
  formatScore,
  formatShortDate,
} from "@/lib/utils";
import {
  AttributionBadge,
  ConflictPill,
  CvssPill,
  RemediationBadge,
  TierBadge,
} from "@/components/SignalBadges";
import { SignalTugOfWar } from "@/components/SignalTugOfWar";
import { useTheme } from "@/components/ThemeProvider";

const STATUS_OPTIONS: RemediationStatus[] = [
  "DETECTED",
  "TRIAGED",
  "PATCH_PENDING",
  "PATCHED_UNVERIFIED",
  "RESIDUAL_CHECKS_PENDING",
  "CLOSED",
];

function dayDiff(a: string | null, b: string | null): number | null {
  if (!a || !b) return null;
  const da = new Date(a.length === 10 ? `${a}T00:00:00Z` : a).getTime();
  const db = new Date(b.length === 10 ? `${b}T00:00:00Z` : b).getTime();
  if (Number.isNaN(da) || Number.isNaN(db)) return null;
  return Math.round((db - da) / 86400000);
}

export default function FindingDetailPage() {
  const params = useParams<{ id: string }>();
  const { theme } = useTheme();
  const {
    findings,
    assetsById,
    policyWeights,
    toggleChecklistItem,
    updateRemediationStatus,
  } = useAppState();

  const [statusError, setStatusError] = useState<string | null>(null);
  const [statusMessage, setStatusMessage] = useState<string | null>(null);

  const finding = findings.find((f) => f.finding_id === params?.id);

  if (!finding) {
    return (
      <div className="desk-panel rounded-lg p-10 text-center space-y-3">
        <h1 className="font-display text-xl font-bold">Case file not found</h1>
        <p className="text-xs text-fg-muted">
          The requested finding ID could not be located in the current workspace state.
        </p>
        <Link
          href="/"
          className="btn-accent inline-flex items-center gap-2 rounded-md px-4 py-2 text-xs font-bold"
        >
          <ArrowLeft className="h-3.5 w-3.5" />
          Back to Risk Exchange
        </Link>
      </div>
    );
  }

  const asset = assetsById[finding.asset_id];
  const evaluated = evaluatePolicy(finding, asset, policyWeights);
  const pendingReq = finding.checklist.filter((i) => i.required && !i.done);

  const handleStatusChange = (next: RemediationStatus) => {
    setStatusError(null);
    setStatusMessage(null);
    const res = updateRemediationStatus(
      finding.finding_id,
      next,
      "Analyst",
      `Status transitioned from case file to ${next}`
    );
    if (!res.ok) {
      setStatusError(res.error ?? "Unable to transition status.");
    } else {
      setStatusMessage(`Updated status to ${next.replace(/_/g, " ")}.`);
    }
  };

  const shapChartData = finding.ml_prediction.shap_top.map((s) => ({
    label: s.label,
    value: s.value,
    contribution: Number((s.contribution * 100).toFixed(1)),
  }));

  const axisColor = theme === "dark" ? "#9aa4b5" : "#4a4f5a";
  const gridColor = theme === "dark" ? "rgba(255,255,255,0.08)" : "rgba(17,19,24,0.08)";
  const tooltipStyle: React.CSSProperties = {
    backgroundColor: theme === "dark" ? "#111620" : "#ffffff",
    border: `1px solid ${theme === "dark" ? "rgba(255,255,255,0.18)" : "rgba(17,19,24,0.16)"}`,
    borderRadius: "6px",
    fontSize: "12px",
    color: theme === "dark" ? "#f3f5f8" : "#111318",
    boxShadow: "0 12px 30px -12px rgba(0,0,0,0.45)",
  };
  const tooltipLabelStyle: React.CSSProperties = {
    color: theme === "dark" ? "#f3f5f8" : "#111318",
    fontWeight: 700,
    marginBottom: 4,
  };
  const tooltipItemStyle: React.CSSProperties = {
    color: theme === "dark" ? "#cbd5e1" : "#334155",
  };

  const toneDot: Record<string, string> = {
    rose: "bg-rose-500",
    cyan: "bg-cyan-500",
    amber: "bg-amber-500",
    emerald: "bg-emerald-500",
    slate: "bg-slate-400",
  };

  const timelineRows = [
    { label: "First Known Exploitation", date: finding.raw_signals.timestamps.first_known_exploitation_date, tone: "rose" },
    { label: "Vendor Advisory Date", date: finding.raw_signals.timestamps.advisory_date, tone: "cyan" },
    { label: "NVD Published", date: finding.raw_signals.timestamps.published_date, tone: "slate" },
    { label: "Public PoC Observed", date: finding.raw_signals.timestamps.public_poc_date, tone: "amber" },
    { label: "CISA KEV Added", date: finding.raw_signals.timestamps.kev_date_added, tone: "rose" },
    { label: "EPSS Snapshot Date", date: finding.raw_signals.timestamps.epss_snapshot_date, tone: "emerald" },
  ].sort((a, b) => {
    if (!a.date && !b.date) return 0;
    if (!a.date) return 1;
    if (!b.date) return -1;
    return a.date.localeCompare(b.date);
  });

  const leadGapDays = dayDiff(
    finding.raw_signals.timestamps.first_known_exploitation_date,
    finding.raw_signals.timestamps.advisory_date
  );

  return (
    <div className="space-y-5 animate-fade-up">
      {/* Specimen Header */}
      <div className="space-y-3">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <Link
            href="/"
            className="inline-flex items-center gap-1.5 font-mono text-[11px] font-semibold text-fg-muted hover:text-fg transition"
          >
            <ArrowLeft className="h-3.5 w-3.5" />
            Back to Risk Exchange
          </Link>
          <span className="font-mono text-[10px] uppercase tracking-widest text-fg-subtle">
            Specimen ID: <strong className="text-fg">{finding.finding_id}</strong>
          </span>
        </div>

        <section className="desk-panel hud-plate rounded-lg p-5 sm:p-6 space-y-5">
          <div className="flex flex-col gap-5 lg:flex-row lg:items-start lg:justify-between">
            <div className="space-y-2.5 max-w-3xl">
              <div className="flex flex-wrap items-center gap-2">
                <span className="font-mono text-sm font-bold text-accent">
                  {finding.cve_id}
                </span>
                <TierBadge tier={evaluated.tier} />
                <RemediationBadge status={finding.remediation_status} />
                {finding.case_study_tag && (
                  <span className="rounded border border-accent-border bg-accent-soft px-2 py-0.5 font-mono text-[10px] font-bold text-accent">
                    Exhibit {finding.case_study_tag}
                  </span>
                )}
              </div>
              <h1 className="font-display text-2xl sm:text-3xl font-bold tracking-tight leading-tight">
                {finding.title}
              </h1>
              <p className="text-[13px] leading-relaxed text-fg-muted">
                {finding.summary}
              </p>
            </div>

            <div className="shrink-0 rounded-md border border-border-strong bg-surface-2 p-4 min-w-[184px] text-right">
              <div className="font-mono text-[9.5px] font-bold uppercase tracking-[0.16em] text-fg-subtle">
                Policy Priority
              </div>
              <div className="mt-1 font-display text-4xl font-bold tabular-nums gradient-text">
                {evaluated.tier === "OUT_OF_SCOPE"
                  ? "—"
                  : formatScore(evaluated.within_tier_score, 1)}
              </div>
              <div className="mt-1 font-mono text-[10.5px] text-fg-muted">
                Scope: <strong className="text-fg">{finding.product_scope_match}</strong>
              </div>
            </div>
          </div>

          {/* Signature Signal Tug-of-War + Grounded Brief */}
          <div className="grid gap-4 lg:grid-cols-12 pt-2 border-t border-border">
            <div className="lg:col-span-6 rounded-md border border-border bg-surface-2/40 p-4">
              <SignalTugOfWar finding={finding} />
            </div>
            <div className="lg:col-span-6 rounded-md border border-accent-2-border bg-accent-2-soft p-4 flex flex-col justify-between gap-3">
              <div className="space-y-1.5">
                <div className="flex items-center gap-1.5 font-mono text-[10px] font-bold uppercase tracking-wider text-accent-2">
                  <Sparkles className="h-3.5 w-3.5" />
                  Grounded Evidence Summary (Deterministic Template)
                </div>
                <p className="text-xs leading-relaxed text-fg-muted">
                  {finding.grounded_narrative}
                </p>
              </div>
              <div className="flex flex-wrap items-center gap-2 pt-2 border-t border-accent-2-border/40 font-mono text-[10px] text-fg-subtle">
                <span>Asset: <strong className="text-fg">{asset?.name ?? finding.asset_id}</strong></span>
                <span>·</span>
                <span>{asset?.internet_exposed ? "Internet-Facing" : "Internal"}</span>
                <span>·</span>
                <span>Vendor: <strong className="text-fg">{finding.raw_signals.vendor_priority_raw ?? "Unset"}</strong></span>
              </div>
            </div>
          </div>
        </section>
      </div>

      {/* Attribution Uncertainty + Signal Conflicts */}
      {(finding.attribution_status === "PRODUCT_EXPLOITED_CVE_UNCERTAIN" ||
        finding.signal_conflicts.length > 0) && (
        <section className="grid gap-4 lg:grid-cols-2">
          {finding.attribution_status === "PRODUCT_EXPLOITED_CVE_UNCERTAIN" && (
            <div className="desk-panel rounded-lg border-accent-border bg-accent-soft p-5 space-y-2.5">
              <div className="flex items-center gap-2 font-display font-bold text-sm text-accent">
                <ShieldAlert className="h-4 w-4" />
                Attribution Uncertainty Preserved
              </div>
              <p className="text-xs leading-relaxed text-fg-muted">
                {finding.attribution_note}
              </p>
              {finding.related_cves && finding.related_cves.length > 0 && (
                <div className="flex flex-wrap items-center gap-1.5 pt-1">
                  <span className="text-[11px] text-fg-subtle">Candidate cluster:</span>
                  <span className="rounded border border-accent-border bg-surface px-2 py-0.5 font-mono text-[10px] font-bold text-accent">
                    {finding.cve_id}
                  </span>
                  {finding.related_cves.map((c) => (
                    <span
                      key={c}
                      className="rounded border border-accent-border bg-surface px-2 py-0.5 font-mono text-[10px] font-bold text-accent"
                    >
                      {c}
                    </span>
                  ))}
                </div>
              )}
            </div>
          )}

          {finding.signal_conflicts.length > 0 && (
            <div
              className={cn(
                "desk-panel rounded-lg p-5 space-y-3",
                finding.attribution_status !== "PRODUCT_EXPLOITED_CVE_UNCERTAIN" &&
                  "lg:col-span-2"
              )}
            >
              <div className="flex items-center gap-2 font-display font-bold text-sm">
                <AlertTriangle className="h-4 w-4 text-rose-500" />
                Signal Conflicts Flagged ({finding.signal_conflicts.length})
              </div>
              <div className="grid gap-2.5 sm:grid-cols-2">
                {finding.signal_conflicts.map((c) => (
                  <div
                    key={c.code}
                    className="rounded-md border border-border bg-surface-2/60 p-3 space-y-1.5"
                  >
                    <ConflictPill code={c.code} />
                    <div className="text-xs font-bold text-fg">{c.title}</div>
                    <p className="text-[11px] leading-relaxed text-fg-muted">
                      {c.message}
                    </p>
                  </div>
                ))}
              </div>
            </div>
          )}
        </section>
      )}

      {/* Uncollapsed Raw Signal Cards */}
      <section className="grid gap-3 sm:grid-cols-2 xl:grid-cols-5">
        <div className="desk-panel rounded-lg p-4 space-y-2">
          <div className="font-mono text-[9.5px] font-bold uppercase tracking-wider text-fg-subtle">
            CVSS v3.1 (Technical)
          </div>
          <div className="flex items-center gap-2">
            <CvssPill score={finding.raw_signals.cvss_v31_score} />
            <span className="font-mono text-[11px] text-fg-muted">
              {finding.raw_signals.cwe_id}
            </span>
          </div>
          <div className="truncate font-mono text-[9.5px] text-fg-subtle" title={finding.raw_signals.cvss_vector}>
            {finding.raw_signals.cvss_vector}
          </div>
        </div>

        <div className="desk-panel rounded-lg p-4 space-y-2">
          <div className="font-mono text-[9.5px] font-bold uppercase tracking-wider text-fg-subtle">
            FIRST EPSS
          </div>
          <div className="font-display text-2xl font-bold tabular-nums">
            {formatPct(finding.raw_signals.epss_score, 1)}
          </div>
          <div className="font-mono text-[10px] text-fg-muted">
            Pctl {Math.round(finding.raw_signals.epss_percentile * 100)}th · 30d{" "}
            <span className={finding.raw_signals.epss_delta_30d > 0 ? "text-rose-500 font-bold" : ""}>
              {finding.raw_signals.epss_delta_30d >= 0 ? "+" : ""}
              {formatPct(finding.raw_signals.epss_delta_30d, 1)}
            </span>
          </div>
        </div>

        <div className="desk-panel rounded-lg p-4 space-y-2">
          <div className="font-mono text-[9.5px] font-bold uppercase tracking-wider text-fg-subtle">
            ML P(KEV · {finding.ml_prediction.horizon_days}d)
          </div>
          <div className="font-display text-2xl font-bold tabular-nums text-accent-2">
            {finding.ml_prediction.status === "bypassed_confirmed_kev"
              ? "Bypassed"
              : formatPct(finding.ml_prediction.prob_kev_horizon, 1)}
          </div>
          <div className="font-mono text-[10px] text-fg-subtle">
            Model: {finding.ml_prediction.model_version}
          </div>
        </div>

        <div className="desk-panel rounded-lg p-4 space-y-2">
          <div className="font-mono text-[9.5px] font-bold uppercase tracking-wider text-fg-subtle">
            Attribution &amp; KEV
          </div>
          <AttributionBadge status={finding.attribution_status} compact />
          <div className="font-mono text-[10px] text-fg-muted">
            Interaction: {finding.raw_signals.interaction_subtype}
          </div>
        </div>

        <div className="desk-panel rounded-lg p-4 space-y-2">
          <div className="font-mono text-[9.5px] font-bold uppercase tracking-wider text-fg-subtle">
            Vendor Priority (Raw)
          </div>
          <div className="text-xs font-bold leading-snug">
            {finding.raw_signals.vendor_priority_raw ?? "Not provided"}
          </div>
          <div className="font-mono text-[9.5px] text-fg-subtle">
            Never collapsed into CVSS
          </div>
        </div>
      </section>

      {/* Main Two-Column Grid */}
      <div className="grid gap-5 xl:grid-cols-12">
        <div className="space-y-5 xl:col-span-7">
          {/* Forensic Timeline */}
          <section className="desk-panel rounded-lg p-5 space-y-4">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <div className="flex items-center gap-2 font-display text-base font-bold">
                <CalendarClock className="h-4 w-4 text-accent" />
                Kill-Chain &amp; Disclosure Timeline
              </div>
              <div className="flex items-center gap-2 font-mono text-[10px]">
                {leadGapDays !== null && leadGapDays > 0 && (
                  <span className="rounded border border-rose-500/35 bg-rose-500/12 px-2 py-0.5 font-bold text-rose-600 dark:text-rose-300">
                    Exploited {leadGapDays}d pre-advisory
                  </span>
                )}
                <span className="rounded border border-border bg-surface-2 px-2 py-0.5 text-fg-muted">
                  Exposure: {finding.exposure_window_days}d
                </span>
              </div>
            </div>
            <ol className="relative ml-2 border-l border-border-strong space-y-2 pl-4">
              {timelineRows.map((row) => (
                <li
                  key={row.label}
                  className={cn(
                    "relative flex flex-wrap items-center justify-between gap-2 rounded-md border px-3 py-2",
                    row.date
                      ? "border-border bg-surface-2/60"
                      : "border-dashed border-border bg-transparent opacity-65"
                  )}
                >
                  <span
                    className={cn(
                      "absolute -left-[21px] top-1/2 -translate-y-1/2 h-2.5 w-2.5 rounded-full ring-4 ring-surface",
                      row.date ? toneDot[row.tone] : "bg-surface-3 border border-border-strong"
                    )}
                    aria-hidden="true"
                  />
                  <span className="text-xs font-medium text-fg-muted">{row.label}</span>
                  <span className="font-mono text-xs font-bold text-fg">
                    {row.date ? formatShortDate(row.date) : "Unrecorded"}
                  </span>
                </li>
              ))}
            </ol>
            {finding.raw_signals.advisory_refs.length > 0 && (
              <div className="flex flex-wrap gap-2 pt-1">
                {finding.raw_signals.advisory_refs.map((ref) => (
                  <a
                    key={ref.label}
                    href={ref.url}
                    target="_blank"
                    rel="noreferrer"
                    className="inline-flex items-center gap-1.5 rounded border border-border bg-surface-2 px-2.5 py-1 text-[11px] font-medium text-accent-2 hover:border-accent-2-border"
                  >
                    {ref.label}
                    <ExternalLink className="h-3 w-3" />
                  </a>
                ))}
              </div>
            )}
          </section>

          {/* SHAP Breakdown */}
          <section className="desk-panel rounded-lg p-5 space-y-4">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <h2 className="font-display text-base font-bold">
                Layer A · SHAP Feature Contributions
              </h2>
              <span className="rounded border border-border bg-surface-2 px-2 py-0.5 font-mono text-[10px] text-fg-muted">
                KEV = incomplete proxy
              </span>
            </div>
            {shapChartData.length === 0 ? (
              <div className="rounded-md border border-dashed border-border p-6 text-xs text-fg-muted leading-relaxed">
                {finding.ml_prediction.note}
              </div>
            ) : (
              <div className="h-60 w-full">
                <ResponsiveContainer width="100%" height="100%">
                  <BarChart
                    data={shapChartData}
                    layout="vertical"
                    margin={{ top: 4, right: 24, left: 16, bottom: 4 }}
                  >
                    <CartesianGrid strokeDasharray="3 3" stroke={gridColor} horizontal={false} />
                    <XAxis
                      type="number"
                      tick={{ fill: axisColor, fontSize: 11 }}
                      tickFormatter={(v) => `${v > 0 ? "+" : ""}${v}%`}
                    />
                    <YAxis
                      type="category"
                      dataKey="label"
                      width={150}
                      tick={{ fill: axisColor, fontSize: 11 }}
                    />
                    <Tooltip
                      contentStyle={tooltipStyle}
                      labelStyle={tooltipLabelStyle}
                      itemStyle={tooltipItemStyle}
                      formatter={(val: number) => [`${val > 0 ? "+" : ""}${val} pp`, "Contribution"]}
                    />
                    <ReferenceLine x={0} stroke={axisColor} strokeOpacity={0.5} />
                    <Bar dataKey="contribution" radius={[3, 3, 3, 3]}>
                      {shapChartData.map((entry) => (
                        <Cell
                          key={entry.label}
                          fill={entry.contribution >= 0 ? "#f43f5e" : "#10b981"}
                        />
                      ))}
                    </Bar>
                  </BarChart>
                </ResponsiveContainer>
              </div>
            )}
            <p className="text-[11px] text-fg-subtle">
              {finding.ml_prediction.label_proxy_warning}
            </p>
          </section>

          {/* Deterministic Policy Trace */}
          <section className="desk-panel rounded-lg p-5 space-y-3">
            <h2 className="font-display text-base font-bold">
              Layer B · Deterministic Policy Rule Trace
            </h2>
            <p className="text-xs text-fg-muted">
              Asset: <strong className="text-fg">{asset?.name ?? finding.asset_id}</strong>{" "}
              ({asset?.deployment_type} · {asset?.internet_exposed ? "internet-exposed" : "internal"} ·{" "}
              data={asset?.data_sensitivity} · mgmt={String(asset?.is_management_plane)})
            </p>
            <ol className="space-y-1.5">
              {evaluated.rule_trace.map((line, i) => (
                <li
                  key={`${i}-${line}`}
                  className="flex items-start gap-2.5 rounded border border-border bg-surface-2/50 px-3 py-2 font-mono text-[11px] text-fg-muted"
                >
                  <span className="text-accent font-bold">0{i + 1}</span>
                  <span>{line}</span>
                </li>
              ))}
            </ol>
          </section>
        </div>

        {/* Right Column */}
        <div className="space-y-5 xl:col-span-5">
          <section className="desk-panel rounded-lg p-5 space-y-4">
            <div className="flex items-center justify-between gap-2">
              <h2 className="font-display text-base font-bold">
                Remediation Vault Gate
              </h2>
              {pendingReq.length > 0 ? (
                <span className="inline-flex items-center gap-1 rounded border border-rose-500/35 bg-rose-500/12 px-2 py-0.5 font-mono text-[10px] font-bold text-rose-600 dark:text-rose-300">
                  <Lock className="h-3 w-3" />
                  Locked ({pendingReq.length})
                </span>
              ) : (
                <span className="inline-flex items-center gap-1 rounded border border-emerald-500/35 bg-emerald-500/12 px-2 py-0.5 font-mono text-[10px] font-bold text-emerald-700 dark:text-emerald-300">
                  <CheckCircle2 className="h-3 w-3" />
                  Unlocked
                </span>
              )}
            </div>

            <div className="flex flex-wrap gap-1.5">
              {STATUS_OPTIONS.map((st) => {
                const active = finding.remediation_status === st;
                const locked = st === "CLOSED" && pendingReq.length > 0;
                return (
                  <button
                    key={st}
                    type="button"
                    onClick={() => handleStatusChange(st)}
                    className={cn(
                      "rounded border px-2.5 py-1.5 font-mono text-[10px] font-bold transition",
                      active
                        ? "border-accent-border bg-accent-soft text-accent"
                        : locked
                          ? "border-rose-500/30 bg-rose-500/5 text-rose-700/80 dark:text-rose-300/80 hover:bg-rose-500/10"
                          : "border-border bg-surface-2 text-fg-muted hover:text-fg"
                    )}
                  >
                    {locked && <Lock className="inline h-2.5 w-2.5 mr-1 -mt-0.5" />}
                    {st.replace(/_/g, " ")}
                  </button>
                );
              })}
            </div>

            {statusError && (
              <div className="rounded border border-rose-500/35 bg-rose-500/10 p-3 text-xs text-rose-600 dark:text-rose-300">
                {statusError}
              </div>
            )}
            {statusMessage && (
              <div className="rounded border border-emerald-500/35 bg-emerald-500/10 p-3 text-xs text-emerald-700 dark:text-emerald-300">
                {statusMessage}
              </div>
            )}

            <div className="space-y-2 pt-2 border-t border-border">
              <div className="font-mono text-[9.5px] font-bold uppercase tracking-[0.16em] text-fg-subtle">
                Mandatory Verification Checklist
              </div>
              {finding.checklist.length === 0 ? (
                <div className="rounded border border-dashed border-border p-3 text-xs text-fg-muted">
                  No mandatory residual-risk items attached.
                </div>
              ) : (
                <div className="space-y-1.5">
                  {finding.checklist.map((item) => (
                    <button
                      key={item.id}
                      type="button"
                      onClick={() => toggleChecklistItem(finding.finding_id, item.id)}
                      className={cn(
                        "flex w-full items-start gap-2.5 rounded-md border p-3 text-left transition",
                        item.done
                          ? "border-emerald-500/30 bg-emerald-500/[0.06]"
                          : "border-border bg-surface-2/50 hover:border-border-strong"
                      )}
                    >
                      {item.done ? (
                        <CheckCircle2 className="h-4 w-4 shrink-0 text-emerald-500 mt-0.5" />
                      ) : (
                        <Circle className="h-4 w-4 shrink-0 text-fg-subtle mt-0.5" />
                      )}
                      <div className="min-w-0 space-y-1">
                        <div
                          className={cn(
                            "text-xs font-medium leading-snug",
                            item.done && "line-through text-fg-muted"
                          )}
                        >
                          {item.label}
                        </div>
                        <div className="flex flex-wrap items-center gap-1.5 font-mono text-[10px] text-fg-subtle">
                          <span className="uppercase">{item.category}</span>
                          {item.required && <span className="text-rose-500">· required</span>}
                          {item.done && item.completed_at && (
                            <span className="text-emerald-600 dark:text-emerald-400">
                              · {formatRelativeStamp(item.completed_at)}
                            </span>
                          )}
                        </div>
                      </div>
                    </button>
                  ))}
                </div>
              )}
            </div>
          </section>

          <section className="desk-panel rounded-lg p-5 space-y-3">
            <div className="flex items-center gap-2 font-display text-base font-bold">
              <History className="h-4 w-4 text-accent-2" />
              Immutable Audit Log
            </div>
            {finding.audit_logs.length === 0 ? (
              <div className="rounded border border-dashed border-border p-4 text-xs text-fg-muted">
                No manual state transitions recorded yet. Toggle a checklist item or status to append an entry.
              </div>
            ) : (
              <div className="space-y-2 max-h-80 overflow-y-auto pr-1">
                {finding.audit_logs.map((entry) => (
                  <div
                    key={entry.id}
                    className="rounded border border-border bg-surface-2/50 p-3 space-y-1 text-xs"
                  >
                    <div className="flex items-center justify-between gap-2">
                      <span className="font-mono text-[10px] font-bold uppercase tracking-wide text-accent">
                        {entry.action}
                      </span>
                      <span className="font-mono text-[10px] text-fg-subtle">
                        {formatRelativeStamp(entry.created_at)}
                      </span>
                    </div>
                    <p className="text-[11px] text-fg-muted leading-relaxed">
                      {entry.reason}
                    </p>
                    <div className="font-mono text-[10px] text-fg-subtle">
                      actor: {entry.actor}
                      {entry.to_value ? ` · to: ${entry.to_value}` : ""}
                    </div>
                  </div>
                ))}
              </div>
            )}
          </section>
        </div>
      </div>
    </div>
  );
}
