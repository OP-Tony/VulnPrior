"use client";

import React, { useEffect, useState } from "react";
import Link from "next/link";
import { usePathname } from "next/navigation";
import {
  Activity,
  FlaskConical,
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
import { cn, isResidualFindingOpen } from "@/lib/utils";
import { apiConfig } from "@/lib/api";

const NAV_ITEMS = [
  { href: "/", label: "Triage Queue", icon: ShieldAlert, key: "queue" },
  { href: "/assets", label: "Assets & Scope", icon: Server, key: "assets" },
  { href: "/residual", label: "Residual Risk", icon: Activity, key: "residual" },
  { href: "/benchmark", label: "Benchmark Lab", icon: FlaskConical, key: "benchmark" },
];

function BrandMark() {
  return (
    <div className="relative flex h-9 w-9 shrink-0 items-center justify-center rounded-xl border border-accent-border bg-accent-soft text-accent shadow-sm">
      <svg
        width="20"
        height="20"
        viewBox="0 0 24 24"
        fill="none"
        stroke="currentColor"
        strokeWidth="1.9"
        strokeLinecap="round"
        strokeLinejoin="round"
        aria-hidden="true"
      >
        <path d="M12 2.5L20 6.5V12.5C20 17.2 16.5 20.6 12 22C7.5 20.6 4 17.2 4 12.5V6.5L12 2.5Z" />
        <path d="M7.5 13H10L11.5 9.5L13.5 15.5L15 12H16.5" />
      </svg>
    </div>
  );
}

export function AppShell({ children }: { children: React.ReactNode }) {
  const pathname = usePathname();
  const { theme, toggleTheme } = useTheme();
  const { findings, assetsById, policyWeights, resetDemoState } = useAppState();
  const [mobileOpen, setMobileOpen] = useState(false);

  useEffect(() => {
    if (!mobileOpen) return;
    const onKey = (e: KeyboardEvent) => {
      if (e.key === "Escape") setMobileOpen(false);
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [mobileOpen]);

  const p0Count = findings.filter(
    (f) => evaluatePolicy(f, assetsById[f.asset_id], policyWeights).tier === "P0_EMERGENCY"
  ).length;
  const residualPendingCount = findings.filter(isResidualFindingOpen).length;

  const isActive = (href: string) => {
    if (href === "/") return pathname === "/" || pathname.startsWith("/findings/");
    return pathname.startsWith(href);
  };

  const sidebarContent = (
    <div className="flex h-full flex-col justify-between p-4">
      <div className="space-y-7">
        {/* Brand */}
        <Link
          href="/"
          onClick={() => setMobileOpen(false)}
          className="flex items-center gap-3 px-1 group"
        >
          <BrandMark />
          <div className="min-w-0">
            <div className="font-display text-[17px] font-bold leading-tight tracking-tight text-fg">
              Vuln<span className="text-accent">Prior</span>
            </div>
            <div className="font-mono text-[9.5px] uppercase tracking-[0.16em] text-fg-subtle">
              Signal Observatory
            </div>
          </div>
        </Link>

        {/* Nav */}
        <nav className="space-y-1" aria-label="Main navigation">
          <div className="px-2.5 pb-1.5 font-mono text-[10px] uppercase tracking-[0.16em] text-fg-subtle">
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
                  "group relative flex items-center justify-between rounded-xl px-3 py-2.5 text-[13px] font-medium transition-all duration-150",
                  active
                    ? "bg-accent-soft text-fg border border-accent-border"
                    : "text-fg-muted border border-transparent hover:bg-surface-2 hover:text-fg"
                )}
              >
                {active && (
                  <span
                    aria-hidden="true"
                    className="absolute left-0 top-2.5 bottom-2.5 w-[2.5px] rounded-full bg-accent"
                  />
                )}
                <span className="flex items-center gap-2.5">
                  <Icon
                    className={cn(
                      "h-4 w-4 transition-colors",
                      active ? "text-accent" : "text-fg-subtle group-hover:text-fg"
                    )}
                  />
                  {item.label}
                </span>
                {badge !== null && badge > 0 && (
                  <span
                    className={cn(
                      "inline-flex min-w-[20px] items-center justify-center rounded-md px-1.5 py-0.5 font-mono text-[10px] font-semibold tabular-nums border",
                      item.key === "queue"
                        ? "border-rose-500/30 bg-rose-500/12 text-rose-700 dark:text-rose-300"
                        : "border-amber-500/30 bg-amber-500/12 text-amber-800 dark:text-amber-300"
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
        <div className="rounded-xl border border-border bg-surface-2/80 p-3.5 space-y-2">
          <div className="flex items-center gap-2 font-mono text-[10px] font-semibold uppercase tracking-[0.14em] text-fg-muted">
            <ShieldCheck className="h-3.5 w-3.5 text-emerald-600 dark:text-emerald-400" />
            Data Mode
          </div>
          <p className="text-[11.5px] leading-relaxed text-fg-muted">
            {apiConfig.useMock
              ? "Offline preview fixtures with localStorage state. Ready for live viva demos without Wi-Fi."
              : `Connected to ${apiConfig.baseUrl}`}
          </p>
          <span className="inline-flex items-center gap-1.5 rounded-md border border-accent-border bg-accent-soft px-2 py-0.5 font-mono text-[9.5px] font-semibold tracking-wider text-accent">
            <span className="h-1.5 w-1.5 rounded-full bg-accent animate-scan-pulse" />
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
          className="flex w-full items-center justify-between rounded-xl border border-border bg-surface-2/70 px-3 py-2 text-xs font-medium text-fg-muted transition hover:border-border-strong hover:text-fg"
        >
          <span className="flex items-center gap-2">
            {theme === "dark" ? (
              <Sun className="h-3.5 w-3.5 text-amber-400" />
            ) : (
              <Moon className="h-3.5 w-3.5 text-accent" />
            )}
            {theme === "dark" ? "Editorial Light" : "Obsidian Dark"}
          </span>
          <span className="rounded border border-border bg-surface px-1.5 py-0.5 font-mono text-[9.5px] uppercase text-fg-subtle">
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
      <aside className="hidden lg:flex lg:w-[248px] lg:shrink-0 lg:flex-col lg:sticky lg:top-0 lg:h-screen border-r border-border bg-bg-elevated/90 backdrop-blur-md">
        {sidebarContent}
      </aside>

      {/* Mobile Drawer */}
      {mobileOpen && (
        <div className="fixed inset-0 z-50 lg:hidden flex" role="dialog" aria-modal="true">
          <div
            className="fixed inset-0 bg-slate-950/60 backdrop-blur-sm"
            onClick={() => setMobileOpen(false)}
          />
          <aside className="relative z-10 w-[264px] max-w-[85vw] bg-bg border-r border-border shadow-2xl">
            <button
              type="button"
              onClick={() => setMobileOpen(false)}
              className="absolute right-3 top-3 rounded-lg p-1.5 text-fg-muted hover:bg-surface-2 hover:text-fg"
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
        <header className="sticky top-0 z-30 flex items-center justify-between gap-3 border-b border-border bg-bg-elevated/88 px-4 py-2.5 backdrop-blur-md sm:px-6 lg:px-8">
          <div className="flex items-center gap-3 min-w-0">
            <button
              type="button"
              onClick={() => setMobileOpen(true)}
              className="inline-flex lg:hidden items-center justify-center rounded-lg border border-border bg-surface p-2 text-fg"
              aria-label="Open navigation"
            >
              <Menu className="h-4 w-4" />
            </button>
            <div className="flex items-center gap-2 min-w-0">
              <span className="hidden sm:inline-flex h-2 w-2 rounded-full bg-accent animate-scan-pulse shrink-0" />
              <span className="truncate font-mono text-[11px] text-fg-muted">
                as_of <span className="font-semibold text-fg">2026-06-13</span>
                <span className="mx-1.5 text-fg-subtle">/</span>
                H=<span className="font-semibold text-fg">180d</span>
                <span className="mx-1.5 text-fg-subtle">/</span>
                <span className="font-semibold text-fg">Web-App CVEs</span>
              </span>
            </div>
          </div>

          <div className="flex items-center gap-2 shrink-0">
            <span className="hidden md:inline-flex items-center gap-1.5 rounded-md border border-border bg-surface px-2.5 py-1 font-mono text-[10px] text-fg-muted">
              KEV = incomplete proxy
            </span>
            <button
              type="button"
              onClick={toggleTheme}
              aria-label="Toggle dark or light theme"
              className="inline-flex items-center gap-1.5 rounded-md border border-border bg-surface px-2.5 py-1 text-xs font-medium text-fg transition hover:border-border-strong"
            >
              {theme === "dark" ? (
                <>
                  <Sun className="h-3.5 w-3.5 text-amber-400" />
                  <span className="hidden sm:inline">Light</span>
                </>
              ) : (
                <>
                  <Moon className="h-3.5 w-3.5 text-accent" />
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
