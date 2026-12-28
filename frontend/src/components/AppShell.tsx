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
  Search,
  Server,
  ShieldAlert,
  Sun,
  X,
} from "lucide-react";
import { useTheme } from "./ThemeProvider";
import { useAppState } from "@/lib/store";
import { evaluatePolicy } from "@/lib/policy-engine";
import { cn, isResidualFindingOpen } from "@/lib/utils";
import { apiConfig } from "@/lib/api";
import { RiskTicker } from "./RiskTicker";
import { CommandPalette } from "./CommandPalette";

const NAV_ITEMS = [
  { href: "/", label: "Exchange", icon: ShieldAlert, key: "queue", desc: "Triage & Radar" },
  { href: "/assets", label: "Assets", icon: Server, key: "assets", desc: "CRM & Scope" },
  { href: "/residual", label: "Gates", icon: Activity, key: "residual", desc: "Residual Risk" },
  { href: "/benchmark", label: "Exhibit", icon: FlaskConical, key: "benchmark", desc: "CS1–CS4 Lab" },
];

function BrandMark() {
  return (
    <div className="relative flex h-8 w-8 shrink-0 items-center justify-center rounded-md border border-accent-border bg-accent-soft text-accent">
      <svg
        width="18"
        height="18"
        viewBox="0 0 24 24"
        fill="none"
        stroke="currentColor"
        strokeWidth="2.1"
        strokeLinecap="square"
        strokeLinejoin="miter"
        aria-hidden="true"
      >
        <path d="M12 3L20 7.5V16.5L12 21L4 16.5V7.5L12 3Z" />
        <path d="M7.5 13H10L11.6 9L13.6 15.5L15 12H16.5" stroke="var(--accent-2)" />
      </svg>
    </div>
  );
}

