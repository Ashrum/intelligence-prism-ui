"use client";

import { useLayoutEffect, useMemo, useRef, useState } from "react";
import { cn } from "../cn.js";
import { niceTicks } from "./chart-tokens.js";

export interface BoxPlotGroup {
  id: string;
  label: string;
  min: number;
  q1: number;
  median: number;
  q3: number;
  max: number;
  samples?: readonly number[];
  outliers?: readonly number[];
  highlight?: boolean;
}

export interface PrismBoxPlotChartProps {
  groups: readonly BoxPlotGroup[];
  unit?: string;
  yDomain?: readonly [number, number];
  referenceLine?: { value: number; label: string };
  height?: number;
  ariaLabel?: string;
  className?: string;
}

/** Deterministic symmetric jitter offsets so Beeswarm dots never jump on re-render. */
const jitterPattern = [0, -0.34, 0.34, -0.62, 0.62, -0.2, 0.2, -0.48, 0.48, -0.74, 0.74, -0.14, 0.14, -0.42, 0.42, -0.56];

export function PrismBoxPlotChart({
  groups,
  unit = "分",
  yDomain,
  referenceLine,
  height = 280,
  ariaLabel = "班级成绩蜂群区间分布图",
  className,
}: PrismBoxPlotChartProps) {
  const containerRef = useRef<HTMLDivElement>(null);
  const [width, setWidth] = useState(640);
  const [activeId, setActiveId] = useState<string | null>(null);

  useLayoutEffect(() => {
    const node = containerRef.current;
    if (!node) return;
    const measure = () => {
      const next = Math.max(280, Math.round(node.getBoundingClientRect().width));
      setWidth((prev) => (prev === next ? prev : next));
    };
    measure();
    const observer = new ResizeObserver(measure);
    observer.observe(node);
    return () => observer.disconnect();
  }, []);

  const { ticks, domainMin, domainMax } = useMemo(() => {
    if (yDomain) return niceTicks(yDomain[0], yDomain[1], 4);
    const vals = groups.flatMap((g) => [g.min, g.max, ...(g.samples ?? []), ...(g.outliers ?? [])]);
    if (referenceLine) vals.push(referenceLine.value);
    if (vals.length === 0) return niceTicks(0, 100, 4);
    return niceTicks(Math.max(0, Math.min(...vals) - 5), Math.min(100, Math.max(...vals) + 4), 4);
  }, [groups, yDomain, referenceLine]);

  const padLeft = 44;
  const padRight = 18;
  const padTop = 22;
  const padBottom = 34;
  const plotW = Math.max(120, width - padLeft - padRight);
  const plotH = Math.max(100, height - padTop - padBottom);
  const span = domainMax - domainMin || 1;
  const slotW = plotW / Math.max(1, groups.length);
  const yFor = (v: number) => padTop + plotH - ((v - domainMin) / span) * plotH;

  const activeIndex = groups.findIndex((g) => g.id === activeId);
  const activeGroup = activeIndex >= 0 ? groups[activeIndex] : null;

  return (
    <div
      ref={containerRef}
      data-slot="prism-boxplot-chart"
      role="group"
      aria-label={ariaLabel}
      onMouseLeave={() => setActiveId(null)}
      className={cn("relative w-full min-w-0 select-none", className)}
      style={{ height }}
    >
      <svg width={width} height={height} viewBox={`0 0 ${width} ${height}`} className="block overflow-visible">
        {ticks.map((tick) => {
          const y = yFor(tick);
          return (
            <g key={tick}>
              <line x1={padLeft} y1={y} x2={width - padRight} y2={y} stroke="var(--ole-border-subtle)" strokeDasharray="3 3" />
              <text x={padLeft - 8} y={y + 3.5} textAnchor="end" fill="var(--ole-text-muted)" className="text-[11px] tabular-nums">
                {tick}
              </text>
            </g>
          );
        })}

        {referenceLine && (
          <g>
            <line
              x1={padLeft}
              y1={yFor(referenceLine.value)}
              x2={width - padRight}
              y2={yFor(referenceLine.value)}
              stroke="var(--ole-accent-lime-ui)"
              strokeWidth={1.25}
              strokeDasharray="5 4"
            />
            <text
              x={padLeft + 6}
              y={yFor(referenceLine.value) - 6}
              textAnchor="start"
              fill="var(--ole-accent-lime-subtle-fg)"
              className="text-[11px] font-medium tabular-nums"
            >
              {referenceLine.label}
            </text>
          </g>
        )}

        {groups.map((g, idx) => {
          const cx = padLeft + idx * slotW + slotW / 2;
          const capsuleW = Math.min(54, slotW * 0.48);
          const dotSpread = Math.min(34, capsuleW * 0.62);
          const yMax = yFor(g.max);
          const yQ3 = yFor(g.q3);
          const yMed = yFor(g.median);
          const yQ1 = yFor(g.q1);
          const yMin = yFor(g.min);
          const isActive = activeId === g.id;
          const dimmed = activeId !== null && !isActive;

          const accent = g.highlight ? "var(--ole-accent-blue-ui)" : "var(--ole-text-secondary)";
          const capsuleBg = g.highlight ? "var(--ole-accent-blue-subtle-bg)" : "var(--ole-surface-layer-2)";
          const sampleDots = g.samples ?? [g.min, g.q1, g.median, g.q3, g.max];

          return (
            <g
              key={g.id}
              onMouseEnter={() => setActiveId(g.id)}
              className="cursor-pointer"
              opacity={dimmed ? 0.48 : 1}
            >
              <rect
                x={padLeft + idx * slotW + 6}
                y={padTop}
                width={Math.max(12, slotW - 12)}
                height={plotH}
                rx={10}
                fill="var(--ole-surface-hover)"
                fillOpacity={isActive ? 0.55 : 0}
              />

              {/* Subtle full-range spine */}
              <line
                x1={cx}
                y1={yMax}
                x2={cx}
                y2={yMin}
                stroke={accent}
                strokeOpacity={0.28}
                strokeWidth={2}
                strokeLinecap="round"
              />

              {/* Modern rounded IQR range capsule */}
              <rect
                x={cx - capsuleW / 2}
                y={yQ3}
                width={capsuleW}
                height={Math.max(8, yQ1 - yQ3)}
                rx={12}
                fill={capsuleBg}
                stroke={accent}
                strokeOpacity={isActive ? 0.7 : 0.35}
                strokeWidth={1.25}
              />

              {/* Real student beeswarm dots */}
              {sampleDots.map((score, sIdx) => {
                const jitter = jitterPattern[sIdx % jitterPattern.length]! * dotSpread;
                const dotColor =
                  score >= 90
                    ? "var(--ole-accent-lime-ui)"
                    : score < 60
                      ? "var(--ole-accent-magenta-ui)"
                      : accent;
                return (
                  <circle
                    key={`s-${sIdx}`}
                    cx={cx + jitter}
                    cy={yFor(score)}
                    r={3.2}
                    fill={dotColor}
                    fillOpacity={score < 60 ? 0.95 : 0.72}
                    stroke="var(--ole-surface-layer-1)"
                    strokeWidth={1}
                  />
                );
              })}

              {/* Outlier warning dots */}
              {(g.outliers ?? []).map((outVal, oIdx) => (
                <circle
                  key={`o-${oIdx}`}
                  cx={cx + (oIdx % 2 === 0 ? -6 : 6)}
                  cy={yFor(outVal)}
                  r={4.2}
                  fill="var(--ole-accent-magenta-ui)"
                  stroke="var(--ole-surface-layer-1)"
                  strokeWidth={1.5}
                />
              ))}

              {/* Crisp median pill indicator */}
              <line
                x1={cx - capsuleW / 2 + 5}
                y1={yMed}
                x2={cx + capsuleW / 2 - 5}
                y2={yMed}
                stroke={g.highlight ? "var(--ole-accent-blue-ui)" : "var(--ole-text-primary)"}
                strokeWidth={2.8}
                strokeLinecap="round"
              />
              <circle
                cx={cx}
                cy={yMed}
                r={3.8}
                fill="var(--ole-surface-layer-1)"
                stroke={g.highlight ? "var(--ole-accent-blue-ui)" : "var(--ole-text-primary)"}
                strokeWidth={2.2}
              />

              <text
                x={cx}
                y={height - 10}
                textAnchor="middle"
                fill={isActive || g.highlight ? "var(--ole-text-primary)" : "var(--ole-text-muted)"}
                className={cn("text-[11.5px]", (isActive || g.highlight) && "font-semibold")}
              >
                {g.label}
              </text>
            </g>
          );
        })}
      </svg>

      {activeGroup && activeIndex >= 0 && (
        <div
          role="status"
          aria-live="polite"
          className="pointer-events-none absolute top-2 z-10 min-w-44 rounded-lg border border-border bg-popover/95 px-3 py-2 text-ui-meta text-popover-foreground shadow-(--ole-shadow-tooltip) backdrop-blur-xs"
          style={{
            left:
              padLeft + activeIndex * slotW + slotW / 2 > width * 0.6
                ? Math.max(8, padLeft + activeIndex * slotW - 168)
                : Math.min(width - 178, padLeft + (activeIndex + 1) * slotW + 6),
          }}
        >
          <p className="mb-1 font-semibold text-foreground">{activeGroup.label}</p>
          <dl className="grid grid-cols-2 gap-x-4 gap-y-0.5 tabular-nums text-muted-foreground">
            <div>中位数 <strong className="text-foreground">{activeGroup.median}{unit}</strong></div>
            <div>核心区间 <strong className="text-foreground">{activeGroup.q1}–{activeGroup.q3}</strong></div>
            <div>最高 <strong className="text-foreground">{activeGroup.max}{unit}</strong></div>
            <div>最低 <strong className="text-foreground">{activeGroup.min}{unit}</strong></div>
            {activeGroup.outliers?.length ? (
              <div className="col-span-2">离群预警 <strong className="text-foreground">{activeGroup.outliers.join(" / ")}{unit}</strong></div>
            ) : null}
          </dl>
        </div>
      )}
    </div>
  );
}
