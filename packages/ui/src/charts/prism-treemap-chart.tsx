"use client";

import { useLayoutEffect, useMemo, useRef, useState } from "react";
import { cn } from "../cn.js";
import { chartNumericStyle, seriesColor } from "./chart-tokens.js";

export interface TreemapNode {
  id: string;
  label: string;
  shortLabel?: string;
  value?: number;
  color?: string;
  subtitle?: string;
  emphasis?: boolean;
  children?: readonly TreemapNode[];
}

export interface PrismTreemapChartProps {
  nodes: readonly TreemapNode[];
  selectedId?: string | null;
  hoveredId?: string | null;
  onSelect?: (node: TreemapNode) => void;
  onHoverChange?: (id: string | null) => void;
  unit?: string;
  height?: number;
  ariaLabel?: string;
  className?: string;
}

interface LayoutRect {
  x: number;
  y: number;
  w: number;
  h: number;
}

interface SizedItem<T> {
  item: T;
  weight: number;
}

const tileInteractionClass = "cursor-pointer focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ring";

function nodeValue(node: TreemapNode): number {
  if (typeof node.value === "number" && Number.isFinite(node.value)) {
    return Math.max(0, node.value);
  }
  if (node.children?.length) {
    return node.children.reduce((sum, child) => sum + nodeValue(child), 0);
  }
  return 0;
}

function worstAspect(areas: number[], side: number): number {
  if (!areas.length || side <= 0) return Infinity;
  const total = areas.reduce((s, a) => s + a, 0);
  if (total <= 0) return Infinity;
  let maxA = 0;
  let minA = Infinity;
  for (const a of areas) {
    if (a > maxA) maxA = a;
    if (a < minA) minA = a;
  }
  const s2 = side * side;
  const t2 = total * total;
  return Math.max((s2 * maxA) / t2, t2 / (s2 * minA));
}

function squarify<T>(items: readonly SizedItem<T>[], bounds: LayoutRect): Array<{ item: T; rect: LayoutRect }> {
  const positive = items
    .filter((entry) => entry.weight > 0)
    .slice()
    .sort((a, b) => b.weight - a.weight);
  const totalWeight = positive.reduce((sum, entry) => sum + entry.weight, 0);
  if (!positive.length || totalWeight <= 0 || bounds.w <= 0 || bounds.h <= 0) return [];

  const totalArea = bounds.w * bounds.h;
  const remaining = positive.map((entry) => ({
    item: entry.item,
    area: (entry.weight / totalWeight) * totalArea,
  }));

  const out: Array<{ item: T; rect: LayoutRect }> = [];
  let rx = bounds.x;
  let ry = bounds.y;
  let rw = bounds.w;
  let rh = bounds.h;

  let index = 0;
  while (index < remaining.length) {
    const shortSide = Math.min(rw, rh);
    const row: Array<{ item: T; area: number }> = [remaining[index]!];
    const rowAreas = [remaining[index]!.area];
    index += 1;

    while (index < remaining.length) {
      const next = remaining[index]!;
      const curWorst = worstAspect(rowAreas, shortSide);
      const nextWorst = worstAspect([...rowAreas, next.area], shortSide);
      if (nextWorst <= curWorst) {
        row.push(next);
        rowAreas.push(next.area);
        index += 1;
      } else {
        break;
      }
    }

    const rowArea = rowAreas.reduce((s, a) => s + a, 0);
    if (rw >= rh) {
      const colW = rh > 0 ? rowArea / rh : 0;
      let cy = ry;
      for (const entry of row) {
        const cellH = colW > 0 ? entry.area / colW : 0;
        out.push({ item: entry.item, rect: { x: rx, y: cy, w: colW, h: cellH } });
        cy += cellH;
      }
      rx += colW;
      rw = Math.max(0, rw - colW);
    } else {
      const rowH = rw > 0 ? rowArea / rw : 0;
      let cx = rx;
      for (const entry of row) {
        const cellW = rowH > 0 ? entry.area / rowH : 0;
        out.push({ item: entry.item, rect: { x: cx, y: ry, w: cellW, h: rowH } });
        cx += cellW;
      }
      ry += rowH;
      rh = Math.max(0, rh - rowH);
    }
  }

  return out;
}

