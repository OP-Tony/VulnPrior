"use client";

import React, { useMemo, useState } from "react";
import { useRouter } from "next/navigation";
import { Crosshair } from "lucide-react";
import type { Asset, Finding, PolicyTier } from "@/lib/types";
import type { EvaluatedPolicy } from "@/lib/policy-engine";
import { cn, formatPct } from "@/lib/utils";

interface RankedEntry {
  finding: Finding;
  evaluated: EvaluatedPolicy;
}

const TIER_DOT_COLORS: Record<PolicyTier, string> = {
  P0_EMERGENCY: "#f43f5e",
  P1_URGENT: "#f59e0b",
  P2_SCHEDULED_HIGH: "#0ea5e9",
  P3_MONITOR: "#14b8a6",
  OUT_OF_SCOPE: "#94a3b8",
};

const TIER_LABELS: Record<PolicyTier, string> = {
  P0_EMERGENCY: "P0",
  P1_URGENT: "P1",
  P2_SCHEDULED_HIGH: "P2",
  P3_MONITOR: "P3",
  OUT_OF_SCOPE: "OOS",
};

/**
 * Interactive 2D Risk Divergence Matrix (CVSS vs. Threat/Exploit Signal).
 * Visually communicates the core research thesis: CVSS severity and observed/predicted
 * exploitation frequently diverge — blind spots live top-left, fatigue lives bottom-right.
 */
