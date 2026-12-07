"use client";

import { useEffect, useMemo, useRef, useState } from "react";
import { cn } from "../cn.js";
import { niceTicks } from "./chart-tokens.js";

export type ScatterQuadrantKey = "lead" | "steady" | "fast" | "support";

export interface ScatterPointDatum {
  id: string;
  label: string;
  x: number;
  y: number;
  quadrant: ScatterQuadrantKey;
  detail?: string;
}

export interface ScatterQuadrantMeta {
  key: ScatterQuadrantKey;
  label: string;
  color: string;
}

export const defaultScatterQuadrants: readonly ScatterQuadrantMeta[] = [
  { key: "lead", label: "高效领跑", color: "var(--ole-accent-lime-ui)" },
  { key: "steady", label: "稳健达标", color: "var(--ole-accent-blue-ui)" },
  { key: "fast", label: "审题偏快", color: "var(--ole-text-secondary)" },
  { key: "support", label: "重点帮扶", color: "var(--ole-accent-magenta-ui)" },
] as const;

export interface PrismScatterChartProps {
  points: readonly ScatterPointDatum[];
  xLabel: string;
  yLabel: string;
  xUnit?: string;
  yUnit?: string;
  xSplit: number;
  ySplit: number;
  xDomain?: readonly [number, number];
  yDomain?: readonly [number, number];
  quadrants?: readonly ScatterQuadrantMeta[];
  hiddenQuadrants?: ReadonlySet<string>;
  selectedId?: string | null;
  onSelectPoint?: (point: ScatterPointDatum) => void;
  height?: number;
  ariaLabel?: string;
  className?: string;
}

