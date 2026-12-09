"use client";

import { useEffect, useId, useMemo, useRef, useState } from "react";
import { cn } from "../cn.js";
import { NumericText } from "../typography.js";
import { chartNumericStyle, chartDivergingColors, chartSequentialColors, niceTicks, seriesColor } from "./chart-tokens.js";

export type BarChartMode = "grouped" | "stacked" | "diverging";

export interface BarSeries<Value extends number | null = number> {
  id: string;
  label: string;
  values: readonly Value[];
  color?: string;
  hatched?: boolean;
}

/** Position is a normalized category-axis coordinate, not a value on the vertical axis. */
export interface BarCategoryReference {
  id: string;
  label: string;
  position: number;
  color?: string;
}

export interface BarCategoryRange { from: number; to: number }

/** Map an axis value into equal category bands, rejecting gaps and invalid ranges. */
export function barCategoryPosition(value: number, ranges: readonly BarCategoryRange[]): number | null {
  if (!Number.isFinite(value) || !ranges.length || !ranges.every((r, i) => Number.isFinite(r.from) && Number.isFinite(r.to) && r.from < r.to && (i === 0 || r.from >= ranges[i - 1]!.to))) return null;
  const index = ranges.findIndex((r, i) => value >= r.from && (value < r.to || i === ranges.length - 1 && value === r.to));
  if (index < 0) return null;
  const range = ranges[index]!;
  return (index + (value - range.from) / (range.to - range.from)) / ranges.length;
}

export interface PrismBarChartProps<Value extends number | null = number> {
  categories: readonly string[];
  series: readonly BarSeries<Value>[];
  mode?: BarChartMode;
  sequential?: boolean;
  hiddenSeriesIds?: ReadonlySet<string>;
  unit?: string;
  height?: number;
  valueFormatter?: (value: number) => string;
  valueLabelFormatter?: (value: number) => string;
  yDomain?: readonly [number, number];
  categoryReferences?: readonly BarCategoryReference[];
  ariaLabel?: string;
  className?: string;
}

