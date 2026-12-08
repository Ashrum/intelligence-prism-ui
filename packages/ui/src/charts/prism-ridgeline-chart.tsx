"use client";

import { useId, useLayoutEffect, useMemo, useRef, useState } from "react";
import { cn } from "../cn.js";
import { chartNumericStyle, buildAreaPath, buildMonotonePath, type ChartPoint } from "./chart-tokens.js";

export interface RidgelineGroup {
  id: string;
  label: string;
  sublabel?: string;
  median: number;
  mean: number;
  samples: readonly number[];
  highlight?: boolean;
}

export interface PrismRidgelineChartProps {
  groups: readonly RidgelineGroup[];
  domain?: readonly [number, number];
  unit?: string;
  referenceLine?: { value: number; label: string };
  warningThreshold?: number;
  bandwidth?: number;
  ariaLabel?: string;
  className?: string;
}

/** Smooth Gaussian Kernel Density Estimation (KDE) evaluated across evenly spaced bins. */
function computeKde(samples: readonly number[], min: number, max: number, steps: number, bandwidth: number): { x: number; density: number }[] {
  const result: { x: number; density: number }[] = [];
  const n = Math.max(1, samples.length);
  const inv2Sigma2 = 1 / (2 * bandwidth * bandwidth);
  for (let i = 0; i <= steps; i++) {
    const x = min + ((max - min) * i) / steps;
    let sum = 0;
    for (const s of samples) {
      const d = x - s;
      sum += Math.exp(-d * d * inv2Sigma2);
    }
    result.push({ x, density: sum / n });
  }
  return result;
}

