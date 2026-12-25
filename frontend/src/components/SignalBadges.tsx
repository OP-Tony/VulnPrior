"use client";

import {
  AlertTriangle,
  CheckCircle2,
  Eye,
  Flame,
  HelpCircle,
  ShieldAlert,
  ShieldCheck,
  ShieldOff,
  TrendingUp,
} from "lucide-react";
import type {
  AttributionStatus,
  PolicyTier,
  RemediationStatus,
  SignalConflictCode,
} from "@/lib/types";
import { cn } from "@/lib/utils";

export function TierBadge({ tier }: { tier: PolicyTier }) {
  const styles: Record<PolicyTier, { label: string; cls: string; dot: string }> = {
    P0_EMERGENCY: {
      label: "P0 EMERGENCY",
      cls: "bg-rose-500/12 text-rose-700 dark:text-rose-300 border-rose-500/35",
      dot: "bg-rose-600 dark:bg-rose-400",
    },
    P1_URGENT: {
      label: "P1 URGENT",
      cls: "bg-amber-500/12 text-amber-800 dark:text-amber-300 border-amber-500/35",
      dot: "bg-amber-600 dark:bg-amber-400",
    },
    P2_SCHEDULED_HIGH: {
      label: "P2 HIGH",
      cls: "bg-sky-500/12 text-sky-800 dark:text-sky-300 border-sky-500/35",
      dot: "bg-sky-600 dark:bg-sky-400",
    },
    P3_MONITOR: {
      label: "P3 MONITOR",
      cls: "bg-accent-soft text-accent border-accent-border",
      dot: "bg-accent",
    },
    OUT_OF_SCOPE: {
      label: "OUT OF SCOPE",
      cls: "bg-surface-2 text-fg-subtle border-border-strong",
      dot: "bg-slate-400",
    },
  };
  const cfg = styles[tier];
  return (
    <span
      className={cn(
        "inline-flex items-center gap-1.5 whitespace-nowrap rounded-md border px-2 py-0.5 font-mono text-[10px] font-semibold tracking-wider",
        cfg.cls
      )}
    >
      <span className="relative flex h-1.5 w-1.5">
        {tier === "P0_EMERGENCY" && (
          <span className="absolute inline-flex h-full w-full animate-ping rounded-full bg-rose-400 opacity-75" />
        )}
        <span className={cn("relative inline-flex h-1.5 w-1.5 rounded-full", cfg.dot)} />
      </span>
      {cfg.label}
    </span>
  );
}

export function AttributionBadge({
  status,
  compact = false,
}: {
  status: AttributionStatus;
  compact?: boolean;
}) {
  if (status === "CONFIRMED_CVE_EXPLOITED") {
    return (
      <span className="inline-flex items-center gap-1 whitespace-nowrap rounded-md border border-rose-500/30 bg-rose-500/10 px-2 py-0.5 text-[11px] font-medium text-rose-700 dark:text-rose-300">
        <Flame className="h-3 w-3 shrink-0" />
        {compact ? "Confirmed Exploited" : "CONFIRMED_CVE_EXPLOITED"}
      </span>
    );
  }
  if (status === "PRODUCT_EXPLOITED_CVE_UNCERTAIN") {
    return (
      <span className="inline-flex items-center gap-1 whitespace-nowrap rounded-md border border-amber-500/35 bg-amber-500/12 px-2 py-0.5 text-[11px] font-medium text-amber-800 dark:text-amber-300">
        <HelpCircle className="h-3 w-3 shrink-0" />
        {compact ? "CVE Uncertain" : "PRODUCT_EXPLOITED_CVE_UNCERTAIN"}
      </span>
    );
  }
  return (
    <span className="inline-flex items-center gap-1 whitespace-nowrap rounded-md border border-border-strong bg-surface-2 px-2 py-0.5 text-[11px] font-medium text-fg-muted">
      <ShieldCheck className="h-3 w-3 shrink-0" />
      {compact ? "No Confirmed Exploit" : "NO_CONFIRMED_EXPLOITATION_EVIDENCE"}
    </span>
  );
}

export function ConflictPill({ code }: { code: SignalConflictCode }) {
  const map: Record<
    SignalConflictCode,
    { label: string; cls: string; icon: React.ReactNode }
  > = {
    LOWER_CVSS_ACTIVE_EXPLOIT: {
      label: "Low CVSS · Active",
      cls: "border-rose-500/35 bg-rose-500/10 text-rose-700 dark:text-rose-300",
      icon: <ShieldAlert className="h-3 w-3 shrink-0" />,
    },
    HIGH_CVSS_LOW_EPSS: {
      label: "High CVSS · Low EPSS",
      cls: "border-sky-500/35 bg-sky-500/10 text-sky-800 dark:text-sky-300",
      icon: <AlertTriangle className="h-3 w-3 shrink-0" />,
    },
    CVSS_EPSS_DISAGREE_TREND: {
      label: "EPSS Velocity Spike",
      cls: "border-accent-border bg-accent-soft text-accent",
      icon: <TrendingUp className="h-3 w-3 shrink-0" />,
    },
    VENDOR_PRIORITY_MISMATCH: {
      label: "Vendor Mismatch",
      cls: "border-border-strong bg-surface-2 text-fg-muted",
      icon: <AlertTriangle className="h-3 w-3 shrink-0" />,
    },
    ATTRIBUTION_AMBIGUOUS: {
      label: "Attribution Ambiguous",
      cls: "border-amber-500/40 bg-amber-500/12 text-amber-800 dark:text-amber-300",
      icon: <HelpCircle className="h-3 w-3 shrink-0" />,
    },
    UNCONFIRMED_IMPACT_VIEW_TRIGGERED: {
      label: "Passive View Trigger",
      cls: "border-fuchsia-500/35 bg-fuchsia-500/10 text-fuchsia-800 dark:text-fuchsia-300",
      icon: <Eye className="h-3 w-3 shrink-0" />,
    },
  };
  const cfg = map[code];
  return (
    <span
      className={cn(
        "inline-flex items-center gap-1 whitespace-nowrap rounded-md border px-1.5 py-0.5 text-[10px] font-medium",
        cfg.cls
      )}
    >
      {cfg.icon}
      {cfg.label}
    </span>
  );
}