export function SignalMatrix({
  items,
  assetsById,
}: {
  items: RankedEntry[];
  assetsById: Record<string, Asset>;
}) {
  const router = useRouter();
  const [hovered, setHovered] = useState<RankedEntry | null>(null);

  const W = 760;
  const H = 250;
  const PAD_L = 44;
  const PAD_R = 20;
  const PAD_T = 22;
  const PAD_B = 34;
  const plotW = W - PAD_L - PAD_R;
  const plotH = H - PAD_T - PAD_B;

  const toX = (cvss: number) => PAD_L + ((Math.max(4, Math.min(10, cvss)) - 4) / 6) * plotW;
  const toY = (sig: number) => PAD_T + (1 - Math.max(0, Math.min(1, sig))) * plotH;

  const xSplit = toX(7.5);
  const ySplit = toY(0.35);

  const points = useMemo(
    () =>
      items
        .filter((x) => x.evaluated.tier !== "OUT_OF_SCOPE")
        .map((entry) => {
          const cvss = entry.finding.raw_signals.cvss_v31_score;
          const kev = entry.finding.attribution_status === "CONFIRMED_CVE_EXPLOITED";
          const uncertain =
            entry.finding.attribution_status === "PRODUCT_EXPLOITED_CVE_UNCERTAIN";
          const sig = kev
            ? 0.96
            : uncertain
              ? 0.84
              : Math.max(
                  entry.finding.raw_signals.epss_score,
                  entry.finding.ml_prediction.prob_kev_horizon ?? 0
                );
          return { entry, x: toX(cvss), y: toY(sig), sig, cvss };
        }),
    [items]
  );

  return (
    <div className="glass-card instrument-frame rounded-2xl p-4 sm:p-5 space-y-3">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div className="flex items-center gap-2">
          <Crosshair className="h-4 w-4 text-accent" />
          <div>
            <h2 className="font-display text-sm font-bold leading-tight text-fg">
              Signal Divergence Matrix
            </h2>
            <p className="font-mono text-[10px] text-fg-subtle">
              CVSS v3.1 (x) vs. Exploit Signal — KEV / EPSS / ML P(KEV) (y). Click a node to inspect.
            </p>
          </div>
        </div>
        <div className="flex flex-wrap items-center gap-2 font-mono text-[10px] text-fg-muted">
          {(["P0_EMERGENCY", "P1_URGENT", "P2_SCHEDULED_HIGH", "P3_MONITOR"] as PolicyTier[]).map(
            (t) => (
              <span key={t} className="inline-flex items-center gap-1">
                <span
                  className="h-2 w-2 rounded-full"
                  style={{ backgroundColor: TIER_DOT_COLORS[t] }}
                />
                {TIER_LABELS[t]}
              </span>
            )
          )}
        </div>
      </div>

      <div className="relative overflow-x-auto">
        <svg
          viewBox={`0 0 ${W} ${H}`}
          className="w-full min-w-[540px] h-auto select-none"
          role="img"
          aria-label="CVSS versus Exploitation Signal scatter matrix"
        >
          {/* Quadrant fills */}
          <rect
            x={PAD_L}
            y={PAD_T}
            width={xSplit - PAD_L}
            height={ySplit - PAD_T}
            fill="rgba(244, 63, 94, 0.055)"
          />
          <rect
            x={xSplit}
            y={ySplit}
            width={W - PAD_R - xSplit}
            height={H - PAD_B - ySplit}
            fill="rgba(14, 165, 233, 0.045)"
          />
          <rect
            x={xSplit}
            y={PAD_T}
            width={W - PAD_R - xSplit}
            height={ySplit - PAD_T}
            fill="rgba(244, 63, 94, 0.03)"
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

          {/* Quadrant crosshairs */}
          <line
            x1={xSplit}
            y1={PAD_T}
            x2={xSplit}
            y2={H - PAD_B}
            stroke="var(--border-strong)"
            strokeDasharray="4 4"
            strokeWidth={1}
          />
          <line
            x1={PAD_L}
            y1={ySplit}
            x2={W - PAD_R}
            y2={ySplit}
            stroke="var(--border-strong)"
            strokeDasharray="4 4"
            strokeWidth={1}
          />

          {/* Quadrant captions */}
          <text
            x={PAD_L + 8}
            y={PAD_T + 14}
            fill="#e11d48"
            fontSize="9"
            fontFamily="var(--font-jetbrains-mono)"
            fontWeight="600"
            opacity="0.85"
          >
            BLIND SPOT · Low CVSS, Active/High Signal
          </text>
          <text
            x={W - PAD_R - 8}
            y={PAD_T + 14}
            textAnchor="end"
            fill="var(--fg-muted)"
            fontSize="9"
            fontFamily="var(--font-jetbrains-mono)"
            fontWeight="600"
          >
            CRITICAL CONVERGENCE
          </text>
          <text
            x={W - PAD_R - 8}
            y={H - PAD_B - 8}
            textAnchor="end"
            fill="var(--fg-subtle)"
            fontSize="9"
            fontFamily="var(--font-jetbrains-mono)"
          >
            FATIGUE ZONE · High CVSS, Low Exploit Signal
          </text>
          <text
            x={PAD_L + 8}
            y={H - PAD_B - 8}
            fill="var(--fg-subtle)"
            fontSize="9"
            fontFamily="var(--font-jetbrains-mono)"
          >
            LOW SIGNAL
          </text>

          {/* X Axis Ticks */}
          {[4, 5, 6, 7, 8, 9, 10].map((tick) => (
            <g key={tick}>
              <line
                x1={toX(tick)}
                y1={H - PAD_B}
                x2={toX(tick)}
                y2={H - PAD_B + 4}
                stroke="var(--border-strong)"
              />
              <text
                x={toX(tick)}
                y={H - PAD_B + 16}
                textAnchor="middle"
                fill="var(--fg-subtle)"
                fontSize="9.5"
                fontFamily="var(--font-jetbrains-mono)"
              >
                {tick.toFixed(0)}
              </text>
            </g>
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

          {/* Y Axis Ticks */}
          {[0, 0.25, 0.5, 0.75, 1.0].map((tick) => (
            <g key={tick}>
              <line
                x1={PAD_L - 4}
                y1={toY(tick)}
                x2={PAD_L}
                y2={toY(tick)}
                stroke="var(--border-strong)"
              />
              <text
                x={PAD_L - 8}
                y={toY(tick) + 3}
                textAnchor="end"
                fill="var(--fg-subtle)"
                fontSize="9"
                fontFamily="var(--font-jetbrains-mono)"
              >
                {Math.round(tick * 100)}%
              </text>
            </g>
          ))}

          {/* Plotted finding nodes */}
          {points.map(({ entry, x, y }) => {
            const color = TIER_DOT_COLORS[entry.evaluated.tier];
            const isHovered = hovered?.finding.finding_id === entry.finding.finding_id;
            const hasConflict = entry.finding.signal_conflicts.length > 0;
            return (
              <g
                key={entry.finding.finding_id}
                className="cursor-pointer"
                onMouseEnter={() => setHovered(entry)}
                onMouseLeave={() => setHovered(null)}
                onClick={() => router.push(`/findings/${entry.finding.finding_id}`)}
              >
                {entry.evaluated.tier === "P0_EMERGENCY" && (
                  <circle
                    cx={x}
                    cy={y}
                    r={isHovered ? 14 : 11}
                    fill={color}
                    opacity={0.18}
                    className="animate-scan-pulse"
                  />
                )}
                {hasConflict && (
                  <circle
                    cx={x}
                    cy={y}
                    r={8}
                    fill="none"
                    stroke={color}
                    strokeWidth={1.2}
                    strokeDasharray="2 2"
                    opacity={0.75}
                  />
                )}
                <circle
                  cx={x}
                  cy={y}
                  r={isHovered ? 6.5 : 5}
                  fill={color}
                  stroke="var(--surface)"
                  strokeWidth={1.6}
                />
                {entry.finding.case_study_tag && (
                  <text
                    x={x + 8}
                    y={y + 3}
                    fill="var(--fg-muted)"
                    fontSize="8.5"
                    fontFamily="var(--font-jetbrains-mono)"
                    fontWeight="600"
                  >
                    {entry.finding.case_study_tag}
                  </text>
                )}
              </g>
            );
          })}
        </svg>

        {/* Live Inspector Strip below SVG (zero overlap / clipping!) */}
        <div
          className={cn(
            "mt-2 flex flex-wrap items-center justify-between gap-2 rounded-lg border px-3 py-2 text-[11px] transition-colors",
            hovered
              ? "border-accent-border bg-accent-soft text-fg"
              : "border-border bg-surface-2/60 text-fg-muted"
          )}
        >
          {hovered ? (
            <>
              <div className="flex flex-wrap items-center gap-2 min-w-0">
                <span className="font-mono font-bold text-fg">
                  {hovered.finding.cve_id}
                </span>
                <span className="truncate max-w-[300px]">{hovered.finding.title}</span>
                <span className="font-mono text-[10px] text-fg-subtle">
                  · {assetsById[hovered.finding.asset_id]?.name}
                </span>
              </div>
              <div className="flex items-center gap-3 font-mono text-[10.5px] shrink-0">
                <span>CVSS {hovered.finding.raw_signals.cvss_v31_score.toFixed(1)}</span>
                <span>EPSS {formatPct(hovered.finding.raw_signals.epss_score, 1)}</span>
                <span className="font-semibold text-accent">
                  {TIER_LABELS[hovered.evaluated.tier]} ({hovered.evaluated.within_tier_score.toFixed(1)})
                </span>
              </div>
            </>
          ) : (
            <span className="font-mono text-[10.5px]">
              Hover any plotted CVE to preview signal divergence · Dashed rings indicate active signal conflicts.
            </span>
          )}
        </div>
      </div>
    </div>
  );
}
