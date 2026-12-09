"use client";

import { useEffect, useMemo, useRef, useState } from "react";
import { Button } from "../coss/button.js";
import { cn } from "../cn.js";
import { NumericText } from "../typography.js";
import { seriesColor } from "./chart-tokens.js";
import { spreadScatterHits } from "./scatter-hit-layout.js";

export interface CorrelationScatterPoint { id: string; label: string; x: number | null; y: number | null; group?: string }
export interface CorrelationScatterGroup { id: string; label: string; symbol?: "circle" | "diamond"; color?: string }
export interface PrismCorrelationScatterProps {
  points: readonly CorrelationScatterPoint[];
  groups?: readonly CorrelationScatterGroup[];
  xLabel: string;
  yLabel: string;
  xDomain: readonly [number, number];
  yDomain: readonly [number, number];
  selectedId?: string;
  onSelectPoint?: (point: CorrelationScatterPoint) => void;
  height?: number;
  ariaLabel?: string;
  className?: string;
}

const format = (value: number | null) => value === null || !Number.isFinite(value) ? "缺测" : String(value);
const validDomain = ([min, max]: readonly [number, number]) => Number.isFinite(min) && Number.isFinite(max) && min < max;

/** A general scatter plot: coordinates and groups are supplied by the caller; no quadrant is inferred. */
export function PrismCorrelationScatter({ points, groups, xLabel, yLabel, xDomain, yDomain, selectedId,
  onSelectPoint, height = 264, ariaLabel = "相关性散点图", className }: PrismCorrelationScatterProps) {
  const container = useRef<HTMLDivElement>(null);
  const touchPress = useRef<{ pointerId: number; id: string | null } | null>(null);
  const [containerWidth, setContainerWidth] = useState(640);
  const [focusedId, setFocusedId] = useState<string | null>(null);
  useEffect(() => {
    const node = container.current;
    if (!node) return;
    const measure = () => setContainerWidth(Math.max(300, Math.round(node.getBoundingClientRect().width)));
    measure();
    const observer = new ResizeObserver(measure); observer.observe(node);
    return () => observer.disconnect();
  }, []);
  const domainOK = validDomain(xDomain) && validDomain(yDomain);
  const groupMap = useMemo(() => new Map((groups ?? []).map((group, index) => [group.id, { ...group, color: seriesColor(index, group.color) }])), [groups]);
  const drawable = points.filter((point) => domainOK && typeof point.x === "number" && Number.isFinite(point.x)
    && typeof point.y === "number" && Number.isFinite(point.y) && point.x >= xDomain[0] && point.x <= xDomain[1]
    && point.y >= yDomain[0] && point.y <= yDomain[1] && (!groups?.length || groupMap.has(point.group ?? "")));
  const width = Math.max(containerWidth, drawable.length * 24 + 24);
  const chartHeight = Number.isFinite(height) && height >= 180 ? height : 264;
  const left = 58, right = 22, top = 18, bottom = 48, plotWidth = width - left - right, plotHeight = chartHeight - top - bottom;
  const xFor = (value: number) => left + (value - xDomain[0]) / (xDomain[1] - xDomain[0]) * plotWidth;
  const yFor = (value: number) => top + (yDomain[1] - value) / (yDomain[1] - yDomain[0]) * plotHeight;
  const hits = spreadScatterHits(drawable.map(point => ({ id: point.id, x: xFor(point.x!), y: yFor(point.y!) })), width);
  const byId = new Map(hits.map(hit => [hit.id, hit]));
  const targetId = (target: EventTarget | null) => target instanceof Element
    ? target.closest<SVGGElement>("[data-correlation-point]")?.dataset.correlationPoint ?? null : null;
  const nearest = (svg: SVGSVGElement, clientX: number, clientY: number) => {
    const box = svg.getBoundingClientRect();
    if (!box.width || !box.height) return null;
    const x = (clientX - box.left) * width / box.width, y = (clientY - box.top) * chartHeight / box.height;
    return hits.map(hit => ({ id: hit.id, distance: Math.hypot(hit.x - x, hit.y - y) }))
      .filter(hit => hit.distance <= 12).sort((a, b) => a.distance - b.distance || a.id.localeCompare(b.id))[0]?.id ?? null;
  };
  const select = (id: string | null) => { const point = points.find(item => item.id === id); if (point) onSelectPoint?.(point); };
  const tick = (value: number) => String(Number(value.toPrecision(6)));
  return <div ref={container} data-slot="prism-correlation-scatter" className={cn("grid min-w-0 gap-3", className)}>
    {!domainOK ? <p role="alert" className="text-ui-body">坐标范围无效，未绘制；请核对数据表。</p> : <div className="overflow-x-auto" role="region" aria-label={`${ariaLabel}，可横向滚动`} tabIndex={0}>
      <svg width={width} height={chartHeight} viewBox={`0 0 ${width} ${chartHeight}`} role="group" aria-label={ariaLabel} className="block"
        onPointerDown={event => { if (event.isPrimary && event.pointerType === "touch") touchPress.current = { pointerId: event.pointerId,
          id: nearest(event.currentTarget, event.clientX, event.clientY) ?? targetId(event.target) }; }}
        onPointerCancel={event => { if (touchPress.current?.pointerId === event.pointerId) touchPress.current = null; }}
        onClick={event => { const touch = event.detail > 0 ? touchPress.current : null; touchPress.current = null;
          select(touch ? touch.id : nearest(event.currentTarget, event.clientX, event.clientY) ?? targetId(event.target)); }}>
        <rect x={left} y={top} width={plotWidth} height={plotHeight} fill="var(--ole-chart-plot-bg)" stroke="var(--ole-border-subtle)" />
        {Array.from({length:5}, (_, index) => {
          const xValue = xDomain[0] + (xDomain[1] - xDomain[0]) * index / 4;
          const yValue = yDomain[0] + (yDomain[1] - yDomain[0]) * index / 4;
          return <g key={index} fill="var(--ole-text-secondary)" className="text-ui-meta">
            <line x1={xFor(xValue)} x2={xFor(xValue)} y1={top} y2={top + plotHeight} stroke="var(--ole-border-subtle)" />
            <text x={xFor(xValue)} y={top + plotHeight + 17} textAnchor="middle">{tick(xValue)}</text>
            <line x1={left} x2={left + plotWidth} y1={yFor(yValue)} y2={yFor(yValue)} stroke="var(--ole-border-subtle)" />
            <text x={left - 8} y={yFor(yValue) + 4} textAnchor="end">{tick(yValue)}</text>
          </g>;
        })}
        <text x={left + plotWidth / 2} y={chartHeight - 3} textAnchor="middle" fill="var(--ole-text-secondary)" className="text-ui-meta">{xLabel}</text>
        <text x={14} y={top + plotHeight / 2} textAnchor="middle" fill="var(--ole-text-secondary)" transform={`rotate(-90 14 ${top + plotHeight / 2})`} className="text-ui-meta">{yLabel}</text>
        {drawable.map(point => {
          const hit = byId.get(point.id)!; const group = groupMap.get(point.group ?? "");
          const color = group?.color ?? seriesColor(0); const active = selectedId === point.id;
          const label = `${point.label}，${xLabel} ${format(point.x)}，${yLabel} ${format(point.y)}${group ? `，${group.label}` : ""}`;
          return <g key={point.id} data-correlation-point={point.id} role={onSelectPoint ? "button" : "img"} tabIndex={0}
            aria-label={label} aria-pressed={onSelectPoint ? active : undefined}
            onFocus={() => setFocusedId(point.id)} onBlur={() => setFocusedId(null)}
            onKeyDown={event => { if (onSelectPoint && (event.key === "Enter" || event.key === " ")) { event.preventDefault(); select(point.id); } }}
            className={cn(onSelectPoint && "cursor-pointer", "focus:outline-none")}>
            <rect data-scatter-hit-rect="" x={hit.hitX - 12} y={hit.y - 12} width={24} height={24} fill="transparent" pointerEvents="fill" />
            {focusedId === point.id && <circle cx={hit.x} cy={hit.y} r={12} fill="none" stroke="var(--ole-text-primary)" strokeWidth={2} strokeDasharray="2 2" pointerEvents="none" />}
            {group?.symbol === "diamond" ? <path data-correlation-mark="diamond" d={`M ${hit.x} ${hit.y - 7} L ${hit.x + 7} ${hit.y} L ${hit.x} ${hit.y + 7} L ${hit.x - 7} ${hit.y} Z`}
              fill={color} stroke="var(--ole-text-primary)" strokeWidth={active ? 2.5 : 1} pointerEvents="none" />
              : <circle data-correlation-mark="circle" cx={hit.x} cy={hit.y} r={active ? 8 : 6.5} fill={color}
                stroke="var(--ole-text-primary)" strokeWidth={active ? 2.5 : 1} pointerEvents="none" />}
          </g>;
        })}
      </svg>
    </div>}
    {!!groups?.length && <ul aria-label="点形图例" className="flex flex-wrap gap-x-4 gap-y-2 text-ui-meta">{groups.map((group, index) => <li key={group.id} className="inline-flex items-center gap-2">
      <svg aria-hidden="true" width="16" height="16" viewBox="0 0 16 16">{group.symbol === "diamond"
        ? <path d="M 8 1 L 15 8 L 8 15 L 1 8 Z" fill={seriesColor(index, group.color)} />
        : <circle cx="8" cy="8" r="6" fill={seriesColor(index, group.color)} />}</svg>{group.label}</li>)}</ul>}
    {!drawable.length && domainOK && <p className="text-ui-meta text-muted-foreground">暂无范围内的散点数据。</p>}
    <details><summary className="cursor-pointer text-ui-meta">查看数据与选择项目</summary>
      <div className="overflow-x-auto" role="region" aria-label={`${ariaLabel}：数据`} tabIndex={0}>
        <table className="w-full min-w-64 text-ui-body"><caption className="sr-only">{ariaLabel}：数据</caption>
          <thead><tr><th scope="col" className="text-left">项目</th><th scope="col" className="text-right">{xLabel}</th><th scope="col" className="text-right">{yLabel}</th><th scope="col" className="text-left">状态</th></tr></thead>
          <tbody>{points.map(point => { const plotted = drawable.includes(point); return <tr key={point.id}>
            <th scope="row" className="text-left">{onSelectPoint ? <Button size="sm" variant="ghost" aria-pressed={point.id === selectedId} onClick={() => select(point.id)}>{point.label}</Button> : point.label}</th>
            <td className="text-right"><NumericText>{format(point.x)}</NumericText></td><td className="text-right"><NumericText>{format(point.y)}</NumericText></td>
            <td>{plotted ? groupMap.get(point.group ?? "")?.label ?? "已绘制" : "未绘制"}</td>
          </tr>; })}</tbody>
        </table>
      </div>
    </details>
  </div>;
}
