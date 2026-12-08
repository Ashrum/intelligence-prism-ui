"use client";

import { useId, useMemo, useState } from "react";
import { cn } from "../cn.js";
import { NumericText } from "../typography.js";
import { chartNumericStyle, seriesColor } from "./chart-tokens.js";

export interface RadarSeries {
  id: string;
  label: string;
  values: readonly number[];
  color?: string;
  dashed?: boolean;
}

export interface PrismRadarChartProps {
  axes: readonly string[];
  series: readonly RadarSeries[];
  hiddenSeriesIds?: ReadonlySet<string>;
  max?: number;
  rings?: number;
  unit?: string;
  size?: number;
  valueFormatter?: (value: number) => string;
  ariaLabel?: string;
  className?: string;
}

function polarPoint(cx: number, cy: number, radius: number, index: number, total: number) {
  const angle = -Math.PI / 2 + (index * 2 * Math.PI) / total;
  return {
    x: cx + Math.cos(angle) * radius,
    y: cy + Math.sin(angle) * radius,
    angle,
  };
}

/** Smooth closed Catmull-Rom cubic Bezier curve around polar vertices for a modern optical feel. */
function smoothClosedPath(pts: readonly { x: number; y: number }[], tension = 0.22): string {
  const n = pts.length;
  if (n < 3) return "";
  let d = `M ${pts[0]!.x.toFixed(2)} ${pts[0]!.y.toFixed(2)}`;
  for (let i = 0; i < n; i++) {
    const p0 = pts[(i - 1 + n) % n]!;
    const p1 = pts[i]!;
    const p2 = pts[(i + 1) % n]!;
    const p3 = pts[(i + 2) % n]!;
    const cp1x = p1.x + (p2.x - p0.x) * tension;
    const cp1y = p1.y + (p2.y - p0.y) * tension;
    const cp2x = p2.x - (p3.x - p1.x) * tension;
    const cp2y = p2.y - (p3.y - p1.y) * tension;
    d += ` C ${cp1x.toFixed(2)} ${cp1y.toFixed(2)}, ${cp2x.toFixed(2)} ${cp2y.toFixed(2)}, ${p2.x.toFixed(2)} ${p2.y.toFixed(2)}`;
  }
  return `${d} Z`;
}