export function RemediationBadge({ status }: { status: RemediationStatus }) {
  const cfg: Record<RemediationStatus, { label: string; cls: string }> = {
    DETECTED: {
      label: "Detected",
      cls: "bg-surface-2 text-fg-muted border-border-strong",
    },
    TRIAGED: {
      label: "Triaged",
      cls: "bg-sky-500/12 text-sky-800 dark:text-sky-300 border-sky-500/30",
    },
    PATCH_PENDING: {
      label: "Patch Pending",
      cls: "bg-amber-500/12 text-amber-800 dark:text-amber-300 border-amber-500/30",
    },
    PATCHED_UNVERIFIED: {
      label: "Patched · Unverified",
      cls: "bg-orange-500/14 text-orange-800 dark:text-orange-300 border-orange-500/35",
    },
    RESIDUAL_CHECKS_PENDING: {
      label: "Residual Pending",
      cls: "bg-rose-500/12 text-rose-700 dark:text-rose-300 border-rose-500/30",
    },
    CLOSED: {
      label: "Closed",
      cls: "bg-emerald-500/12 text-emerald-800 dark:text-emerald-300 border-emerald-500/30",
    },
  };
  const item = cfg[status];
  return (
    <span
      className={cn(
        "inline-flex items-center gap-1 whitespace-nowrap rounded-md border px-2 py-0.5 text-[10px] font-semibold",
        item.cls
      )}
    >
      {status === "CLOSED" ? (
        <CheckCircle2 className="h-3 w-3 shrink-0" />
      ) : status === "PATCHED_UNVERIFIED" || status === "RESIDUAL_CHECKS_PENDING" ? (
        <ShieldOff className="h-3 w-3 shrink-0" />
      ) : null}
      {item.label}
    </span>
  );
}

export function CvssPill({ score }: { score: number }) {
  const cls =
    score >= 9.0
      ? "text-rose-700 dark:text-rose-300 bg-rose-500/12 border-rose-500/30"
      : score >= 7.0
        ? "text-amber-800 dark:text-amber-300 bg-amber-500/12 border-amber-500/30"
        : "text-sky-800 dark:text-sky-300 bg-sky-500/12 border-sky-500/30";
  return (
    <span
      className={cn(
        "inline-flex min-w-[44px] items-center justify-center rounded-md border px-1.5 py-0.5 font-mono text-xs font-semibold tabular-nums",
        cls
      )}
    >
      {score.toFixed(1)}
    </span>
  );
}

/**
 * Tiny comparative bar comparing normalized CVSS vs EPSS/ML signals inline.
 * Instantly visualizes signal divergence right inside triage rows.
 */
export function SignalDivergenceBar({
  cvss,
  epss,
  mlProb,
  kev,
}: {
  cvss: number;
  epss: number;
  mlProb: number | null;
  kev: boolean;
}) {
  const cvssPct = Math.max(4, Math.min(100, cvss * 10));
  const threatPct = Math.max(4, Math.min(100, (kev ? 1 : Math.max(epss, mlProb ?? 0)) * 100));
  return (
    <div
      className="flex flex-col gap-1 min-w-[84px]"
      title={`CVSS ${cvss.toFixed(1)} vs ${kev ? "KEV Active" : `Exploit ${(Math.max(epss, mlProb ?? 0) * 100).toFixed(0)}%`}`}
    >
      <div className="flex items-center gap-1.5">
        <span className="w-6 font-mono text-[8.5px] uppercase text-fg-subtle">CVSS</span>
        <div className="h-1.5 flex-1 overflow-hidden rounded-full bg-surface-3">
          <div
            className="h-full rounded-full bg-slate-500 dark:bg-slate-400 transition-all"
            style={{ width: `${cvssPct}%` }}
          />
        </div>
      </div>
      <div className="flex items-center gap-1.5">
        <span className="w-6 font-mono text-[8.5px] uppercase text-fg-subtle">
          {kev ? "KEV" : "THRT"}
        </span>
        <div className="h-1.5 flex-1 overflow-hidden rounded-full bg-surface-3">
          <div
            className={cn(
              "h-full rounded-full transition-all",
              kev
                ? "bg-rose-500"
                : threatPct >= 35
                  ? "bg-amber-500"
                  : "bg-accent"
            )}
            style={{ width: `${threatPct}%` }}
          />
        </div>
      </div>
    </div>
  );
}
