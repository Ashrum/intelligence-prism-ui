"use client";

import { useEffect, useMemo, useRef, useState } from "react";
import { cn } from "../cn.js";
import { NumericText } from "../typography.js";
import { chartNumericStyle, niceTicks } from "./chart-tokens.js";
import { spreadScatterHits } from "./scatter-hit-layout.js";

export type ScatterQuadrantKey = "priority" | "consolidate" | "stable" | "lead" | "steady" | "fast" | "support";
export type ScatterLabelPlacement = "right" | "left" | "top" | "bottom" | "top-left" | "bottom-right" | "bottom-left";

export interface ScatterPointDatum {
  id: string;
  label: string;
  x: number;
  y: number;
  quadrant: ScatterQuadrantKey;
  labelPlacement?: ScatterLabelPlacement;
  detail?: string;
}

export interface ScatterQuadrantMeta {
  key: ScatterQuadrantKey;
  label: string;
  color: string;
}

export const knowledgeQuadrants: readonly ScatterQuadrantMeta[] = [
  { key: "priority", label: "优先核查", color: "var(--ole-accent-magenta-ui)" },
  { key: "consolidate", label: "持续巩固", color: "var(--ole-accent-blue-ui)" },
  { key: "stable", label: "相对稳固", color: "var(--ole-accent-lime-ui)" },
] as const;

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
  xSplitLabel?: string;
  ySplitLabel?: string;
  xDomain?: readonly [number, number];
  yDomain?: readonly [number, number];
  quadrants?: readonly ScatterQuadrantMeta[];
  hiddenQuadrants?: ReadonlySet<string>;
  washPreset?: "knowledge" | "student";
  showLabels?: boolean;
  selectedId?: string | null;
  onSelectPoint?: (point: ScatterPointDatum) => void;
  height?: number;
  ariaLabel?: string;
  className?: string;
}

function labelOffset(placement: ScatterLabelPlacement = "right", r: number): { dx: number; dy: number; anchor: "start" | "middle" | "end" } {
  const gap = r + 6;
  switch (placement) {
    case "left":
      return { dx: -gap, dy: 4, anchor: "end" };
    case "top":
      return { dx: 0, dy: -(gap + 2), anchor: "middle" };
    case "top-left":
      return { dx: -gap + 2, dy: -(gap - 1), anchor: "end" };
    case "bottom":
      return { dx: 0, dy: gap + 10, anchor: "middle" };
    case "bottom-left":
      return { dx: -gap + 2, dy: gap + 8, anchor: "end" };
    case "bottom-right":
      return { dx: gap - 1, dy: gap + 8, anchor: "start" };
    case "right":
    default:
      return { dx: gap, dy: 4, anchor: "start" };
  }
}

