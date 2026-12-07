"use client";

import { useEffect, useId, useMemo, useRef, useState } from "react";
import { cn } from "../cn.js";
import { buildAreaPath, buildLinearPath, buildMonotonePath, niceTicks, seriesColor, type ChartPoint } from "./chart-tokens.js";

export interface AreaLineSeries {
  id: string;
  label: string;
  values: readonly number[];
  color?: string;
  area?: boolean;
  dashed?: boolean;
}

export interface ChartReferenceLine {
  value: number;
  label: string;
  color?: string;
}

export interface PrismAreaLineChartProps {
  categories: readonly string[];
  series: readonly AreaLineSeries[];
  hiddenSeriesIds?: ReadonlySet<string>;
  referenceLine?: ChartReferenceLine;
  unit?: string;
  height?: number;
  smooth?: boolean;
  yDomain?: readonly [number, number];
  valueFormatter?: (value: number) => string;
  ariaLabel?: string;
  className?: string;
}

export function PrismAreaLineChart({
  categories,
  series,
  hiddenSeriesIds,
  referenceLine,
  unit = "",
  height = 248,
  smooth = true,
  yDomain,
  valueFormatter = (value) => (Number.isInteger(value) ? String(value) : value.toFixed(1)),
  ariaLabel = "趋势折线图",
  className,
}: PrismAreaLineChartProps) {
  const uid = useId().replace(/:/g, "");
  const containerRef = useRef<HTMLDivElement>(null);
  const [width, setWidth] = useState(640);
  const [activeIndex, setActiveIndex] = useState<number | null>(null);

  useEffect(() => {
    const node = containerRef.current;
    if (!node) return;
    const measure = () => {
      const next = Math.max(260, Math.round(node.getBoundingClientRect().width));
      setWidth((prev) => (prev === next ? prev : next));
    };
    measure();
    const observer = new ResizeObserver(measure);
    observer.observe(node);
    return () => observer.disconnect();
  }, []);

  const visibleSeries = useMemo(
    () =>
      series
        .map((item, index) => ({ ...item, resolvedColor: seriesColor(index, item.color) }))
        .filter((item) => !hiddenSeriesIds?.has(item.id)),
    [series, hiddenSeriesIds],
  );

  const { ticks, domainMin, domainMax } = useMemo(() => {
    if (yDomain) {
      return niceTicks(yDomain[0], yDomain[1], 4);
    }
    const allValues = visibleSeries.flatMap((s) => s.values);
    if (referenceLine) allValues.push(referenceLine.value);
    if (allValues.length === 0) return niceTicks(0, 100, 4);
    const minVal = Math.min(...allValues);
    const maxVal = Math.max(...allValues);
    const pad = (maxVal - minVal) * 0.12 || 5;
    return niceTicks(Math.max(0, minVal - pad), maxVal + pad, 4);
  }, [visibleSeries, referenceLine, yDomain]);

  const padLeft = 44;
  const padRight = 18;
  const padTop = 18;
  const padBottom = 30;
  const plotW = Math.max(100, width - padLeft - padRight);
  const plotH = Math.max(80, height - padTop - padBottom);
  const span = domainMax - domainMin || 1;

  const xFor = (index: number) =>
    categories.length <= 1 ? padLeft + plotW / 2 : padLeft + (index / (categories.length - 1)) * plotW;
  const yFor = (value: number) => padTop + plotH - ((value - domainMin) / span) * plotH;

  const seriesGeometries = useMemo(
    () =>
      visibleSeries.map((item) => {
        const pts: ChartPoint[] = categories.map((_, idx) => ({
          x: xFor(idx),
          y: yFor(item.values[idx] ?? 0),
        }));
        const linePath = smooth ? buildMonotonePath(pts) : buildLinearPath(pts);
        const areaPath = item.area ? buildAreaPath(linePath, pts, padTop + plotH) : "";
        return { ...item, points: pts, linePath, areaPath };
      }),
    [visibleSeries, categories, plotW, plotH, domainMin, span, smooth],
  );

  const activeX = activeIndex !== null ? xFor(activeIndex) : null;
  const tooltipOnLeft = activeX !== null && activeX > padLeft + plotW * 0.62;

  function handlePointerMove(clientX: number) {
    const rect = containerRef.current?.getBoundingClientRect();
    if (!rect || categories.length === 0) return;
    const relX = clientX - rect.left - padLeft;
    const ratio = Math.min(1, Math.max(0, relX / plotW));
    const nearest = Math.round(ratio * Math.max(0, categories.length - 1));
    setActiveIndex(nearest);
  }

  return (
    <div
      ref={containerRef}
      data-slot="prism-area-line-chart"
      tabIndex={0}
      role="group"
      aria-label={ariaLabel}
      onMouseMove={(e) => handlePointerMove(e.clientX)}
      onMouseLeave={() => setActiveIndex(null)}
      onKeyDown={(e) => {
        if (categories.length === 0) return;
        if (e.key === "ArrowRight") {
          e.preventDefault();
          setActiveIndex((prev) => (prev === null ? 0 : Math.min(categories.length - 1, prev + 1)));
        } else if (e.key === "ArrowLeft") {
          e.preventDefault();
          setActiveIndex((prev) => (prev === null ? categories.length - 1 : Math.max(0, prev - 1)));
        } else if (e.key === "Escape") {
          setActiveIndex(null);
        }
      }}
      className={cn(
        "relative w-full min-w-0 select-none rounded-md focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ring",
        className,
      )}
      style={{ height }}
    >
      <svg width={width} height={height} viewBox={`0 0 ${width} ${height}`} className="block overflow-visible">
        <defs>
          {seriesGeometries.map((item) => (
            <linearGradient key={item.id} id={`${uid}-${item.id}`} x1="0" y1="0" x2="0" y2="1">
              <stop offset="0%" stopColor={item.resolvedColor} stopOpacity={0.18} />
              <stop offset="100%" stopColor={item.resolvedColor} stopOpacity={0} />
            </linearGradient>
          ))}
        </defs>

        {ticks.map((tick) => {
          const y = yFor(tick);
          return (
            <g key={tick}>
              <line
                x1={padLeft}
                y1={y}
                x2={width - padRight}
                y2={y}
                stroke="var(--ole-border-subtle)"
                strokeDasharray={tick === domainMin ? undefined : "3 3"}
              />
              <text
                x={padLeft - 8}
                y={y + 3.5}
                textAnchor="end"
                fill="var(--ole-text-muted)"
                className="text-[11px] tabular-nums"
              >
                {valueFormatter(tick)}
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
              stroke={referenceLine.color ?? "var(--ole-accent-lime-ui)"}
              strokeWidth={1.25}
              strokeDasharray="5 4"
            />
            <text
              x={width - padRight}
              y={yFor(referenceLine.value) - 6}
              textAnchor="end"
              fill={referenceLine.color ?? "var(--ole-text-secondary)"}
              className="text-[11px] font-medium tabular-nums"
            >
              {referenceLine.label}
            </text>
          </g>
        )}

        {seriesGeometries.map((item) => (
          <g key={item.id}>
            {item.areaPath && <path d={item.areaPath} fill={`url(#${uid}-${item.id})`} />}
            <path
              d={item.linePath}
              fill="none"
              stroke={item.resolvedColor}
              strokeWidth={item.dashed ? 1.75 : 2.2}
              strokeDasharray={item.dashed ? "5 4" : undefined}
              strokeLinecap="round"
              strokeLinejoin="round"
            />
          </g>
        ))}

        {activeX !== null && (
          <line
            x1={activeX}
            y1={padTop}
            x2={activeX}
            y2={padTop + plotH}
            stroke="var(--ole-border-control)"
            strokeWidth={1}
            strokeDasharray="3 3"
          />
        )}

        {seriesGeometries.map((item) =>
          item.points.map((pt, idx) => {
            const isActive = activeIndex === idx;
            return (
              <circle
                key={`${item.id}-${idx}`}
                cx={pt.x}
                cy={pt.y}
                r={isActive ? 4.8 : 2.6}
                fill={isActive ? item.resolvedColor : "var(--ole-surface-layer-1)"}
                stroke={item.resolvedColor}
                strokeWidth={isActive ? 2 : 1.75}
                className="transition-[r] duration-150"
              />
            );
          }),
        )}

        {categories.map((cat, idx) => (
          <text
            key={cat}
            x={xFor(idx)}
            y={height - 8}
            textAnchor={idx === 0 ? "start" : idx === categories.length - 1 ? "end" : "middle"}
            fill={activeIndex === idx ? "var(--ole-text-primary)" : "var(--ole-text-muted)"}
            className={cn("text-[11px]", activeIndex === idx && "font-medium")}
          >
            {cat}
          </text>
        ))}
      </svg>

      {activeIndex !== null && activeX !== null && (
        <div
          role="status"
          aria-live="polite"
          className="pointer-events-none absolute top-3 z-10 min-w-36 rounded-lg border border-border bg-popover/95 px-3 py-2 text-ui-meta text-popover-foreground shadow-(--ole-shadow-tooltip) backdrop-blur-xs"
          style={{
            left: tooltipOnLeft ? Math.max(8, activeX - 156) : Math.min(width - 156, activeX + 12),
          }}
        >
          <p className="mb-1.5 font-semibold text-foreground">{categories[activeIndex]}</p>
          <ul className="grid gap-1 tabular-nums">
            {seriesGeometries.map((item) => (
              <li key={item.id} className="flex items-center justify-between gap-4">
                <span className="inline-flex items-center gap-1.5 text-muted-foreground">
                  <span className="size-2 rounded-full" style={{ backgroundColor: item.resolvedColor }} />
                  {item.label}
                </span>
                <strong className="font-semibold text-foreground">
                  {valueFormatter(item.values[activeIndex] ?? 0)}
                  {unit}
                </strong>
              </li>
            ))}
          </ul>
        </div>
      )}
    </div>
  );
}
