"use client";

import React, { useMemo, useState } from "react";
import { Crosshair, TrendingUp } from "lucide-react";
import type { Asset, Finding, PolicyTier } from "@/lib/types";
import type { EvaluatedPolicy } from "@/lib/policy-engine";
import { cn, formatPct } from "@/lib/utils";

export interface RankedEntry {
  finding: Finding;
  evaluated: EvaluatedPolicy;
}

export type RadarQuadrant =
  | "ALL"
  | "BLIND_SPOT"
  | "CONVERGENCE"
  | "FATIGUE"
  | "LOW";

const TIER_COLORS: Record<PolicyTier, string> = {
  P0_EMERGENCY: "#f43f5e",
  P1_URGENT: "#f5a524",
  P2_SCHEDULED_HIGH: "#22d3ee",
  P3_MONITOR: "#10b981",
  OUT_OF_SCOPE: "#94a3b8",
};

const TIER_LABELS: Record<PolicyTier, string> = {
  P0_EMERGENCY: "P0",
  P1_URGENT: "P1",
  P2_SCHEDULED_HIGH: "P2",
  P3_MONITOR: "P3",
  OUT_OF_SCOPE: "OOS",
};

export function getFindingSignalY(finding: Finding): number {
  if (finding.attribution_status === "CONFIRMED_CVE_EXPLOITED") return 0.96;
  if (finding.attribution_status === "PRODUCT_EXPLOITED_CVE_UNCERTAIN") return 0.84;
  return Math.max(
    finding.raw_signals.epss_score,
    finding.ml_prediction.prob_kev_horizon ?? 0
  );
}

export function getFindingQuadrant(finding: Finding): Exclude<RadarQuadrant, "ALL"> {
  const cvss = finding.raw_signals.cvss_v31_score;
  const sig = getFindingSignalY(finding);
  if (cvss < 7.5 && sig >= 0.35) return "BLIND_SPOT";
  if (cvss >= 7.5 && sig >= 0.35) return "CONVERGENCE";
  if (cvss >= 7.5 && sig < 0.35) return "FATIGUE";
  return "LOW";
}

/**
 * Interactive JARVIS Signal Radar & Wall Street 30d Velocity Movers.
 * Click any node to lock the docked Dossier Inspector onto it;
 * click any quadrant to filter the live workspace.
 */
