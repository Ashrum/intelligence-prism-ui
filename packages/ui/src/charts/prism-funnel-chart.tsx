"use client";

import { useState } from "react";
import { cn } from "../cn.js";

export interface FunnelStage {
  id: string;
  label: string;
  value: number;
  note?: string;
}

export interface PrismFunnelChartProps {
  stages: readonly FunnelStage[];
  unit?: string;
  ariaLabel?: string;
  className?: string;
}

const stageColors = [
  "var(--ole-accent-blue-ui)",
  "color-mix(in srgb, var(--ole-accent-blue-ui) 82%, var(--ole-accent-lime-ui))",
  "color-mix(in srgb, var(--ole-accent-blue-ui) 55%, var(--ole-accent-lime-ui))",
  "color-mix(in srgb, var(--ole-accent-blue-ui) 25%, var(--ole-accent-lime-ui))",
  "var(--ole-accent-lime-ui)",
] as const;

export function PrismFunnelChart({
  stages,
  unit = "份",
  ariaLabel = "教学闭环转化漏斗图",
  className,
}: PrismFunnelChartProps) {
  const [hoveredId, setHoveredId] = useState<string | null>(null);
  const topValue = stages[0]?.value || 1;

  return (
    <div
      data-slot="prism-funnel-chart"
      role="group"
      aria-label={ariaLabel}
      onMouseLeave={() => setHoveredId(null)}
      className={cn("grid min-w-0 gap-2", className)}
    >
      {stages.map((stage, idx) => {
        const overallRate = (stage.value / topValue) * 100;
        const prev = idx > 0 ? stages[idx - 1]!.value : stage.value;
        const stepRate = prev > 0 ? (stage.value / prev) * 100 : 100;
        const isActive = hoveredId === stage.id;
        const color = stageColors[Math.min(idx, stageColors.length - 1)]!;

        return (
          <div
            key={stage.id}
            onMouseEnter={() => setHoveredId(stage.id)}
            className={cn(
              "grid grid-cols-[minmax(7rem,10.5rem)_minmax(0,1fr)_minmax(6.5rem,8.5rem)] items-center gap-3 rounded-lg px-2.5 py-2 transition-colors",
              isActive ? "bg-muted/55" : "hover:bg-muted/30",
            )}
          >
            <div className="min-w-0">
              <p className="truncate text-ui-body font-medium text-foreground">
                <span className="mr-1.5 font-mono text-ui-meta text-muted-foreground">0{idx + 1}</span>
                {stage.label}
              </p>
              {stage.note && <p className="truncate text-[11px] text-muted-foreground">{stage.note}</p>}
            </div>

            <div className="relative flex h-8 w-full items-center justify-center rounded-md bg-muted/30 px-1">
              <div
                className="flex h-6 items-center justify-center rounded-md text-xs font-semibold text-(--ole-accent-magenta-solid-fg) tabular-nums transition-all duration-200"
                style={{
                  width: `${Math.max(14, overallRate)}%`,
                  backgroundColor: color,
                  opacity: hoveredId === null || isActive ? 0.94 : 0.62,
                }}
              >
                {overallRate.toFixed(1)}%
              </div>
            </div>

            <div className="text-right tabular-nums">
              <p className="text-ui-body font-semibold text-foreground">
                {stage.value} <span className="text-ui-meta font-normal text-muted-foreground">{unit}</span>
              </p>
              <p className="text-[11px] text-muted-foreground">
                {idx === 0 ? "基准起点" : `较上步 ${stepRate.toFixed(1)}%`}
              </p>
            </div>
          </div>
        );
      })}
    </div>
  );
}
