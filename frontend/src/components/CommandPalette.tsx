"use client";

import React, { useEffect, useMemo, useRef, useState } from "react";
import { useRouter } from "next/navigation";
import {
  Activity,
  ArrowRight,
  FlaskConical,
  Moon,
  RotateCcw,
  Search,
  Server,
  ShieldAlert,
  Sparkles,
  Sun,
  X,
} from "lucide-react";
import { useAppState } from "@/lib/store";
import { useTheme } from "./ThemeProvider";
import { evaluatePolicy } from "@/lib/policy-engine";
import { cn } from "@/lib/utils";
import { TierBadge } from "./SignalBadges";

interface PaletteItem {
  id: string;
  group: string;
  title: string;
  subtitle: string;
  badge?: React.ReactNode;
  icon: React.ReactNode;
  keywords: string;
  onSelect: () => void;
}

export function CommandPalette({
  open,
  onClose,
}: {
  open: boolean;
  onClose: () => void;
}) {
  const router = useRouter();
  const { findings, assets, assetsById, policyWeights, resetDemoState } = useAppState();
  const { theme, toggleTheme } = useTheme();
  const [query, setQuery] = useState("");
  const [activeIdx, setActiveIdx] = useState(0);
  const inputRef = useRef<HTMLInputElement>(null);

  useEffect(() => {
    if (open) {
      setQuery("");
      setActiveIdx(0);
      setTimeout(() => inputRef.current?.focus(), 20);
    }
  }, [open]);

  const items = useMemo<PaletteItem[]>(() => {
    const navItems: PaletteItem[] = [
      {
        id: "nav-queue",
        group: "Workspaces",
        title: "Risk Exchange & Triage Queue",
        subtitle: "Live ranking, CVSS vs VulnPrior flip, radar & split desk",
        icon: <ShieldAlert className="h-4 w-4 text-accent" />,
        keywords: "home queue triage exchange radar desk board ledger",
        onSelect: () => router.push("/"),
      },
      {
        id: "nav-assets",
        group: "Workspaces",
        title: "Asset Registry & Scope",
        subtitle: "CRM account cards, internet exposure & finding ingest",
        icon: <Server className="h-4 w-4 text-accent-2" />,
        keywords: "assets scope ingest crm apps",
        onSelect: () => router.push("/assets"),
      },
      {
        id: "nav-residual",
        group: "Workspaces",
        title: "Residual-Risk Launch Gates",
        subtitle: "Post-patch verification & guarded closure board",
        icon: <Activity className="h-4 w-4 text-rose-500" />,
        keywords: "residual patch checklist closure verify",
        onSelect: () => router.push("/residual"),
      },
      {
        id: "nav-bench",
        group: "Workspaces",
        title: "Benchmark & Case-Study Exhibit",
        subtitle: "PR curves, calibration & live CS1–CS4 assertions",
        icon: <FlaskConical className="h-4 w-4 text-emerald-500" />,
        keywords: "benchmark lab cs1 cs2 cs3 cs4 metrics pr calibration",
        onSelect: () => router.push("/benchmark"),
      },
    ];

    const findingItems: PaletteItem[] = findings.map((f) => {
      const ev = evaluatePolicy(f, assetsById[f.asset_id], policyWeights);
      return {
        id: `fnd-${f.finding_id}`,
        group: "Findings & Case Files",
        title: `${f.cve_id}${f.case_study_tag ? ` · ${f.case_study_tag}` : ""}`,
        subtitle: `${f.title} — ${assetsById[f.asset_id]?.name ?? f.asset_id}`,
        badge: <TierBadge tier={ev.tier} short />,
        icon: <Sparkles className="h-3.5 w-3.5 text-fg-subtle" />,
        keywords: `${f.cve_id} ${f.title} ${f.case_study_tag ?? ""} ${assetsById[f.asset_id]?.name ?? ""} ${f.attribution_status}`,
        onSelect: () => router.push(`/findings/${f.finding_id}`),
      };
    });

    const assetItems: PaletteItem[] = assets.map((a) => ({
      id: `ast-${a.id}`,
      group: "Assets",
      title: a.name,
      subtitle: `${a.product} ${a.version} · ${a.deployment_type} · ${a.internet_exposed ? "Internet" : "Internal"}`,
      icon: <Server className="h-3.5 w-3.5 text-fg-subtle" />,
      keywords: `${a.name} ${a.product} ${a.deployment_type} ${a.owner}`,
      onSelect: () => router.push("/assets"),
    }));

    const actionItems: PaletteItem[] = [
      {
        id: "act-theme",
        group: "Actions",
        title: theme === "dark" ? "Switch to Archival Light Theme" : "Switch to Trading Floor Dark Theme",
        subtitle: "Toggle between Museum Studio and JARVIS Lab aesthetic",
        icon: theme === "dark" ? <Sun className="h-4 w-4 text-accent" /> : <Moon className="h-4 w-4 text-accent-2" />,
        keywords: "theme dark light mode color",
        onSelect: () => toggleTheme(),
      },
      {
        id: "act-reset",
        group: "Actions",
        title: "Reset Demo Fixtures & State",
        subtitle: "Restore original CS1–CS4 findings, assets, and weights",
        icon: <RotateCcw className="h-4 w-4 text-fg-muted" />,
        keywords: "reset restore demo clear localstorage",
        onSelect: () => resetDemoState(),
      },
    ];

    return [...navItems, ...findingItems, ...assetItems, ...actionItems];
  }, [findings, assets, assetsById, policyWeights, router, theme, toggleTheme, resetDemoState]);

  const filtered = useMemo(() => {
    const q = query.trim().toLowerCase();
    if (!q) return items.slice(0, 14);
    return items
      .filter(
        (it) =>
          it.title.toLowerCase().includes(q) ||
          it.subtitle.toLowerCase().includes(q) ||
          it.keywords.toLowerCase().includes(q)
      )
      .slice(0, 16);
  }, [items, query]);

  useEffect(() => {
    setActiveIdx(0);
  }, [query]);

  useEffect(() => {
    if (!open) return;
    const onKey = (e: KeyboardEvent) => {
      if (e.key === "Escape") {
        e.preventDefault();
        onClose();
      } else if (e.key === "ArrowDown") {
        e.preventDefault();
        setActiveIdx((i) => Math.min(filtered.length - 1, i + 1));
      } else if (e.key === "ArrowUp") {
        e.preventDefault();
        setActiveIdx((i) => Math.max(0, i - 1));
      } else if (e.key === "Enter" && filtered[activeIdx]) {
        e.preventDefault();
        filtered[activeIdx].onSelect();
        onClose();
      }
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [open, filtered, activeIdx, onClose]);

  if (!open) return null;

  // Group items preserving order
  const groups: Array<{ name: string; list: Array<{ item: PaletteItem; flatIndex: number }> }> = [];
  filtered.forEach((item, flatIndex) => {
    let g = groups.find((x) => x.name === item.group);
    if (!g) {
      g = { name: item.group, list: [] };
      groups.push(g);
    }
    g.list.push({ item, flatIndex });
  });

  return (
    <div
      className="fixed inset-0 z-[70] flex items-start justify-center pt-[12vh] px-4"
      role="dialog"
      aria-modal="true"
      aria-label="Command Palette"
    >
      <div
        className="fixed inset-0 bg-black/60 backdrop-blur-[2px]"
        onClick={onClose}
      />
      <div className="relative z-10 w-full max-w-xl overflow-hidden rounded-lg border border-border-strong bg-surface shadow-2xl animate-palette-in">
        {/* Search Input */}
        <div className="flex items-center gap-3 border-b border-border px-4 py-3">
          <Search className="h-4 w-4 text-accent-2 shrink-0" />
          <input
            ref={inputRef}
            type="text"
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            placeholder="Jump to a CVE, CS1–CS4 exhibit, asset, or command..."
            className="w-full bg-transparent text-sm text-fg placeholder:text-fg-subtle focus:outline-none"
          />
          <button
            type="button"
            onClick={onClose}
            className="rounded p-1 text-fg-subtle hover:bg-surface-2 hover:text-fg"
            aria-label="Close command palette"
          >
            <X className="h-4 w-4" />
          </button>
        </div>

        {/* Results */}
        <div className="max-h-[56vh] overflow-y-auto py-2">
          {filtered.length === 0 ? (
            <div className="px-4 py-8 text-center text-xs text-fg-muted">
              No matches for &ldquo;{query}&rdquo;. Try <span className="font-mono text-fg">CS1</span>,{" "}
              <span className="font-mono text-fg">SharePoint</span>, or{" "}
              <span className="font-mono text-fg">theme</span>.
            </div>
          ) : (
            groups.map((g) => (
              <div key={g.name} className="mb-1.5 last:mb-0">
                <div className="px-4 py-1 font-mono text-[9.5px] font-semibold uppercase tracking-[0.16em] text-fg-subtle">
                  {g.name}
                </div>
                {g.list.map(({ item, flatIndex }) => {
                  const selected = flatIndex === activeIdx;
                  return (
                    <button
                      key={item.id}
                      type="button"
                      onMouseEnter={() => setActiveIdx(flatIndex)}
                      onClick={() => {
                        item.onSelect();
                        onClose();
                      }}
                      className={cn(
                        "flex w-full items-center justify-between gap-3 px-4 py-2 text-left transition-colors",
                        selected ? "bg-accent-soft text-fg" : "text-fg-muted hover:bg-surface-2"
                      )}
                    >
                      <div className="flex items-center gap-3 min-w-0">
                        <span className="shrink-0">{item.icon}</span>
                        <div className="min-w-0">
                          <div className="flex items-center gap-2">
                            <span className="truncate text-xs font-semibold text-fg">
                              {item.title}
                            </span>
                            {item.badge}
                          </div>
                          <div className="truncate text-[11px] text-fg-subtle">
                            {item.subtitle}
                          </div>
                        </div>
                      </div>
                      <ArrowRight
                        className={cn(
                          "h-3.5 w-3.5 shrink-0 transition",
                          selected ? "text-accent opacity-100 translate-x-0" : "opacity-0 -translate-x-1"
                        )}
                      />
                    </button>
                  );
                })}
              </div>
            ))
          )}
        </div>

        {/* Footer hints */}
        <div className="flex flex-wrap items-center justify-between gap-2 border-t border-border bg-surface-2/60 px-4 py-2 font-mono text-[10px] text-fg-subtle">
          <div className="flex items-center gap-3">
            <span className="inline-flex items-center gap-1">
              <kbd className="kbd">↑</kbd>
              <kbd className="kbd">↓</kbd> navigate
            </span>
            <span className="inline-flex items-center gap-1">
              <kbd className="kbd">↵</kbd> open
            </span>
          </div>
          <span className="inline-flex items-center gap-1">
            <kbd className="kbd">ESC</kbd> close
          </span>
        </div>
      </div>
    </div>
  );
}