export function SignalMatrix({
  items,
  assetsById,
  selectedId,
  onSelect,
  activeQuadrant,
  onQuadrantChange,
}: {
  items: RankedEntry[];
  assetsById: Record<string, Asset>;
  selectedId: string | null;
  onSelect: (findingId: string) => void;
  activeQuadrant: RadarQuadrant;
  onQuadrantChange: (q: RadarQuadrant) => void;
}) {
  const [mode, setMode] = useState<"radar" | "velocity">("radar");
  const [hovered, setHovered] = useState<RankedEntry | null>(null);
  const [cursorCoords, setCursorCoords] = useState<{ x: number; y: number; cvss: number; sig: number } | null>(null);

  const W = 780;
  const H = 264;
  const PAD_L = 46;
  const PAD_R = 18;
  const PAD_T = 20;
  const PAD_B = 34;
  const plotW = W - PAD_L - PAD_R;
  const plotH = H - PAD_T - PAD_B;

  const toX = (cvss: number) => PAD_L + ((Math.max(4, Math.min(10, cvss)) - 4) / 6) * plotW;
  const toY = (sig: number) => PAD_T + (1 - Math.max(0, Math.min(1, sig))) * plotH;

  const xSplit = toX(7.5);
  const ySplit = toY(0.35);

  const activeItems = useMemo(
    () => items.filter((x) => x.evaluated.tier !== "OUT_OF_SCOPE"),
    [items]
  );

  const quadrantCounts = useMemo(() => {
    const counts = { BLIND_SPOT: 0, CONVERGENCE: 0, FATIGUE: 0, LOW: 0 };
    for (const it of activeItems) {
      counts[getFindingQuadrant(it.finding)] += 1;
    }
    return counts;
  }, [activeItems]);

  const points = useMemo(
    () =>
      activeItems.map((entry) => {
        const cvss = entry.finding.raw_signals.cvss_v31_score;
        const sig = getFindingSignalY(entry.finding);
        const q = getFindingQuadrant(entry.finding);
        return { entry, x: toX(cvss), y: toY(sig), sig, cvss, q };
      }),
    [activeItems]
  );

  const velocityMovers = useMemo(
    () =>
      [...activeItems]
        .sort(
          (a, b) =>
            Math.abs(b.finding.raw_signals.epss_delta_30d) -
            Math.abs(a.finding.raw_signals.epss_delta_30d)
        )
        .slice(0, 7),
    [activeItems]
  );

  const maxDelta = useMemo(
    () =>
      Math.max(
        0.1,
        ...velocityMovers.map((m) => Math.abs(m.finding.raw_signals.epss_delta_30d))
      ),
    [velocityMovers]
  );

  const handleSvgMove = (e: React.MouseEvent<SVGSVGElement>) => {
    const rect = e.currentTarget.getBoundingClientRect();
    const sx = ((e.clientX - rect.left) / rect.width) * W;
    const sy = ((e.clientY - rect.top) / rect.height) * H;
    if (sx < PAD_L || sx > W - PAD_R || sy < PAD_T || sy > H - PAD_B) {
      setCursorCoords(null);
      return;
    }
    const cvss = 4 + ((sx - PAD_L) / plotW) * 6;
    const sig = 1 - (sy - PAD_T) / plotH;
    setCursorCoords({ x: sx, y: sy, cvss, sig });
  };

  const quadChips: Array<{ id: RadarQuadrant; label: string; count: number; cls: string }> = [
    { id: "ALL", label: "All Active", count: activeItems.length, cls: "border-border-strong text-fg" },
    { id: "BLIND_SPOT", label: "Blind Spots", count: quadrantCounts.BLIND_SPOT, cls: "border-rose-500/40 text-rose-600 dark:text-rose-300" },
    { id: "CONVERGENCE", label: "Convergence", count: quadrantCounts.CONVERGENCE, cls: "border-accent-border text-accent" },
    { id: "FATIGUE", label: "Fatigue Zone", count: quadrantCounts.FATIGUE, cls: "border-accent-2-border text-accent-2" },
  ];

  const preview = hovered ?? activeItems.find((x) => x.finding.finding_id === selectedId) ?? null;

  return (
    <div className="desk-panel hud-plate rounded-lg p-4 space-y-3 h-full flex flex-col">
      {/* Top Control Header */}
      <div className="flex flex-wrap items-center justify-between gap-2.5">
        <div className="flex items-center gap-2.5 min-w-0">
          <div className="flex h-7 w-7 shrink-0 items-center justify-center rounded border border-accent-2-border bg-accent-2-soft text-accent-2">
            {mode === "radar" ? (
              <Crosshair className="h-3.5 w-3.5" />
            ) : (
              <TrendingUp className="h-3.5 w-3.5" />
            )}
          </div>
          <div className="min-w-0">
            <h2 className="font-display text-sm font-bold leading-tight text-fg">
              {mode === "radar" ? "Signal Divergence Radar" : "30-Day EPSS Risk Movers"}
            </h2>
            <p className="font-mono text-[9.5px] text-fg-subtle truncate">
              {mode === "radar"
                ? "CVSS (x) vs. Exploit Signal (y) · click a node to lock on · click a quadrant to slice"
                : "Fastest-moving exploitation probabilities over the last 30 days"}
            </p>
          </div>
        </div>

        <div className="flex items-center gap-2">
          {/* Live Coordinate Readout */}
          {mode === "radar" && cursorCoords && (
            <span className="hidden sm:inline-flex items-center rounded border border-accent-2-border bg-accent-2-soft px-2 py-0.5 font-mono text-[10px] font-semibold tabular-nums text-accent-2">
              CVSS {cursorCoords.cvss.toFixed(1)} · SIG {Math.round(cursorCoords.sig * 100)}%
            </span>
          )}
          {/* Mode Switcher */}
          <div className="inline-flex rounded border border-border bg-surface-2 p-0.5 font-mono text-[10px]">
            <button
              type="button"
              onClick={() => setMode("radar")}
              className={cn(
                "rounded-[3px] px-2 py-1 font-semibold transition",
                mode === "radar"
                  ? "bg-surface text-fg shadow-sm border border-border"
                  : "text-fg-subtle hover:text-fg"
              )}
            >
              Radar
            </button>
            <button
              type="button"
              onClick={() => setMode("velocity")}
              className={cn(
                "rounded-[3px] px-2 py-1 font-semibold transition",
                mode === "velocity"
                  ? "bg-surface text-fg shadow-sm border border-border"
                  : "text-fg-subtle hover:text-fg"
              )}
            >
              Velocity
            </button>
          </div>
        </div>
      </div>

      {/* Quadrant Filter Bar */}
      {mode === "radar" && (
        <div className="flex flex-wrap items-center gap-1.5">
          {quadChips.map((chip) => {
            const active = activeQuadrant === chip.id;
            return (
              <button
                key={chip.id}
                type="button"
                onClick={() => onQuadrantChange(chip.id)}
                className={cn(
                  "inline-flex items-center gap-1.5 rounded border px-2 py-0.5 font-mono text-[10px] font-semibold transition",
                  active
                    ? cn(chip.cls, "bg-surface-2 shadow-sm")
                    : "border-border text-fg-subtle hover:text-fg hover:border-border-strong"
                )}
              >
                <span>{chip.label}</span>
                <span className="tabular-nums opacity-80">{chip.count}</span>
              </button>
            );
          })}
          <div className="ml-auto hidden md:flex items-center gap-2 font-mono text-[9.5px] text-fg-subtle">
            {(["P0_EMERGENCY", "P1_URGENT", "P2_SCHEDULED_HIGH", "P3_MONITOR"] as PolicyTier[]).map(
              (t) => (
                <span key={t} className="inline-flex items-center gap-1">
                  <span
                    className="h-2 w-2 rounded-full"
                    style={{ backgroundColor: TIER_COLORS[t] }}
                  />
                  {TIER_LABELS[t]}
                </span>
              )
            )}
          </div>
        </div>
      )}

      {/* Plot Canvas */}
      {mode === "radar" ? (
        <div className="relative flex-1 overflow-x-auto">
          <svg
            viewBox={`0 0 ${W} ${H}`}
            className="w-full min-w-[520px] h-auto select-none cursor-crosshair"
            role="img"
            aria-label="CVSS versus Exploitation Signal interactive radar"
            onMouseMove={handleSvgMove}
            onMouseLeave={() => {
              setCursorCoords(null);
              setHovered(null);
            }}
          >
            {/* Subtle radar grid */}
            {[5, 6, 7, 8, 9].map((tick) => (
              <line
                key={`gx-${tick}`}
                x1={toX(tick)}
                y1={PAD_T}
                x2={toX(tick)}
                y2={H - PAD_B}
                stroke="var(--radar-grid)"
                strokeWidth={1}
              />
            ))}
            {[0.25, 0.5, 0.75].map((tick) => (
              <line
                key={`gy-${tick}`}
                x1={PAD_L}
                y1={toY(tick)}
                x2={W - PAD_R}
                y2={toY(tick)}
                stroke="var(--radar-grid)"
                strokeWidth={1}
              />
            ))}

            {/* Quadrant highlight tints */}
            <rect
              x={PAD_L}
              y={PAD_T}
              width={xSplit - PAD_L}
              height={ySplit - PAD_T}
              fill="rgba(244, 63, 94, 0.08)"
              opacity={activeQuadrant === "ALL" || activeQuadrant === "BLIND_SPOT" ? 1 : 0.2}
              className="cursor-pointer transition-opacity"
              onClick={() => onQuadrantChange(activeQuadrant === "BLIND_SPOT" ? "ALL" : "BLIND_SPOT")}
            />
            <rect
              x={xSplit}
              y={PAD_T}
              width={W - PAD_R - xSplit}
              height={ySplit - PAD_T}
              fill="rgba(245, 165, 36, 0.055)"
              opacity={activeQuadrant === "ALL" || activeQuadrant === "CONVERGENCE" ? 1 : 0.2}
              className="cursor-pointer transition-opacity"
              onClick={() => onQuadrantChange(activeQuadrant === "CONVERGENCE" ? "ALL" : "CONVERGENCE")}
            />
            <rect
              x={xSplit}
              y={ySplit}
              width={W - PAD_R - xSplit}
              height={H - PAD_B - ySplit}
              fill="rgba(34, 211, 238, 0.055)"
              opacity={activeQuadrant === "ALL" || activeQuadrant === "FATIGUE" ? 1 : 0.2}
              className="cursor-pointer transition-opacity"
              onClick={() => onQuadrantChange(activeQuadrant === "FATIGUE" ? "ALL" : "FATIGUE")}
            />

            {/* Outer frame */}
            <rect
              x={PAD_L}
              y={PAD_T}
              width={plotW}
              height={plotH}
              fill="none"
              stroke="var(--border-strong)"
              strokeWidth={1}
            />

            {/* Threshold crosshairs */}
            <line
              x1={xSplit}
              y1={PAD_T}
              x2={xSplit}
              y2={H - PAD_B}
              stroke="var(--accent-2)"
              strokeOpacity={0.35}
              strokeDasharray="4 4"
            />
            <line
              x1={PAD_L}
              y1={ySplit}
              x2={W - PAD_R}
              y2={ySplit}
              stroke="var(--accent-2)"
              strokeOpacity={0.35}
              strokeDasharray="4 4"
            />

            {/* Interactive Mouse Tracking Crosshair */}
            {cursorCoords && (
              <g pointerEvents="none">
                <line
                  x1={cursorCoords.x}
                  y1={PAD_T}
                  x2={cursorCoords.x}
                  y2={H - PAD_B}
                  stroke="var(--accent-2)"
                  strokeOpacity={0.45}
                  strokeWidth={1}
                />
                <line
                  x1={PAD_L}
                  y1={cursorCoords.y}
                  x2={W - PAD_R}
                  y2={cursorCoords.y}
                  stroke="var(--accent-2)"
                  strokeOpacity={0.45}
                  strokeWidth={1}
                />
              </g>
            )}

            {/* Quadrant Labels */}
            <text
              x={PAD_L + 8}
              y={PAD_T + 14}
              fill="#f43f5e"
              fontSize="9"
              fontFamily="var(--font-jetbrains-mono)"
              fontWeight="700"
              opacity={0.9}
              pointerEvents="none"
            >
              BLIND SPOT · LOW CVSS / HIGH THREAT
            </text>
            <text
              x={W - PAD_R - 8}
              y={PAD_T + 14}
              textAnchor="end"
              fill="var(--accent)"
              fontSize="9"
              fontFamily="var(--font-jetbrains-mono)"
              fontWeight="700"
              pointerEvents="none"
            >
              CRITICAL CONVERGENCE
            </text>
            <text
              x={W - PAD_R - 8}
              y={H - PAD_B - 8}
              textAnchor="end"
              fill="var(--accent-2)"
              fontSize="9"
              fontFamily="var(--font-jetbrains-mono)"
              fontWeight="600"
              pointerEvents="none"
            >
              FATIGUE ZONE · HIGH CVSS / LOW THREAT
            </text>
            <text
              x={PAD_L + 8}
              y={H - PAD_B - 8}
              fill="var(--fg-subtle)"
              fontSize="9"
              fontFamily="var(--font-jetbrains-mono)"
              pointerEvents="none"
            >
              LOW SIGNAL
            </text>

            {/* Axis Ticks */}
            {[4, 5, 6, 7, 8, 9, 10].map((tick) => (
              <text
                key={tick}
                x={toX(tick)}
                y={H - PAD_B + 15}
                textAnchor="middle"
                fill="var(--fg-subtle)"
                fontSize="9.5"
                fontFamily="var(--font-jetbrains-mono)"
              >
                {tick}
              </text>
            ))}
            <text
              x={PAD_L + plotW / 2}
              y={H - 4}
              textAnchor="middle"
              fill="var(--fg-muted)"
              fontSize="9.5"
              fontFamily="var(--font-jetbrains-mono)"
            >
              CVSS v3.1 Base Score
            </text>
            {[0, 0.25, 0.5, 0.75, 1].map((tick) => (
              <text
                key={tick}
                x={PAD_L - 8}
                y={toY(tick) + 3}
                textAnchor="end"
                fill="var(--fg-subtle)"
                fontSize="9"
                fontFamily="var(--font-jetbrains-mono)"
              >
                {Math.round(tick * 100)}%
              </text>
            ))}

            {/* Plotted Nodes */}
            {points.map(({ entry, x, y, q }) => {
              const color = TIER_COLORS[entry.evaluated.tier];
              const isSelected = selectedId === entry.finding.finding_id;
              const isHovered = hovered?.finding.finding_id === entry.finding.finding_id;
              const dimmed = activeQuadrant !== "ALL" && q !== activeQuadrant;
              const hasConflict = entry.finding.signal_conflicts.length > 0;

              return (
                <g
                  key={entry.finding.finding_id}
                  className="cursor-pointer transition-opacity"
                  opacity={dimmed ? 0.18 : 1}
                  onMouseEnter={() => setHovered(entry)}
                  onMouseLeave={() => setHovered(null)}
                  onClick={() => onSelect(entry.finding.finding_id)}
                >
                  {/* JARVIS Lock-on Reticle for Selected Finding */}
                  {isSelected && (
                    <g pointerEvents="none">
                      <circle
                        cx={x}
                        cy={y}
                        r={12}
                        fill="none"
                        stroke="var(--accent-2)"
                        strokeWidth={1.3}
                        strokeDasharray="4 3"
                      />
                      <circle
                        cx={x}
                        cy={y}
                        r={7}
                        fill="none"
                        stroke="var(--accent-2)"
                        strokeWidth={1.2}
                        className="radar-pulse"
                      />
                    </g>
                  )}

                  {entry.evaluated.tier === "P0_EMERGENCY" && !isSelected && (
                    <circle
                      cx={x}
                      cy={y}
                      r={10}
                      fill={color}
                      opacity={0.18}
                      className="animate-scan-pulse"
                    />
                  )}

                  {hasConflict && (
                    <circle
                      cx={x}
                      cy={y}
                      r={8.5}
                      fill="none"
                      stroke={color}
                      strokeWidth={1.1}
                      strokeDasharray="2 2"
                      opacity={0.8}
                    />
                  )}

                  <circle
                    cx={x}
                    cy={y}
                    r={isSelected || isHovered ? 6.5 : 5}
                    fill={color}
                    stroke="var(--surface)"
                    strokeWidth={1.7}
                  />

                  {entry.finding.case_study_tag && (
                    <text
                      x={x + 10}
                      y={y + 3}
                      fill={isSelected ? "var(--accent-2)" : "var(--fg)"}
                      fontSize="8.5"
                      fontFamily="var(--font-jetbrains-mono)"
                      fontWeight="700"
                    >
                      {entry.finding.case_study_tag}
                    </text>
                  )}
                </g>
              );
            })}
          </svg>
        </div>
      ) : (
        /* Wall Street 30d EPSS Velocity Movers */
        <div className="flex-1 space-y-2 py-1 overflow-y-auto">
          {velocityMovers.map(({ finding, evaluated }) => {
            const delta = finding.raw_signals.epss_delta_30d;
            const widthPct = Math.max(4, Math.round((Math.abs(delta) / maxDelta) * 100));
            const rising = delta >= 0;
            const isSelected = selectedId === finding.finding_id;
            return (
              <button
                key={finding.finding_id}
                type="button"
                onClick={() => onSelect(finding.finding_id)}
                className={cn(
                  "flex w-full items-center gap-3 rounded border px-3 py-2 text-left transition",
                  isSelected
                    ? "border-accent-2-border bg-accent-2-soft"
                    : "border-border bg-surface-2/50 hover:border-border-strong"
                )}
              >
                <div className="w-[126px] shrink-0">
                  <div className="font-mono text-[11px] font-bold text-fg">
                    {finding.cve_id}
                  </div>
                  <div className="font-mono text-[9.5px] text-fg-subtle truncate">
                    {assetsById[finding.asset_id]?.name}
                  </div>
                </div>
                <div className="flex-1 flex items-center gap-2">
                  <div className="h-2.5 flex-1 overflow-hidden rounded-[2px] bg-surface-3">
                    <div
                      className={cn(
                        "h-full rounded-[2px] transition-all duration-300",
                        rising ? "bg-rose-500" : "bg-emerald-500"
                      )}
                      style={{ width: `${widthPct}%` }}
                    />
                  </div>
                </div>
                <div className="w-[104px] shrink-0 text-right font-mono">
                  <span
                    className={cn(
                      "text-[11px] font-bold tabular-nums",
                      rising
                        ? "text-rose-600 dark:text-rose-400"
                        : "text-emerald-600 dark:text-emerald-400"
                    )}
                  >
                    {rising ? "▲+" : "▼"}
                    {formatPct(delta, 1)}
                  </span>
                  <span className="ml-2 text-[10px] text-fg-subtle">
                    {TIER_LABELS[evaluated.tier]}
                  </span>
                </div>
              </button>
            );
          })}
        </div>
      )}

      {/* Lock-On Telemetry Strip */}
      <div
        className={cn(
          "flex flex-wrap items-center justify-between gap-2 rounded border px-3 py-2 font-mono text-[10.5px] transition-colors",
          preview
            ? "border-accent-2-border bg-accent-2-soft text-fg"
            : "border-border bg-surface-2/60 text-fg-muted"
        )}
      >
        {preview ? (
          <>
            <div className="flex flex-wrap items-center gap-2 min-w-0">
              <span className="text-[9px] font-bold uppercase tracking-widest text-accent-2">
                {hovered ? "HOVER" : "LOCK"}
              </span>
              <span className="font-bold text-fg">{preview.finding.cve_id}</span>
              <span className="hidden sm:inline truncate max-w-[260px] text-fg-muted font-sans">
                {preview.finding.title}
              </span>
            </div>
            <div className="flex items-center gap-3 tabular-nums shrink-0">
              <span>CVSS {preview.finding.raw_signals.cvss_v31_score.toFixed(1)}</span>
              <span>EPSS {formatPct(preview.finding.raw_signals.epss_score, 1)}</span>
              <span className="font-bold text-accent">
                {TIER_LABELS[preview.evaluated.tier]} · {preview.evaluated.within_tier_score.toFixed(1)}
              </span>
            </div>
          </>
        ) : (
          <span>Select or hover a CVE node to lock optical telemetry · Dashed rings = active signal conflict.</span>
        )}
      </div>
    </div>
  );
}
