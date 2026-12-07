"use client";

import { useState } from "react";
import { cn } from "../cn.js";

export interface DumbbellRow {
  id: string;
  label: string;
  before: number;
  after: number;
}

export interface PrismDumbbellChartProps {
  rows: readonly DumbbellRow[];
  beforeLabel?: string;
  afterLabel?: string;
  domain?: readonly [number, number];
  unit?: string;
  ariaLabel?: string;
  className?: string;
}

export function PrismDumbbellChart({
  rows,
  beforeLabel = "讲评前",
  afterLabel = "补练后",
  domain = [40, 100],
  unit = "%",
  ariaLabel = "前后测哑铃变化图",
  className,
}: PrismDumbbellChartProps) {
  const [hoveredId, setHoveredId] = useState<string | null>(null);
  const [minVal, maxVal] = domain;
  const span = maxVal - minVal || 1;
  const pct = (v: number) => Math.min(100, Math.max(0, ((v - minVal) / span) * 100));
  const ticks = [minVal, Math.round(minVal + span / 3), Math.round(minVal + (span * 2) / 3), maxVal];

  return (
    <div
      data-slot="prism-dumbbell-chart"
      role="group"
      aria-label={ariaLabel}
      onMouseLeave={() => setHoveredId(null)}
      className={cn("grid min-w-0 gap-2.5", className)}
    >
      <div className="grid grid-cols-[minmax(6.5rem,9rem)_minmax(0,1fr)_4.75rem] items-center gap-3 px-2 text-[11px] text-muted-foreground tabular-nums">
        <span>诊断资产</span>
        <div className="flex justify-between">
          {ticks.map((tick) => (
            <span key={tick}>{tick}{unit}</span>
          ))}
        </div>
        <span className="text-right">变化幅度</span>
      </div>

      <ul className="grid gap-1.5">
        {rows.map((row) => {
          const delta = Number((row.after - row.before).toFixed(1));
          const improved = delta >= 0;
          const leftPct = pct(Math.min(row.before, row.after));
          const widthPct = Math.max(0.5, Math.abs(pct(row.after) - pct(row.before)));
          const beforePct = pct(row.before);
          const afterPct = pct(row.after);
          const isActive = hoveredId === row.id;
          const accent = improved ? "var(--ole-accent-blue-ui)" : "var(--ole-accent-magenta-ui)";

          return (
            <li
              key={row.id}
              onMouseEnter={() => setHoveredId(row.id)}
              className={cn(
                "grid grid-cols-[minmax(6.5rem,9rem)_minmax(0,1fr)_4.75rem] items-center gap-3 rounded-lg px-2 py-2 transition-colors",
                isActive ? "bg-muted/55" : "hover:bg-muted/30",
              )}
            >
              <div className="min-w-0">
                <p className="truncate text-ui-body font-medium text-foreground">{row.label}</p>
                <p className="text-[11px] text-muted-foreground tabular-nums">
                  {beforeLabel} {row.before}{unit} → {afterLabel} {row.after}{unit}
                </p>
              </div>

              <div className="relative h-6 w-full">
                <div className="absolute inset-x-0 top-1/2 h-px -translate-y-1/2 bg-border" />
                <div
                  className="absolute top-1/2 h-1.5 -translate-y-1/2 rounded-full transition-opacity"
                  style={{ left: `${leftPct}%`, width: `${widthPct}%`, backgroundColor: accent, opacity: isActive ? 1 : 0.72 }}
                />
                <span
                  aria-hidden="true"
                  className="absolute top-1/2 size-3 -translate-x-1/2 -translate-y-1/2 rounded-full border-2 border-muted-foreground bg-card"
                  style={{ left: `${beforePct}%` }}
                />
                <span
                  aria-hidden="true"
                  className="absolute top-1/2 size-3.5 -translate-x-1/2 -translate-y-1/2 rounded-full border-2 border-card shadow-xs"
                  style={{ left: `${afterPct}%`, backgroundColor: accent }}
                />
              </div>

              <span
                className="justify-self-end rounded-full px-2 py-0.5 text-ui-meta font-semibold tabular-nums"
                style={{
                  backgroundColor: improved ? "var(--ole-accent-lime-subtle-bg)" : "var(--ole-accent-magenta-subtle-bg)",
                  color: improved ? "var(--ole-accent-lime-subtle-fg)" : "var(--ole-accent-magenta-subtle-fg)",
                }}
              >
                {delta > 0 ? `+${delta}` : delta}{unit}
              </span>
            </li>
          );
        })}
      </ul>
    </div>
  );
}
