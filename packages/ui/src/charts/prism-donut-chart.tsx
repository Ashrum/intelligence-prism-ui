"use client";

import { useMemo, useState } from "react";
import { cn } from "../cn.js";
import { seriesColor } from "./chart-tokens.js";

export interface DonutSlice {
  id: string;
  label: string;
  value: number;
  color?: string;
  detail?: string;
}

export interface PrismDonutChartProps {
  slices: readonly DonutSlice[];
  totalLabel?: string;
  unit?: string;
  size?: number;
  thickness?: number;
  ariaLabel?: string;
  className?: string;
}

export function PrismDonutChart({
  slices,
  totalLabel = "总计",
  unit = "",
  size = 216,
  thickness = 24,
  ariaLabel = "环形比例构成图",
  className,
}: PrismDonutChartProps) {
  const [activeId, setActiveId] = useState<string | null>(null);

  const total = useMemo(() => slices.reduce((sum, s) => sum + Math.max(0, s.value), 0), [slices]);
  const radius = (size - thickness) / 2 - 4;
  const circumference = 2 * Math.PI * radius;
  const cx = size / 2;
  const cy = size / 2;

  const segments = useMemo(() => {
    let offset = 0;
    return slices.map((slice, idx) => {
      const ratio = total > 0 ? Math.max(0, slice.value) / total : 0;
      const length = ratio * circumference;
      const gap = slices.length > 1 ? Math.min(4, length * 0.2) : 0;
      const seg = {
        ...slice,
        ratio,
        percent: ratio * 100,
        dashArray: `${Math.max(0, length - gap)} ${circumference}`,
        dashOffset: -offset,
        resolvedColor: seriesColor(idx, slice.color),
      };
      offset += length;
      return seg;
    });
  }, [slices, total, circumference]);

  const active = segments.find((s) => s.id === activeId) ?? null;

  return (
    <div
      data-slot="prism-donut-chart"
      onMouseLeave={() => setActiveId(null)}
      className={cn("mx-auto flex w-full min-w-0 flex-col items-center justify-center gap-6 sm:flex-row sm:gap-8", className)}
    >
      <div className="relative shrink-0" style={{ width: size, height: size }}>
        <svg width={size} height={size} viewBox={`0 0 ${size} ${size}`} role="img" aria-label={ariaLabel} className="block -rotate-90">
          <circle
            cx={cx}
            cy={cy}
            r={radius}
            fill="none"
            stroke="var(--ole-surface-layer-2)"
            strokeWidth={thickness}
          />
          {segments.map((seg) => {
            const isActive = activeId === seg.id;
            const dimmed = activeId !== null && !isActive;
            return (
              <circle
                key={seg.id}
                cx={cx}
                cy={cy}
                r={radius}
                fill="none"
                stroke={seg.resolvedColor}
                strokeWidth={isActive ? thickness + 4 : thickness}
                strokeDasharray={seg.dashArray}
                strokeDashoffset={seg.dashOffset}
                strokeLinecap="butt"
                strokeOpacity={dimmed ? 0.35 : 0.96}
                onMouseEnter={() => setActiveId(seg.id)}
                className="cursor-pointer transition-all duration-150"
              />
            );
          })}
        </svg>

        <div className="pointer-events-none absolute inset-0 flex flex-col items-center justify-center px-6 text-center tabular-nums">
          <span className="truncate text-ui-meta text-muted-foreground">{active ? active.label : totalLabel}</span>
          <strong className="mt-0.5 text-2xl leading-tight font-semibold tracking-tight text-foreground">
            {active ? `${active.percent.toFixed(1)}%` : `${total}${unit}`}
          </strong>
          <span className="text-[11px] text-muted-foreground">
            {active ? `${active.value}${unit}` : `${slices.length} 项归因`}
          </span>
        </div>
      </div>

      <ul className="grid w-full max-w-sm min-w-0 gap-2" aria-label="构成明细">
        {segments.map((seg) => {
          const isActive = activeId === seg.id;
          return (
            <li key={seg.id}>
              <button
                type="button"
                onMouseEnter={() => setActiveId(seg.id)}
                onFocus={() => setActiveId(seg.id)}
                onBlur={() => setActiveId(null)}
                className={cn(
                  "grid w-full cursor-pointer gap-1 rounded-lg border px-3 py-2 text-left transition-colors focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ring",
                  isActive ? "border-ring/40 bg-muted/60" : "border-border/70 bg-card hover:bg-muted/35",
                )}
              >
                <div className="flex items-center justify-between gap-2 text-ui-meta">
                  <span className="inline-flex min-w-0 items-center gap-2 font-medium text-foreground">
                    <span className="size-2.5 shrink-0 rounded-full" style={{ backgroundColor: seg.resolvedColor }} />
                    <span className="truncate">{seg.label}</span>
                  </span>
                  <span className="shrink-0 tabular-nums text-muted-foreground">
                    <strong className="font-semibold text-foreground">{seg.percent.toFixed(1)}%</strong> · {seg.value}
                    {unit}
                  </span>
                </div>
                <div className="h-1.5 w-full overflow-hidden rounded-full bg-muted">
                  <div
                    className="h-full rounded-full transition-all duration-200"
                    style={{ width: `${Math.max(2, seg.percent)}%`, backgroundColor: seg.resolvedColor }}
                  />
                </div>
              </button>
            </li>
          );
        })}
      </ul>
    </div>
  );
}