export function AppShell({ children }: { children: React.ReactNode }) {
  const pathname = usePathname();
  const { theme, toggleTheme } = useTheme();
  const { findings, assetsById, policyWeights, resetDemoState } = useAppState();
  const [mobileOpen, setMobileOpen] = useState(false);
  const [paletteOpen, setPaletteOpen] = useState(false);

  // Global Cmd/Ctrl+K shortcut
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if ((e.metaKey || e.ctrlKey) && e.key.toLowerCase() === "k") {
        e.preventDefault();
        setPaletteOpen((v) => !v);
      } else if (
        e.key === "/" &&
        !(e.target instanceof HTMLInputElement) &&
        !(e.target instanceof HTMLTextAreaElement) &&
        !(e.target instanceof HTMLSelectElement)
      ) {
        e.preventDefault();
        setPaletteOpen(true);
      } else if (e.key === "Escape" && mobileOpen) {
        setMobileOpen(false);
      }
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
    <div className="flex h-full flex-col justify-between p-3.5">
      <div className="space-y-6">
        {/* Brand */}
        <Link
          href="/"
          onClick={() => setMobileOpen(false)}
          className="flex items-center gap-2.5 px-1.5 py-1 group"
        >
          <BrandMark />
          <div className="min-w-0">
            <div className="font-display text-[16px] font-bold leading-none tracking-tight text-fg">
              Vuln<span className="text-accent">Prior</span>
            </div>
            <div className="mt-1 font-mono text-[9px] uppercase tracking-[0.18em] text-fg-subtle">
              Risk Exchange
            </div>
          </div>
        </Link>

        {/* Quick Command Trigger */}
        <button
          type="button"
          onClick={() => {
            setMobileOpen(false);
            setPaletteOpen(true);
          }}
          className="flex w-full items-center justify-between gap-2 rounded-md border border-border bg-surface px-2.5 py-2 text-xs text-fg-subtle transition hover:border-border-strong hover:text-fg"
        >
          <span className="flex items-center gap-2">
            <Search className="h-3.5 w-3.5 text-accent-2" />
            <span>Quick jump…</span>
          </span>
          <span className="flex items-center gap-0.5">
            <kbd className="kbd">⌘</kbd>
            <kbd className="kbd">K</kbd>
          </span>
        </button>

        {/* Nav */}
        <nav className="space-y-1" aria-label="Main navigation">
          <div className="px-2 pb-1 font-mono text-[9.5px] font-semibold uppercase tracking-[0.16em] text-fg-subtle">
            Workspace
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
                  "group relative flex items-center justify-between rounded-md px-2.5 py-2 text-[12.5px] font-medium transition-colors border",
                  active
                    ? "bg-accent-soft text-fg border-accent-border"
                    : "text-fg-muted border-transparent hover:bg-surface-2 hover:text-fg"
                )}
              >
                {active && (
                  <span
                    aria-hidden="true"
                    className="absolute left-0 top-1.5 bottom-1.5 w-[2.5px] rounded-r bg-accent"
                  />
                )}
                <span className="flex items-center gap-2.5 min-w-0">
                  <Icon
                    className={cn(
                      "h-4 w-4 shrink-0 transition-colors",
                      active ? "text-accent" : "text-fg-subtle group-hover:text-fg"
                    )}
                  />
                  <span className="min-w-0">
                    <span className="block leading-tight">{item.label}</span>
                    <span className="block font-mono text-[9px] text-fg-subtle leading-tight mt-0.5">
                      {item.desc}
                    </span>
                  </span>
                </span>
                {badge !== null && badge > 0 && (
                  <span
                    className={cn(
                      "inline-flex min-w-[20px] items-center justify-center rounded px-1.5 py-0.5 font-mono text-[10px] font-bold tabular-nums border",
                      item.key === "queue"
                        ? "border-rose-500/35 bg-rose-500/14 text-rose-700 dark:text-rose-300"
                        : "border-accent-border bg-accent-soft text-accent"
                    )}
                  >
                    {badge}
                  </span>
                )}
              </Link>
            );
          })}
        </nav>

        {/* System Readout */}
        <div className="rounded-md border border-border bg-surface-2/70 p-3 space-y-2">
          <div className="flex items-center justify-between font-mono text-[9.5px] font-semibold uppercase tracking-[0.14em] text-fg-muted">
            <span>Telemetry</span>
            <span className="inline-flex items-center gap-1 text-emerald-600 dark:text-emerald-400">
              <span className="h-1.5 w-1.5 rounded-full bg-emerald-500 animate-scan-pulse" />
              OK
            </span>
          </div>
          <div className="space-y-1 font-mono text-[10px] text-fg-subtle">
            <div className="flex justify-between">
              <span>Mode</span>
              <span className="text-fg font-semibold">
                {apiConfig.useMock ? "PREVIEW" : "LIVE API"}
              </span>
            </div>
            <div className="flex justify-between">
              <span>Lens</span>
              <span className="text-fg font-semibold">2026-06-13</span>
            </div>
            <div className="flex justify-between">
              <span>Horizon</span>
              <span className="text-fg font-semibold">180d KEV*</span>
            </div>
          </div>
          <p className="text-[10px] leading-snug text-fg-subtle pt-1 border-t border-border">
            *KEV is an incomplete exploitation proxy — never treat un-listed as safe.
          </p>
        </div>
      </div>

      {/* Footer controls */}
      <div className="space-y-1.5 pt-3 border-t border-border">
        <button
          type="button"
          onClick={toggleTheme}
          aria-label="Toggle color theme"
          className="flex w-full items-center justify-between rounded-md border border-border bg-surface px-2.5 py-2 text-xs font-medium text-fg-muted transition hover:border-border-strong hover:text-fg"
        >
          <span className="flex items-center gap-2">
            {theme === "dark" ? (
              <Sun className="h-3.5 w-3.5 text-amber-400" />
            ) : (
              <Moon className="h-3.5 w-3.5 text-accent" />
            )}
            {theme === "dark" ? "Museum Light" : "Trading Dark"}
          </span>
          <span className="font-mono text-[9px] uppercase text-fg-subtle">
            {theme}
          </span>
        </button>
        <button
          type="button"
          onClick={resetDemoState}
          className="flex w-full items-center gap-2 rounded-md px-2.5 py-1.5 text-[11px] text-fg-subtle transition hover:bg-surface-2 hover:text-fg"
        >
          <RotateCcw className="h-3 w-3" />
          Reset demo state
        </button>
      </div>
    </div>
  );

  return (
    <div className="min-h-screen flex flex-col">
      {/* Full-width Wall Street Risk Ticker */}
      <RiskTicker />

      <div className="flex flex-1 min-h-0">
        {/* Desktop Slim Workspace Rail */}
        <aside className="hidden lg:flex lg:w-[216px] lg:shrink-0 lg:flex-col lg:sticky lg:top-0 lg:h-[calc(100vh-2rem)] border-r border-border bg-bg-elevated/95 backdrop-blur-md">
          {sidebarContent}
        </aside>

        {/* Mobile Drawer */}
        {mobileOpen && (
          <div className="fixed inset-0 z-50 lg:hidden flex" role="dialog" aria-modal="true">
            <div
              className="fixed inset-0 bg-black/60 backdrop-blur-[2px]"
              onClick={() => setMobileOpen(false)}
            />
            <aside className="relative z-10 w-[248px] max-w-[85vw] bg-bg border-r border-border shadow-2xl">
              <button
                type="button"
                onClick={() => setMobileOpen(false)}
                className="absolute right-3 top-3 rounded p-1.5 text-fg-muted hover:bg-surface-2 hover:text-fg"
                aria-label="Close navigation"
              >
                <X className="h-4 w-4" />
              </button>
              {sidebarContent}
            </aside>
          </div>
        )}

        {/* Main Stage */}
        <div className="flex-1 min-w-0 flex flex-col">
          {/* Compact Top Command Bar */}
          <header className="sticky top-0 z-30 flex items-center justify-between gap-3 border-b border-border bg-bg-elevated/92 px-4 py-2 backdrop-blur-md sm:px-6">
            <div className="flex items-center gap-2.5 min-w-0">
              <button
                type="button"
                onClick={() => setMobileOpen(true)}
                className="inline-flex lg:hidden items-center justify-center rounded-md border border-border bg-surface p-1.5 text-fg"
                aria-label="Open navigation"
              >
                <Menu className="h-4 w-4" />
              </button>

              <div className="flex items-center gap-2 min-w-0 font-mono text-[10.5px] text-fg-muted">
                <span className="hidden sm:inline-block h-1.5 w-1.5 rounded-full bg-accent-2 animate-scan-pulse shrink-0" />
                <span className="truncate">
                  <span className="text-fg-subtle">SNAPSHOT</span>{" "}
                  <strong className="text-fg">2026-06-13</strong>
                  <span className="mx-1.5 text-fg-subtle">·</span>
                  <span className="hidden md:inline">
                    <span className="text-fg-subtle">HORIZON</span>{" "}
                    <strong className="text-fg">180d</strong>
                    <span className="mx-1.5 text-fg-subtle">·</span>
                  </span>
                  <span className="hidden sm:inline text-fg-subtle">WEB-APP CVEs</span>
                </span>
              </div>
            </div>

            <div className="flex items-center gap-2 shrink-0">
              <button
                type="button"
                onClick={() => setPaletteOpen(true)}
                className="hidden sm:inline-flex items-center gap-2 rounded-md border border-border bg-surface px-2.5 py-1 text-[11px] text-fg-muted transition hover:border-border-strong hover:text-fg"
              >
                <Search className="h-3 w-3 text-accent-2" />
                <span>Commands</span>
                <kbd className="kbd">⌘K</kbd>
              </button>

              <button
                type="button"
                onClick={toggleTheme}
                aria-label="Toggle dark or light theme"
                className="inline-flex items-center gap-1.5 rounded-md border border-border bg-surface px-2 py-1 text-[11px] font-medium text-fg transition hover:border-border-strong"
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

          <main className="flex-1 px-4 py-5 sm:px-6 max-w-[1560px] w-full mx-auto">
            {children}
          </main>
        </div>
      </div>

      <CommandPalette open={paletteOpen} onClose={() => setPaletteOpen(false)} />
    </div>
  );
}