export function PrismRadarChart({
  axes,
  series,
  hiddenSeriesIds,
  max = 100,
  rings = 4,
  unit = "分",
  size = 310,
  valueFormatter = (v) => (Number.isInteger(v) ? String(v) : v.toFixed(1)),
  ariaLabel = "学科素养同心圆极坐标雷达图",
  className,
}: PrismRadarChartProps) {
  const uid = useId().replace(/:/g, "");
  const [activeAxis, setActiveAxis] = useState<number | null>(null);

  const visibleSeries = useMemo(
    () =>
      series
        .map((item, idx) => ({ ...item, resolvedColor: seriesColor(idx, item.color) }))
        .filter((item) => !hiddenSeriesIds?.has(item.id)),
    [series, hiddenSeriesIds],
  );

  const count = Math.max(3, axes.length);
  const svgWidth = size + 112;
  const svgHeight = size;
  const cx = svgWidth / 2;
  const cy = svgHeight / 2;
  const radius = size * 0.32;
  const labelRadius = radius + 20;

  const ringSteps = Array.from({ length: rings }, (_, i) => ((i + 1) / rings) * max);

  return (
    <div
      data-slot="prism-radar-chart"
      tabIndex={0}
      role="group"
      aria-label={ariaLabel}
      onMouseLeave={() => setActiveAxis(null)}
      onKeyDown={(e) => {
        if (axes.length === 0) return;
        if (e.key === "ArrowRight" || e.key === "ArrowDown") {
          e.preventDefault();
          setActiveAxis((prev) => (prev === null ? 0 : (prev + 1) % axes.length));
        } else if (e.key === "ArrowLeft" || e.key === "ArrowUp") {
          e.preventDefault();
          setActiveAxis((prev) => (prev === null ? axes.length - 1 : (prev - 1 + axes.length) % axes.length));
        } else if (e.key === "Escape") {
          setActiveAxis(null);
        }
      }}
      className={cn(
        "relative mx-auto flex w-full min-w-0 flex-col items-center justify-center gap-5 select-none rounded-md focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ring sm:flex-row sm:items-center sm:gap-6",
        className,
      )}
    >
      <svg style={chartNumericStyle}
        width={svgWidth}
        height={svgHeight}
        viewBox={`0 0 ${svgWidth} ${svgHeight}`}
        className="block h-auto max-w-full shrink-0 overflow-visible"
        role="img"
        aria-label={ariaLabel}
      >
        <defs>
          {visibleSeries.map((s) => (
            <radialGradient key={s.id} id={`${uid}-${s.id}`} cx="50%" cy="50%" r="55%">
              <stop offset="0%" stopColor={s.resolvedColor} stopOpacity={s.dashed ? 0.04 : 0.24} />
              <stop offset="100%" stopColor={s.resolvedColor} stopOpacity={s.dashed ? 0.02 : 0.06} />
            </radialGradient>
          ))}
        </defs>

        {/* Sleek concentric optical rings */}
        {ringSteps.map((stepValue, rIdx) => {
          const r = ((rIdx + 1) / rings) * radius;
          return (
            <g key={stepValue}>
              <circle
                cx={cx}
                cy={cy}
                r={r}
                fill={rIdx === rings - 1 ? "var(--ole-chart-plot-bg)" : "none"}
                fillOpacity={rIdx === rings - 1 ? 0.32 : 0}
                stroke="var(--ole-border-subtle)"
                strokeDasharray={rIdx === rings - 1 ? undefined : "3 3"}
              />
              <text
                x={cx + 6}
                y={cy - r + 3}
                fill="var(--ole-text-muted)"
                className="text-[10px] tabular-nums"
              >
                {Math.round(stepValue)}
              </text>
            </g>
          );
        })}

        {/* Radial spokes & labels */}
        {axes.map((label, idx) => {
          const outer = polarPoint(cx, cy, radius, idx, count);
          const lbl = polarPoint(cx, cy, labelRadius, idx, count);
          const isActive = activeAxis === idx;
          const anchor =
            Math.abs(Math.cos(lbl.angle)) < 0.2
              ? "middle"
              : Math.cos(lbl.angle) > 0
                ? "start"
                : "end";

          return (
            <g
              key={label}
              onMouseEnter={() => setActiveAxis(idx)}
              onClick={() => setActiveAxis((prev) => (prev === idx ? null : idx))}
              className="cursor-pointer"
            >
              <line
                x1={cx}
                y1={cy}
                x2={outer.x}
                y2={outer.y}
                stroke={isActive ? "var(--ole-accent-blue-ui)" : "var(--ole-border-subtle)"}
                strokeOpacity={isActive ? 0.9 : 0.65}
                strokeWidth={isActive ? 1.5 : 1}
              />
              <text
                x={lbl.x}
                y={lbl.y + 4}
                textAnchor={anchor}
                fill={isActive ? "var(--ole-text-primary)" : "var(--ole-text-secondary)"}
                className={cn("text-xs transition-colors", isActive && "font-semibold")}
              >
                {label}
              </text>
            </g>
          );
        })}

        {/* Smooth radial curves & vertex markers */}
        {visibleSeries.map((s) => {
          const pts = s.values.map((val, idx) => {
            const clamped = Math.max(0, Math.min(max, val));
            return polarPoint(cx, cy, (clamped / max) * radius, idx, count);
          });
          return (
            <g key={s.id}>
              <path
                d={smoothClosedPath(pts)}
                fill={`url(#${uid}-${s.id})`}
                stroke={s.resolvedColor}
                strokeWidth={s.dashed ? 1.6 : 2.2}
                strokeDasharray={s.dashed ? "4 4" : undefined}
                strokeLinejoin="round"
              />
              {pts.map((pt, idx) => {
                const isActive = activeAxis === idx;
                return (
                  <circle
                    key={`${s.id}-${idx}`}
                    cx={pt.x}
                    cy={pt.y}
                    r={isActive ? 4.8 : 2.8}
                    fill={isActive ? s.resolvedColor : "var(--ole-surface-layer-1)"}
                    stroke={s.resolvedColor}
                    strokeWidth={isActive ? 2 : 1.75}
                    onMouseEnter={() => setActiveAxis(idx)}
                    className="cursor-pointer transition-[r] duration-150"
                  />
                );
              })}
            </g>
          );
        })}
      </svg>

      <div
        role="status"
        aria-live="polite"
        className="w-full max-w-64 rounded-xl border border-border bg-muted/25 p-3.5 text-ui-meta"
      >
        <p className="mb-2 font-semibold text-foreground">
          {activeAxis !== null ? `${axes[activeAxis]} · 维度对照` : "悬停或按 ← / → 查看单维对照"}
        </p>
        <ul className="grid gap-1.5 tabular-nums">
          {visibleSeries.map((s) => {
            const val = activeAxis !== null ? s.values[activeAxis] : undefined;
            const avg = s.values.length ? s.values.reduce((a, b) => a + b, 0) / s.values.length : 0;
            return (
              <li key={s.id} className="flex items-center justify-between gap-3">
                <span className="inline-flex items-center gap-1.5 text-muted-foreground">
                  <span
                    className={cn("inline-block shrink-0", s.dashed ? "h-0 w-3 border-t-2 border-dashed" : "size-2 rounded-full")}
                    style={s.dashed ? { borderColor: s.resolvedColor } : { backgroundColor: s.resolvedColor }}
                  />
                  {s.label}
                </span>
                <NumericText className="font-semibold">
                  {val !== undefined ? `${valueFormatter(val)}${unit}` : `均 ${valueFormatter(avg)}${unit}`}
                </NumericText>
              </li>
            );
          })}
        </ul>
      </div>
    </div>
  );
}
