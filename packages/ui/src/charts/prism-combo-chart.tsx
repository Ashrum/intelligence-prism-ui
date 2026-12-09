"use client";

import { useId, useLayoutEffect, useMemo, useRef, useState } from "react";
import { cn } from "../cn.js";
import { NumericText } from "../typography.js";
import { chartNumericStyle, buildLinearPath, buildMonotonePath, niceTicks, type ChartPoint } from "./chart-tokens.js";

export interface PrismComboChartProps {
  categories: readonly string[];
  barLabel: string;
  barValues: readonly (number | null)[];
  barUnit?: string;
  lineLabel: string;
  lineValues: readonly (number | null)[];
  lineUnit?: string;
  barColor?: string;
  lineColor?: string;
  /** Select which side represents the bars; the line uses the opposite side. */
  lineInterpolation?: "linear" | "monotone";
  barAxis?: "left" | "right";
  barDomain?: readonly [number, number];
  lineDomain?: readonly [number, number];
  selectedIndex?: number;
  onSelect?: (index: number) => void;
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
  lineInterpolation = "monotone",
  barAxis = "left",
  barDomain,
  lineDomain,
  selectedIndex,
  onSelect,
  height = 260,
  ariaLabel = "柱线双轴组合图",
  className,
}: PrismComboChartProps) {
  const clipId = useId().replace(/:/g, "");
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

  const scale = (values: readonly (number | null)[], domain: readonly [number, number] | undefined, fallback: readonly [number, number]) => {
    if (domain && domain.every(Number.isFinite) && domain[0] < domain[1]) {
      return { domainMin: domain[0], domainMax: domain[1], ticks: niceTicks(domain[0], domain[1], 4).ticks.filter(tick => tick >= domain[0] && tick <= domain[1]) };
    }
    const valid = values.filter((value): value is number => typeof value === "number" && Number.isFinite(value));
    return niceTicks(Math.min(fallback[0], ...valid), Math.max(fallback[1], ...valid), 4);
  };
  const barScale = useMemo(() => {
    const valid = barValues.filter((value): value is number => typeof value === "number" && Number.isFinite(value));
    return scale(barValues, barDomain, [0, Math.max(...valid, 10) * 1.15]);
  }, [barValues, barDomain]);
  const lineScale = useMemo(() => {
    const valid = lineValues.filter((value): value is number => typeof value === "number" && Number.isFinite(value));
    return scale([], lineDomain, [Math.max(0, Math.min(...valid, 50) - 10), Math.min(100, Math.max(...valid, 90) + 5)]);
  }, [lineValues, lineDomain]);
  const leftScale = barAxis === "left" ? barScale : lineScale;
  const rightScale = barAxis === "right" ? barScale : lineScale;
  const leftUnit = barAxis === "left" ? barUnit : lineUnit;
  const rightUnit = barAxis === "right" ? barUnit : lineUnit;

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

  const yBar = barAxis === "left" ? yLeft : yRight;
  const yLine = barAxis === "left" ? yRight : yLeft;
  const linePoints = categories.map((_, idx): ChartPoint | null => {
    const value = lineValues[idx];
    return typeof value === "number" && Number.isFinite(value) ? { x: padLeft + idx * slotW + slotW / 2, y: yLine(value) } : null;
  });
  // A missing observation breaks the line; it must never become zero or bridge a gap.
  const lineSegments: ChartPoint[][] = [];
  linePoints.forEach((point, index) => {
    if (!point) return;
    if (index === 0 || !linePoints[index - 1]) lineSegments.push([]);
    lineSegments[lineSegments.length - 1]!.push(point);
  });
  const maxLabelWidth = Math.max(0, ...categories.map(label => Array.from(label).reduce((sum, c) => sum + (c.charCodeAt(0) > 255 ? 12 : 8), 0)));
  const labelStep = Math.max(1, Math.ceil((maxLabelWidth + 8) / slotW));
  const readout = (value: number | null | undefined, unit: string) => typeof value === "number" && Number.isFinite(value)
    ? <NumericText className="font-semibold" unit={unit}>{value}</NumericText> : <span>缺测</span>;

  return (
    <div
      ref={containerRef}
      data-slot="prism-combo-chart"
      role="group"
      aria-label={ariaLabel}
      tabIndex={0}
      onFocus={() => setActiveIndex(index => index ?? (selectedIndex !== undefined && selectedIndex >= 0 && selectedIndex < categories.length ? selectedIndex : categories.length ? 0 : null))}
      onBlur={() => setActiveIndex(null)}
      onKeyDown={event => {
        if (!categories.length) return;
        if (event.key === "ArrowRight" || event.key === "ArrowLeft" || event.key === "Home" || event.key === "End") {
          event.preventDefault();
          setActiveIndex(index => event.key === "Home" ? 0 : event.key === "End" ? categories.length - 1 : Math.max(0, Math.min(categories.length - 1, (index ?? 0) + (event.key === "ArrowRight" ? 1 : -1))));
        } else if ((event.key === "Enter" || event.key === " ") && activeIndex !== null && onSelect) { event.preventDefault(); onSelect(activeIndex); }
        else if (event.key === "Escape") setActiveIndex(null);
      }}
      onMouseLeave={() => setActiveIndex(null)}
      className={cn("relative w-full min-w-0 select-none rounded-md focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ring", className)}
      style={{ height }}
    >
      <svg style={chartNumericStyle} width={width} height={height} viewBox={`0 0 ${width} ${height}`} className="block overflow-visible">
        <defs><clipPath id={clipId}><rect x={padLeft} y={padTop} width={plotW} height={plotH} /></clipPath></defs>
        {leftScale.ticks.map((tick) => {
          const y = yLeft(tick);
          return (
            <g key={`l-${tick}`}>
              <line x1={padLeft} y1={y} x2={width - padRight} y2={y} stroke="var(--ole-border-subtle)" strokeDasharray="3 3" />
              <text x={padLeft - 8} y={y + 3.5} textAnchor="end" fill="var(--ole-text-muted)" className="text-[11px] tabular-nums">
                {tick}{leftUnit}
              </text>
            </g>
          );
        })}

        {rightScale.ticks.map((tick) => {
          const y = yRight(tick);
          return (
            <text key={`r-${tick}`} x={width - padRight + 8} y={y + 3.5} textAnchor="start" fill="var(--ole-text-muted)" className="text-[11px] tabular-nums">
              {tick}{rightUnit}
            </text>
          );
        })}

        {categories.map((cat, idx) => {
          const cx = padLeft + idx * slotW + slotW / 2;
          const barW = Math.min(34, slotW * 0.48);
          const val = barValues[idx];
          const valid = typeof val === "number" && Number.isFinite(val);
          const y = valid ? yBar(val) : yBar(0);
          const zeroY = yBar(0);
          const h = valid ? Math.max(2, Math.abs(zeroY - y)) : 0;
          const isActive = activeIndex === idx;

          return (
            <g key={idx} onMouseEnter={() => setActiveIndex(idx)} onClick={() => onSelect?.(idx)} className={onSelect ? "cursor-pointer" : undefined}>
              <rect
                x={padLeft + idx * slotW + 2}
                y={padTop}
                width={Math.max(6, slotW - 4)}
                height={plotH}
                rx={6}
                fill="var(--ole-surface-hover)"
                fillOpacity={isActive ? 0.5 : selectedIndex === idx ? 0.14 : 0}
                data-combo-category={idx}
                data-combo-selected={selectedIndex === idx ? "true" : undefined}
              />
              {valid && <rect
                data-combo-bar={idx}
                clipPath={`url(#${clipId})`}
                x={cx - barW / 2}
                y={valid && val === 0 ? zeroY - h : Math.min(y, zeroY)}
                width={barW}
                height={h}
                rx={4}
                fill={barColor}
                fillOpacity={activeIndex === null || isActive ? 0.8 : 0.35}
                stroke={selectedIndex === idx ? "var(--ole-text-primary)" : undefined}
                strokeWidth={selectedIndex === idx ? 2 : undefined}
              />}
              {idx % labelStep === 0 && <text
                data-combo-label={idx}
                x={cx}
                y={height - 10}
                textAnchor="middle"
                fill={isActive ? "var(--ole-text-primary)" : "var(--ole-text-muted)"}
                className={cn("text-[11px]", isActive && "font-medium")}
              >
                {cat}
              </text>}
            </g>
          );
        })}

        {lineSegments.map((segment, index) => <path key={index} data-combo-line-segment="" clipPath={`url(#${clipId})`} d={lineInterpolation === "linear" ? buildLinearPath(segment) : buildMonotonePath(segment)} fill="none" stroke={lineColor} strokeWidth={2.3} strokeLinecap="round" strokeLinejoin="round" pointerEvents="none" />)}

        {linePoints.map((pt, idx) => {
          if (!pt) return null;
          const isActive = activeIndex === idx;
          return (
            <circle
              key={idx}
              data-combo-point={idx}
              clipPath={`url(#${clipId})`}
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
              {readout(barValues[activeIndex], barUnit)}
            </li>
            <li className="flex items-center justify-between gap-4">
              <span className="inline-flex items-center gap-1.5 text-muted-foreground">
                <span className="size-2 rounded-full" style={{ backgroundColor: lineColor }} />
                {lineLabel}
              </span>
              {readout(lineValues[activeIndex], lineUnit)}
            </li>
          </ul>
        </div>
      )}
    </div>
  );
}
