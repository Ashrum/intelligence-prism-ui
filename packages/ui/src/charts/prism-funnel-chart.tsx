"use client";

import { useLayoutEffect, useRef, useState } from "react";
import { cn } from "../cn.js";
import { chartNumericStyle } from "./chart-tokens.js";

export interface FunnelStage {
  id: string;
  label: string;
  value: number;
  note?: string;
}

export interface PrismFunnelChartProps {
  stages: readonly FunnelStage[];
  unit?: string;
  height?: number;
  ariaLabel?: string;
  className?: string;
}

const stageColors = [
  "var(--ole-accent-blue-ui)",
  "color-mix(in srgb, var(--ole-accent-blue-ui) 80%, var(--ole-accent-lime-ui))",
  "color-mix(in srgb, var(--ole-accent-blue-ui) 54%, var(--ole-accent-lime-ui))",
  "color-mix(in srgb, var(--ole-accent-blue-ui) 26%, var(--ole-accent-lime-ui))",
  "var(--ole-accent-lime-ui)",
] as const;

export function PrismFunnelChart({
  stages,
  unit = "份",
  height = 248,
  ariaLabel = "教学闭环贝塞尔流带漏斗图",
  className,
}: PrismFunnelChartProps) {
  const containerRef = useRef<HTMLDivElement>(null);
  const [width, setWidth] = useState(700);
  const [hoveredIdx, setHoveredIdx] = useState<number | null>(null);

  useLayoutEffect(() => {
    const node = containerRef.current;
    if (!node) return;
    const measure = () => {
      const next = Math.max(360, Math.round(node.getBoundingClientRect().width));
      setWidth((prev) => (prev === next ? prev : next));
    };
    measure();
    const observer = new ResizeObserver(measure);
    observer.observe(node);
    return () => observer.disconnect();
  }, []);

  const topValue = stages[0]?.value || 1;
  const count = Math.max(1, stages.length);
  const padX = 12;
  const topLabelArea = 56;
  const bottomArea = 28;
  const plotH = Math.max(90, height - topLabelArea - bottomArea);
  const baseY = topLabelArea + plotH;

  const usableW = Math.max(200, width - padX * 2);
  const barW = Math.min(82, (usableW / count) * 0.56);
  const gapW = count > 1 ? (usableW - barW * count) / (count - 1) : 0;

  const bars = stages.map((stage, idx) => {
    const rate = stage.value / topValue;
    const h = Math.max(18, rate * plotH);
    const x = padX + idx * (barW + gapW);
    const y = baseY - h;
    const prev = idx > 0 ? stages[idx - 1]!.value : stage.value;
    const stepRate = prev > 0 ? (stage.value / prev) * 100 : 100;
    const color = stageColors[Math.min(idx, stageColors.length - 1)]!;
    return { stage, idx, rate, overallPct: rate * 100, stepRate, x, y, h, color };
  });

  const minStepRate = Math.min(...bars.slice(1).map((b) => b.stepRate), 100);

  return (
    <div
      ref={containerRef}
      data-slot="prism-funnel-chart"
      role="group"
      aria-label={ariaLabel}
      onMouseLeave={() => setHoveredIdx(null)}
      className={cn("relative w-full min-w-0 select-none overflow-x-auto", className)}
      style={{ height }}
    >
      <svg style={chartNumericStyle} width={width} height={height} viewBox={`0 0 ${width} ${height}`} className="block overflow-visible">
        <line x1={padX} y1={baseY} x2={width - padX} y2={baseY} stroke="var(--ole-border-subtle)" />

        {/* Smooth Bezier flow ribbons connecting consecutive stages */}
        {bars.slice(0, -1).map((left, idx) => {
          const right = bars[idx + 1]!;
          const x1 = left.x + barW;
          const x2 = right.x;
          const midX = (x1 + x2) / 2;
          const ribbonPath = [
            `M ${x1.toFixed(1)} ${left.y.toFixed(1)}`,
            `C ${midX.toFixed(1)} ${left.y.toFixed(1)}, ${midX.toFixed(1)} ${right.y.toFixed(1)}, ${x2.toFixed(1)} ${right.y.toFixed(1)}`,
            `L ${x2.toFixed(1)} ${baseY.toFixed(1)}`,
            `L ${x1.toFixed(1)} ${baseY.toFixed(1)} Z`,
          ].join(" ");
          const activeRibbon = hoveredIdx === idx || hoveredIdx === idx + 1;
          const isBottleneck = right.stepRate === minStepRate && minStepRate < 92;
          const pillY = (left.y + right.y) / 2 + 22;

          return (
            <g key={`flow-${left.stage.id}`}>
              <path
                d={ribbonPath}
                fill={left.color}
                fillOpacity={activeRibbon ? 0.24 : 0.13}
                className="transition-[fill-opacity] duration-150"
              />
              <rect
                x={midX - 24}
                y={Math.min(baseY - 24, pillY - 10)}
                width={48}
                height={20}
                rx={10}
                fill={isBottleneck ? "var(--ole-accent-magenta-subtle-bg)" : "var(--ole-surface-layer-1)"}
                stroke={isBottleneck ? "var(--ole-accent-magenta-ui)" : "var(--ole-border-subtle)"}
                strokeOpacity={isBottleneck ? 0.55 : 1}
              />
              <text
                x={midX}
                y={Math.min(baseY - 24, pillY - 10) + 13.5}
                textAnchor="middle"
                fill={isBottleneck ? "var(--ole-accent-magenta-subtle-fg)" : "var(--ole-text-secondary)"}
                className="text-[10.5px] font-semibold tabular-nums"
              >
                {right.stepRate.toFixed(0)}%
              </text>
            </g>
          );
        })}

        {/* Stage pillars and clean top metrics */}
        {bars.map((bar) => {
          const isActive = hoveredIdx === bar.idx;
          const dimmed = hoveredIdx !== null && !isActive;
          const centerX = bar.x + barW / 2;

          return (
            <g
              key={bar.stage.id}
              onMouseEnter={() => setHoveredIdx(bar.idx)}
              className="cursor-pointer"
            >
              <text
                x={centerX}
                y={16}
                textAnchor="middle"
                fill={isActive ? "var(--ole-text-primary)" : "var(--ole-text-secondary)"}
                className={cn("text-[11.5px]", isActive ? "font-semibold" : "font-medium")}
              >
                {bar.stage.label}
              </text>
              <text
                x={centerX}
                y={35}
                textAnchor="middle"
                fill="var(--ole-text-primary)"
                className="text-sm font-semibold tabular-nums"
              >
                {bar.stage.value}{unit}
              </text>
              <text
                x={centerX}
                y={49}
                textAnchor="middle"
                fill="var(--ole-text-muted)"
                className="text-[10.5px] tabular-nums"
              >
                总占比 {bar.overallPct.toFixed(1)}%
              </text>

              <rect
                x={bar.x}
                y={bar.y}
                width={barW}
                height={bar.h}
                rx={8}
                fill={bar.color}
                fillOpacity={dimmed ? 0.42 : 0.92}
                className="transition-opacity duration-150"
              />

              <text
                x={centerX}
                y={height - 8}
                textAnchor="middle"
                fill="var(--ole-text-muted)"
                className="text-[10.5px] font-mono"
              >
                0{bar.idx + 1}
              </text>
            </g>
          );
        })}
      </svg>
    </div>
  );
}
