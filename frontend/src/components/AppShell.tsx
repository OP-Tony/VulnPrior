"use client";

import React, { useState } from "react";
import Link from "next/link";
import { usePathname } from "next/navigation";
import {
  Activity,
  FlaskConical,
  Layers,
  Menu,
  Moon,
  RotateCcw,
  Server,
  ShieldAlert,
  ShieldCheck,
  Sun,
  X,
} from "lucide-react";
import { useTheme } from "./ThemeProvider";
import { useAppState } from "@/lib/store";
import { evaluatePolicy } from "@/lib/policy-engine";
import { cn } from "@/lib/utils";
import { apiConfig } from "@/lib/api";

const NAV_ITEMS = [
  { href: "/", label: "Triage Queue", icon: ShieldAlert, key: "queue" },
  { href: "/assets", label: "Assets & Scope", icon: Server, key: "assets" },
  { href: "/residual", label: "Residual Risk", icon: Activity, key: "residual" },
  { href: "/benchmark", label: "Benchmark Lab", icon: FlaskConical, key: "benchmark" },
];

export function AppShell({ children }: { children: React.ReactNode }) {
  const pathname = usePathname();
  const { theme, toggleTheme } = useTheme();
  const { findings, assetsById, policyWeights, resetDemoState } = useAppState();
  const [mobileOpen, setMobileOpen] = useState(false);

  const p0Count = findings.filter(
    (f) => evaluatePolicy(f, assetsById[f.asset_id], policyWeights).tier === "P0_EMERGENCY"
  ).length;
  const residualPendingCount = findings.filter(
    (f) =>
      f.residual_risk_flag ||
      f.remediation_status === "PATCHED_UNVERIFIED" ||
      f.remediation_status === "RESIDUAL_CHECKS_PENDING"
  ).length;

  const isActive = (href: string) => {
    if (href === "/") return pathname === "/" || pathname.startsWith("/findings/");
    return pathname.startsWith(href);
  };

  const sidebarContent = (
    <div className="flex h-full flex-col justify-between p-4">
      <div className="space-y-6">
        {/* Brand */}
        <Link
          href="/"
          onClick={() => setMobileOpen(false)}
          className="flex items-center gap-3 px-1.5"
        >
          <div className="relative flex h-10 w-10 items-center justify-center rounded-xl bg-gradient-to-br from-indigo-500 via-cyan-500 to-emerald-400 p-[1px] shadow-glow">
            <div className="flex h-full w-full items-center justify-center rounded-[11px] bg-slate-950/90 dark:bg-slate-950/90">
              <Layers className="h-5 w-5 text-cyan-300" />
            </div>
          </div>
          <div className="min-w-0">
            <div className="font-display text-lg font-bold leading-tight tracking-tight">
              Vuln<span className="gradient-text">Prior</span>
            </div>
            <div className="font-mono text-[10px] uppercase tracking-widest text-fg-subtle">
              Dual-Track Triage
            </div>
          </div>
        </Link>

        {/* Nav */}
        <nav className="space-y-1">
          <div className="px-2.5 pb-1.5 font-mono text-[10px] uppercase tracking-widest text-fg-subtle">
            Workbench
          </div>
          {NAV_ITEMS.map((item) => {
            const Icon = item.icon;
            const active = isActive(item.href);
            const badge =
              item.key === "queue"
                ? p0Count
                : item.key === "residual"
                  ? residualPendingCount
                  : null;
            return (
              <Link
                key={item.href}
                href={item.href}
                onClick={() => setMobileOpen(false)}
                className={cn(
                  "group relative flex items-center justify-between rounded-xl px-3 py-2.5 text-sm font-medium transition-all duration-200",
                  active
                    ? "bg-gradient-to-r from-indigo-500/18 via-cyan-500/10 to-transparent text-fg border border-indigo-500/30 shadow-[0_6px_20px_-10px_rgba(99,102,241,0.55)]"
                    : "text-fg-muted border border-transparent hover:bg-surface-2 hover:text-fg"
                )}
              >
                <span className="flex items-center gap-2.5">
                  <Icon
                    className={cn(
                      "h-4 w-4 transition-colors",
                      active ? "text-indigo-500 dark:text-cyan-300" : "text-fg-subtle group-hover:text-fg"
                    )}
                  />
                  {item.label}
                </span>
                {badge !== null && badge > 0 && (
                  <span
                    className={cn(
                      "inline-flex min-w-[20px] items-center justify-center rounded-full px-1.5 py-0.5 font-mono text-[10px] font-semibold tabular-nums",
                      item.key === "queue"
                        ? "bg-rose-500/20 text-rose-600 dark:text-rose-300"
                        : "bg-amber-500/20 text-amber-700 dark:text-amber-300"
                    )}
                  >
                    {badge}
                  </span>
                )}
              </Link>
            );
          })}
        </nav>

        {/* Architecture Mini Status */}
        <div className="rounded-xl border border-border bg-surface-2/60 p-3 space-y-2">
          <div className="flex items-center gap-2 font-mono text-[10px] font-semibold uppercase tracking-wider text-fg-muted">
            <ShieldCheck className="h-3.5 w-3.5 text-emerald-500" />
            Data Mode
          </div>
          <p className="text-xs leading-relaxed text-fg-muted">
            {apiConfig.useMock
              ? "Offline preview fixtures + localStorage persistence. Zero live API calls needed."
              : `Connected to ${apiConfig.baseUrl}`}
          </p>
          <span className="inline-flex items-center gap-1.5 rounded-full border border-indigo-500/30 bg-indigo-500/10 px-2 py-0.5 font-mono text-[10px] font-medium text-indigo-600 dark:text-indigo-300">
            <span className="h-1.5 w-1.5 rounded-full bg-indigo-400" />
            {apiConfig.useMock ? "PREVIEW / MOCK FIXTURES" : "LIVE FASTAPI"}
          </span>
        </div>
      </div>

      {/* Footer controls */}
      <div className="space-y-2 pt-4 border-t border-border">
        <button
          type="button"
          onClick={toggleTheme}
          aria-label="Toggle color theme"
          className="flex w-full items-center justify-between rounded-xl border border-border bg-surface-2/60 px-3 py-2 text-xs font-medium text-fg-muted transition hover:border-border-strong hover:text-fg"
        >
          <span className="flex items-center gap-2">
            {theme === "dark" ? (
              <Sun className="h-3.5 w-3.5 text-amber-400" />
            ) : (
              <Moon className="h-3.5 w-3.5 text-indigo-500" />
            )}
            {theme === "dark" ? "Light Studio Mode" : "Dark Obsidian Mode"}
          </span>
          <span className="rounded-md bg-surface-3 px-1.5 py-0.5 font-mono text-[10px] uppercase">
            {theme}
          </span>
        </button>
        <button
          type="button"
          onClick={resetDemoState}
          className="flex w-full items-center gap-2 rounded-xl px-3 py-2 text-xs text-fg-subtle transition hover:bg-surface-2 hover:text-fg"
        >
          <RotateCcw className="h-3.5 w-3.5" />
          Reset demo state
        </button>
      </div>
    </div>
  );

  return (
    <div className="min-h-screen flex">
      {/* Desktop Sidebar */}
      <aside className="hidden lg:flex lg:w-[252px] lg:shrink-0 lg:flex-col lg:sticky lg:top-0 lg:h-screen border-r border-border bg-surface/70 backdrop-blur-xl">
        {sidebarContent}
      </aside>

      {/* Mobile Drawer */}
      {mobileOpen && (
        <div className="fixed inset-0 z-50 lg:hidden flex">
          <div
            className="fixed inset-0 bg-slate-950/60 backdrop-blur-sm"
            onClick={() => setMobileOpen(false)}
          />
          <aside className="relative z-10 w-[264px] max-w-[85vw] bg-bg border-r border-border shadow-2xl">
            <button
              type="button"
              onClick={() => setMobileOpen(false)}
              className="absolute right-3 top-3 rounded-lg p-1.5 text-fg-muted hover:bg-surface-2"
              aria-label="Close navigation"
            >
              <X className="h-4 w-4" />
            </button>
            {sidebarContent}
          </aside>
        </div>
      )}

      {/* Main Content */}
      <div className="flex-1 min-w-0 flex flex-col">
        {/* Sticky Topbar */}
        <header className="sticky top-0 z-30 flex items-center justify-between gap-3 border-b border-border bg-surface/75 px-4 py-3 backdrop-blur-xl sm:px-6 lg:px-8">
          <div className="flex items-center gap-3 min-w-0">
            <button
              type="button"
              onClick={() => setMobileOpen(true)}
              className="inline-flex lg:hidden items-center justify-center rounded-lg border border-border bg-surface-2 p-2 text-fg"
              aria-label="Open navigation"
            >
              <Menu className="h-4 w-4" />
            </button>
            <div className="flex items-center gap-2 min-w-0">
              <span className="hidden sm:inline-flex h-2 w-2 rounded-full bg-emerald-400 shadow-[0_0_10px_rgba(52,211,153,0.85)]" />
              <span className="truncate font-mono text-[11px] text-fg-muted">
                Snapshot:{" "}
                <span className="font-semibold text-fg">as_of 2026-06-13</span> ·
                Horizon <span className="font-semibold text-fg">H = 180d</span> ·
                Cohort <span className="font-semibold text-fg">Web-App CVEs</span>
              </span>
            </div>
          </div>

          <div className="flex items-center gap-2 shrink-0">
            <span className="hidden md:inline-flex items-center gap-1.5 rounded-full border border-border bg-surface-2 px-2.5 py-1 text-[10px] font-medium text-fg-muted">
              KEV is an incomplete proxy for exploitation
            </span>
            <button
              type="button"
              onClick={toggleTheme}
              aria-label="Toggle dark or light theme"
              className="inline-flex items-center gap-1.5 rounded-full border border-border bg-surface-2 px-3 py-1.5 text-xs font-medium text-fg transition hover:border-border-strong hover:shadow-sm"
            >
              {theme === "dark" ? (
                <>
                  <Sun className="h-3.5 w-3.5 text-amber-400" />
                  <span className="hidden sm:inline">Light</span>
                </>
              ) : (
                <>
                  <Moon className="h-3.5 w-3.5 text-indigo-500" />
                  <span className="hidden sm:inline">Dark</span>
                </>
              )}
            </button>
          </div>
        </header>

        <main className="flex-1 px-4 py-6 sm:px-6 lg:px-8 max-w-[1480px] w-full mx-auto">
          {children}
        </main>
      </div>
    </div>
  );
}