export function PrismScatterChart({
  points,
  xLabel,
  yLabel,
  xUnit = "%",
  yUnit = "%",
  xSplit,
  ySplit,
  xSplitLabel,
  ySplitLabel,
  xDomain,
  yDomain,
  quadrants = knowledgeQuadrants,
  hiddenQuadrants,
  washPreset = "knowledge",
  showLabels = true,
  selectedId,
  onSelectPoint,
  height = 310,
  ariaLabel = "知识点四象限分布图",
  className,
}: PrismScatterChartProps) {
  const containerRef = useRef<HTMLDivElement>(null);
  const [containerWidth, setContainerWidth] = useState(720);
  const [focusedId, setFocusedId] = useState<string | null>(null);
  const touchPress = useRef<{ pointerId: number; id: string | null } | null>(null);
  const [hoveredId, setHoveredId] = useState<string | null>(null);

  useEffect(() => {
    const node = containerRef.current;
    if (!node) return;
    const measure = () => {
      const next = Math.max(300, Math.round(node.getBoundingClientRect().width));
      setContainerWidth((prev) => (prev === next ? prev : next));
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

  // A wider scrollable canvas guarantees a separate 24px target for every point.
  const width = Math.max(containerWidth, visiblePoints.length * 24 + 24);

  const quadrantColor = useMemo(
    () => Object.fromEntries(quadrants.map((q) => [q.key, q.color])) as Record<string, string>,
    [quadrants],
  );
  const quadrantLabel = useMemo(
    () => Object.fromEntries(quadrants.map((q) => [q.key, q.label])) as Record<string, string>,
    [quadrants],
  );

  const xScale = useMemo(() => {
    if (xDomain) return niceTicks(xDomain[0], xDomain[1], 6);
    const xs = points.map((p) => p.x);
    return niceTicks(Math.min(...xs, xSplit) - 2, Math.max(...xs, xSplit) + 2, 5);
  }, [points, xDomain, xSplit]);

  const yScale = useMemo(() => {
    if (yDomain) return niceTicks(yDomain[0], yDomain[1], 5);
    const ys = points.map((p) => p.y);
    return niceTicks(Math.max(0, Math.min(...ys, ySplit) - 5), Math.min(100, Math.max(...ys, ySplit) + 5), 5);
  }, [points, yDomain, ySplit]);

  const padLeft = 64;
  const padRight = 24;
  const padTop = 14;
  const padBottom = 42;
  const plotW = Math.max(140, width - padLeft - padRight);
  const plotH = Math.max(120, height - padTop - padBottom);
  const xSpan = xScale.domainMax - xScale.domainMin || 1;
  const ySpan = yScale.domainMax - yScale.domainMin || 1;

  const xFor = (v: number) => padLeft + ((v - xScale.domainMin) / xSpan) * plotW;
  const yFor = (v: number) => padTop + plotH - ((v - yScale.domainMin) / ySpan) * plotH;

  const splitX = xFor(xSplit);
  const splitY = yFor(ySplit);
  const hoveredPoint = visiblePoints.find((p) => p.id === hoveredId) ?? null;
  const hits = spreadScatterHits(visiblePoints.map((point) => ({ id: point.id, x: xFor(point.x), y: yFor(point.y) })), width);
  const hitById = new Map(hits.map((hit) => [hit.id, hit]));
  const hitFromTarget = (target: EventTarget | null) => target instanceof Element
    ? target.closest<SVGGElement>("[data-scatter-point]")?.dataset.scatterPoint ?? null : null;
  const nearest = (svg: SVGSVGElement, clientX: number, clientY: number) => {
    const box = svg.getBoundingClientRect();
    if (!box.width || !box.height) return null;
    const x = (clientX - box.left) * width / box.width, y = (clientY - box.top) * height / box.height;
    const candidates = hits.map((hit) => ({ id: hit.id, distance: Math.hypot(hit.x - x, hit.y - y) }))
      .filter((hit) => hit.distance <= 12).sort((a, b) => a.distance - b.distance || a.id.localeCompare(b.id));
    return candidates[0]?.id ?? null;
  };

  return (
    <div
      ref={containerRef}
      data-slot="prism-scatter-chart"
      data-wash-preset={washPreset}
      role="group"
      aria-label={ariaLabel}
      onMouseLeave={() => setHoveredId(null)}
      className={cn("relative w-full min-w-0 select-none", className)}
      style={{ minHeight: height }}
    >
      <div className="overflow-x-auto"><div className="relative" style={{ width }}>
      <svg style={chartNumericStyle} width={width} height={height} viewBox={`0 0 ${width} ${height}`} className="block overflow-visible"
        onPointerDown={(event) => {
          if (event.isPrimary && event.pointerType === "touch") touchPress.current = {
            pointerId: event.pointerId, id: nearest(event.currentTarget, event.clientX, event.clientY) ?? hitFromTarget(event.target),
          };
        }}
        onPointerCancel={(event) => { if (touchPress.current?.pointerId === event.pointerId) touchPress.current = null; }}
        onClick={(event) => {
          const touch = event.detail > 0 ? touchPress.current : null;
          touchPress.current = null;
          const id = touch ? touch.id : nearest(event.currentTarget, event.clientX, event.clientY) ?? hitFromTarget(event.target);
          const point = visiblePoints.find((candidate) => candidate.id === id);
          if (point) onSelectPoint?.(point);
        }}>
        <rect
          x={padLeft}
          y={padTop}
          width={plotW}
          height={plotH}
          fill="var(--ole-surface-layer-1)"
          stroke="var(--ole-border-subtle)"
          strokeWidth={1}
        />

        {washPreset === "knowledge" ? (
          <>
            <rect
              x={padLeft}
              y={splitY}
              width={Math.max(0, splitX - padLeft)}
              height={Math.max(0, padTop + plotH - splitY)}
              fill="var(--ole-accent-magenta-subtle-bg)"
              fillOpacity={0.48}
            />
            <rect
              x={splitX}
              y={padTop}
              width={Math.max(0, width - padRight - splitX)}
              height={Math.max(0, splitY - padTop)}
              fill="var(--ole-accent-lime-subtle-bg)"
              fillOpacity={0.58}
            />
          </>
        ) : (
          <>
            <rect
              x={padLeft}
              y={padTop}
              width={Math.max(0, splitX - padLeft)}
              height={Math.max(0, splitY - padTop)}
              fill="var(--ole-accent-lime-subtle-bg)"
              fillOpacity={0.48}
            />
            <rect
              x={splitX}
              y={splitY}
              width={Math.max(0, width - padRight - splitX)}
              height={Math.max(0, padTop + plotH - splitY)}
              fill="var(--ole-accent-magenta-subtle-bg)"
              fillOpacity={0.45}
            />
          </>
        )}

        {yScale.ticks.map((tick) => {
          const y = yFor(tick);
          return (
            <g key={`y-${tick}`}>
              <line x1={padLeft} y1={y} x2={width - padRight} y2={y} stroke="var(--ole-border-subtle)" strokeOpacity={0.75} />
              <text x={padLeft - 10} y={y + 3.5} textAnchor="end" fill="var(--ole-text-muted)" className="text-[11px] tabular-nums">
                {tick}{yUnit}
              </text>
            </g>
          );
        })}

        {xScale.ticks.map((tick) => {
          const x = xFor(tick);
          return (
            <g key={`x-${tick}`}>
              <line x1={x} y1={padTop} x2={x} y2={padTop + plotH} stroke="var(--ole-border-subtle)" strokeOpacity={0.75} />
              <text x={x} y={padTop + plotH + 17} textAnchor="middle" fill="var(--ole-text-muted)" className="text-[11px] tabular-nums">
                {tick}{xUnit}
              </text>
            </g>
          );
        })}

        <line
          x1={splitX}
          y1={padTop}
          x2={splitX}
          y2={padTop + plotH}
          stroke="var(--ole-text-muted)"
          strokeWidth={1.25}
          strokeDasharray="4 4"
        />
        <line
          x1={padLeft}
          y1={splitY}
          x2={width - padRight}
          y2={splitY}
          stroke="var(--ole-text-muted)"
          strokeWidth={1.25}
          strokeDasharray="4 4"
        />

        {xSplitLabel && (
          <text
            x={splitX + 8}
            y={padTop + 15}
            fill="var(--ole-text-secondary)"
            className="text-[11px] font-medium tabular-nums"
          >
            {xSplitLabel}
          </text>
        )}
        {ySplitLabel && (
          <text
            x={padLeft + 8}
            y={splitY - 7}
            fill="var(--ole-text-secondary)"
            className="text-[11px] font-medium tabular-nums"
          >
            {ySplitLabel}
          </text>
        )}

        <text x={padLeft + plotW / 2} y={height - 4} textAnchor="middle" fill="var(--ole-text-secondary)" className="text-[11.5px] font-medium">
          {xLabel}
        </text>
        <text
          x={14}
          y={padTop + plotH / 2}
          textAnchor="middle"
          fill="var(--ole-text-secondary)"
          transform={`rotate(-90 14 ${padTop + plotH / 2})`}
          className="text-[11.5px] font-medium"
        >
          {yLabel}
        </text>

        {visiblePoints.map((pt) => {
          const cx = xFor(pt.x);
          const cy = yFor(pt.y);
          const isSelected = selectedId === pt.id;
          const isHovered = hoveredId === pt.id;
          const r = isSelected ? 8.5 : isHovered ? 8 : 6.8;
          const color = quadrantColor[pt.quadrant] ?? "var(--ole-accent-blue-ui)";
          const offset = labelOffset(pt.labelPlacement, r);
          const shouldRenderLabel = showLabels || isSelected || isHovered;

          return (
            <g
              key={pt.id}
              data-scatter-point={pt.id}
              tabIndex={0}
              role="button"
              aria-pressed={isSelected}
              aria-label={`${pt.label}：${xLabel} ${pt.x}${xUnit}，${yLabel} ${pt.y}${yUnit}（${quadrantLabel[pt.quadrant] ?? pt.quadrant}）`}
              onMouseEnter={() => setHoveredId(pt.id)}
              onFocus={() => { setHoveredId(pt.id); setFocusedId(pt.id); }}
              onBlur={() => { setHoveredId(null); setFocusedId(null); }}
              onKeyDown={(e) => {
                if (e.key === "Enter" || e.key === " ") {
                  e.preventDefault();
                  onSelectPoint?.(pt);
                }
              }}
              className="cursor-pointer focus:outline-none"
            >
              <rect data-scatter-hit-rect="" x={(hitById.get(pt.id)?.hitX ?? cx) - 12} y={cy - 12}
                width={24} height={24} fill="transparent" pointerEvents="fill" />
              {focusedId === pt.id && <circle cx={cx} cy={cy} r={r + 5} fill="none" stroke="var(--ole-text-primary)"
                strokeWidth={2} strokeDasharray="2 2" pointerEvents="none" />}
              {isHovered && !isSelected && <circle cx={cx} cy={cy} r={r + 4} fill={color} fillOpacity={0.18} />}
              <circle
                cx={cx}
                cy={cy}
                r={r}
                fill={color}
                stroke={isSelected ? "var(--ole-text-primary)" : "var(--ole-text-secondary)"}
                strokeOpacity={isSelected ? 1 : 0.45}
                strokeWidth={isSelected ? 2.25 : 1}
                data-scatter-mark=""
                pointerEvents="none"
                className="transition-all duration-150"
              />
              {shouldRenderLabel && (
                <text
                  x={cx + offset.dx}
                  y={cy + offset.dy}
                  textAnchor={offset.anchor}
                  fill="var(--ole-text-primary)"
                  className={cn("pointer-events-none text-[11.5px]", isSelected ? "font-semibold" : "font-medium")}
                >
                  {pt.label}
                </text>
              )}
            </g>
          );
        })}
      </svg>

      {hoveredPoint && (
        <div
          role="status"
          aria-live="polite"
          className="pointer-events-none absolute top-3 z-10 min-w-44 rounded-lg border border-border bg-popover/95 px-3 py-2 text-ui-meta text-popover-foreground shadow-(--ole-shadow-tooltip) backdrop-blur-xs"
          style={{
            left:
              xFor(hoveredPoint.x) > width * 0.62
                ? Math.max(8, xFor(hoveredPoint.x) - 184)
                : Math.min(width - 184, xFor(hoveredPoint.x) + 16),
          }}
        >
          <p className="font-semibold text-foreground">
            {hoveredPoint.label} ·{" "}
            <span className="font-normal text-muted-foreground">{quadrantLabel[hoveredPoint.quadrant]}</span>
          </p>
          <p className="mt-1 text-muted-foreground tabular-nums">
            {xLabel} <NumericText className="font-semibold" unit={xUnit}>{hoveredPoint.x}</NumericText> · {yLabel}{" "}
            <NumericText className="font-semibold" unit={yUnit}>{hoveredPoint.y}</NumericText>
          </p>
        </div>
      )}
      </div></div>
    </div>
  );
}
