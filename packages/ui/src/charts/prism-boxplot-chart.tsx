"use client";

import { useEffect, useMemo, useRef, useState } from "react";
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

export function PrismBoxPlotChart({
  groups,
  unit = "分",
  yDomain,
  referenceLine,
  height = 264,
  ariaLabel = "班级成绩箱线分布图",
  className,
}: PrismBoxPlotChartProps) {
  const containerRef = useRef<HTMLDivElement>(null);
  const [width, setWidth] = useState(640);
  const [activeId, setActiveId] = useState<string | null>(null);

  useEffect(() => {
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
    const vals = groups.flatMap((g) => [g.min, g.max, ...(g.outliers ?? [])]);
    if (referenceLine) vals.push(referenceLine.value);
    if (vals.length === 0) return niceTicks(0, 100, 4);
    return niceTicks(Math.max(0, Math.min(...vals) - 5), Math.min(100, Math.max(...vals) + 4), 4);
  }, [groups, yDomain, referenceLine]);

  const padLeft = 44;
  const padRight = 18;
  const padTop = 20;
  const padBottom = 32;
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
              x={width - padRight}
              y={yFor(referenceLine.value) - 6}
              textAnchor="end"
              fill="var(--ole-accent-lime-subtle-fg)"
              className="text-[11px] font-medium tabular-nums"
            >
              {referenceLine.label}
            </text>
          </g>
        )}

        {groups.map((g, idx) => {
          const cx = padLeft + idx * slotW + slotW / 2;
          const boxW = Math.min(44, slotW * 0.42);
          const capW = boxW * 0.56;
          const yMax = yFor(g.max);
          const yQ3 = yFor(g.q3);
          const yMed = yFor(g.median);
          const yQ1 = yFor(g.q1);
          const yMin = yFor(g.min);
          const isActive = activeId === g.id;
          const stroke = g.highlight ? "var(--ole-accent-blue-ui)" : "var(--ole-text-secondary)";
          const fill = g.highlight ? "var(--ole-accent-blue-subtle-bg)" : "var(--ole-surface-layer-2)";

          return (
            <g
              key={g.id}
              onMouseEnter={() => setActiveId(g.id)}
              className="cursor-pointer"
            >
              <rect
                x={padLeft + idx * slotW + 4}
                y={padTop}
                width={Math.max(8, slotW - 8)}
                height={plotH}
                rx={6}
                fill="var(--ole-surface-hover)"
                fillOpacity={isActive ? 0.5 : 0}
              />

              <line x1={cx} y1={yMax} x2={cx} y2={yQ3} stroke={stroke} strokeWidth={1.4} />
              <line x1={cx} y1={yQ1} x2={cx} y2={yMin} stroke={stroke} strokeWidth={1.4} />
              <line x1={cx - capW / 2} y1={yMax} x2={cx + capW / 2} y2={yMax} stroke={stroke} strokeWidth={1.6} strokeLinecap="round" />
              <line x1={cx - capW / 2} y1={yMin} x2={cx + capW / 2} y2={yMin} stroke={stroke} strokeWidth={1.6} strokeLinecap="round" />

              <rect
                x={cx - boxW / 2}
                y={yQ3}
                width={boxW}
                height={Math.max(4, yQ1 - yQ3)}
                rx={4}
                fill={fill}
                stroke={stroke}
                strokeWidth={isActive ? 2 : 1.5}
              />

              <line
                x1={cx - boxW / 2 + 1}
                y1={yMed}
                x2={cx + boxW / 2 - 1}
                y2={yMed}
                stroke={g.highlight ? "var(--ole-accent-blue-ui)" : "var(--ole-text-primary)"}
                strokeWidth={2.4}
              />

              {(g.outliers ?? []).map((outVal, oIdx) => (
                <circle
                  key={oIdx}
                  cx={cx}
                  cy={yFor(outVal)}
                  r={3.5}
                  fill="var(--ole-accent-magenta-ui)"
                  stroke="var(--ole-surface-layer-1)"
                  strokeWidth={1.5}
                />
              ))}

              <text
                x={cx}
                y={height - 10}
                textAnchor="middle"
                fill={isActive || g.highlight ? "var(--ole-text-primary)" : "var(--ole-text-muted)"}
                className={cn("text-[11px]", (isActive || g.highlight) && "font-semibold")}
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
          className="pointer-events-none absolute top-2 z-10 min-w-40 rounded-lg border border-border bg-popover/95 px-3 py-2 text-ui-meta text-popover-foreground shadow-(--ole-shadow-tooltip) backdrop-blur-xs"
          style={{
            left:
              padLeft + activeIndex * slotW + slotW / 2 > width * 0.6
                ? Math.max(8, padLeft + activeIndex * slotW - 156)
                : Math.min(width - 168, padLeft + (activeIndex + 1) * slotW + 6),
          }}
        >
          <p className="mb-1 font-semibold text-foreground">{activeGroup.label}</p>
          <dl className="grid grid-cols-2 gap-x-4 gap-y-0.5 tabular-nums text-muted-foreground">
            <div>最高 <strong className="text-foreground">{activeGroup.max}{unit}</strong></div>
            <div>Q3 <strong className="text-foreground">{activeGroup.q3}{unit}</strong></div>
            <div>中位 <strong className="text-foreground">{activeGroup.median}{unit}</strong></div>
            <div>Q1 <strong className="text-foreground">{activeGroup.q1}{unit}</strong></div>
            <div>最低 <strong className="text-foreground">{activeGroup.min}{unit}</strong></div>
            {activeGroup.outliers?.length ? (
              <div>离群 <strong className="text-foreground">{activeGroup.outliers.join(" / ")}</strong></div>
            ) : (
              <div>IQR <strong className="text-foreground">{activeGroup.q3 - activeGroup.q1}</strong></div>
            )}
          </dl>
        </div>
      )}
    </div>
  );
}
