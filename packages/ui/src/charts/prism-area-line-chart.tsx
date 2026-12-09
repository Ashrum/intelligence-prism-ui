"use client";

import { useEffect, useId, useRef, useState, type KeyboardEvent } from "react";
import { cn } from "../cn.js";
import { NumericText } from "../typography.js";
import { buildAreaPath, buildLinearPath, buildMonotonePath, chartNumericStyle, niceTicks, seriesColor, type ChartPoint } from "./chart-tokens.js";

export interface AreaLineCategory {
  id: string;
  label: string;
  /** Marks a separate assessment rendered as an independent marker without breaking the comparable trend path. */
  comparable?: boolean;
}

export interface AreaLineSeries<Reading extends number | null = number> {
  id: string;
  label: string;
  values: readonly Reading[];
  color?: string;
  area?: boolean;
  /** Opacity at the top of the area gradient. The bottom is transparent. */
  areaOpacity?: number;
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
}

function isReading(value: unknown): value is number {
  return typeof value === "number" && Number.isFinite(value);
}

function comparisonSegments(points: readonly (ChartPoint | null)[], categories: readonly AreaLineCategory[]) {
  const segments: ChartPoint[][] = [];
  let segment: ChartPoint[] = [];
  for (const [index, point] of points.entries()) {
    if (categories[index]?.comparable === false) continue;
    if (point) {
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
}: PrismAreaLineChartProps<Category, Reading>) {
  const uid = useId().replace(/:/g, "");
  const containerRef = useRef<HTMLDivElement>(null);
  const [containerWidth, setContainerWidth] = useState(640);
  const [hoveredId, setHoveredId] = useState<string | null>(null);
  const [focusedId, setFocusedId] = useState<string | null>(null);
  const [cursorId, setCursorId] = useState<string | null>(null);

  const useCategoryControls = Boolean(onSelectCategory || selectedCategoryId !== undefined ||
    categories.some((category) => typeof category !== "string"));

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
  const automaticMin = useCategoryControls && minVal < 0 ? minVal - pad : Math.max(0, minVal - pad);
  const { ticks, domainMin, domainMax } = yDomain
    ? niceTicks(yDomain[0], yDomain[1], 4)
    : niceTicks(automaticMin, allValues.length || useCategoryControls ? maxVal + pad : 100, 4);

  const padLeft = 44;
  const padRight = useCategoryControls ? 24 : 18;
  const padTop = useCategoryControls ? 22 : 18;
  const plotH = Math.max(80, height - padTop - 30);
  const width = useCategoryControls
    ? Math.max(260, containerWidth, padLeft + padRight + 28 * Math.max(0, items.length - 1))
    : Math.max(260, containerWidth);
  const plotW = width - padLeft - padRight;
  const span = domainMax - domainMin || 1;
  const xFor = (index: number) => padLeft + (items.length <= 1 ? 0.5 : index / (items.length - 1)) * plotW;
  const yFor = (value: number) => padTop + plotH - ((value - domainMin) / span) * plotH;
  const geometry = visibleSeries.map((item) => {
    const points = items.map((_, index) => {
      const value = item.values[index] ?? (useCategoryControls ? null : 0);
      return isReading(value) ? { x: xFor(index), y: yFor(value) } : null;
    });
    const segments = useCategoryControls
      ? comparisonSegments(points, items)
      : [points.filter((point) => point !== null)];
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
    const value = item.values[tooltipIndex] ?? (useCategoryControls ? null : 0);
    return isReading(value) ? [{ id: item.id, label: item.label, color: item.resolvedColor, value }] : [];
  });
  const cursorIndex = items.findIndex((item) => item.id === cursorId);
  const tabIndex = cursorIndex >= 0 ? cursorIndex : Math.max(selectedIndex, 0);
  const labelStep = Math.max(1, Math.ceil(86 * Math.max(0, items.length - 1) / plotW));
  const tooltipWidth = useCategoryControls ? 200 : 156;
  const tooltipOnLeft = xFor(tooltipIndex) > (useCategoryControls ? width * 0.62 : padLeft + plotW * 0.62);
  const tooltipLeft = tooltipOnLeft
    ? Math.max(8, xFor(tooltipIndex) - tooltipWidth)
    : Math.min(width - tooltipWidth, xFor(tooltipIndex) + 12);

  function previewAt(clientX: number, chartLeft: number) {
    if (!items.length) return;
    const ratio = Math.min(1, Math.max(0, (clientX - chartLeft - padLeft) / plotW));
    setHoveredId(items[Math.round(ratio * (items.length - 1))]?.id ?? null);
  }

  function handleLegacyKey(event: KeyboardEvent<HTMLDivElement>) {
    if (!items.length) return;
    if (event.key === "Escape") {
      setHoveredId(null);
    } else if (event.key === "ArrowRight" || event.key === "ArrowLeft") {
      event.preventDefault();
      const next = event.key === "ArrowRight"
        ? Math.min(items.length - 1, hoveredIndex + 1)
        : hoveredIndex < 0 ? items.length - 1 : Math.max(0, hoveredIndex - 1);
      setHoveredId(items[next]?.id ?? null);
    }
  }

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
    <div
      ref={containerRef}
      data-slot="prism-area-line-chart"
      role={useCategoryControls ? undefined : "group"}
      aria-label={useCategoryControls ? undefined : ariaLabel}
      tabIndex={useCategoryControls ? undefined : 0}
      onMouseMove={useCategoryControls ? undefined : (event) => previewAt(event.clientX, event.currentTarget.getBoundingClientRect().left)}
      onMouseLeave={useCategoryControls ? undefined : () => setHoveredId(null)}
      onKeyDown={useCategoryControls ? undefined : handleLegacyKey}
      className={cn(
        "min-w-0 rounded-md",
        useCategoryControls ? "overflow-x-auto" :
          "relative w-full select-none focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ring",
        className,
      )}
      style={useCategoryControls ? undefined : { height }}
    >
      <div
        role={useCategoryControls ? "group" : undefined}
        aria-label={useCategoryControls ? ariaLabel : undefined}
        data-chart-selected-id={items[selectedIndex]?.id}
        className="relative select-none"
        style={{ width, height }}
      >
        <svg width={width} height={height} viewBox={`0 0 ${width} ${height}`}
          aria-hidden={useCategoryControls || undefined} className={cn("block", !useCategoryControls && "overflow-visible")}
          style={useCategoryControls ? chartNumericStyle : undefined}>
          <defs>
            <clipPath id={uid + "-plot"}>
              <rect x={padLeft} y={padTop} width={plotW} height={plotH} />
            </clipPath>
            <clipPath id={uid + "-plot-markers"}>
              <rect x={padLeft - 10} y={padTop - 10} width={plotW + 20} height={plotH + 20} />
            </clipPath>
            {geometry.map((item, index) => item.area && (
              <linearGradient key={item.id} id={uid + "-area-" + index} x1="0" y1="0" x2="0" y2="1">
                <stop offset="0%" stopColor={item.resolvedColor} stopOpacity={item.areaOpacity ?? 0.18} />
                <stop offset="100%" stopColor={item.resolvedColor} stopOpacity={0} />
              </linearGradient>
            ))}
          </defs>
          {ticks.map((tick) => (
            <g key={tick}>
              <line x1={padLeft} y1={yFor(tick)} x2={width - padRight} y2={yFor(tick)}
                stroke={useCategoryControls ? "var(--ole-text-primary)" : "var(--ole-border-subtle)"}
                strokeOpacity={useCategoryControls ? tick === domainMin ? 0.1 : 0.05 : undefined}
                strokeDasharray={!useCategoryControls && tick !== domainMin ? "3 3" : undefined} strokeWidth={1} />
              <text x={padLeft - 8} y={yFor(tick) + 3.5} textAnchor="end" fill="var(--ole-text-muted)"
                className={cn("text-[11px]", !useCategoryControls && "tabular-nums")}>
                {valueFormatter(tick)}
              </text>
            </g>
          ))}
          <g clipPath={useCategoryControls ? `url(#${uid}-plot-markers)` : undefined}>
            {reference && (
              <g>
                <line x1={padLeft} y1={yFor(reference.value)} x2={width - padRight} y2={yFor(reference.value)}
                  stroke={reference.color ?? "var(--ole-accent-lime-ui)"} strokeWidth={1.25} strokeDasharray="5 4" />
                <text x={width - padRight} y={yFor(reference.value) - 6} textAnchor="end"
                  fill={reference.color ?? "var(--ole-text-secondary)"}
                  className={cn("text-[11px] font-medium", !useCategoryControls && "tabular-nums")}>{reference.label}</text>
              </g>
            )}
            {geometry.map((item, index) => (
              <g key={item.id}>
                {item.paths.map((path) => path.area && (
                  <path key={path.area} data-chart-series-area={item.id} d={path.area}
                    fill={`url(#${uid}-area-${index})`}
                    clipPath={useCategoryControls || item.areaOpacity !== undefined ? `url(#${uid}-plot)` : undefined} />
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
            {geometry.flatMap((item, seriesIndex) => {
              let lastComparableIdx = -1;
              if (useCategoryControls && seriesIndex === 0 && !item.dashed) {
                for (let idx = item.points.length - 1; idx >= 0; idx -= 1) {
                  if (item.points[idx] && items[idx]?.comparable !== false) {
                    lastComparableIdx = idx;
                    break;
                  }
                }
              }
              return item.points.map((point, index) => {
                if (!point) return null;
                const category = items[index]!;
                const active = index === selectedIndex || index === previewIndex;
                const isLatest = index === lastComparableIdx;
                return category.comparable === false ? (
                  <path key={item.id + "." + category.id} data-chart-special-point={category.id}
                    d={"M " + point.x + " " + (point.y - 5) + " l 5 5 -5 5 -5 -5 Z"}
                    fill={active ? item.resolvedColor : "var(--ole-surface-layer-1)"} stroke={item.resolvedColor} strokeWidth={1.75} />
                ) : (
                  <g key={item.id + "." + category.id}>
                    {isLatest && (
                      <circle cx={point.x} cy={point.y} r={8.5} fill={item.resolvedColor} fillOpacity={0.14} />
                    )}
                    <circle data-chart-reading={category.id} cx={point.x} cy={point.y}
                      r={active ? 4.8 : isLatest ? 3.5 : 2.6} fill={active || isLatest ? item.resolvedColor : "var(--ole-surface-layer-1)"}
                      stroke={isLatest ? "var(--ole-surface-layer-1)" : item.resolvedColor}
                      strokeWidth={!useCategoryControls && active ? 2 : 1.75}
                      className={!useCategoryControls ? "transition-[r] duration-150 motion-reduce:transition-none" : undefined} />
                  </g>
                );
              });
            })}
          </g>
          {items.map((item, index) => {
            const last = items.length - 1;
            if (useCategoryControls && index !== last &&
              (index % labelStep !== 0 || (index > 0 && last - index < labelStep))) return null;
            return (
              <text key={item.id} x={xFor(index)} y={height - 8}
                textAnchor={index === 0 && (last > 0 || !useCategoryControls) ? "start" : index === last && last > 0 ? "end" : "middle"}
                fill={index === (useCategoryControls ? selectedIndex : previewIndex) ? "var(--ole-text-primary)" : "var(--ole-text-muted)"}
                className={cn("text-[11px]", !useCategoryControls && previewIndex === index && "font-medium")}>
                {item.comparable === false ? item.label + " ◇" : item.label}
              </text>
            );
          })}
        </svg>
        {useCategoryControls && <div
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
        </div>}
        {tooltipCategory && (!useCategoryControls || tooltipReadings.length > 0) && (
          <div aria-hidden={useCategoryControls || undefined} role={useCategoryControls ? undefined : "status"}
            aria-live={useCategoryControls ? undefined : "polite"} data-slot="chart-reading-tooltip"
            className={cn(
              "pointer-events-none absolute rounded-lg border border-border px-3 py-2 text-ui-meta text-popover-foreground shadow-(--ole-shadow-tooltip)",
              useCategoryControls ? "top-2 z-20 w-48 bg-popover" : "top-3 z-10 min-w-36 bg-popover/95 backdrop-blur-xs",
            )}
            style={{ left: tooltipLeft }}>
            <p className="font-semibold">{tooltipCategory.label}</p>
            {tooltipCategory.comparable === false && <p className="text-muted-foreground">专题测次 · 不可比</p>}
            <ul className="mt-1.5 grid gap-1">
              {tooltipReadings.map((entry) => (
                <li key={entry.id} className="flex justify-between gap-2">
                  <span className="inline-flex items-center gap-1.5 text-muted-foreground">
                    <span className="size-2 shrink-0 rounded-full" style={{ backgroundColor: entry.color }} />
                    {entry.label}
                  </span>
                  {useCategoryControls
                    ? <NumericText unit={unit} className="font-semibold tabular-nums">{valueFormatter(entry.value)}</NumericText>
                    : <strong className="font-semibold text-foreground tabular-nums">{valueFormatter(entry.value)}{unit}</strong>}
                </li>
              ))}
            </ul>
            {useCategoryControls && tooltipReadings.length >= 2 && (() => {
              const delta = tooltipReadings[0]!.value - tooltipReadings[1]!.value;
              const prefix = delta > 0 ? `高于${tooltipReadings[1]!.label}` : delta < 0 ? `低于${tooltipReadings[1]!.label}` : `与${tooltipReadings[1]!.label}持平`;
              const sign = delta > 0 ? "+" : delta < 0 ? "-" : "";
              const toneClass = delta > 0 ? "text-(--ole-feedback-success-ui)" : delta < 0 ? "text-(--ole-accent-magenta-ui)" : "text-muted-foreground";
              return (
                <p className={cn("mt-1.5 border-t border-border/60 pt-1 text-[11px] font-medium tabular-nums", toneClass)}>
                  {prefix} {delta !== 0 ? `${sign}${valueFormatter(Math.abs(delta))}${unit}` : ""}
                </p>
              );
            })()}
          </div>
        )}
      </div>
    </div>
  );
}
