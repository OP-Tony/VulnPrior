"use client";

import { useMemo } from "react";
import Link from "next/link";
import {
  AlertTriangle,
  ArrowUpRight,
  CheckCircle2,
  FlaskConical,
  XCircle,
} from "lucide-react";
import {
  CartesianGrid,
  Legend,
  Line,
  LineChart,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from "recharts";
import { useAppState } from "@/lib/store";
import { evaluateCaseStudyAssertions } from "@/lib/policy-engine";
import { useTheme } from "@/components/ThemeProvider";
import { cn, formatPct, formatScore } from "@/lib/utils";

export default function BenchmarkLabPage() {
  const { benchmark, findings, assetsById, policyWeights } = useAppState();
  const { theme } = useTheme();

  const assertions = useMemo(
    () => evaluateCaseStudyAssertions(findings, assetsById, policyWeights),
    [findings, assetsById, policyWeights]
  );

  const totalChecks = assertions.reduce((sum, cs) => sum + cs.checks.length, 0);
  const passedChecks = assertions.reduce(
    (sum, cs) => sum + cs.checks.filter((c) => c.passed).length,
    0
  );

  const axisColor = theme === "dark" ? "#9aa4b5" : "#4a4f5a";
  const gridColor =
    theme === "dark" ? "rgba(255,255,255,0.08)" : "rgba(17,19,24,0.08)";
  const primaryLine = theme === "dark" ? "#f5a524" : "#b45309";
  const secondaryLine = theme === "dark" ? "#22d3ee" : "#0e7490";

  const tooltipStyle = {
    backgroundColor: theme === "dark" ? "#111620" : "#ffffff",
    border: `1px solid ${theme === "dark" ? "rgba(255,255,255,0.18)" : "rgba(17,19,24,0.16)"}`,
    borderRadius: "6px",
    fontSize: "12px",
    color: theme === "dark" ? "#f3f5f8" : "#111318",
    boxShadow: "0 12px 30px -12px rgba(0,0,0,0.45)",
  };
  const tooltipLabelStyle = {
    color: theme === "dark" ? "#f3f5f8" : "#111318",
    fontWeight: 700,
    marginBottom: 4,
  };
  const tooltipItemStyle = {
    color: theme === "dark" ? "#cbd5e1" : "#334155",
  };
  const legendStyle = {
    fontSize: "11px",
    color: axisColor,
  };

  return (
    <div className="space-y-5 animate-fade-up">
      {/* Exhibit Header */}
      <section className="desk-panel hud-plate rounded-lg p-5 space-y-4">
        <div className="flex flex-col gap-4 lg:flex-row lg:items-end lg:justify-between">
          <div className="space-y-1.5 max-w-2xl">
            <div className="inline-flex items-center gap-1.5 font-mono text-[10px] font-bold uppercase tracking-[0.16em] text-accent">
              <FlaskConical className="h-3.5 w-3.5" />
              Reproducible Research Exhibit
            </div>
            <h1 className="font-display text-2xl sm:text-[28px] font-bold tracking-tight">
              Benchmark &amp; <span className="gradient-text">Case-Study Gallery</span>
            </h1>
            <p className="text-[12.5px] text-fg-muted">
              {benchmark.cohort} · Horizon{" "}
              <span className="font-mono text-fg font-semibold">{benchmark.horizon_days}d</span> ·{" "}
              {benchmark.decision_window}
            </p>
          </div>
          <div className="inline-flex items-center gap-2 self-start lg:self-auto rounded border border-accent-border bg-accent-soft px-3 py-2 font-mono text-[10.5px] font-bold text-accent">
            <AlertTriangle className="h-4 w-4 shrink-0" />
            {benchmark.is_preview_mock
              ? "PREVIEW / MOCK DATA — awaiting pipeline run"
              : `LIVE RUN: ${benchmark.run_id}`}
          </div>
        </div>

        {benchmark.is_preview_mock && (
          <div className="rounded border border-accent-border/60 bg-accent-soft/50 px-3.5 py-2.5 text-[11.5px] leading-relaxed text-fg-muted">
            {benchmark.disclaimer}
          </div>
        )}
      </section>

      {/* Live CS1-CS4 Assertions */}
      <section className="space-y-3">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div>
            <h2 className="font-display text-lg font-bold">
              Live Case-Study Acceptance Exhibits (CS1–CS4)
            </h2>
            <p className="text-xs text-fg-muted">
              Dynamically re-checked whenever you edit assets, exposure, checklists, or policy weights.
            </p>
          </div>
          <span
            className={cn(
              "inline-flex items-center gap-1.5 rounded border px-3 py-1 font-mono text-xs font-bold tabular-nums",
              passedChecks === totalChecks
                ? "border-emerald-500/35 bg-emerald-500/12 text-emerald-700 dark:text-emerald-300"
                : "border-rose-500/35 bg-rose-500/12 text-rose-600 dark:text-rose-300"
            )}
          >
            {passedChecks === totalChecks ? (
              <CheckCircle2 className="h-3.5 w-3.5" />
            ) : (
              <XCircle className="h-3.5 w-3.5" />
            )}
            {passedChecks}/{totalChecks} passing
          </span>
        </div>

        <div className="grid gap-4 lg:grid-cols-2">
          {assertions.map((cs) => {
            const allOk = cs.checks.every((c) => c.passed);
            return (
              <div
                key={cs.id}
                className={cn(
                  "desk-panel rounded-lg p-5 space-y-3 border-l-2",
                  allOk ? "border-l-emerald-500" : "border-l-rose-500"
                )}
              >
                <div className="flex items-start justify-between gap-2">
                  <div>
                    <div className="flex items-center gap-2">
                      <span className="rounded border border-accent-border bg-accent-soft px-2 py-0.5 font-mono text-[10px] font-bold text-accent">
                        {cs.id}
                      </span>
                      <h3 className="font-display text-base font-bold">{cs.name}</h3>
                    </div>
                    <div className="mt-0.5 font-mono text-[10.5px] text-fg-subtle">
                      {cs.incident_ref}
                    </div>
                  </div>
                  <span
                    className={cn(
                      "rounded border px-2 py-0.5 font-mono text-[9.5px] font-bold",
                      allOk
                        ? "border-emerald-500/35 bg-emerald-500/12 text-emerald-700 dark:text-emerald-300"
                        : "border-rose-500/35 bg-rose-500/12 text-rose-600 dark:text-rose-300"
                    )}
                  >
                    {allOk ? "PASS" : "CHECK"}
                  </span>
                </div>
                <p className="text-xs text-fg-muted leading-relaxed">{cs.description}</p>
                <ul className="space-y-1.5">
                  {cs.checks.map((chk) => (
                    <li
                      key={chk.label}
                      className="flex items-start gap-2 rounded border border-border bg-surface-2/50 px-3 py-2 text-xs"
                    >
                      {chk.passed ? (
                        <CheckCircle2 className="h-3.5 w-3.5 shrink-0 text-emerald-500 mt-0.5" />
                      ) : (
                        <XCircle className="h-3.5 w-3.5 shrink-0 text-rose-500 mt-0.5" />
                      )}
                      <div className="min-w-0">
                        <div className="font-medium leading-snug">{chk.label}</div>
                        <div className="font-mono text-[10px] text-fg-subtle">{chk.detail}</div>
                      </div>
                    </li>
                  ))}
                </ul>
                <div className="flex flex-wrap gap-2 pt-1">
                  {cs.finding_ids.map((fid) => (
                    <Link
                      key={fid}
                      href={`/findings/${fid}`}
                      className="inline-flex items-center gap-1 rounded border border-border bg-surface-2 px-2.5 py-1 font-mono text-[10px] font-semibold text-accent-2 hover:border-accent-2-border"
                    >
                      {fid} <ArrowUpRight className="h-3 w-3" />
                    </Link>
                  ))}
                </div>
              </div>
            );
          })}
        </div>
      </section>

      {/* Charts Grid */}
      <section className="grid gap-4 xl:grid-cols-2">
        <div className="desk-panel rounded-lg p-5 space-y-3">
          <div className="flex items-center justify-between">
            <h2 className="font-display text-sm font-bold">
              Precision–Recall Curve (Preview)
            </h2>
            <span className="font-mono text-[10px] text-fg-subtle">
              Base rate: {formatPct(benchmark.base_rate, 1)}
            </span>
          </div>
          <div className="h-64 w-full">
            <ResponsiveContainer width="100%" height="100%">
              <LineChart data={benchmark.pr_curve}>
                <CartesianGrid strokeDasharray="3 3" stroke={gridColor} />
                <XAxis
                  dataKey="recall"
                  tick={{ fill: axisColor, fontSize: 11 }}
                  tickFormatter={(v) => `${Math.round(v * 100)}%`}
                />
                <YAxis
                  domain={[0, 1]}
                  tick={{ fill: axisColor, fontSize: 11 }}
                  tickFormatter={(v) => `${Math.round(v * 100)}%`}
                />
                <Tooltip
                  contentStyle={tooltipStyle}
                  labelStyle={tooltipLabelStyle}
                  itemStyle={tooltipItemStyle}
                  labelFormatter={(v) => `Recall: ${Math.round(Number(v) * 100)}%`}
                  formatter={(v: number) => `${(v * 100).toFixed(1)}%`}
                />
                <Legend wrapperStyle={legendStyle} />
                <Line type="monotone" dataKey="cvss" name="B1 CVSS" stroke={theme === "dark" ? "#94a3b8" : "#64748b"} strokeWidth={2} dot={false} />
                <Line type="monotone" dataKey="epss" name="B2 EPSS" stroke="#f43f5e" strokeWidth={2} dot={false} />
                <Line type="monotone" dataKey="ref1" name="B4 Ref [1]" stroke={secondaryLine} strokeWidth={2} dot={false} />
                <Line type="monotone" dataKey="m5_lgbm" name="M5 LightGBM+Cal" stroke={primaryLine} strokeWidth={3} dot={false} />
              </LineChart>
            </ResponsiveContainer>
          </div>
        </div>

        <div className="desk-panel rounded-lg p-5 space-y-3">
          <div className="flex items-center justify-between">
            <h2 className="font-display text-sm font-bold">
              Reliability / Calibration Curve (Preview)
            </h2>
            <span className="font-mono text-[10px] text-fg-subtle">
              Raw vs Isotonic Calibrated
            </span>
          </div>
          <div className="h-64 w-full">
            <ResponsiveContainer width="100%" height="100%">
              <LineChart data={benchmark.calibration_curve}>
                <CartesianGrid strokeDasharray="3 3" stroke={gridColor} />
                <XAxis
                  dataKey="predicted"
                  tick={{ fill: axisColor, fontSize: 11 }}
                  tickFormatter={(v) => `${Math.round(v * 100)}%`}
                />
                <YAxis
                  domain={[0, 1]}
                  tick={{ fill: axisColor, fontSize: 11 }}
                  tickFormatter={(v) => `${Math.round(v * 100)}%`}
                />
                <Tooltip
                  contentStyle={tooltipStyle}
                  labelStyle={tooltipLabelStyle}
                  itemStyle={tooltipItemStyle}
                  labelFormatter={(v) => `Predicted: ${Math.round(Number(v) * 100)}%`}
                  formatter={(v: number) => `${(v * 100).toFixed(1)}%`}
                />
                <Legend wrapperStyle={legendStyle} />
                <Line type="linear" dataKey="ideal" name="Perfect Calib" stroke={theme === "dark" ? "#64748b" : "#94a3b8"} strokeDasharray="5 5" strokeWidth={1.5} dot={false} />
                <Line type="monotone" dataKey="observed_raw" name="Raw GBDT" stroke="#f43f5e" strokeWidth={2} dot={{ r: 3 }} />
                <Line type="monotone" dataKey="observed_cal" name="Isotonic Calibrated" stroke={secondaryLine} strokeWidth={2.5} dot={{ r: 3 }} />
              </LineChart>
            </ResponsiveContainer>
          </div>
        </div>

        <div className="desk-panel rounded-lg p-5 space-y-3 xl:col-span-2">
          <div className="flex items-center justify-between">
            <h2 className="font-display text-sm font-bold">
              Recall @ Triage Budget (% of Backlog Reviewed — Preview)
            </h2>
            <span className="font-mono text-[10px] text-fg-subtle">
              Higher is better
            </span>
          </div>
          <div className="h-64 w-full">
            <ResponsiveContainer width="100%" height="100%">
              <LineChart data={benchmark.recall_at_k}>
                <CartesianGrid strokeDasharray="3 3" stroke={gridColor} />
                <XAxis
                  dataKey="budget_pct"
                  tick={{ fill: axisColor, fontSize: 11 }}
                  tickFormatter={(v) => `Top ${v}%`}
                />
                <YAxis
                  domain={[0, 100]}
                  tick={{ fill: axisColor, fontSize: 11 }}
                  tickFormatter={(v) => `${v}%`}
                />
                <Tooltip
                  contentStyle={tooltipStyle}
                  labelStyle={tooltipLabelStyle}
                  itemStyle={tooltipItemStyle}
                  labelFormatter={(v) => `Budget: Top ${v}%`}
                  formatter={(v: number) => `${v.toFixed(1)}%`}
                />
                <Legend wrapperStyle={legendStyle} />
                <Line type="monotone" dataKey="cvss" name="B1 CVSS" stroke={theme === "dark" ? "#94a3b8" : "#64748b"} strokeWidth={2} dot={{ r: 3 }} />
                <Line type="monotone" dataKey="ref2" name="B5 Ref [2]" stroke="#f43f5e" strokeWidth={2} dot={{ r: 3 }} />
                <Line type="monotone" dataKey="epss" name="B2 EPSS" stroke="#10b981" strokeWidth={2} dot={{ r: 3 }} />
                <Line type="monotone" dataKey="ref1" name="B4 Ref [1]" stroke={secondaryLine} strokeWidth={2} dot={{ r: 3 }} />
                <Line type="monotone" dataKey="m5_lgbm" name="M5 LightGBM+Cal" stroke={primaryLine} strokeWidth={3} dot={{ r: 4 }} />
              </LineChart>
            </ResponsiveContainer>
          </div>
        </div>
      </section>

      {/* Model Comparison Ledger */}
      <section className="desk-panel overflow-hidden rounded-lg">
        <div className="flex flex-wrap items-center justify-between gap-2 border-b border-border bg-surface-2/60 px-5 py-3">
          <h2 className="font-display text-sm font-bold">
            Unified Cohort Benchmark Ledger (Preview Placeholder)
          </h2>
          <span className="font-mono text-[10px] text-fg-subtle">
            95% Bootstrap CIs in brackets
          </span>
        </div>
        <div className="overflow-x-auto">
          <table className="w-full min-w-[920px] border-collapse text-left text-xs">
            <thead>
              <tr className="border-b border-border bg-surface-2 font-mono text-[9.5px] font-bold uppercase tracking-wider text-fg-subtle">
                <th className="py-2.5 pl-5 pr-3">Model / Baseline</th>
                <th className="py-2.5 px-3">Family</th>
                <th className="py-2.5 px-3 text-right">PR-AUC (95% CI)</th>
                <th className="py-2.5 px-3 text-right">ROC-AUC</th>
                <th className="py-2.5 px-3 text-right">Recall@1%</th>
                <th className="py-2.5 px-3 text-right">Recall@5%</th>
                <th className="py-2.5 px-3 text-right">NDCG@50</th>
                <th className="py-2.5 px-3 text-right">Brier</th>
                <th className="py-2.5 pl-3 pr-5 text-right">ECE</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-border">
              {benchmark.models.map((m) => (
                <tr
                  key={m.id}
                  className={cn(
                    "hover:bg-accent-soft/45 transition-colors",
                    m.id === "M5" && "bg-accent-soft"
                  )}
                >
                  <td className="py-3 pl-5 pr-3">
                    <div className="font-bold text-fg">{m.name}</div>
                    <div className="text-[11px] text-fg-subtle">{m.notes}</div>
                  </td>
                  <td className="py-3 px-3">
                    <span
                      className={cn(
                        "rounded border px-1.5 py-0.5 font-mono text-[9.5px] font-bold uppercase",
                        m.family === "ml"
                          ? "border-accent-border bg-accent-soft text-accent"
                          : "border-border-strong bg-surface-2 text-fg-muted"
                      )}
                    >
                      {m.family}
                    </span>
                  </td>
                  <td className="py-3 px-3 text-right font-mono tabular-nums">
                    <span className="font-bold text-fg">{formatScore(m.pr_auc, 3)}</span>{" "}
                    <span className="text-[10px] text-fg-subtle">
                      [{formatScore(m.pr_auc_ci[0], 3)}, {formatScore(m.pr_auc_ci[1], 3)}]
                    </span>
                  </td>
                  <td className="py-3 px-3 text-right font-mono tabular-nums">
                    {formatScore(m.roc_auc, 3)}
                  </td>
                  <td className="py-3 px-3 text-right font-mono tabular-nums">
                    {formatPct(m.recall_1pct, 1)}
                  </td>
                  <td className="py-3 px-3 text-right font-mono tabular-nums">
                    {formatPct(m.recall_5pct, 1)}
                  </td>
                  <td className="py-3 px-3 text-right font-mono tabular-nums">
                    {formatScore(m.ndcg_50, 3)}
                  </td>
                  <td className="py-3 px-3 text-right font-mono tabular-nums">
                    {m.brier !== null ? formatScore(m.brier, 4) : "—"}
                  </td>
                  <td className="py-3 pl-3 pr-5 text-right font-mono tabular-nums">
                    {m.ece !== null ? formatScore(m.ece, 3) : "—"}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </section>
    </div>
  );
}