export function PrismTreemapChart({
  nodes,
  selectedId = null,
  hoveredId = null,
  onSelect,
  onHoverChange,
  unit = "",
  height = 240,
  ariaLabel = "分层矩形树图",
  className,
}: PrismTreemapChartProps) {
  const containerRef = useRef<HTMLDivElement>(null);
  const [width, setWidth] = useState(440);
  const [hovered, setHovered] = useState<{
    node: TreemapNode;
    value: number;
    pct: number;
    x: number;
    y: number;
  } | null>(null);

  useLayoutEffect(() => {
    const el = containerRef.current;
    if (!el) return;
    const measure = () => {
      const next = Math.max(240, Math.round(el.getBoundingClientRect().width));
      setWidth((prev) => (prev === next ? prev : next));
    };
    measure();
    if (typeof ResizeObserver === "undefined") return;
    const observer = new ResizeObserver(measure);
    observer.observe(el);
    return () => observer.disconnect();
  }, []);

  const totalValue = useMemo(
    () => nodes.reduce((sum, node) => sum + nodeValue(node), 0) || 1,
    [nodes],
  );

  const layout = useMemo(() => {
    const outerPad = 2;
    const groupGap = 6;
    const headerH = 24;
    const childGap = 4;
    const innerPad = 5;

    const topItems = nodes.map((node, idx) => ({
      item: { node, color: node.color ?? seriesColor(idx) },
      weight: nodeValue(node),
    }));

    const topRects = squarify(topItems, {
      x: outerPad,
      y: outerPad,
      w: Math.max(10, width - outerPad * 2),
      h: Math.max(10, height - outerPad * 2),
    });

    return topRects.map(({ item, rect }) => {
      const gx = rect.x + groupGap / 2;
      const gy = rect.y + groupGap / 2;
      const gw = Math.max(0, rect.w - groupGap);
      const gh = Math.max(0, rect.h - groupGap);
      const hasChildren = !!item.node.children?.length;
      const showHeader = hasChildren && gh >= 56 && gw >= 64;
      const contentBounds: LayoutRect = {
        x: gx + innerPad,
        y: gy + (showHeader ? headerH : innerPad),
        w: Math.max(0, gw - innerPad * 2),
        h: Math.max(0, gh - (showHeader ? headerH + innerPad : innerPad * 2)),
      };

      const children = hasChildren
        ? squarify(
            item.node.children!.map((child, childIdx) => ({
              item: { node: child, color: child.color ?? item.color ?? seriesColor(childIdx) },
              weight: nodeValue(child),
            })),
            contentBounds,
          ).map((entry) => ({
            node: entry.item.node,
            color: entry.item.color,
            value: nodeValue(entry.item.node),
            rect: {
              x: entry.rect.x + childGap / 2,
              y: entry.rect.y + childGap / 2,
              w: Math.max(0, entry.rect.w - childGap),
              h: Math.max(0, entry.rect.h - childGap),
            },
          }))
        : [];

      return {
        node: item.node,
        color: item.color,
        value: nodeValue(item.node),
        rect: { x: gx, y: gy, w: gw, h: gh },
        showHeader,
        headerH,
        children,
      };
    });
  }, [nodes, width, height]);

  const hasSelection = selectedId !== null && selectedId !== undefined;

  return (
    <div
      ref={containerRef}
      data-slot="prism-treemap-chart"
      role="group"
      aria-label={ariaLabel}
      onMouseLeave={() => {
        setHovered(null);
        onHoverChange?.(null);
      }}
      className={cn("relative w-full min-w-0 select-none", className)}
      style={{ height }}
    >
      <svg
        style={chartNumericStyle}
        width={width}
        height={height}
        viewBox={`0 0 ${width} ${height}`}
        className="block w-full overflow-visible"
      >
        {layout.map((group) => {
          const groupSelected =
            !hasSelection ||
            selectedId === group.node.id ||
            group.children.some((c) => c.node.id === selectedId);
          const groupExplicitlySelected =
            selectedId === group.node.id ||
            group.children.some((c) => c.node.id === selectedId);
          const groupPct = (group.value / totalValue) * 100;

          if (!group.children.length) {
            const tileActive = !hasSelection || selectedId === group.node.id;
            const tileHovered = hovered?.node.id === group.node.id || hoveredId === group.node.id;
            const showLabel = group.rect.w >= 48 && group.rect.h >= 30;
            const showValue = group.rect.w >= 32 && group.rect.h >= 22;
            const labelText = group.rect.w < 78 && group.node.shortLabel ? group.node.shortLabel : group.node.label;
            return (
              <g
                key={group.node.id}
                role={onSelect ? "button" : undefined}
                tabIndex={onSelect ? 0 : undefined}
                aria-label={`${group.node.label} ${group.value}${unit}`}
                aria-pressed={onSelect ? selectedId === group.node.id : undefined}
                className={onSelect ? tileInteractionClass : undefined}
                onClick={() => onSelect?.(group.node)}
                onKeyDown={(e) => {
                  if (onSelect && (e.key === "Enter" || e.key === " ")) {
                    e.preventDefault();
                    onSelect(group.node);
                  }
                }}
                onMouseEnter={() => {
                  setHovered({
                    node: group.node,
                    value: group.value,
                    pct: groupPct,
                    x: group.rect.x + group.rect.w / 2,
                    y: group.rect.y,
                  });
                  onHoverChange?.(group.node.id);
                }}
              >
                <rect
                  x={group.rect.x}
                  y={group.rect.y}
                  width={group.rect.w}
                  height={group.rect.h}
                  rx={8}
                  fill={group.color}
                  fillOpacity={tileHovered ? 0.22 : tileActive ? 0.14 : 0.06}
                  stroke={group.color}
                  strokeOpacity={selectedId === group.node.id || tileHovered ? 1 : tileActive ? 0.65 : 0.28}
                  strokeWidth={selectedId === group.node.id ? 1.75 : 1}
                  className="transition-[fill-opacity,stroke-opacity,stroke-width] duration-150 motion-reduce:transition-none"
                />
                {showLabel ? (
                  <text
                    x={group.rect.x + 8}
                    y={group.rect.y + 18}
                    fill="var(--ole-text-primary)"
                    fillOpacity={tileActive ? 1 : 0.55}
                    fontSize={12}
                    fontWeight={600}
                  >
                    {labelText}
                  </text>
                ) : null}
                {showValue ? (
                  <text
                    x={group.rect.x + 8}
                    y={group.rect.y + (showLabel ? 34 : 18)}
                    fill="var(--ole-text-secondary)"
                    fillOpacity={tileActive ? 1 : 0.55}
                    fontSize={11}
                    fontWeight={500}
                  >
                    {group.value}
                    {unit}
                  </text>
                ) : null}
              </g>
            );
          }

          return (
            <g key={group.node.id}>
              {groupExplicitlySelected && (
                <rect
                  x={group.rect.x - 1.5}
                  y={group.rect.y - 1.5}
                  width={group.rect.w + 3}
                  height={group.rect.h + 3}
                  rx={10.5}
                  fill="none"
                  stroke={group.color}
                  strokeOpacity={0.2}
                  strokeWidth={3}
                  className="pointer-events-none"
                />
              )}
              <rect
                x={group.rect.x}
                y={group.rect.y}
                width={group.rect.w}
                height={group.rect.h}
                rx={9}
                fill="var(--ole-surface-layer-1)"
                stroke={groupExplicitlySelected ? group.color : "var(--ole-border-subtle)"}
                strokeOpacity={groupExplicitlySelected ? 0.9 : 0.85}
                strokeWidth={groupExplicitlySelected ? 1.5 : 1}
                className="transition-[stroke,stroke-opacity,stroke-width] duration-150 motion-reduce:transition-none"
              />
              {group.showHeader ? (
                <g
                  role={onSelect ? "button" : undefined}
                  tabIndex={onSelect ? 0 : undefined}
                  aria-label={`${group.node.label} ${group.value}${unit}`}
                  aria-pressed={onSelect ? selectedId === group.node.id : undefined}
                  className={onSelect ? tileInteractionClass : undefined}
                  onClick={() => onSelect?.(group.node)}
                  onKeyDown={(e) => {
                    if (onSelect && (e.key === "Enter" || e.key === " ")) {
                      e.preventDefault();
                      onSelect(group.node);
                    }
                  }}
                  onMouseEnter={() => {
                    setHovered({
                      node: group.node,
                      value: group.value,
                      pct: groupPct,
                      x: group.rect.x + group.rect.w / 2,
                      y: group.rect.y,
                    });
                    onHoverChange?.(group.node.id);
                  }}
                >
                  <rect
                    x={group.rect.x}
                    y={group.rect.y}
                    width={group.rect.w}
                    height={group.headerH}
                    rx={8}
                    fill="transparent"
                  />
                  <circle
                    cx={group.rect.x + 11}
                    cy={group.rect.y + 11}
                    r={3.5}
                    fill={group.color}
                    fillOpacity={groupSelected ? 1 : 0.45}
                  />
                  <text
                    x={group.rect.x + 20}
                    y={group.rect.y + 15}
                    fill="var(--ole-text-primary)"
                    fillOpacity={groupSelected ? 1 : 0.55}
                    fontSize={11}
                    fontWeight={600}
                  >
                    {group.rect.w < 110 && group.node.shortLabel ? group.node.shortLabel : group.node.label}
                  </text>
                  <text
                    x={group.rect.x + group.rect.w - 8}
                    y={group.rect.y + 15}
                    textAnchor="end"
                    fill="var(--ole-text-secondary)"
                    fillOpacity={groupSelected ? 1 : 0.55}
                    fontSize={11}
                    fontWeight={500}
                  >
                    {group.value}
                    {unit}
                  </text>
                </g>
              ) : null}

              {group.children.map((child) => {
                const tileActive =
                  !hasSelection ||
                  selectedId === group.node.id ||
                  selectedId === child.node.id;
                const tileHovered = hovered?.node.id === child.node.id || hoveredId === child.node.id;
                const isEmphasized = Boolean(child.node.emphasis) || selectedId === child.node.id;
                const childPct = (child.value / totalValue) * 100;
                const canFitBoth = child.rect.w >= 58 && child.rect.h >= 38;
                const canFitCompact = child.rect.w >= 30 && child.rect.h >= 22;
                const labelText =
                  child.rect.w < 84 && child.node.shortLabel
                    ? child.node.shortLabel
                    : child.node.label;

                return (
                  <g
                    key={child.node.id}
                    role={onSelect ? "button" : undefined}
                    tabIndex={onSelect ? 0 : undefined}
                    aria-label={`${child.node.label} ${child.value}${unit}`}
                    aria-pressed={onSelect ? selectedId === child.node.id : undefined}
                    className={onSelect ? tileInteractionClass : undefined}
                    onClick={() => onSelect?.(child.node)}
                    onKeyDown={(e) => {
                      if (onSelect && (e.key === "Enter" || e.key === " ")) {
                        e.preventDefault();
                        onSelect(child.node);
                      }
                    }}
                    onMouseEnter={() => {
                      setHovered({
                        node: child.node,
                        value: child.value,
                        pct: childPct,
                        x: child.rect.x + child.rect.w / 2,
                        y: child.rect.y,
                      });
                      onHoverChange?.(child.node.id);
                    }}
                  >
                    {/* Concentric inner radius: outer 9px - 5px pad = 4px */}
                    <rect
                      x={child.rect.x}
                      y={child.rect.y}
                      width={child.rect.w}
                      height={child.rect.h}
                      rx={4}
                      fill={child.color}
                      fillOpacity={
                        child.node.emphasis
                          ? tileHovered ? 0.28 : tileActive ? 0.21 : 0.09
                          : tileHovered ? 0.21 : tileActive ? 0.13 : 0.05
                      }
                      stroke={child.color}
                      strokeOpacity={isEmphasized || tileHovered ? 0.95 : tileActive ? 0.55 : 0.25}
                      strokeWidth={isEmphasized ? 1.5 : 1}
                      className="transition-[fill-opacity,stroke-opacity,stroke-width] duration-150 motion-reduce:transition-none"
                    />
                    {canFitBoth ? (
                      <>
                        <text
                          x={child.rect.x + 8}
                          y={child.rect.y + 17}
                          fill="var(--ole-text-primary)"
                          fillOpacity={tileActive ? 1 : 0.55}
                          fontSize={11}
                          fontWeight={600}
                        >
                          {labelText}
                        </text>
                        <text
                          x={child.rect.x + 8}
                          y={child.rect.y + 32}
                          fill="var(--ole-text-secondary)"
                          fillOpacity={tileActive ? 0.95 : 0.5}
                          fontSize={11}
                          fontWeight={500}
                        >
                          {child.value}
                          {unit} · {childPct.toFixed(0)}%
                        </text>
                      </>
                    ) : canFitCompact ? (
                      <text
                        x={child.rect.x + child.rect.w / 2}
                        y={child.rect.y + child.rect.h / 2 + 4}
                        textAnchor="middle"
                        fill="var(--ole-text-primary)"
                        fillOpacity={tileActive ? 1 : 0.55}
                        fontSize={11}
                        fontWeight={600}
                      >
                        {child.value}
                      </text>
                    ) : null}
                  </g>
                );
              })}
            </g>
          );
        })}
      </svg>

      {hovered ? (
        <div
          className="pointer-events-none absolute z-20 rounded-md border border-border bg-popover px-2.5 py-1.5 text-xs text-popover-foreground shadow-sm"
          style={{
            left: Math.min(Math.max(8, hovered.x - 64), Math.max(8, width - 148)),
            top: Math.max(4, hovered.y - 46),
          }}
        >
          <div className="font-medium">{hovered.node.label}</div>
          <div className="text-muted-foreground" style={chartNumericStyle}>
            {hovered.value}
            {unit} · 占 {hovered.pct.toFixed(1)}%
          </div>
        </div>
      ) : null}
    </div>
  );
}
