"use client";

import { useEffect, useMemo, useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import {
  Activity,
  AlertTriangle,
  ArrowRight,
  ArrowUpRight,
  Columns3,
  Flame,
  LayoutList,
  Plus,
  Search,
  ShieldAlert,
  SlidersHorizontal,
  Sparkles,
  Table2,
  X,
} from "lucide-react";
import { useAppState } from "@/lib/store";
import { sortFindingsByPolicy } from "@/lib/policy-engine";
import { formatPct, formatScore, cn, isResidualFindingOpen } from "@/lib/utils";
import type { AttributionStatus, PolicyTier } from "@/lib/types";
import {
  AttributionBadge,
  ConflictPill,
  CvssPill,
  RankDeltaPill,
  RemediationBadge,
  SignalDivergenceBar,
  TierBadge,
} from "@/components/SignalBadges";
import { PolicySimulatorDrawer } from "@/components/PolicySimulatorDrawer";
import {
  getFindingQuadrant,
  SignalMatrix,
  type RadarQuadrant,
} from "@/components/SignalMatrix";
import { DossierInspector } from "@/components/DossierInspector";
import { ExhibitStrip } from "@/components/ExhibitStrip";

const TIER_FILTERS: Array<{ value: PolicyTier | "ALL"; label: string }> = [
  { value: "ALL", label: "All Active" },
  { value: "P0_EMERGENCY", label: "P0" },
  { value: "P1_URGENT", label: "P1" },
  { value: "P2_SCHEDULED_HIGH", label: "P2" },
  { value: "P3_MONITOR", label: "P3" },
  { value: "OUT_OF_SCOPE", label: "Out of Scope" },
];

const BOARD_TIERS: Array<{ tier: PolicyTier; title: string; bar: string }> = [
  { tier: "P0_EMERGENCY", title: "P0 Emergency", bar: "bg-rose-500" },
  { tier: "P1_URGENT", title: "P1 Urgent", bar: "bg-amber-500" },
  { tier: "P2_SCHEDULED_HIGH", title: "P2 Scheduled High", bar: "bg-cyan-500" },
  { tier: "P3_MONITOR", title: "P3 Monitor", bar: "bg-emerald-500" },
];

type WorkspaceView = "desk" | "board" | "ledger";
type SortLens = "hybrid" | "cvss";

export default function TriageQueuePage() {
  const router = useRouter();
  const { findings, assetsById, policyWeights } = useAppState();

  const [view, setView] = useState<WorkspaceView>("desk");
  const [sortLens, setSortLens] = useState<SortLens>("hybrid");
  const [flashKey, setFlashKey] = useState(0);
  const [search, setSearch] = useState("");
  const [tierFilter, setTierFilter] = useState<PolicyTier | "ALL">("ALL");
  const [quadrant, setQuadrant] = useState<RadarQuadrant>("ALL");
  const [conflictOnly, setConflictOnly] = useState(false);
  const [attributionFilter, setAttributionFilter] = useState<AttributionStatus | "ALL">("ALL");
  const [simOpen, setSimOpen] = useState(false);
  const [selectedId, setSelectedId] = useState<string | null>(null);
  const [drawerOpen, setDrawerOpen] = useState(false);

  // Baseline naive CVSS-only ranking (active findings) for Wall Street delta arrows
  const hybridRanked = useMemo(
    () => sortFindingsByPolicy(findings, assetsById, policyWeights),
    [findings, assetsById, policyWeights]
  );

  const rankDeltas = useMemo(() => {
    const active = hybridRanked.filter((r) => r.evaluated.tier !== "OUT_OF_SCOPE");
    const cvssSorted = [...active].sort(
      (a, b) => b.finding.raw_signals.cvss_v31_score - a.finding.raw_signals.cvss_v31_score
    );
    const cvssRank = new Map(cvssSorted.map((x, i) => [x.finding.finding_id, i + 1]));
    const hybridRank = new Map(active.map((x, i) => [x.finding.finding_id, i + 1]));
    const map = new Map<string, number>();
    let promoted = 0;
    let demoted = 0;
    active.forEach((x) => {
      const id = x.finding.finding_id;
      const d = (cvssRank.get(id) ?? 0) - (hybridRank.get(id) ?? 0);
      map.set(id, d);
      if (d > 0) promoted += 1;
      if (d < 0) demoted += 1;
    });
    return { map, promoted, demoted };
  }, [hybridRanked]);

  const ordered = useMemo(() => {
    if (sortLens === "hybrid") return hybridRanked;
    return [...hybridRanked].sort((a, b) => {
      if (a.evaluated.tier === "OUT_OF_SCOPE" && b.evaluated.tier !== "OUT_OF_SCOPE") return 1;
      if (b.evaluated.tier === "OUT_OF_SCOPE" && a.evaluated.tier !== "OUT_OF_SCOPE") return -1;
      return b.finding.raw_signals.cvss_v31_score - a.finding.raw_signals.cvss_v31_score;
    });
  }, [hybridRanked, sortLens]);

  const kpis = useMemo(() => {
    const p0 = hybridRanked.filter((r) => r.evaluated.tier === "P0_EMERGENCY").length;
    const p1 = hybridRanked.filter((r) => r.evaluated.tier === "P1_URGENT").length;
    const p2 = hybridRanked.filter((r) => r.evaluated.tier === "P2_SCHEDULED_HIGH").length;
    const p3 = hybridRanked.filter((r) => r.evaluated.tier === "P3_MONITOR").length;
    const oos = hybridRanked.filter((r) => r.evaluated.tier === "OUT_OF_SCOPE").length;
    const exploited = hybridRanked.filter(
      (r) =>
        r.evaluated.tier !== "OUT_OF_SCOPE" &&
        r.finding.attribution_status !== "NO_CONFIRMED_EXPLOITATION_EVIDENCE"
    ).length;
    const uncertain = hybridRanked.filter(
      (r) => r.finding.attribution_status === "PRODUCT_EXPLOITED_CVE_UNCERTAIN"
    ).length;
    const conflicts = hybridRanked.filter((r) => r.finding.signal_conflicts.length > 0).length;
    const residual = hybridRanked.filter((r) => isResidualFindingOpen(r.finding)).length;
    return { p0, p1, p2, p3, oos, exploited, uncertain, conflicts, residual };
  }, [hybridRanked]);

  const filtered = useMemo(() => {
    const q = search.trim().toLowerCase();
    return ordered.filter(({ finding, evaluated }) => {
      if (tierFilter === "ALL" && evaluated.tier === "OUT_OF_SCOPE") return false;
      if (tierFilter !== "ALL" && evaluated.tier !== tierFilter) return false;
      if (quadrant !== "ALL" && evaluated.tier !== "OUT_OF_SCOPE") {
        if (getFindingQuadrant(finding) !== quadrant) return false;
      }
      if (conflictOnly && finding.signal_conflicts.length === 0) return false;
      if (attributionFilter !== "ALL" && finding.attribution_status !== attributionFilter) {
        return false;
      }
      if (!q) return true;
      const asset = assetsById[finding.asset_id];
      return (
        finding.cve_id.toLowerCase().includes(q) ||
        finding.title.toLowerCase().includes(q) ||
        (asset?.name.toLowerCase().includes(q) ?? false) ||
        (finding.case_study_tag?.toLowerCase().includes(q) ?? false)
      );
    });
  }, [ordered, search, tierFilter, quadrant, conflictOnly, attributionFilter, assetsById]);

  // Keep a valid finding locked in the Desk inspector
  useEffect(() => {
    if (filtered.length > 0 && (!selectedId || !findings.some((f) => f.finding_id === selectedId))) {
      setSelectedId(filtered[0].finding.finding_id);
    }
  }, [filtered, selectedId, findings]);

  const handleFlipLens = (next: SortLens) => {
    if (next === sortLens) return;
    setSortLens(next);
    setFlashKey((k) => k + 1);
  };

  // Power-user keyboard navigation: J/K step, V flip lens, W simulator, Enter open case file
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (
        e.metaKey ||
        e.ctrlKey ||
        e.altKey ||
        e.target instanceof HTMLInputElement ||
        e.target instanceof HTMLTextAreaElement ||
        e.target instanceof HTMLSelectElement
      ) {
        return;
      }
      const key = e.key.toLowerCase();
      if (key === "v") {
        e.preventDefault();
        setSortLens((prev) => (prev === "hybrid" ? "cvss" : "hybrid"));
        setFlashKey((k) => k + 1);
      } else if (key === "w") {
        e.preventDefault();
        setSimOpen((v) => !v);
      } else if (key === "j" && filtered.length > 0) {
        e.preventDefault();
        const idx = filtered.findIndex((x) => x.finding.finding_id === selectedId);
        const nextIdx = idx < 0 ? 0 : Math.min(filtered.length - 1, idx + 1);
        setSelectedId(filtered[nextIdx].finding.finding_id);
      } else if (key === "k" && filtered.length > 0) {
        e.preventDefault();
        const idx = filtered.findIndex((x) => x.finding.finding_id === selectedId);
        const nextIdx = idx <= 0 ? 0 : idx - 1;
        setSelectedId(filtered[nextIdx].finding.finding_id);
      } else if (key === "enter" && selectedId && view === "desk") {
        e.preventDefault();
        router.push(`/findings/${selectedId}`);
      }
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [filtered, selectedId, router, view]);

  const handleSelectFinding = (id: string, openPeek = false) => {
    setSelectedId(id);
    if (openPeek || view !== "desk") {
      setDrawerOpen(true);
    }
  };

  const totalAll = Math.max(1, hybridRanked.length);
  const hasFilters =
    search.trim().length > 0 ||
    tierFilter !== "ALL" ||
    quadrant !== "ALL" ||
    conflictOnly ||
    attributionFilter !== "ALL";

  return (
    <div className="space-y-5 animate-fade-up">
      {/* Command Hero with Live Reality Flip */}
      <section className="desk-panel hud-plate rounded-lg p-5 space-y-4">
        <div className="flex flex-col gap-4 xl:flex-row xl:items-center xl:justify-between">
          <div className="space-y-1.5 max-w-2xl">
            <div className="inline-flex items-center gap-2 font-mono text-[10px] font-bold uppercase tracking-[0.16em] text-accent">
              <Sparkles className="h-3 w-3" />
              Anti-Black-Box Vulnerability Risk Exchange
            </div>
            <h1 className="font-display text-2xl sm:text-[28px] font-bold leading-tight tracking-tight text-fg">
              Stop patching by <span className="gradient-text">loudest red number.</span>
            </h1>
            <p className="text-[12.5px] leading-relaxed text-fg-muted">
              Flip between naive <strong className="text-fg">CVSS-only</strong> sorting and{" "}
              <strong className="text-fg">VulnPrior Hybrid</strong> to watch real blind spots rise and false alarms fall — with every raw signal kept uncollapsed.
            </p>
          </div>

          {/* Signature Live Reality Flip */}
          <div className="flex flex-col sm:flex-row items-stretch sm:items-center gap-2.5 shrink-0">
            <div
              className="inline-flex rounded-md border border-border-strong bg-surface-2 p-1"
              role="group"
              aria-label="Ranking lens comparison"
            >
              <button
                type="button"
                onClick={() => handleFlipLens("cvss")}
                className={cn(
                  "rounded px-3 py-2 text-left transition",
                  sortLens === "cvss"
                    ? "bg-surface text-fg shadow-sm border border-border"
                    : "text-fg-subtle hover:text-fg border border-transparent"
                )}
              >
                <div className="font-mono text-[9px] uppercase tracking-wider opacity-75">
                  Old World
                </div>
                <div className="text-xs font-bold">CVSS Only</div>
              </button>
              <button
                type="button"
                onClick={() => handleFlipLens("hybrid")}
                className={cn(
                  "rounded px-3 py-2 text-left transition",
                  sortLens === "hybrid"
                    ? "bg-accent text-white dark:text-[#0b0d11] shadow-sm border border-accent-border"
                    : "text-fg-subtle hover:text-fg border border-transparent"
                )}
              >
                <div className="font-mono text-[9px] uppercase tracking-wider opacity-85">
                  Our Model
                </div>
                <div className="text-xs font-bold">VulnPrior Hybrid</div>
              </button>
            </div>

            <div className="flex items-center gap-2">
              <button
                type="button"
                onClick={() => setSimOpen(true)}
                className="inline-flex items-center gap-1.5 rounded-md border border-border-strong bg-surface-2 px-3 py-2.5 text-xs font-semibold text-fg transition hover:border-accent-border"
              >
                <SlidersHorizontal className="h-3.5 w-3.5 text-accent" />
                Policy Dock
                <kbd className="kbd hidden sm:inline-flex">W</kbd>
              </button>
              <Link
                href="/assets"
                className="btn-accent inline-flex items-center gap-1.5 rounded-md px-3.5 py-2.5 text-xs font-bold"
              >
                <Plus className="h-3.5 w-3.5" />
                Ingest
              </Link>
            </div>
          </div>
        </div>

        {/* Live Reality Flip Impact Strip */}
        <div
          className={cn(
            "flex flex-wrap items-center justify-between gap-2 rounded border px-3 py-2 font-mono text-[10.5px]",
            sortLens === "hybrid"
              ? "border-accent-border bg-accent-soft text-fg"
              : "border-rose-500/35 bg-rose-500/10 text-rose-700 dark:text-rose-300"
          )}
        >
          <span>
            {sortLens === "hybrid" ? (
              <>
                <strong className="text-accent">HYBRID ACTIVE:</strong>{" "}
                <strong>{rankDeltas.promoted}</strong> findings promoted above CVSS ·{" "}
                <strong>{rankDeltas.demoted}</strong> noisy high-CVSS findings demoted
              </>
            ) : (
              <>
                <strong>CVSS-ONLY BASELINE:</strong> Ignoring KEV, EPSS velocity, asset exposure &amp; SaaS scope — notice active lower-CVSS exploits sinking below!
              </>
            )}
          </span>
          <span className="hidden md:inline-flex items-center gap-1.5 text-fg-subtle">
            Press <kbd className="kbd">V</kbd> to flip · <kbd className="kbd">J</kbd>/<kbd className="kbd">K</kbd> to step · <kbd className="kbd">⌘K</kbd> to jump
          </span>
        </div>
      </section>

      {/* Upper Observatory Grid: Interactive JARVIS Radar + Market Pulse */}
      <section className="grid gap-4 xl:grid-cols-12">
        <div className="xl:col-span-8">
          <SignalMatrix
            items={ordered}
            assetsById={assetsById}
            selectedId={selectedId}
            onSelect={(id) => handleSelectFinding(id, view !== "desk")}
            activeQuadrant={quadrant}
            onQuadrantChange={setQuadrant}
          />
        </div>

        <div className="xl:col-span-4 grid grid-cols-2 gap-3 content-stretch">
          <div className="desk-panel rounded-lg p-3.5 flex flex-col justify-between">
            <div className="flex items-center justify-between font-mono text-[9.5px] uppercase tracking-wider text-fg-subtle">
              <span>P0 Emergency</span>
              <Flame className="h-3.5 w-3.5 text-rose-500" />
            </div>
            <div className="mt-2 font-display text-3xl font-bold tabular-nums text-rose-600 dark:text-rose-400">
              {kpis.p0}
            </div>
            <div className="mt-1 text-[10.5px] text-fg-subtle">
              Active on exposed assets
            </div>
          </div>

          <div className="desk-panel rounded-lg p-3.5 flex flex-col justify-between">
            <div className="flex items-center justify-between font-mono text-[9.5px] uppercase tracking-wider text-fg-subtle">
              <span>Exploited / ?</span>
              <ShieldAlert className="h-3.5 w-3.5 text-accent" />
            </div>
            <div className="mt-2 flex items-baseline gap-1.5">
              <span className="font-display text-3xl font-bold tabular-nums text-fg">
                {kpis.exploited}
              </span>
              <span className="font-mono text-[10px] font-bold text-accent">
                {kpis.uncertain} uncert.
              </span>
            </div>
            <div className="mt-1 text-[10.5px] text-fg-subtle">
              3-state attribution
            </div>
          </div>

          <div className="desk-panel rounded-lg p-3.5 flex flex-col justify-between">
            <div className="flex items-center justify-between font-mono text-[9.5px] uppercase tracking-wider text-fg-subtle">
              <span>Conflicts</span>
              <AlertTriangle className="h-3.5 w-3.5 text-accent-2" />
            </div>
            <div className="mt-2 font-display text-3xl font-bold tabular-nums text-fg">
              {kpis.conflicts}
            </div>
            <button
              type="button"
              onClick={() => setConflictOnly((v) => !v)}
              className="mt-1 text-left font-mono text-[10px] font-semibold text-accent-2 hover:underline"
            >
              {conflictOnly ? "Showing conflicts ×" : "Filter conflicts →"}
            </button>
          </div>

          <Link
            href="/residual"
            className="desk-panel glass-card-hover group rounded-lg p-3.5 flex flex-col justify-between"
          >
            <div className="flex items-center justify-between font-mono text-[9.5px] uppercase tracking-wider text-fg-subtle">
              <span>Residual Open</span>
              <Activity className="h-3.5 w-3.5 text-emerald-500" />
            </div>
            <div className="mt-2 flex items-center justify-between">
              <span className="font-display text-3xl font-bold tabular-nums text-fg">
                {kpis.residual}
              </span>
              <ArrowUpRight className="h-4 w-4 text-fg-subtle transition group-hover:text-accent" />
            </div>
            <div className="mt-1 text-[10.5px] text-fg-subtle">
              Gated before CLOSED
            </div>
          </Link>

          {/* Compact Posture Tape */}
          <div className="desk-panel rounded-lg p-3.5 col-span-2 space-y-2">
            <div className="flex items-center justify-between font-mono text-[9.5px] text-fg-subtle">
              <span className="font-bold uppercase tracking-wider">Portfolio Posture</span>
              <span>{hybridRanked.length} tracked</span>
            </div>
            <div className="flex h-2.5 w-full overflow-hidden rounded-[2px] bg-surface-3 gap-[1px]">
              {kpis.p0 > 0 && <div className="bg-rose-500" style={{ width: `${(kpis.p0 / totalAll) * 100}%` }} title={`P0: ${kpis.p0}`} />}
              {kpis.p1 > 0 && <div className="bg-amber-500" style={{ width: `${(kpis.p1 / totalAll) * 100}%` }} title={`P1: ${kpis.p1}`} />}
              {kpis.p2 > 0 && <div className="bg-cyan-500" style={{ width: `${(kpis.p2 / totalAll) * 100}%` }} title={`P2: ${kpis.p2}`} />}
              {kpis.p3 > 0 && <div className="bg-emerald-500" style={{ width: `${(kpis.p3 / totalAll) * 100}%` }} title={`P3: ${kpis.p3}`} />}
              {kpis.oos > 0 && <div className="bg-slate-400/60" style={{ width: `${(kpis.oos / totalAll) * 100}%` }} title={`OOS: ${kpis.oos}`} />}
            </div>
            <div className="flex flex-wrap gap-x-3 gap-y-1 font-mono text-[10px]">
              <span className="text-rose-600 dark:text-rose-400">P0:{kpis.p0}</span>
              <span className="text-accent">P1:{kpis.p1}</span>
              <span className="text-accent-2">P2:{kpis.p2}</span>
              <span className="text-emerald-600 dark:text-emerald-400">P3:{kpis.p3}</span>
              <span className="text-fg-subtle">OOS:{kpis.oos}</span>
            </div>
          </div>
        </div>
      </section>

      {/* Curated CS1–CS4 Museum Exhibits */}
      <ExhibitStrip
        selectedId={selectedId}
        onSpotlight={(id) => {
          setTierFilter("ALL");
          setQuadrant("ALL");
          setConflictOnly(false);
          setAttributionFilter("ALL");
          setSearch("");
          handleSelectFinding(id, view !== "desk");
        }}
      />

      {/* Notion/ClickUp Multi-View Toolbar */}
      <section className="desk-panel rounded-lg p-3.5 space-y-3">
        <div className="flex flex-col gap-3 lg:flex-row lg:items-center lg:justify-between">
          {/* View Switcher */}
          <div className="flex flex-wrap items-center gap-2">
            <div
              className="inline-flex rounded-md border border-border bg-surface-2 p-0.5 font-mono text-[10.5px]"
              role="tablist"
              aria-label="Workspace view"
            >
              {(
                [
                  { id: "desk", label: "Desk", icon: LayoutList },
                  { id: "board", label: "Board", icon: Columns3 },
                  { id: "ledger", label: "Ledger", icon: Table2 },
                ] as const
              ).map(({ id, label, icon: Icon }) => (
                <button
                  key={id}
                  role="tab"
                  type="button"
                  aria-selected={view === id}
                  onClick={() => setView(id)}
                  className={cn(
                    "inline-flex items-center gap-1.5 rounded px-2.5 py-1.5 font-semibold transition",
                    view === id
                      ? "bg-surface text-fg shadow-sm border border-border"
                      : "text-fg-subtle hover:text-fg border border-transparent"
                  )}
                >
                  <Icon className="h-3.5 w-3.5" />
                  {label}
                </button>
              ))}
            </div>

            <div className="relative flex-1 min-w-[200px] sm:w-[240px]">
              <Search className="pointer-events-none absolute left-2.5 top-1/2 h-3.5 w-3.5 -translate-y-1/2 text-fg-subtle" />
              <input
                type="text"
                value={search}
                onChange={(e) => setSearch(e.target.value)}
                placeholder="Search CVE, asset, CS1–CS4..."
                className="w-full rounded-md border border-border bg-surface-2 py-1.5 pl-8 pr-2.5 text-xs text-fg placeholder:text-fg-subtle focus:border-accent-2-border focus:outline-none"
              />
            </div>
          </div>

          <div className="flex flex-wrap items-center gap-2">
            <button
              type="button"
              onClick={() => setConflictOnly((v) => !v)}
              className={cn(
                "rounded-md border px-2.5 py-1.5 text-[11px] font-semibold transition",
                conflictOnly
                  ? "border-accent-border bg-accent-soft text-accent"
                  : "border-border bg-surface-2 text-fg-muted hover:text-fg"
              )}
            >
              Conflicts only
            </button>

            <select
              value={attributionFilter}
              onChange={(e) =>
                setAttributionFilter(e.target.value as AttributionStatus | "ALL")
              }
              aria-label="Filter by attribution status"
              className="rounded-md border border-border bg-surface-2 px-2.5 py-1.5 text-[11px] font-medium text-fg focus:border-accent-2-border focus:outline-none"
            >
              <option value="ALL">All Attributions</option>
              <option value="CONFIRMED_CVE_EXPLOITED">Confirmed Exploited</option>
              <option value="PRODUCT_EXPLOITED_CVE_UNCERTAIN">Product Uncertain</option>
              <option value="NO_CONFIRMED_EXPLOITATION_EVIDENCE">No Confirmed Evidence</option>
            </select>

            {hasFilters && (
              <button
                type="button"
                onClick={() => {
                  setSearch("");
                  setTierFilter("ALL");
                  setQuadrant("ALL");
                  setConflictOnly(false);
                  setAttributionFilter("ALL");
                }}
                className="inline-flex items-center gap-1 rounded-md border border-border px-2 py-1.5 font-mono text-[10px] text-fg-muted hover:text-fg"
              >
                <X className="h-3 w-3" /> Clear
              </button>
            )}
          </div>
        </div>

        {/* Tier Filter Chips */}
        <div className="flex flex-wrap items-center gap-1.5 pt-1 border-t border-border">
          {TIER_FILTERS.map((tf) => (
            <button
              key={tf.value}
              type="button"
              onClick={() => setTierFilter(tf.value)}
              className={cn(
                "rounded border px-2 py-0.5 font-mono text-[10.5px] font-semibold transition",
                tierFilter === tf.value
                  ? "border-accent-border bg-accent-soft text-accent"
                  : "border-border text-fg-muted hover:bg-surface-2 hover:text-fg"
              )}
            >
              {tf.label}
            </button>
          ))}
          {quadrant !== "ALL" && (
            <button
              type="button"
              onClick={() => setQuadrant("ALL")}
              className="inline-flex items-center gap-1 rounded border border-accent-2-border bg-accent-2-soft px-2 py-0.5 font-mono text-[10.5px] font-bold text-accent-2"
            >
              Quadrant: {quadrant} <X className="h-2.5 w-2.5" />
            </button>
          )}
          <span className="ml-auto font-mono text-[10.5px] text-fg-subtle">
            {filtered.length} / {ordered.length} findings · sorted by{" "}
            <strong className="text-fg">{sortLens === "hybrid" ? "VulnPrior" : "CVSS"}</strong>
          </span>
        </div>
      </section>

      {/* VIEWS */}
      {view === "desk" && (
        <section
          key={`desk-${flashKey}`}
          className="grid gap-4 xl:grid-cols-12 items-start"
        >
          {/* Left Ranked Feed */}
          <div className="xl:col-span-7 space-y-2">
            {filtered.map(({ finding, evaluated }, idx) => {
              const asset = assetsById[finding.asset_id];
              const isSelected = selectedId === finding.finding_id;
              const delta = rankDeltas.map.get(finding.finding_id) ?? 0;
              return (
                <div
                  key={finding.finding_id}
                  role="button"
                  tabIndex={0}
                  onClick={() => handleSelectFinding(finding.finding_id, false)}
                  onKeyDown={(e) => {
                    if (e.key === "Enter" || e.key === " ") {
                      e.preventDefault();
                      handleSelectFinding(finding.finding_id, false);
                    }
                  }}
                  className={cn(
                    "desk-panel rounded-lg p-3.5 cursor-pointer transition-all",
                    flashKey > 0 && "animate-rank-flash",
                    isSelected
                      ? "border-accent-2-border bg-accent-2-soft/60 shadow-optic"
                      : "hover:border-border-strong"
                  )}
                >
                  <div className="flex items-start justify-between gap-3">
                    <div className="flex items-start gap-3 min-w-0">
                      {/* Rank Index + Delta */}
                      <div className="flex flex-col items-center gap-1 pt-0.5 shrink-0 w-9">
                        <span className="font-mono text-[11px] font-bold tabular-nums text-fg-subtle">
                          #{idx + 1}
                        </span>
                        {evaluated.tier !== "OUT_OF_SCOPE" && (
                          <RankDeltaPill delta={delta} compact />
                        )}
                      </div>

                      <div className="min-w-0 space-y-1.5">
                        <div className="flex flex-wrap items-center gap-1.5">
                          <span className="font-mono text-xs font-bold text-fg">
                            {finding.cve_id}
                          </span>
                          <TierBadge tier={evaluated.tier} short />
                          {finding.case_study_tag && (
                            <span className="rounded border border-accent-border bg-accent-soft px-1.5 py-0.5 font-mono text-[9px] font-bold text-accent">
                              {finding.case_study_tag}
                            </span>
                          )}
                          <RemediationBadge status={finding.remediation_status} />
                        </div>

                        <div className="text-[12.5px] font-semibold text-fg leading-snug line-clamp-1">
                          {finding.title}
                        </div>

                        <div className="flex flex-wrap items-center gap-x-2 gap-y-1 text-[10.5px] text-fg-subtle">
                          <span className="font-medium text-fg-muted">
                            {asset?.name ?? finding.asset_id}
                          </span>
                          <span>·</span>
                          <span className="font-mono">
                            {asset?.internet_exposed ? "Internet" : "Internal"}
                          </span>
                          <span>·</span>
                          <span className="font-mono">
                            CVSS <strong className="text-fg">{finding.raw_signals.cvss_v31_score.toFixed(1)}</strong>
                          </span>
                          <span className="font-mono">
                            EPSS <strong className="text-fg">{formatPct(finding.raw_signals.epss_score, 0)}</strong>
                            {finding.raw_signals.epss_delta_30d > 0.03 && (
                              <span className="ml-1 text-rose-500 font-bold">
                                ▲+{formatPct(finding.raw_signals.epss_delta_30d, 0)}
                              </span>
                            )}
                          </span>
                        </div>

                        {finding.signal_conflicts.length > 0 && (
                          <div className="flex flex-wrap gap-1 pt-0.5">
                            {finding.signal_conflicts.slice(0, 2).map((c) => (
                              <ConflictPill key={c.code} code={c.code} />
                            ))}
                          </div>
                        )}
                      </div>
                    </div>

                    {/* Right Score + Micro Bars */}
                    <div className="flex flex-col items-end gap-2 shrink-0">
                      <div className="font-display text-xl font-bold leading-none tabular-nums text-fg">
                        {evaluated.tier === "OUT_OF_SCOPE"
                          ? "—"
                          : formatScore(evaluated.within_tier_score, 1)}
                      </div>
                      <SignalDivergenceBar
                        cvss={finding.raw_signals.cvss_v31_score}
                        epss={finding.raw_signals.epss_score}
                        mlProb={finding.ml_prediction.prob_kev_horizon}
                        kev={finding.attribution_status === "CONFIRMED_CVE_EXPLOITED"}
                      />
                    </div>
                  </div>
                </div>
              );
            })}
            {filtered.length === 0 && (
              <div className="desk-panel rounded-lg p-12 text-center text-xs text-fg-muted">
                No findings match your current filters.
              </div>
            )}
          </div>

          {/* Right Live Docked Dossier Inspector */}
          <div className="hidden xl:block xl:col-span-5">
            <DossierInspector findingId={selectedId} variant="docked" />
          </div>
        </section>
      )}

      {view === "board" && (
        <section className="grid gap-3.5 md:grid-cols-2 xl:grid-cols-4 items-start">
          {BOARD_TIERS.map(({ tier, title, bar }) => {
            const cards = filtered.filter((x) => x.evaluated.tier === tier);
            return (
              <div key={tier} className="desk-panel rounded-lg overflow-hidden">
                <div className={cn("h-1 w-full", bar)} />
                <div className="flex items-center justify-between border-b border-border bg-surface-2/60 px-3.5 py-2.5">
                  <span className="font-display text-xs font-bold text-fg">{title}</span>
                  <span className="rounded border border-border bg-surface px-1.5 py-0.5 font-mono text-[10px] font-bold tabular-nums text-fg-muted">
                    {cards.length}
                  </span>
                </div>
                <div className="p-2.5 space-y-2.5 min-h-[160px]">
                  {cards.map(({ finding, evaluated }) => {
                    const delta = rankDeltas.map.get(finding.finding_id) ?? 0;
                    return (
                      <button
                        key={finding.finding_id}
                        type="button"
                        onClick={() => handleSelectFinding(finding.finding_id, true)}
                        className="w-full rounded border border-border bg-surface-2/40 p-3 text-left transition hover:border-accent-2-border hover:bg-surface-2 space-y-2"
                      >
                        <div className="flex items-center justify-between gap-2">
                          <span className="font-mono text-[11px] font-bold text-fg">
                            {finding.cve_id}
                          </span>
                          <RankDeltaPill delta={delta} compact />
                        </div>
                        <div className="text-xs font-semibold text-fg leading-snug line-clamp-2">
                          {finding.title}
                        </div>
                        <div className="flex flex-wrap items-center gap-1">
                          <CvssPill score={finding.raw_signals.cvss_v31_score} />
                          <span className="rounded border border-border bg-surface px-1.5 py-0.5 font-mono text-[10px] font-semibold text-accent-2">
                            EPSS {formatPct(finding.raw_signals.epss_score, 0)}
                          </span>
                          {finding.case_study_tag && (
                            <span className="rounded border border-accent-border bg-accent-soft px-1.5 py-0.5 font-mono text-[9px] font-bold text-accent">
                              {finding.case_study_tag}
                            </span>
                          )}
                        </div>
                        <div className="flex items-center justify-between pt-1.5 border-t border-border font-mono text-[10px] text-fg-subtle">
                          <span className="truncate">{assetsById[finding.asset_id]?.name}</span>
                          <span className="font-bold text-fg">
                            {formatScore(evaluated.within_tier_score, 1)}
                          </span>
                        </div>
                      </button>
                    );
                  })}
                  {cards.length === 0 && (
                    <div className="py-8 text-center font-mono text-[10px] text-fg-subtle">
                      Empty lane
                    </div>
                  )}
                </div>
              </div>
            );
          })}
        </section>
      )}

      {view === "ledger" && (
        <section
          key={`ledger-${flashKey}`}
          className="desk-panel overflow-hidden rounded-lg"
        >
          <div className="overflow-x-auto">
            <table className="w-full min-w-[1080px] border-collapse text-left text-xs">
              <thead>
                <tr className="border-b border-border bg-surface-2 font-mono text-[9.5px] font-bold uppercase tracking-wider text-fg-subtle">
                  <th className="py-2.5 pl-4 pr-2">Δ vs CVSS</th>
                  <th className="py-2.5 px-2.5">Tier</th>
                  <th className="py-2.5 px-2.5">CVE &amp; Affected Asset</th>
                  <th className="py-2.5 px-2 text-center">CVSS</th>
                  <th className="py-2.5 px-2 text-right">EPSS</th>
                  <th className="py-2.5 px-2 text-right">ML P(KEV)</th>
                  <th className="py-2.5 px-2.5">Divergence</th>
                  <th className="py-2.5 px-2.5">Attribution</th>
                  <th className="py-2.5 px-2.5">Conflicts</th>
                  <th className="py-2.5 px-2.5">Status</th>
                  <th className="py-2.5 pl-2 pr-4 text-right">Score</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-border">
                {filtered.map(({ finding, evaluated }) => {
                  const asset = assetsById[finding.asset_id];
                  const delta = rankDeltas.map.get(finding.finding_id) ?? 0;
                  return (
                    <tr
                      key={finding.finding_id}
                      className={cn(
                        "group transition-colors hover:bg-accent-soft/45",
                        flashKey > 0 && "animate-rank-flash"
                      )}
                    >
                      <td className="py-3 pl-4 pr-2 align-top">
                        {evaluated.tier === "OUT_OF_SCOPE" ? (
                          <span className="font-mono text-[10px] text-fg-subtle">—</span>
                        ) : (
                          <RankDeltaPill delta={delta} />
                        )}
                      </td>
                      <td className="py-3 px-2.5 align-top">
                        <TierBadge tier={evaluated.tier} short />
                      </td>
                      <td className="py-3 px-2.5 align-top max-w-[270px]">
                        <Link
                          href={`/findings/${finding.finding_id}`}
                          className="block space-y-0.5"
                        >
                          <div className="flex flex-wrap items-center gap-1.5">
                            <span className="font-mono text-xs font-bold text-fg group-hover:text-accent transition-colors">
                              {finding.cve_id}
                            </span>
                            {finding.case_study_tag && (
                              <span className="rounded border border-accent-border bg-accent-soft px-1 py-px font-mono text-[9px] font-bold text-accent">
                                {finding.case_study_tag}
                              </span>
                            )}
                            <ArrowRight className="h-3 w-3 opacity-0 -translate-x-1 transition group-hover:opacity-100 group-hover:translate-x-0 text-accent" />
                          </div>
                          <div className="line-clamp-1 text-fg-muted">{finding.title}</div>
                          <div className="text-[10px] text-fg-subtle font-mono">
                            {asset?.name ?? finding.asset_id} ·{" "}
                            {asset?.internet_exposed ? "Internet" : "Internal"}
                          </div>
                        </Link>
                      </td>
                      <td className="py-3 px-2 align-top text-center">
                        <CvssPill score={finding.raw_signals.cvss_v31_score} />
                      </td>
                      <td className="py-3 px-2 align-top text-right font-mono tabular-nums">
                        <div className="font-bold text-fg">
                          {formatPct(finding.raw_signals.epss_score, 1)}
                        </div>
                        {finding.raw_signals.epss_delta_30d > 0.03 && (
                          <div className="text-[9.5px] font-bold text-rose-500">
                            ▲+{formatPct(finding.raw_signals.epss_delta_30d, 0)}
                          </div>
                        )}
                      </td>
                      <td className="py-3 px-2 align-top text-right font-mono tabular-nums">
                        {finding.ml_prediction.status === "bypassed_confirmed_kev" ? (
                          <span className="rounded border border-rose-500/35 bg-rose-500/12 px-1.5 py-0.5 text-[9.5px] font-bold text-rose-600 dark:text-rose-300">
                            BYPASS
                          </span>
                        ) : (
                          <span className="font-bold text-accent-2">
                            {formatPct(finding.ml_prediction.prob_kev_horizon, 1)}
                          </span>
                        )}
                      </td>
                      <td className="py-3 px-2.5 align-top">
                        <SignalDivergenceBar
                          cvss={finding.raw_signals.cvss_v31_score}
                          epss={finding.raw_signals.epss_score}
                          mlProb={finding.ml_prediction.prob_kev_horizon}
                          kev={finding.attribution_status === "CONFIRMED_CVE_EXPLOITED"}
                        />
                      </td>
                      <td className="py-3 px-2.5 align-top">
                        <AttributionBadge status={finding.attribution_status} compact />
                      </td>
                      <td className="py-3 px-2.5 align-top">
                        {finding.signal_conflicts.length === 0 ? (
                          <span className="text-[10.5px] text-fg-subtle">—</span>
                        ) : (
                          <div className="flex flex-col gap-1 items-start">
                            {finding.signal_conflicts.slice(0, 2).map((c) => (
                              <ConflictPill key={c.code} code={c.code} />
                            ))}
                          </div>
                        )}
                      </td>
                      <td className="py-3 px-2.5 align-top">
                        <RemediationBadge status={finding.remediation_status} />
                      </td>
                      <td className="py-3 pl-2 pr-4 align-top text-right font-mono text-sm font-bold tabular-nums text-fg">
                        {evaluated.tier === "OUT_OF_SCOPE"
                          ? "—"
                          : formatScore(evaluated.within_tier_score, 1)}
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        </section>
      )}

      {/* Slide-Over Peek Drawer (Board + Mobile Desk) */}
      {drawerOpen && (
        <DossierInspector
          findingId={selectedId}
          variant="drawer"
          onClose={() => setDrawerOpen(false)}
        />
      )}

      {/* Live Non-Blocking Policy Dock */}
      <PolicySimulatorDrawer open={simOpen} onClose={() => setSimOpen(false)} />
    </div>
  );
}
