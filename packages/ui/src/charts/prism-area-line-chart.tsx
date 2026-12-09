"use client";

import { useEffect, useId, useRef, useState, type KeyboardEvent } from "react";
import { cn } from "../cn.js";
import { NumericText } from "../typography.js";
import { buildAreaPath, buildLinearPath, buildMonotonePath, chartNumericStyle, niceTicks, seriesColor, type ChartPoint } from "./chart-tokens.js";

export interface AreaLineCategory {
  id: string;
  label: string;
  /** Additional readout such as the underlying score or sample. */
  detail?: string;
  /** Marks a separate assessment and breaks the comparison path on both sides. */
  comparable?: boolean;
}

export interface AreaLineSeries<Reading extends number | null = number> {
  id: string;
  label: string;
  values: readonly Reading[];
  color?: string;
  area?: boolean;
  dashed?: boolean;
}

export interface ChartReferenceLine {
  value: number;
  label: string;
  color?: string;
}

export interface PrismAreaLineChartProps<
  Category extends string | AreaLineCategory = string,
  Reading extends number | null = number,
> {
  categories: readonly Category[];
  series: readonly AreaLineSeries<Reading>[];
  hiddenSeriesIds?: ReadonlySet<string>;
  referenceLine?: ChartReferenceLine;
  /** Controlled committed selection. Supply category objects for stable assessment IDs. */
  selectedCategoryId?: string | null;
  /** Receives null when the selected category is activated again or cleared with Escape. */
  onSelectCategory?: (categoryId: string | null) => void;
  unit?: string;
  height?: number;
  smooth?: boolean;
  yDomain?: readonly [number, number];
  valueFormatter?: (value: number) => string;
  ariaLabel?: string;
  className?: string;
  /** Compact 48px reading surface without axes. */
  variant?: "default" | "spark";
}

function isReading(value: unknown): value is number {
  return typeof value === "number" && Number.isFinite(value);
}

function comparisonSegments(points: readonly (ChartPoint | null)[], categories: readonly AreaLineCategory[]) {
  const segments: ChartPoint[][] = [];
  let segment: ChartPoint[] = [];
  for (const [index, point] of points.entries()) {
    if (point && categories[index]?.comparable !== false) {
      segment.push(point);
    } else {
      if (segment.length > 1) segments.push(segment);
      segment = [];
    }
  }
  if (segment.length > 1) segments.push(segment);
  return segments;
}

export function PrismAreaLineChart<
  Category extends string | AreaLineCategory = string,
  Reading extends number | null = number,
