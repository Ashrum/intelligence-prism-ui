"use client";

import { useLayoutEffect, useMemo, useRef, useState } from "react";
import { cn } from "../cn.js";
import { NumericText } from "../typography.js";
import { chartNumericStyle, buildMonotonePath, niceTicks, type ChartPoint } from "./chart-tokens.js";

export interface PrismComboChartProps {
  categories: readonly string[];
  barLabel: string;
  barValues: readonly number[];
  barUnit?: string;
  lineLabel: string;
  lineValues: readonly number[];
  lineUnit?: string;
  barColor?: string;
  lineColor?: string;
  height?: number;
  ariaLabel?: string;
  className?: string;
}

export function PrismComboChart({
  categories,
  barLabel,
  barValues,
  barUnit = "",
  lineLabel,
  lineValues,
  lineUnit = "%",
  barColor = "var(--ole-accent-blue-ui)",
  lineColor = "var(--ole-accent-lime-ui)",
  height = 260,
  ariaLabel = "柱线双轴组合图",
  className,
}: PrismComboChartProps) {
  const containerRef = useRef<HTMLDivElement>(null);
  const [width, setWidth] = useState(640);
  const [activeIndex, setActiveIndex] = useState<number | null>(null);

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

  const leftScale = useMemo(() => niceTicks(0, Math.max(...barValues, 10) * 1.15, 4), [barValues]);
  const rightScale = useMemo(() => niceTicks(Math.max(0, Math.min(...lineValues, 50) - 10), Math.min(100, Math.max(...lineValues, 90) + 5), 4), [lineValues]);

  const padLeft = 44;
  const padRight = 44;
  const padTop = 20;
  const padBottom = 32;
  const plotW = Math.max(120, width - padLeft - padRight);
  const plotH = Math.max(100, height - padTop - padBottom);
  const slotW = plotW / Math.max(1, categories.length);

  const leftSpan = leftScale.domainMax - leftScale.domainMin || 1;
  const rightSpan = rightScale.domainMax - rightScale.domainMin || 1;
  const yLeft = (v: number) => padTop + plotH - ((v - leftScale.domainMin) / leftSpan) * plotH;
  const yRight = (v: number) => padTop + plotH - ((v - rightScale.domainMin) / rightSpan) * plotH;

  const linePoints: ChartPoint[] = categories.map((_, idx) => ({
    x: padLeft + idx * slotW + slotW / 2,
    y: yRight(lineValues[idx] ?? 0),
  }));
  const linePath = buildMonotonePath(linePoints);

  return (
    <div
      ref={containerRef}
      data-slot="prism-combo-chart"
      role="group"
      aria-label={ariaLabel}
      onMouseLeave={() => setActiveIndex(null)}
      className={cn("relative w-full min-w-0 select-none", className)}
      style={{ height }}
    >
      <svg style={chartNumericStyle} width={width} height={height} viewBox={`0 0 ${width} ${height}`} className="block overflow-visible">
        {leftScale.ticks.map((tick) => {
          const y = yLeft(tick);
          return (
            <g key={`l-${tick}`}>
              <line x1={padLeft} y1={y} x2={width - padRight} y2={y} stroke="var(--ole-border-subtle)" strokeDasharray="3 3" />
              <text x={padLeft - 8} y={y + 3.5} textAnchor="end" fill="var(--ole-text-muted)" className="text-[11px] tabular-nums">
                {tick}
              </text>
            </g>
          );
        })}

        {rightScale.ticks.map((tick) => {
          const y = yRight(tick);
          return (
            <text key={`r-${tick}`} x={width - padRight + 8} y={y + 3.5} textAnchor="start" fill="var(--ole-text-muted)" className="text-[11px] tabular-nums">
              {tick}{lineUnit}
            </text>
          );
        })}

        {categories.map((cat, idx) => {
          const cx = padLeft + idx * slotW + slotW / 2;
          const barW = Math.min(34, slotW * 0.48);
          const val = barValues[idx] ?? 0;
          const y = yLeft(val);
          const h = Math.max(2, padTop + plotH - y);
          const isActive = activeIndex === idx;

          return (
            <g key={cat} onMouseEnter={() => setActiveIndex(idx)} className="cursor-pointer">
              <rect
                x={padLeft + idx * slotW + 2}
                y={padTop}
                width={Math.max(6, slotW - 4)}
                height={plotH}
                rx={6}
                fill="var(--ole-surface-hover)"
                fillOpacity={isActive ? 0.5 : 0}
              />
              <rect
                x={cx - barW / 2}
                y={y}
                width={barW}
                height={h}
                rx={4}
                fill={barColor}
                fillOpacity={activeIndex === null || isActive ? 0.8 : 0.35}
              />
              <text
                x={cx}
                y={height - 10}
                textAnchor="middle"
                fill={isActive ? "var(--ole-text-primary)" : "var(--ole-text-muted)"}
                className={cn("text-[11px]", isActive && "font-medium")}
              >
                {cat}
              </text>
            </g>
          );
        })}

        <path d={linePath} fill="none" stroke={lineColor} strokeWidth={2.3} strokeLinecap="round" strokeLinejoin="round" />

        {linePoints.map((pt, idx) => {
          const isActive = activeIndex === idx;
          return (
            <circle
              key={idx}
              cx={pt.x}
              cy={pt.y}
              r={isActive ? 5 : 3.2}
              fill={isActive ? lineColor : "var(--ole-surface-layer-1)"}
              stroke={lineColor}
              strokeWidth={2}
              className="pointer-events-none transition-[r] duration-150"
            />
          );
        })}
      </svg>

      {activeIndex !== null && (
        <div
          role="status"
          aria-live="polite"
          className="pointer-events-none absolute top-2 z-10 min-w-40 rounded-lg border border-border bg-popover/95 px-3 py-2 text-ui-meta text-popover-foreground shadow-(--ole-shadow-tooltip) backdrop-blur-xs"
          style={{
            left:
              padLeft + activeIndex * slotW + slotW / 2 > width * 0.62
                ? Math.max(8, padLeft + activeIndex * slotW - 156)
                : Math.min(width - 168, padLeft + (activeIndex + 1) * slotW + 6),
          }}
        >
          <p className="mb-1 font-semibold text-foreground">{categories[activeIndex]}</p>
          <ul className="grid gap-1 tabular-nums">
            <li className="flex items-center justify-between gap-4">
              <span className="inline-flex items-center gap-1.5 text-muted-foreground">
                <span className="size-2 rounded-xs" style={{ backgroundColor: barColor }} />
                {barLabel}
              </span>
              <NumericText className="font-semibold" unit={barUnit}>{barValues[activeIndex]}</NumericText>
            </li>
            <li className="flex items-center justify-between gap-4">
              <span className="inline-flex items-center gap-1.5 text-muted-foreground">
                <span className="size-2 rounded-full" style={{ backgroundColor: lineColor }} />
                {lineLabel}
              </span>
              <NumericText className="font-semibold" unit={lineUnit}>{lineValues[activeIndex]}</NumericText>
            </li>
          </ul>
        </div>
      )}
    </div>
  );
}