export function PrismRidgelineChart({
  groups,
  domain = [40, 100],
  unit = "分",
  referenceLine,
  warningThreshold = 60,
  bandwidth = 5.5,
  ariaLabel = "班级成绩山脊密度分布图",
  className,
}: PrismRidgelineChartProps) {
  const uid = useId().replace(/:/g, "");
  const containerRef = useRef<HTMLDivElement>(null);
  const [width, setWidth] = useState(680);
  const [hoveredId, setHoveredId] = useState<string | null>(null);

  useLayoutEffect(() => {
    const node = containerRef.current;
    if (!node) return;
    const measure = () => {
      const next = Math.max(320, Math.round(node.getBoundingClientRect().width));
      setWidth((prev) => (prev === next ? prev : next));
    };
    measure();
    const observer = new ResizeObserver(measure);
    observer.observe(node);
    return () => observer.disconnect();
  }, []);

  const [domainMin, domainMax] = domain;
  const span = domainMax - domainMin || 1;
  const steps = 48;

  const densities = useMemo(() => {
    const computed = groups.map((g) => ({
      group: g,
      bins: computeKde(g.samples, domainMin, domainMax, steps, bandwidth),
    }));
    const globalMax = Math.max(...computed.flatMap((c) => c.bins.map((b) => b.density)), 0.001);
    return { computed, globalMax };
  }, [groups, domainMin, domainMax, bandwidth]);

  const padLeft = 104;
  const padRight = 76;
  const padTop = 26;
  const padBottom = 30;
  const rowStep = 52;
  const ridgePeakH = 50;
  const totalHeight = padTop + groups.length * rowStep + padBottom;
  const plotW = Math.max(160, width - padLeft - padRight);
  const xFor = (v: number) => padLeft + ((v - domainMin) / span) * plotW;
  const ticks = [40, 50, 60, 70, 80, 90, 100].filter((t) => t >= domainMin && t <= domainMax);

  return (
    <div
      ref={containerRef}
      data-slot="prism-ridgeline-chart"
      role="group"
      aria-label={ariaLabel}
      onMouseLeave={() => setHoveredId(null)}
      className={cn("relative w-full min-w-0 select-none", className)}
      style={{ height: totalHeight }}
    >
      <svg style={chartNumericStyle} width={width} height={totalHeight} viewBox={`0 0 ${width} ${totalHeight}`} className="block overflow-visible">
        <defs>
          <linearGradient id={`${uid}-blue`} x1="0" y1="0" x2="0" y2="1">
            <stop offset="0%" stopColor="var(--ole-accent-blue-ui)" stopOpacity={0.32} />
            <stop offset="100%" stopColor="var(--ole-accent-blue-ui)" stopOpacity={0.04} />
          </linearGradient>
          <linearGradient id={`${uid}-neutral`} x1="0" y1="0" x2="0" y2="1">
            <stop offset="0%" stopColor="var(--ole-text-secondary)" stopOpacity={0.2} />
            <stop offset="100%" stopColor="var(--ole-text-secondary)" stopOpacity={0.03} />
          </linearGradient>
        </defs>

        {/* Subtle warning zone shading (<60) */}
        {warningThreshold > domainMin && (
          <rect
            x={padLeft}
            y={padTop}
            width={Math.max(0, xFor(warningThreshold) - padLeft)}
            height={groups.length * rowStep}
            rx={6}
            fill="var(--ole-accent-magenta-subtle-bg)"
            fillOpacity={0.32}
          />
        )}

        {/* Vertical X ticks */}
        {ticks.map((tick) => {
          const x = xFor(tick);
          return (
            <g key={tick}>
              <line
                x1={x}
                y1={padTop}
                x2={x}
                y2={padTop + groups.length * rowStep}
                stroke="var(--ole-border-subtle)"
                strokeOpacity={0.65}
                strokeDasharray="3 3"
              />
              <text x={x} y={totalHeight - 8} textAnchor="middle" fill="var(--ole-text-muted)" className="text-[11px] tabular-nums">
                {tick}{unit}
              </text>
            </g>
          );
        })}

        {/* Vertical target reference line */}
        {referenceLine && (
          <g>
            <line
              x1={xFor(referenceLine.value)}
              y1={padTop - 4}
              x2={xFor(referenceLine.value)}
              y2={padTop + groups.length * rowStep}
              stroke="var(--ole-accent-lime-ui)"
              strokeWidth={1.35}
              strokeDasharray="4 4"
            />
            <text
              x={xFor(referenceLine.value)}
              y={14}
              textAnchor="middle"
              fill="var(--ole-accent-lime-subtle-fg)"
              className="text-[11px] font-medium tabular-nums"
            >
              {referenceLine.label}
            </text>
          </g>
        )}

        {/* Density ridges per class */}
        {densities.computed.map(({ group, bins }, idx) => {
          const baseY = padTop + (idx + 1) * rowStep - 6;
          const isActive = hoveredId === group.id;
          const dimmed = hoveredId !== null && !isActive;
          const isPrimary = Boolean(group.highlight);

          const pts: ChartPoint[] = bins.map((b) => ({
            x: xFor(b.x),
            y: baseY - (b.density / densities.globalMax) * ridgePeakH,
          }));
          const linePath = buildMonotonePath(pts);
          const areaPath = buildAreaPath(linePath, pts, baseY);
          const medianX = xFor(group.median);
          const stroke = isPrimary || isActive ? "var(--ole-accent-blue-ui)" : "var(--ole-text-secondary)";
          const lowCount = group.samples.filter((s) => s < warningThreshold).length;

          return (
            <g
              key={group.id}
              onMouseEnter={() => setHoveredId(group.id)}
              className="cursor-pointer"
              opacity={dimmed ? 0.38 : 1}
            >
              <line x1={padLeft} y1={baseY} x2={width - padRight} y2={baseY} stroke="var(--ole-border-subtle)" />

              <path d={areaPath} fill={isPrimary || isActive ? `url(#${uid}-blue)` : `url(#${uid}-neutral)`} />
              <path
                d={linePath}
                fill="none"
                stroke={stroke}
                strokeWidth={isPrimary || isActive ? 2.2 : 1.5}
                strokeLinecap="round"
              />

              {/* Median dot on baseline */}
              <circle
                cx={medianX}
                cy={baseY}
                r={isPrimary || isActive ? 4.2 : 3.2}
                fill={isPrimary || isActive ? "var(--ole-accent-blue-ui)" : "var(--ole-text-primary)"}
                stroke="var(--ole-surface-layer-1)"
                strokeWidth={1.6}
              />

              {/* Left class label */}
              <text
                x={padLeft - 12}
                y={baseY - 4}
                textAnchor="end"
                fill={isPrimary || isActive ? "var(--ole-text-primary)" : "var(--ole-text-secondary)"}
                className={cn("text-xs", (isPrimary || isActive) && "font-semibold")}
              >
                {group.label}
              </text>
              {group.sublabel && (
                <text x={padLeft - 12} y={baseY + 10} textAnchor="end" fill="var(--ole-text-muted)" className="text-[10.5px] tabular-nums">
                  {group.sublabel}
                </text>
              )}

              {/* Right median & low-tail readout */}
              <text
                x={width - padRight + 10}
                y={baseY - 4}
                textAnchor="start"
                fill="var(--ole-text-primary)"
                className="text-xs font-semibold tabular-nums"
              >
                中位 {group.median}{unit}
              </text>
              <text
                x={width - padRight + 10}
                y={baseY + 10}
                textAnchor="start"
                fill={lowCount > 0 ? "var(--ole-accent-magenta-subtle-fg)" : "var(--ole-accent-lime-subtle-fg)"}
                className="text-[10.5px] font-medium tabular-nums"
              >
                {lowCount > 0 ? `${lowCount} 人 <${warningThreshold}` : "零低分预警"}
              </text>
            </g>
          );
        })}
      </svg>
    </div>
  );
}