>({
  categories,
  series,
  hiddenSeriesIds,
  referenceLine,
  selectedCategoryId,
  onSelectCategory,
  unit = "",
  height = 248,
  smooth = true,
  yDomain,
  valueFormatter = (value) => (Number.isInteger(value) ? String(value) : value.toFixed(1)),
  ariaLabel = "趋势折线图",
  className,
  variant = "default",
}: PrismAreaLineChartProps<Category, Reading>) {
  const uid = useId().replace(/:/g, "");
  const containerRef = useRef<HTMLDivElement>(null);
  const [containerWidth, setContainerWidth] = useState(640);
  const [hoveredId, setHoveredId] = useState<string | null>(null);
  const [focusedId, setFocusedId] = useState<string | null>(null);
  const [cursorId, setCursorId] = useState<string | null>(null);

  useEffect(() => {
    const node = containerRef.current;
    if (!node) return;
    const measure = () => setContainerWidth(Math.round(node.getBoundingClientRect().width));
    measure();
    if (typeof ResizeObserver === "undefined") return;
    const observer = new ResizeObserver(measure);
    observer.observe(node);
    return () => observer.disconnect();
  }, []);

  const categoryInput: readonly (string | AreaLineCategory)[] = categories;
  const items = categoryInput.map((item, index) =>
    typeof item === "string" ? { id: "legacy:" + index, label: item } : item);
  const visibleSeries = series
    .map((item, index) => ({ ...item, resolvedColor: seriesColor(index, item.color) }))
    .filter((item) => !hiddenSeriesIds?.has(item.id));
  const reference = referenceLine && isReading(referenceLine.value) ? referenceLine : undefined;
  const allValues = visibleSeries.flatMap((item) => {
    const readings: readonly (number | null)[] = item.values;
    return readings.slice(0, items.length).filter(isReading);
  });
  if (reference) allValues.push(reference.value);
  const minVal = allValues.length ? Math.min(...allValues) : 0;
  const maxVal = allValues.length ? Math.max(...allValues) : 100;
  const pad = (maxVal - minVal) * 0.12 || 5;
  const { ticks, domainMin, domainMax } = yDomain
    ? niceTicks(yDomain[0], yDomain[1], 4)
    : niceTicks(minVal < 0 ? minVal - pad : Math.max(0, minVal - pad), maxVal + pad, 4);

  const compact = variant === "spark";
  const effectiveHeight = compact && height === 248 ? 48 : height;
  const padLeft = compact ? 6 : 44;
  const padRight = compact ? 6 : 24;
  const padTop = compact ? 5 : 22;
  const plotH = compact ? Math.max(1, effectiveHeight - 10) : Math.max(80, effectiveHeight - padTop - 30);
  const width = compact ? Math.max(48, containerWidth) : Math.max(260, containerWidth, padLeft + padRight + 28 * Math.max(0, items.length - 1));
  const plotW = width - padLeft - padRight;
  const span = domainMax - domainMin || 1;
  const xFor = (index: number) => padLeft + (items.length <= 1 ? 0.5 : index / (items.length - 1)) * plotW;
  const yFor = (value: number) => padTop + plotH - ((value - domainMin) / span) * plotH;
  const geometry = visibleSeries.map((item) => {
    const points = items.map((_, index) => {
      const value = item.values[index];
      return isReading(value) ? { x: xFor(index), y: yFor(value) } : null;
    });
    const segments = comparisonSegments(points, items);
    const paths = segments.map((segment) => {
      const line = smooth ? buildMonotonePath(segment) : buildLinearPath(segment);
      return { line, area: item.area ? buildAreaPath(line, segment, padTop + plotH) : "" };
    });
    return { ...item, points, paths };
  });

  const selectedIndex = items.findIndex((item) => item.id === selectedCategoryId);
  const hoveredIndex = items.findIndex((item) => item.id === hoveredId);
  const focusedIndex = items.findIndex((item) => item.id === focusedId);
  const previewIndex = hoveredIndex >= 0 ? hoveredIndex : focusedIndex;
  const tooltipIndex = previewIndex >= 0 ? previewIndex : selectedIndex;
  const tooltipCategory = items[tooltipIndex];
  const tooltipReadings = geometry.flatMap((item) => {
    const value = item.values[tooltipIndex];
    return isReading(value) ? [{ id: item.id, label: item.label, color: item.resolvedColor, value }] : [];
  });
  const cursorIndex = items.findIndex((item) => item.id === cursorId);
  const tabIndex = cursorIndex >= 0 ? cursorIndex : Math.max(selectedIndex, 0);
  const labelStep = Math.max(1, Math.ceil(86 * Math.max(0, items.length - 1) / plotW));
  const viewportWidth = typeof window === "undefined" ? 1024 : window.innerWidth;
  const tooltipWidth = compact ? Math.min(176, Math.max(144, width), Math.max(1, viewportWidth - 16)) : 176;
  const chartLeft = containerRef.current?.getBoundingClientRect().left ?? 0;
  const desiredLeft = xFor(tooltipIndex) > width * 0.62 ? xFor(tooltipIndex) - tooltipWidth - 8 : xFor(tooltipIndex) + 12;
  const tooltipLeft = compact ? Math.max(8 - chartLeft, Math.min(viewportWidth - 8 - chartLeft - tooltipWidth, desiredLeft))
    : Math.max(0, Math.min(width - tooltipWidth, desiredLeft));

  function activate(id: string) {
    if (onSelectCategory) onSelectCategory(id === selectedCategoryId ? null : id);
  }

  function handleKey(event: KeyboardEvent<HTMLButtonElement>, index: number) {
    if (event.key === "Escape") {
      if (selectedIndex >= 0 && onSelectCategory) {
        event.preventDefault();
        event.stopPropagation();
        onSelectCategory(null);
      }
      setHoveredId(null);
      setFocusedId(null);
      return;
    }
    let next = index;
    switch (event.key) {
      case "ArrowRight": next = Math.min(items.length - 1, index + 1); break;
      case "ArrowLeft": next = Math.max(0, index - 1); break;
      case "Home": next = 0; break;
      case "End": next = items.length - 1; break;
      default: return;
    }
    event.preventDefault();
    setHoveredId(null);
    event.currentTarget.parentElement?.querySelectorAll<HTMLButtonElement>("button")[next]?.focus();
  }

  return (
    <div ref={containerRef} data-slot="prism-area-line-chart" className={cn("min-w-0 rounded-md", compact ? "overflow-visible" : "overflow-x-auto", className)}>
      <div
        role="group"
        aria-label={ariaLabel}
        data-chart-selected-id={items[selectedIndex]?.id}
        className="relative select-none"
        style={{ width, height: effectiveHeight }}
      >
        <svg width={width} height={effectiveHeight} viewBox={"0 0 " + width + " " + effectiveHeight} aria-hidden="true" className="block" style={chartNumericStyle}>
          <defs>
            <clipPath id={uid + "-plot"}>
              <rect x={padLeft - 7} y={padTop - 7} width={plotW + 14} height={plotH + 14} />
            </clipPath>
            {geometry.map((item, index) => item.area && (
              <linearGradient key={item.id} id={uid + "-area-" + index} x1="0" y1="0" x2="0" y2="1">
                <stop offset="0%" stopColor={item.resolvedColor} stopOpacity={0.18} />
                <stop offset="100%" stopColor={item.resolvedColor} stopOpacity={0} />
              </linearGradient>
            ))}
          </defs>
          {!compact && ticks.map((tick) => (
            <g key={tick}>
              <line x1={padLeft} y1={yFor(tick)} x2={width - padRight} y2={yFor(tick)}
                stroke="var(--ole-border-subtle)" strokeDasharray={tick === domainMin ? undefined : "3 3"} />
              <text x={padLeft - 8} y={yFor(tick) + 3.5} textAnchor="end" fill="var(--ole-text-muted)" className="text-[11px]">
                {valueFormatter(tick)}
              </text>
            </g>
          ))}
          <g clipPath={"url(#" + uid + "-plot)"}>
            {reference && (
              <g>
                <line x1={padLeft} y1={yFor(reference.value)} x2={width - padRight} y2={yFor(reference.value)}
                  stroke={reference.color ?? "var(--ole-accent-lime-ui)"} strokeWidth={1.25} strokeDasharray="5 4" />
                {!compact && <text x={width - padRight} y={yFor(reference.value) - 6} textAnchor="end"
                  fill={reference.color ?? "var(--ole-text-secondary)"} className="text-[11px] font-medium">{reference.label}</text>}
              </g>
            )}
            {geometry.map((item, index) => (
              <g key={item.id}>
                {item.paths.map((path) => path.area && (
                  <path key={path.area} d={path.area} fill={"url(#" + uid + "-area-" + index + ")"} />
                ))}
                {item.paths.length > 0 && (
                  <path data-chart-series-line={item.id} d={item.paths.map((path) => path.line).join(" ")} fill="none" stroke={item.resolvedColor}
                    strokeWidth={item.dashed ? 1.75 : 2.2} strokeDasharray={item.dashed ? "5 4" : undefined}
                    strokeLinecap="round" strokeLinejoin="round" />
                )}
              </g>
            ))}
            {selectedIndex >= 0 && (
              <line x1={xFor(selectedIndex)} x2={xFor(selectedIndex)} y1={padTop} y2={padTop + plotH}
                stroke="var(--ole-accent-blue-ui)" strokeWidth={1.5} />
            )}
            {previewIndex >= 0 && previewIndex !== selectedIndex && (
              <line x1={xFor(previewIndex)} x2={xFor(previewIndex)} y1={padTop} y2={padTop + plotH}
                stroke="var(--ole-border-control)" strokeDasharray="3 3" />
            )}
            {geometry.flatMap((item) => item.points.map((point, index) => {
              if (!point) return null;
              const category = items[index]!;
              const active = index === selectedIndex || index === previewIndex;
              return category.comparable === false ? (
                <path key={item.id + "." + category.id} data-chart-special-point={category.id}
                  d={"M " + point.x + " " + (point.y - 5) + " l 5 5 -5 5 -5 -5 Z"}
                  fill={active ? item.resolvedColor : "var(--ole-surface-layer-1)"} stroke={item.resolvedColor} strokeWidth={1.75} />
              ) : (
                <circle key={item.id + "." + category.id} data-chart-reading={category.id} cx={point.x} cy={point.y}
                  r={active ? 4.8 : 2.6} fill={active ? item.resolvedColor : "var(--ole-surface-layer-1)"}
                  stroke={item.resolvedColor} strokeWidth={1.75} />
              );
            }))}
          </g>
          {!compact && items.map((item, index) => {
            const last = items.length - 1;
            if (index !== last && (index % labelStep !== 0 || (index > 0 && last - index < labelStep))) return null;
            return (
              <text key={item.id} x={xFor(index)} y={height - 8}
                textAnchor={index === 0 && last > 0 ? "start" : index === last && last > 0 ? "end" : "middle"}
                fill={index === selectedIndex ? "var(--ole-text-primary)" : "var(--ole-text-muted)"} className="text-[11px]">
                {item.comparable === false ? item.label + " ◇" : item.label}
              </text>
            );
          })}
        </svg>
        {compact && items.length ? <div role="slider" tabIndex={0} aria-label={ariaLabel + "读数"}
          aria-valuemin={1} aria-valuemax={items.length} aria-valuenow={Math.max(0, cursorIndex) + 1}
          aria-valuetext={(() => { const index = Math.max(0, cursorIndex); const item = items[index]!;
            const values = geometry.flatMap((entry) => { const value = entry.values[index]; return isReading(value) ? [entry.label + " " + valueFormatter(value) + unit] : []; });
            return [item.label, values.length ? values.join("，") : "暂无读数", item.detail].filter(Boolean).join("，"); })()}
          className="absolute inset-0 rounded-xs focus-visible:outline-2 focus-visible:-outline-offset-2 focus-visible:outline-ring"
          onFocus={() => { const item = items[Math.max(0, cursorIndex)]!; setCursorId(item.id); setFocusedId(item.id); }}
          onBlur={() => setFocusedId(null)}
          onPointerLeave={() => setHoveredId(null)}
          onPointerDown={(event) => { const rect = event.currentTarget.getBoundingClientRect();
            const index = Math.max(0, Math.min(items.length - 1, Math.round((event.clientX - rect.left - padLeft) / plotW * (items.length - 1))));
            const item = items[index]!; setCursorId(item.id); setFocusedId(item.id); activate(item.id); }}
          onPointerMove={(event) => { if (event.pointerType !== "mouse") return; const rect = event.currentTarget.getBoundingClientRect();
            const index = Math.max(0, Math.min(items.length - 1, Math.round((event.clientX - rect.left - padLeft) / plotW * (items.length - 1)))); setHoveredId(items[index]!.id); }}
          onKeyDown={(event) => { let index = Math.max(0, cursorIndex); if (event.key === "ArrowRight") index = Math.min(items.length - 1, index + 1);
            else if (event.key === "ArrowLeft") index = Math.max(0, index - 1); else if (event.key === "Home") index = 0;
            else if (event.key === "End") index = items.length - 1; else if (event.key === "Enter" || event.key === " ") { if (!onSelectCategory) return; event.preventDefault(); activate(items[index]!.id); return; } else return; event.preventDefault(); setCursorId(items[index]!.id); setFocusedId(items[index]!.id); }} />
          : !compact ? (
        <div
          className="absolute inset-x-0"
          style={{ top: padTop, height: plotH }}
          onPointerLeave={() => setHoveredId(null)}
          onBlur={(event) => {
            if (!event.currentTarget.contains(event.relatedTarget)) setFocusedId(null);
          }}
        >
          {items.map((item, index) => {
            const left = index === 0 ? 0 : (xFor(index - 1) + xFor(index)) / 2;
            const right = index === items.length - 1 ? width : (xFor(index) + xFor(index + 1)) / 2;
            const readings = geometry.flatMap((entry) => {
              const value = entry.values[index];
              return isReading(value) ? [entry.label + " " + valueFormatter(value) + unit] : [];
            });
            const accessibilityLabel = [
              item.label,
              item.comparable === false ? "专题测次，不可比" : "",
              readings.length ? readings.join("，") : "暂无读数",
            ].filter(Boolean).join("，");
            return (
              <button
                key={item.id}
                type="button"
                data-chart-category-id={item.id}
                aria-label={accessibilityLabel}
                aria-pressed={onSelectCategory ? index === selectedIndex : undefined}
                tabIndex={index === tabIndex ? 0 : -1}
                onFocus={() => { setCursorId(item.id); setFocusedId(item.id); }}
                onPointerEnter={(event) => {
                  if (event.pointerType === "mouse") setHoveredId(item.id);
                }}
                onKeyDown={(event) => handleKey(event, index)}
                onClick={() => activate(item.id)}
                className="absolute inset-y-0 z-10 cursor-crosshair rounded-xs bg-transparent focus-visible:outline-2 focus-visible:-outline-offset-2 focus-visible:outline-ring"
                style={{ left, width: right - left }}
              />
            );
          })}
        </div>
        ) : null}
        {tooltipCategory && tooltipReadings.length > 0 && (
          <div aria-hidden="true" data-slot="chart-reading-tooltip"
            className="pointer-events-none absolute top-2 z-20 break-words rounded-lg border border-border bg-popover px-3 py-2 text-ui-meta text-popover-foreground shadow-(--ole-shadow-tooltip)"
            style={{ left: tooltipLeft, width: tooltipWidth }}>
            <p className="font-semibold">{tooltipCategory.label}</p>
            {tooltipCategory.detail && <p className="text-muted-foreground">{tooltipCategory.detail}</p>}
            {tooltipCategory.comparable === false && <p className="text-muted-foreground">专题测次 · 不可比</p>}
            <ul className="mt-1.5 grid gap-1">
              {tooltipReadings.map((entry) => (
                <li key={entry.id} className="flex justify-between gap-2">
                  <span className="inline-flex items-center gap-1.5 text-muted-foreground">
                    <span className="size-2 shrink-0 rounded-full" style={{ backgroundColor: entry.color }} />
                    {entry.label}
                  </span>
                  <NumericText unit={unit} className="font-semibold">{valueFormatter(entry.value)}</NumericText>
                </li>
              ))}
            </ul>
          </div>
        )}
      </div>
    </div>
  );
}