export function PrismBarChart<Value extends number | null = number>({
  categories,
  series,
  mode = "grouped",
  sequential = false,
  hiddenSeriesIds,
  unit = "",
  height = 248,
  valueFormatter = (value) => (Number.isInteger(value) ? String(value) : value.toFixed(1)),
  valueLabelFormatter,
  yDomain,
  categoryReferences = [],
  ariaLabel = "柱状分布图",
  className,
}: PrismBarChartProps<Value>) {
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
    if (yDomain && yDomain.every(Number.isFinite) && yDomain[0] < yDomain[1]) {
      const ticks = niceTicks(yDomain[0], yDomain[1], 4).ticks.filter((tick) => tick >= yDomain[0] && tick <= yDomain[1]);
      return { ticks, domainMin: yDomain[0], domainMax: yDomain[1] };
    }
    if (visibleSeries.length === 0 || categories.length === 0) return niceTicks(0, 100, 4);
    if (mode === "stacked") {
      const totals = categories.map((_, idx) =>
        visibleSeries.reduce((sum, s) => { const v = s.values[idx]; return sum + (typeof v === "number" && Number.isFinite(v) ? Math.max(0, v) : 0); }, 0),
      );
      return niceTicks(0, Math.max(...totals, 10), 4);
    }
    const readings: readonly (number | null)[] = visibleSeries.flatMap((s) => s.values);
    const vals = readings.filter((v): v is number => typeof v === "number" && Number.isFinite(v));
    if (mode === "diverging") {
      const bound = Math.max(...vals.map((v) => Math.abs(v)), 5);
      return niceTicks(-bound, bound, 4);
    }
    return niceTicks(0, Math.max(...vals, 10), 4);
  }, [visibleSeries, categories, mode, yDomain]);

  const padLeft = 44;
  const padRight = 16;
  const padTop = 20;
  const padBottom = 32;
  const plotW = Math.max(100, width - padLeft - padRight);
  const plotH = Math.max(80, height - padTop - padBottom);
  const span = domainMax - domainMin || 1;
  const groupW = plotW / Math.max(1, categories.length);
  // Reserve enough room for the widest label; all categories remain available through the readout.
  const widestLabel = Math.max(0, ...categories.map((label) => Array.from(label).reduce((size, char) => size + (char.charCodeAt(0) > 255 ? 12 : 8), 0)));
  const labelStep = Math.max(1, Math.ceil((widestLabel + 8) / groupW));
  const yFor = (value: number) => padTop + plotH - ((value - domainMin) / span) * plotH;
  const zeroY = yFor(0);

  const sequentialColorFor = (value: number) => {
    const ratio = Math.min(1, Math.max(0, (value - domainMin) / span));
    const idx = Math.min(chartSequentialColors.length - 1, Math.floor(ratio * chartSequentialColors.length));
    return chartSequentialColors[idx]!;
  };

  const references = categoryReferences.filter(({ position }) => Number.isFinite(position) && position >= 0 && position <= 1);

  return (
    <div className="min-w-0">
      {references.length > 0 && <ul aria-label="目标线" className="mb-2 flex flex-wrap gap-x-4 gap-y-1 text-ui-meta text-muted-foreground">
        {references.map((line) => <li key={line.id} className="inline-flex items-center gap-1.5">
          <span aria-hidden="true" className="w-4 border-t border-dashed" style={{ borderColor: line.color ?? "var(--ole-text-secondary)" }} />{line.label}
        </li>)}
      </ul>}
    <div
      ref={containerRef}
      data-slot="prism-bar-chart"
      data-bar-mode={mode}
      role="group"
      tabIndex={0}
      aria-label={ariaLabel}
      onFocus={() => setActiveIndex((index) => index ?? (categories.length ? 0 : null))}
      onBlur={() => setActiveIndex(null)}
      onKeyDown={(event) => {
        if (!categories.length) return;
        if (event.key === "ArrowRight") { event.preventDefault(); setActiveIndex((index) => Math.min(categories.length - 1, (index ?? -1) + 1)); }
        else if (event.key === "ArrowLeft") { event.preventDefault(); setActiveIndex((index) => Math.max(0, (index ?? categories.length) - 1)); }
        else if (event.key === "Home") { event.preventDefault(); setActiveIndex(0); }
        else if (event.key === "End") { event.preventDefault(); setActiveIndex(categories.length - 1); }
        else if (event.key === "Escape") setActiveIndex(null);
      }}
      onMouseLeave={() => setActiveIndex(null)}
      className={cn("relative w-full min-w-0 select-none rounded-md focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ring", className)}
      style={{ height }}
    >
      <svg style={chartNumericStyle} width={width} height={height} viewBox={`0 0 ${width} ${height}`} className="block overflow-visible">
        <defs>
          {visibleSeries.map((item) =>
            item.hatched ? (
              <pattern
                key={item.id}
                id={`${uid}-hatch-${item.id}`}
                width="6"
                height="6"
                patternTransform="rotate(45 0 0)"
                patternUnits="userSpaceOnUse"
              >
                <rect width="6" height="6" fill={item.resolvedColor} fillOpacity={0.22} />
                <line x1="0" y1="0" x2="0" y2="6" stroke={item.resolvedColor} strokeWidth="2.5" />
              </pattern>
            ) : null,
          )}
        </defs>

        {ticks.map((tick) => {
          const y = yFor(tick);
          const isZero = tick === 0;
          return (
            <g key={tick}>
              <line
                x1={padLeft}
                y1={y}
                x2={width - padRight}
                y2={y}
                stroke={isZero ? "var(--ole-border-control)" : "var(--ole-border-subtle)"}
                strokeWidth={isZero ? 1.1 : 1}
                strokeDasharray={isZero ? undefined : "3 3"}
              />
              <text
                x={padLeft - 8}
                y={y + 3.5}
                textAnchor="end"
                fill="var(--ole-text-muted)"
                className="text-[11px] tabular-nums"
              >
                {mode === "diverging" && tick > 0 ? `+${valueFormatter(tick)}` : valueFormatter(tick)}
              </text>
            </g>
          );
        })}

        {categories.map((cat, catIdx) => {
          const groupX = padLeft + catIdx * groupW;
          const isActive = activeIndex === catIdx;
          const innerPad = Math.min(14, groupW * 0.16);
          const usableW = Math.max(8, groupW - innerPad * 2);

          return (
            <g
              key={cat}
              onMouseEnter={() => setActiveIndex(catIdx)}
              className="cursor-default"
            >
              <rect
                x={groupX + 2}
                y={padTop}
                width={Math.max(4, groupW - 4)}
                height={plotH}
                rx={6}
                fill="var(--ole-surface-hover)"
                fillOpacity={isActive ? 0.55 : 0}
              />

              {mode === "stacked" ? (
                (() => {
                  let acc = 0;
                  const barW = Math.min(44, usableW);
                  const barX = groupX + (groupW - barW) / 2;
                  return visibleSeries.map((s) => {
                    const raw = s.values[catIdx];
                    if (typeof raw !== "number" || !Number.isFinite(raw)) return null;
                    const val = Math.max(0, raw);
                    const yBottom = yFor(acc);
                    acc += val;
                    const yTop = yFor(acc);
                    const segH = Math.max(0, yBottom - yTop - 1);
                    return (
                      <rect
                        key={s.id}
                        x={barX}
                        y={yTop}
                        width={barW}
                        height={segH}
                        rx={2}
                        fill={s.hatched ? `url(#${uid}-hatch-${s.id})` : s.resolvedColor}
                        fillOpacity={activeIndex === null || isActive ? 0.92 : 0.45}
                      />
                    );
                  });
                })()
              ) : mode === "diverging" ? (
                (() => {
                  const s = visibleSeries[0];
                  if (!s) return null;
                  const val = s.values[catIdx];
                  if (typeof val !== "number" || !Number.isFinite(val)) return null;
                  const barW = Math.min(42, usableW);
                  const barX = groupX + (groupW - barW) / 2;
                  const yVal = yFor(val);
                  const y = Math.min(zeroY, yVal);
                  const h = Math.max(2, Math.abs(zeroY - yVal));
                  const fill =
                    val > 0
                      ? chartDivergingColors.positive
                      : val < 0
                        ? chartDivergingColors.negative
                        : chartDivergingColors.neutral;
                  return (
                    <g>
                      <rect
                        data-bar-category={catIdx}
                        data-bar-series={s.id}
                        x={barX}
                        y={y}
                        width={barW}
                        height={h}
                        rx={4}
                        fill={fill}
                        fillOpacity={activeIndex === null || isActive ? 0.92 : 0.42}
                      />
                      <text
                        x={barX + barW / 2}
                        y={val >= 0 ? y - 6 : y + h + 12}
                        textAnchor="middle"
                        fill="var(--ole-text-secondary)"
                        className="text-[11px] font-medium tabular-nums"
                      >
                        {val > 0 ? `+${valueFormatter(val)}` : valueFormatter(val)}
                        {unit}
                      </text>
                    </g>
                  );
                })()
              ) : (
                visibleSeries.map((s, sIdx) => {
                  const val = s.values[catIdx];
                  if (typeof val !== "number" || !Number.isFinite(val)) return null;
                  const gap = visibleSeries.length > 1 ? 4 : 0;
                  const barW = Math.min(44, (usableW - gap * (visibleSeries.length - 1)) / Math.max(1, visibleSeries.length));
                  const totalGroupBarsW = barW * visibleSeries.length + gap * (visibleSeries.length - 1);
                  const barX = groupX + (groupW - totalGroupBarsW) / 2 + sIdx * (barW + gap);
                  const y = yFor(val);
                  const h = Math.max(2, zeroY - y);
                  const fill =
                    sequential && visibleSeries.length === 1
                      ? sequentialColorFor(val)
                      : s.hatched
                        ? `url(#${uid}-hatch-${s.id})`
                        : s.resolvedColor;
                  return (
                    <g key={s.id}>
                      <rect
                        data-bar-category={catIdx}
                        data-bar-series={s.id}
                        x={barX}
                        y={y}
                        width={barW}
                        height={h}
                        rx={4}
                        fill={fill}
                        fillOpacity={activeIndex === null || isActive ? 0.92 : 0.42}
                      />
                      {visibleSeries.length === 1 && (
                        <text
                          x={barX + barW / 2}
                          y={y - 6}
                          textAnchor="middle"
                          fill={isActive ? "var(--ole-text-primary)" : "var(--ole-text-muted)"}
                          className="text-[11px] font-medium tabular-nums"
                        >
                          {valueLabelFormatter ? valueLabelFormatter(val) : valueFormatter(val)}
                        </text>
                      )}
                    </g>
                  );
                })
              )}

              {catIdx % labelStep === 0 && <text
                data-bar-category-label={catIdx}
                x={groupX + groupW / 2}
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
        {references.map((line) => <line key={line.id} data-bar-reference={line.id}
          x1={padLeft + line.position * plotW} x2={padLeft + line.position * plotW} y1={padTop} y2={padTop + plotH}
          stroke={line.color ?? "var(--ole-text-secondary)"} strokeWidth={1.5} strokeDasharray="5 4" pointerEvents="none">
          <title>{line.label}</title>
        </line>)}
      </svg>

      {activeIndex !== null && (
        <div
          role="status"
          aria-live="polite"
          className="pointer-events-none absolute top-2 z-10 min-w-36 rounded-lg border border-border bg-popover/95 px-3 py-2 text-ui-meta text-popover-foreground shadow-(--ole-shadow-tooltip) backdrop-blur-xs"
          style={{
            left:
              padLeft + activeIndex * groupW + groupW / 2 > width * 0.62
                ? Math.max(8, padLeft + activeIndex * groupW - 148)
                : Math.min(width - 156, padLeft + (activeIndex + 1) * groupW + 6),
          }}
        >
          <p className="mb-1.5 font-semibold text-foreground">{categories[activeIndex]}</p>
          <ul className="grid gap-1 tabular-nums">
            {visibleSeries.map((s) => {
              const v = s.values[activeIndex];
              return (
                <li key={s.id} className="flex items-center justify-between gap-4">
                  <span className="inline-flex items-center gap-1.5 text-muted-foreground">
                    <span className="size-2 rounded-full" style={{ backgroundColor: s.resolvedColor }} />
                    {s.label}
                  </span>
                  {typeof v !== "number" || !Number.isFinite(v) ? <span>未提供</span> : <NumericText className="font-semibold" unit={unit}>
                    {mode === "diverging" && v > 0 ? `+${valueFormatter(v)}` : valueFormatter(v)}
                  </NumericText>}
                </li>
              );
            })}
          </ul>
        </div>
      )}
    </div>
    </div>
  );
}
