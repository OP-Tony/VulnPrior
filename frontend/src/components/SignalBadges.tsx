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
  const styles: Record<PolicyTier, { label: string; cls: string; dot?: string }> = {
    P0_EMERGENCY: {
      label: "P0 EMERGENCY",
      cls: "bg-rose-500/15 text-rose-600 dark:text-rose-300 border-rose-500/35 shadow-[0_0_16px_-6px_rgba(244,63,94,0.65)]",
      dot: "bg-rose-500",
    },
    P1_URGENT: {
      label: "P1 URGENT",
      cls: "bg-amber-500/15 text-amber-700 dark:text-amber-300 border-amber-500/35",
      dot: "bg-amber-500",
    },
    P2_SCHEDULED_HIGH: {
      label: "P2 HIGH",
      cls: "bg-indigo-500/15 text-indigo-700 dark:text-indigo-300 border-indigo-500/35",
      dot: "bg-indigo-500",
    },
    P3_MONITOR: {
      label: "P3 MONITOR",
      cls: "bg-cyan-500/12 text-cyan-700 dark:text-cyan-300 border-cyan-500/30",
      dot: "bg-cyan-500",
    },
    OUT_OF_SCOPE: {
      label: "OUT OF SCOPE",
      cls: "bg-slate-500/12 text-slate-600 dark:text-slate-400 border-slate-500/25",
      dot: "bg-slate-400",
    },
  };
  const cfg = styles[tier];
  return (
    <span
      className={cn(
        "inline-flex items-center gap-1.5 whitespace-nowrap rounded-full border px-2.5 py-0.5 font-mono text-[10px] font-semibold tracking-wider",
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
      <span className="inline-flex items-center gap-1 whitespace-nowrap rounded-md border border-rose-500/30 bg-rose-500/10 px-2 py-0.5 text-[11px] font-medium text-rose-600 dark:text-rose-300">
        <Flame className="h-3 w-3 shrink-0" />
        {compact ? "Confirmed Exploited" : "CONFIRMED_CVE_EXPLOITED"}
      </span>
    );
  }
  if (status === "PRODUCT_EXPLOITED_CVE_UNCERTAIN") {
    return (
      <span className="inline-flex items-center gap-1 whitespace-nowrap rounded-md border border-amber-500/35 bg-amber-500/12 px-2 py-0.5 text-[11px] font-medium text-amber-700 dark:text-amber-300">
        <HelpCircle className="h-3 w-3 shrink-0" />
        {compact ? "CVE Uncertain" : "PRODUCT_EXPLOITED_CVE_UNCERTAIN"}
      </span>
    );
  }
  return (
    <span className="inline-flex items-center gap-1 whitespace-nowrap rounded-md border border-slate-500/25 bg-slate-500/10 px-2 py-0.5 text-[11px] font-medium text-fg-muted">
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
      cls: "border-rose-500/35 bg-rose-500/10 text-rose-600 dark:text-rose-300",
      icon: <ShieldAlert className="h-3 w-3" />,
    },
    HIGH_CVSS_LOW_EPSS: {
      label: "High CVSS · Low EPSS",
      cls: "border-indigo-500/35 bg-indigo-500/10 text-indigo-700 dark:text-indigo-300",
      icon: <AlertTriangle className="h-3 w-3" />,
    },
    CVSS_EPSS_DISAGREE_TREND: {
      label: "EPSS Velocity Spike",
      cls: "border-cyan-500/35 bg-cyan-500/10 text-cyan-700 dark:text-cyan-300",
      icon: <TrendingUp className="h-3 w-3" />,
    },
    VENDOR_PRIORITY_MISMATCH: {
      label: "Vendor Mismatch",
      cls: "border-slate-500/30 bg-slate-500/10 text-fg-muted",
      icon: <AlertTriangle className="h-3 w-3" />,
    },
    ATTRIBUTION_AMBIGUOUS: {
      label: "Attribution Ambiguous",
      cls: "border-amber-500/40 bg-amber-500/12 text-amber-700 dark:text-amber-300",
      icon: <HelpCircle className="h-3 w-3" />,
    },
    UNCONFIRMED_IMPACT_VIEW_TRIGGERED: {
      label: "Passive View Trigger",
      cls: "border-fuchsia-500/35 bg-fuchsia-500/10 text-fuchsia-700 dark:text-fuchsia-300",
      icon: <Eye className="h-3 w-3" />,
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
      cls: "bg-slate-500/12 text-fg-muted border-slate-500/25",
    },
    TRIAGED: {
      label: "Triaged",
      cls: "bg-indigo-500/12 text-indigo-700 dark:text-indigo-300 border-indigo-500/25",
    },
    PATCH_PENDING: {
      label: "Patch Pending",
      cls: "bg-amber-500/12 text-amber-700 dark:text-amber-300 border-amber-500/30",
    },
    PATCHED_UNVERIFIED: {
      label: "Patched · Unverified",
      cls: "bg-orange-500/15 text-orange-700 dark:text-orange-300 border-orange-500/35",
    },
    RESIDUAL_CHECKS_PENDING: {
      label: "Residual Pending",
      cls: "bg-rose-500/12 text-rose-600 dark:text-rose-300 border-rose-500/30",
    },
    CLOSED: {
      label: "Closed",
      cls: "bg-emerald-500/12 text-emerald-700 dark:text-emerald-300 border-emerald-500/30",
    },
  };
  const item = cfg[status];
  return (
    <span
      className={cn(
        "inline-flex items-center gap-1 whitespace-nowrap rounded-full border px-2 py-0.5 text-[10px] font-semibold",
        item.cls
      )}
    >
      {status === "CLOSED" ? (
        <CheckCircle2 className="h-3 w-3" />
      ) : status === "PATCHED_UNVERIFIED" || status === "RESIDUAL_CHECKS_PENDING" ? (
        <ShieldOff className="h-3 w-3" />
      ) : null}
      {item.label}
    </span>
  );
}

export function CvssPill({ score }: { score: number }) {
  const cls =
    score >= 9.0
      ? "text-rose-600 dark:text-rose-300 bg-rose-500/12 border-rose-500/30"
      : score >= 7.0
        ? "text-amber-700 dark:text-amber-300 bg-amber-500/12 border-amber-500/30"
        : "text-cyan-700 dark:text-cyan-300 bg-cyan-500/12 border-cyan-500/30";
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
