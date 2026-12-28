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
import { cn, isResidualFindingOpen } from "@/lib/utils";
import { RemediationBadge, TierBadge } from "@/components/SignalBadges";

function ProgressRing({ pct }: { pct: number }) {
  const r = 18;
  const c = 2 * Math.PI * r;
  const offset = c - (pct / 100) * c;
  return (
    <svg width="46" height="46" viewBox="0 0 46 46" className="shrink-0" aria-hidden="true">
      <circle
        cx="23"
        cy="23"
        r={r}
        fill="none"
        stroke="var(--surface-3)"
        strokeWidth="4"
      />
      <circle
        cx="23"
        cy="23"
        r={r}
        fill="none"
        stroke={pct === 100 ? "#10b981" : "var(--accent)"}
        strokeWidth="4"
        strokeLinecap="round"
        strokeDasharray={c}
        strokeDashoffset={offset}
        transform="rotate(-90 23 23)"
        className="transition-all duration-300"
      />
      <text
        x="23"
        y="26.5"
        textAnchor="middle"
        fill="var(--fg)"
        fontSize="10"
        fontFamily="var(--font-jetbrains-mono)"
        fontWeight="700"
      >
        {pct}%
      </text>
    </svg>
  );
}

export default function ResidualRiskPage() {
  const {
    findings,
    assetsById,
    policyWeights,
    toggleChecklistItem,
    updateRemediationStatus,
  } = useAppState();

  const items = findings.filter(isResidualFindingOpen);
  const patchedUnverified = items.filter(
    (f) => f.remediation_status === "PATCHED_UNVERIFIED"
  ).length;
  const openTasks = items.reduce(
    (acc, f) => acc + f.checklist.filter((c) => c.required && !c.done).length,
    0
  );

  return (
    <div className="space-y-5 animate-fade-up">
      <section className="desk-panel hud-plate rounded-lg p-5 flex flex-col gap-4 lg:flex-row lg:items-end lg:justify-between">
        <div className="space-y-1.5 max-w-2xl">
          <div className="inline-flex items-center gap-1.5 font-mono text-[10px] font-bold uppercase tracking-[0.16em] text-accent">
            <Activity className="h-3.5 w-3.5" />
            Patch Deployed ≠ Risk Eliminated
          </div>
          <h1 className="font-display text-2xl sm:text-[28px] font-bold tracking-tight">
            Residual-Risk <span className="gradient-text">Launch Gates</span>
          </h1>
          <p className="text-[12.5px] text-fg-muted">
            Every mission gate stays physically locked until required secret rotation, session revocation, hotfix verification, and IOC-hunt checks turn green.
          </p>
        </div>

        <div className="flex gap-2.5 shrink-0">
          <div className="rounded border border-border bg-surface-2 px-4 py-2 text-center">
            <div className="font-display text-2xl font-bold tabular-nums text-accent">
              {patchedUnverified}
            </div>
            <div className="font-mono text-[9.5px] uppercase text-fg-subtle">Unverified</div>
          </div>
          <div className="rounded border border-border bg-surface-2 px-4 py-2 text-center">
            <div className="font-display text-2xl font-bold tabular-nums text-rose-600 dark:text-rose-400">
              {openTasks}
            </div>
            <div className="font-mono text-[9.5px] uppercase text-fg-subtle">Gates Left</div>
          </div>
        </div>
      </section>

      {items.length === 0 ? (
        <div className="desk-panel rounded-lg p-12 text-center space-y-2">
          <CheckCircle2 className="mx-auto h-10 w-10 text-emerald-500" />
          <h2 className="font-display text-lg font-bold">All launch gates cleared</h2>
          <p className="text-xs text-fg-muted">
            No findings currently have pending post-patch verification gates.
          </p>
        </div>
      ) : (
        <div className="grid gap-4 lg:grid-cols-2">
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
                className={cn(
                  "desk-panel rounded-lg p-5 flex flex-col justify-between gap-4 border-t-2",
                  canClose ? "border-t-emerald-500" : "border-t-rose-500"
                )}
              >
                <div className="space-y-3.5">
                  <div className="flex items-start justify-between gap-3">
                    <div className="space-y-2 min-w-0">
                      <div className="flex flex-wrap items-center gap-1.5">
                        <TierBadge tier={evaluated.tier} short />
                        <RemediationBadge status={finding.remediation_status} />
                        {finding.case_study_tag && (
                          <span className="rounded border border-accent-border bg-accent-soft px-1.5 py-0.5 font-mono text-[9.5px] font-bold text-accent">
                            {finding.case_study_tag}
                          </span>
                        )}
                      </div>
                      <div>
                        <div className="font-mono text-[11px] font-bold text-fg-muted">
                          {finding.cve_id} · {asset?.name}
                        </div>
                        <h2 className="mt-0.5 font-display text-base font-bold leading-snug">
                          {finding.title}
                        </h2>
                      </div>
                    </div>
                    <ProgressRing pct={pct} />
                  </div>

                  <div className="space-y-1.5">
                    {finding.checklist.map((item) => (
                      <button
                        key={item.id}
                        type="button"
                        onClick={() => toggleChecklistItem(finding.finding_id, item.id)}
                        className={cn(
                          "flex w-full items-start gap-2.5 rounded border p-2.5 text-left text-xs transition",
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
                        <span className={cn("leading-snug", item.done && "line-through text-fg-muted")}>
                          {item.label}
                        </span>
                      </button>
                    ))}
                  </div>
                </div>

                <div className="flex flex-wrap items-center justify-between gap-2 border-t border-border pt-3">
                  <div className="flex items-center gap-3 font-mono text-[10px] text-fg-subtle">
                    <span className="inline-flex items-center gap-1">
                      <ShieldOff className="h-3 w-3" /> {finding.exposure_window_days}d window
                    </span>
                    <Link
                      href={`/findings/${finding.finding_id}`}
                      className="inline-flex items-center gap-1 font-bold text-accent-2 hover:underline"
                    >
                      Case File <ArrowRight className="h-3 w-3" />
                    </Link>
                  </div>
                  <button
                    type="button"
                    disabled={!canClose}
                    onClick={() =>
                      updateRemediationStatus(
                        finding.finding_id,
                        "CLOSED",
                        "Analyst",
                        "All mandatory residual-risk checks verified from Launch-Gate Board."
                      )
                    }
                    className={cn(
                      "inline-flex items-center gap-1.5 rounded px-3.5 py-1.5 text-xs font-bold transition",
                      canClose
                        ? "bg-emerald-500 text-white hover:bg-emerald-600 shadow-sm"
                        : "cursor-not-allowed border border-border bg-surface-2 text-fg-subtle"
                    )}
                  >
                    {!canClose && <Lock className="h-3 w-3" />}
                    {canClose ? "Verify & Close" : `${reqTotal - reqDone} Gate${reqTotal - reqDone === 1 ? "" : "s"} Left`}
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
