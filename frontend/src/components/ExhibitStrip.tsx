"use client";

import React, { useMemo } from "react";
import { ArrowUpRight, CheckCircle2, XCircle } from "lucide-react";
import { useAppState } from "@/lib/store";
import { evaluateCaseStudyAssertions } from "@/lib/policy-engine";
import { cn } from "@/lib/utils";

const EXHIBIT_HOOKS: Record<string, { headline: string; primaryFinding: string }> = {
  CS1: {
    headline: "CVSS 6.3 actively popped while SaaS SharePoint is gated out of scope.",
    primaryFinding: "fnd_cs1_53771",
  },
  CS2: {
    headline: "Product exploited, exact CVE unknown — uncertainty preserved honestly.",
    primaryFinding: "fnd_cs2_whd_40551",
  },
  CS3: {
    headline: "Zero-click passive email view exploited weeks before public advisory.",
    primaryFinding: "fnd_cs3_zimbra",
  },
  CS4: {
    headline: "CVSS 10.0 on checkout — vendor priority kept separate, hotfix gated.",
    primaryFinding: "fnd_cs4_adobe",
  },
};

/**
 * Curated Museum Exhibit strip showcasing the 4 signature literature case studies.
 * Clicking any exhibit locks the main workspace onto that case study's key finding.
 */
export function ExhibitStrip({
  selectedId,
  onSpotlight,
}: {
  selectedId: string | null;
  onSpotlight: (findingId: string) => void;
}) {
  const { findings, assetsById, policyWeights } = useAppState();
  const assertions = useMemo(
    () => evaluateCaseStudyAssertions(findings, assetsById, policyWeights),
    [findings, assetsById, policyWeights]
  );

  return (
    <section className="space-y-2">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div className="flex items-center gap-2 font-mono text-[10px] font-bold uppercase tracking-[0.16em] text-fg-subtle">
          <span className="h-1.5 w-1.5 rounded-full bg-accent" />
          Curated Case Exhibits · Click to Inspect Live
        </div>
        <span className="font-mono text-[10px] text-fg-subtle">
          {assertions.filter((a) => a.checks.every((c) => c.passed)).length}/4 passing live checks
        </span>
      </div>

      <div className="grid grid-cols-1 gap-2.5 sm:grid-cols-2 xl:grid-cols-4">
        {assertions.map((cs) => {
          const hook = EXHIBIT_HOOKS[cs.id];
          const passed = cs.checks.filter((c) => c.passed).length;
          const total = cs.checks.length;
          const allOk = passed === total;
          const active = selectedId !== null && cs.finding_ids.includes(selectedId);

          return (
            <button
              key={cs.id}
              type="button"
              onClick={() => hook && onSpotlight(hook.primaryFinding)}
              className={cn(
                "group desk-panel rounded-lg p-3 text-left transition-all flex flex-col justify-between gap-2",
                active
                  ? "border-accent-2-border bg-accent-2-soft shadow-optic"
                  : "hover:border-border-strong hover:-translate-y-[1px]"
              )}
            >
              <div className="space-y-1.5">
                <div className="flex items-center justify-between gap-2">
                  <span className="inline-flex items-center gap-1.5">
                    <span className="rounded border border-accent-border bg-accent-soft px-1.5 py-0.5 font-mono text-[9.5px] font-bold text-accent">
                      {cs.id}
                    </span>
                    <span className="font-display text-xs font-bold text-fg truncate">
                      {cs.name}
                    </span>
                  </span>
                  <span
                    className={cn(
                      "inline-flex items-center gap-0.5 font-mono text-[9.5px] font-bold shrink-0",
                      allOk
                        ? "text-emerald-600 dark:text-emerald-400"
                        : "text-rose-600 dark:text-rose-400"
                    )}
                  >
                    {allOk ? (
                      <CheckCircle2 className="h-3 w-3" />
                    ) : (
                      <XCircle className="h-3 w-3" />
                    )}
                    {passed}/{total}
                  </span>
                </div>
                <p className="text-[11px] leading-snug text-fg-muted">
                  {hook?.headline ?? cs.description}
                </p>
              </div>
              <div className="flex items-center justify-between pt-1.5 border-t border-border font-mono text-[9.5px] text-fg-subtle">
                <span className="truncate">{cs.incident_ref}</span>
                <ArrowUpRight className="h-3 w-3 shrink-0 transition group-hover:text-accent-2 group-hover:translate-x-0.5 group-hover:-translate-y-0.5" />
              </div>
            </button>
          );
        })}
      </div>
    </section>
  );
}
