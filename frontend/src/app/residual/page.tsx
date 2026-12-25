"use client";

import Link from "next/link";
import {
  Activity,
  ArrowRight,
  CheckCircle2,
  Circle,
  Lock,
  ShieldOff,
} from "lucide-react";
import { useAppState } from "@/lib/store";
import { evaluatePolicy } from "@/lib/policy-engine";
import { cn } from "@/lib/utils";
import { RemediationBadge, TierBadge } from "@/components/SignalBadges";

export default function ResidualRiskPage() {
  const {
    findings,
    assetsById,
    policyWeights,
    toggleChecklistItem,
    updateRemediationStatus,
  } = useAppState();

  const items = findings.filter(
    (f) =>
      f.residual_risk_flag ||
      f.checklist.some((c) => c.required && !c.done) ||
      f.remediation_status === "PATCHED_UNVERIFIED" ||
      f.remediation_status === "RESIDUAL_CHECKS_PENDING"
  );

  const patchedUnverified = items.filter(
    (f) => f.remediation_status === "PATCHED_UNVERIFIED"
  ).length;
  const openTasks = items.reduce(
    (acc, f) => acc + f.checklist.filter((c) => c.required && !c.done).length,
    0
  );

  return (
    <div className="space-y-6 animate-fade-up">
      <section className="glass-card rounded-2xl p-6 flex flex-col gap-4 lg:flex-row lg:items-end lg:justify-between">
        <div className="space-y-1.5 max-w-2xl">
          <div className="inline-flex items-center gap-1.5 font-mono text-[10px] font-semibold uppercase tracking-widest text-amber-600 dark:text-amber-300">
            <Activity className="h-3.5 w-3.5" />
            Patch Deployed ≠ Risk Eliminated
          </div>
          <h1 className="font-display text-2xl sm:text-3xl font-bold tracking-tight">
            Residual-Risk &amp; <span className="gradient-text">Remediation Board</span>
          </h1>
          <p className="text-sm text-fg-muted">
            Findings cannot move to <span className="font-mono text-fg">CLOSED</span> while mandatory secret rotation, session revocation, hotfix verification, or IOC-hunt checks remain incomplete.
          </p>
        </div>

        <div className="flex gap-3">
          <div className="rounded-xl border border-border bg-surface-2/60 px-4 py-2.5 text-center">
            <div className="font-display text-2xl font-bold tabular-nums text-amber-600 dark:text-amber-300">
              {patchedUnverified}
            </div>
            <div className="font-mono text-[10px] text-fg-subtle">Patched Unverified</div>
          </div>
          <div className="rounded-xl border border-border bg-surface-2/60 px-4 py-2.5 text-center">
            <div className="font-display text-2xl font-bold tabular-nums text-rose-600 dark:text-rose-400">
              {openTasks}
            </div>
            <div className="font-mono text-[10px] text-fg-subtle">Required Checks Left</div>
          </div>
        </div>
      </section>

      {items.length === 0 ? (
        <div className="glass-card rounded-2xl p-12 text-center space-y-2">
          <CheckCircle2 className="mx-auto h-10 w-10 text-emerald-500" />
          <h2 className="font-display text-lg font-bold">All residual checks cleared</h2>
          <p className="text-sm text-fg-muted">
            No findings currently have pending post-patch verification gates.
          </p>
        </div>
      ) : (
        <div className="grid gap-5 lg:grid-cols-2">
          {items.map((finding) => {
            const asset = assetsById[finding.asset_id];
            const evaluated = evaluatePolicy(finding, asset, policyWeights);
            const reqTotal = finding.checklist.filter((c) => c.required).length;
            const reqDone = finding.checklist.filter((c) => c.required && c.done).length;
            const pct = reqTotal > 0 ? Math.round((reqDone / reqTotal) * 100) : 100;
            const canClose = reqDone === reqTotal;

            return (
              <article
                key={finding.finding_id}
                className="glass-card rounded-2xl p-5 flex flex-col justify-between gap-4"
              >
                <div className="space-y-3">
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <div className="flex flex-wrap items-center gap-2">
                      <TierBadge tier={evaluated.tier} />
                      <RemediationBadge status={finding.remediation_status} />
                      {finding.case_study_tag && (
                        <span className="rounded bg-cyan-500/15 px-1.5 py-0.5 font-mono text-[10px] font-semibold text-cyan-700 dark:text-cyan-300">
                          {finding.case_study_tag}
                        </span>
                      )}
                    </div>
                    <Link
                      href={`/findings/${finding.finding_id}`}
                      className="inline-flex items-center gap-1 font-mono text-[11px] font-semibold text-indigo-600 dark:text-cyan-300 hover:underline"
                    >
                      Inspect <ArrowRight className="h-3 w-3" />
                    </Link>
                  </div>

                  <div>
                    <div className="font-mono text-xs font-semibold text-fg-muted">
                      {finding.cve_id} · {asset?.name}
                    </div>
                    <h2 className="mt-0.5 font-display text-base font-bold leading-snug">
                      {finding.title}
                    </h2>
                  </div>

                  {/* Progress bar */}
                  <div className="space-y-1.5">
                    <div className="flex items-center justify-between font-mono text-[10px] text-fg-muted">
                      <span>Residual verification progress</span>
                      <span>
                        {reqDone}/{reqTotal} ({pct}%)
                      </span>
                    </div>
                    <div className="h-2 w-full overflow-hidden rounded-full bg-surface-3">
                      <div
                        className="h-full rounded-full bg-gradient-to-r from-indigo-500 via-cyan-400 to-emerald-400 transition-all duration-300"
                        style={{ width: `${pct}%` }}
                      />
                    </div>
                  </div>

                  {/* Check items */}
                  <div className="space-y-1.5">
                    {finding.checklist.map((item) => (
                      <button
                        key={item.id}
                        type="button"
                        onClick={() => toggleChecklistItem(finding.finding_id, item.id)}
                        className={cn(
                          "flex w-full items-start gap-2 rounded-xl border p-2.5 text-left text-xs transition",
                          item.done
                            ? "border-emerald-500/25 bg-emerald-500/[0.06]"
                            : "border-border bg-surface-2/50 hover:border-border-strong"
                        )}
                      >
                        {item.done ? (
                          <CheckCircle2 className="h-4 w-4 shrink-0 text-emerald-500 mt-0.5" />
                        ) : (
                          <Circle className="h-4 w-4 shrink-0 text-fg-subtle mt-0.5" />
                        )}
                        <span className={cn(item.done && "line-through text-fg-muted")}>
                          {item.label}
                        </span>
                      </button>
                    ))}
                  </div>
                </div>

                <div className="flex items-center justify-between border-t border-border pt-3">
                  <span className="inline-flex items-center gap-1.5 font-mono text-[10px] text-fg-subtle">
                    <ShieldOff className="h-3.5 w-3.5" />
                    Exposure window: {finding.exposure_window_days}d
                  </span>
                  <button
                    type="button"
                    disabled={!canClose}
                    onClick={() =>
                      updateRemediationStatus(
                        finding.finding_id,
                        "CLOSED",
                        "Analyst",
                        "All mandatory residual-risk checks verified from Residual Board."
                      )
                    }
                    className={cn(
                      "inline-flex items-center gap-1.5 rounded-xl px-3 py-1.5 text-xs font-semibold transition",
                      canClose
                        ? "bg-emerald-500 text-white hover:bg-emerald-600 shadow-sm"
                        : "cursor-not-allowed border border-border bg-surface-2 text-fg-subtle"
                    )}
                  >
                    {!canClose && <Lock className="h-3 w-3" />}
                    {canClose ? "Verify & Close" : "Closure Locked"}
                  </button>
                </div>
              </article>
            );
          })}
        </div>
      )}
    </div>
  );
}