export function PrismScatterChart({
  points,
  xLabel,
  yLabel,
  xUnit = "",
  yUnit = "",
  xSplit,
  ySplit,
  xDomain,
  yDomain,
  quadrants = defaultScatterQuadrants,
  hiddenQuadrants,
  selectedId,
  onSelectPoint,
  height = 280,
  ariaLabel = "四象限学情定位散点图",
  className,
}: PrismScatterChartProps) {
  const containerRef = useRef<HTMLDivElement>(null);
  const [width, setWidth] = useState(640);
  const [hoveredId, setHoveredId] = useState<string | null>(null);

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

  const visiblePoints = useMemo(
    () => points.filter((p) => !hiddenQuadrants?.has(p.quadrant)),
    [points, hiddenQuadrants],
  );

  const quadrantColor = useMemo(
    () => Object.fromEntries(quadrants.map((q) => [q.key, q.color])) as Record<ScatterQuadrantKey, string>,
    [quadrants],
  );
  const quadrantLabel = useMemo(
    () => Object.fromEntries(quadrants.map((q) => [q.key, q.label])) as Record<ScatterQuadrantKey, string>,
    [quadrants],
  );

  const xScale = useMemo(() => {
    if (xDomain) return niceTicks(xDomain[0], xDomain[1], 4);
    const xs = points.map((p) => p.x);
    return niceTicks(Math.min(...xs, xSplit) - 2, Math.max(...xs, xSplit) + 2, 4);
  }, [points, xDomain, xSplit]);

  const yScale = useMemo(() => {
    if (yDomain) return niceTicks(yDomain[0], yDomain[1], 4);
    const ys = points.map((p) => p.y);
    return niceTicks(Math.max(0, Math.min(...ys, ySplit) - 5), Math.min(100, Math.max(...ys, ySplit) + 5), 4);
  }, [points, yDomain, ySplit]);

  const padLeft = 46;
  const padRight = 20;
  const padTop = 22;
  const padBottom = 36;
  const plotW = Math.max(120, width - padLeft - padRight);
  const plotH = Math.max(100, height - padTop - padBottom);
  const xSpan = xScale.domainMax - xScale.domainMin || 1;
  const ySpan = yScale.domainMax - yScale.domainMin || 1;

  const xFor = (v: number) => padLeft + ((v - xScale.domainMin) / xSpan) * plotW;
  const yFor = (v: number) => padTop + plotH - ((v - yScale.domainMin) / ySpan) * plotH;

  const splitX = xFor(xSplit);
  const splitY = yFor(ySplit);
  const activePoint = visiblePoints.find((p) => p.id === (hoveredId ?? selectedId)) ?? null;

  return (
    <div
      ref={containerRef}
      data-slot="prism-scatter-chart"
      role="group"
      aria-label={ariaLabel}
      onMouseLeave={() => setHoveredId(null)}
      className={cn("relative w-full min-w-0 select-none", className)}
      style={{ height }}
    >
      <svg width={width} height={height} viewBox={`0 0 ${width} ${height}`} className="block overflow-visible">
        <rect
          x={padLeft}
          y={padTop}
          width={Math.max(0, splitX - padLeft)}
          height={Math.max(0, splitY - padTop)}
          fill="var(--ole-accent-lime-subtle-bg)"
          fillOpacity={0.35}
        />
        <rect
          x={splitX}
          y={splitY}
          width={Math.max(0, width - padRight - splitX)}
          height={Math.max(0, padTop + plotH - splitY)}
          fill="var(--ole-accent-magenta-subtle-bg)"
          fillOpacity={0.35}
        />

        {yScale.ticks.map((tick) => {
          const y = yFor(tick);
          return (
            <g key={`y-${tick}`}>
              <line x1={padLeft} y1={y} x2={width - padRight} y2={y} stroke="var(--ole-border-subtle)" strokeDasharray="3 3" />
              <text x={padLeft - 8} y={y + 3.5} textAnchor="end" fill="var(--ole-text-muted)" className="text-[11px] tabular-nums">
                {tick}
              </text>
            </g>
          );
        })}

        {xScale.ticks.map((tick) => {
          const x = xFor(tick);
          return (
            <g key={`x-${tick}`}>
              <line x1={x} y1={padTop} x2={x} y2={padTop + plotH} stroke="var(--ole-border-subtle)" strokeDasharray="3 3" />
              <text x={x} y={padTop + plotH + 16} textAnchor="middle" fill="var(--ole-text-muted)" className="text-[11px] tabular-nums">
                {tick}
              </text>
            </g>
          );
        })}

        <line x1={splitX} y1={padTop} x2={splitX} y2={padTop + plotH} stroke="var(--ole-border-control)" strokeDasharray="5 4" />
        <line x1={padLeft} y1={splitY} x2={width - padRight} y2={splitY} stroke="var(--ole-border-control)" strokeDasharray="5 4" />

        <text x={padLeft + 8} y={padTop + 14} fill="var(--ole-accent-lime-subtle-fg)" className="text-[11px] font-medium">
          {quadrantLabel.lead}
        </text>
        <text x={width - padRight - 8} y={padTop + 14} textAnchor="end" fill="var(--ole-accent-blue-subtle-fg)" className="text-[11px] font-medium">
          {quadrantLabel.steady}
        </text>
        <text x={padLeft + 8} y={padTop + plotH - 8} fill="var(--ole-text-muted)" className="text-[11px] font-medium">
          {quadrantLabel.fast}
        </text>
        <text x={width - padRight - 8} y={padTop + plotH - 8} textAnchor="end" fill="var(--ole-accent-magenta-subtle-fg)" className="text-[11px] font-medium">
          {quadrantLabel.support}
        </text>

        <text x={padLeft + plotW / 2} y={height - 3} textAnchor="middle" fill="var(--ole-text-secondary)" className="text-[11px]">
          {xLabel}
        </text>
        <text x={padLeft} y={12} fill="var(--ole-text-secondary)" className="text-[11px]">
          {yLabel}
        </text>

        {visiblePoints.map((pt) => {
          const cx = xFor(pt.x);
          const cy = yFor(pt.y);
          const isSelected = selectedId === pt.id;
          const isHovered = hoveredId === pt.id;
          const active = isSelected || isHovered;
          const color = quadrantColor[pt.quadrant] ?? "var(--ole-accent-blue-ui)";
          return (
            <g
              key={pt.id}
              tabIndex={0}
              role="button"
              aria-pressed={isSelected}
              aria-label={`${pt.label}：${xLabel} ${pt.x}${xUnit}，${yLabel} ${pt.y}${yUnit}（${quadrantLabel[pt.quadrant]}）`}
              onMouseEnter={() => setHoveredId(pt.id)}
              onFocus={() => setHoveredId(pt.id)}
              onBlur={() => setHoveredId(null)}
              onClick={() => onSelectPoint?.(pt)}
              onKeyDown={(e) => {
                if (e.key === "Enter" || e.key === " ") {
                  e.preventDefault();
                  onSelectPoint?.(pt);
                }
              }}
              className="cursor-pointer focus:outline-none"
            >
              {active && <circle cx={cx} cy={cy} r={10} fill={color} fillOpacity={0.18} />}
              <circle
                cx={cx}
                cy={cy}
                r={active ? 6 : 4.5}
                fill={color}
                stroke="var(--ole-surface-layer-1)"
                strokeWidth={1.75}
                className="transition-[r] duration-150"
              />
            </g>
          );
        })}
      </svg>

      {activePoint && hoveredId && (
        <div
          role="status"
          aria-live="polite"
          className="pointer-events-none absolute top-3 z-10 min-w-40 rounded-lg border border-border bg-popover/95 px-3 py-2 text-ui-meta text-popover-foreground shadow-(--ole-shadow-tooltip) backdrop-blur-xs"
          style={{
            left:
              xFor(activePoint.x) > width * 0.62
                ? Math.max(8, xFor(activePoint.x) - 172)
                : Math.min(width - 172, xFor(activePoint.x) + 14),
          }}
        >
          <p className="font-semibold text-foreground">
            {activePoint.label} · <span className="font-normal text-muted-foreground">{quadrantLabel[activePoint.quadrant]}</span>
          </p>
          <p className="mt-1 text-muted-foreground tabular-nums">
            {xLabel} <strong className="text-foreground">{activePoint.x}{xUnit}</strong> · {yLabel}{" "}
            <strong className="text-foreground">{activePoint.y}{yUnit}</strong>
          </p>
        </div>
      )}
    </div>
  );
}
