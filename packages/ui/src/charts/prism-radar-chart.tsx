"use client";

import { useMemo, useState } from "react";
import { cn } from "../cn.js";
import { seriesColor } from "./chart-tokens.js";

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

export function PrismRadarChart({
  axes,
  series,
  hiddenSeriesIds,
  max = 100,
  rings = 4,
  unit = "分",
  size = 310,
  valueFormatter = (v) => (Number.isInteger(v) ? String(v) : v.toFixed(1)),
  ariaLabel = "学科素养多维雷达图",
  className,
}: PrismRadarChartProps) {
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
  const labelRadius = radius + 18;

  const ringSteps = Array.from({ length: rings }, (_, i) => ((i + 1) / rings) * max);

  const polygonPath = (values: readonly number[]) =>
    values
      .map((val, idx) => {
        const clamped = Math.max(0, Math.min(max, val));
        const pt = polarPoint(cx, cy, (clamped / max) * radius, idx, count);
        return `${idx === 0 ? "M" : "L"} ${pt.x.toFixed(2)} ${pt.y.toFixed(2)}`;
      })
      .join(" ") + " Z";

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
      <svg
        width={svgWidth}
        height={svgHeight}
        viewBox={`0 0 ${svgWidth} ${svgHeight}`}
        className="block h-auto max-w-full shrink-0 overflow-visible"
        role="img"
        aria-label={ariaLabel}
      >
        {ringSteps.map((stepValue, rIdx) => {
          const r = ((rIdx + 1) / rings) * radius;
          const ringPoints = Array.from({ length: count }, (_, idx) => {
            const pt = polarPoint(cx, cy, r, idx, count);
            return `${pt.x.toFixed(2)},${pt.y.toFixed(2)}`;
          }).join(" ");
          return (
            <g key={stepValue}>
              <polygon
                points={ringPoints}
                fill={rIdx === rings - 1 ? "var(--ole-chart-plot-bg)" : "none"}
                fillOpacity={rIdx === rings - 1 ? 0.35 : 0}
                stroke="var(--ole-border-subtle)"
                strokeDasharray={rIdx === rings - 1 ? undefined : "3 3"}
              />
              <text
                x={cx + 5}
                y={cy - r + 3}
                fill="var(--ole-text-muted)"
                className="text-[10px] tabular-nums"
              >
                {Math.round(stepValue)}
              </text>
            </g>
          );
        })}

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

        {visibleSeries.map((s) => (
          <g key={s.id}>
            <path
              d={polygonPath(s.values)}
              fill={s.resolvedColor}
              fillOpacity={s.dashed ? 0.06 : 0.16}
              stroke={s.resolvedColor}
              strokeWidth={s.dashed ? 1.75 : 2.2}
              strokeDasharray={s.dashed ? "5 4" : undefined}
              strokeLinejoin="round"
            />
            {s.values.map((val, idx) => {
              const clamped = Math.max(0, Math.min(max, val));
              const pt = polarPoint(cx, cy, (clamped / max) * radius, idx, count);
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
        ))}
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
                <strong className="font-semibold text-foreground">
                  {val !== undefined ? `${valueFormatter(val)}${unit}` : `均 ${valueFormatter(avg)}${unit}`}
                </strong>
              </li>
            );
          })}
        </ul>
      </div>
    </div>
  );
}
