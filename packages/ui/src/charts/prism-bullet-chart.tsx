"use client";

import { useState } from "react";
import { cn } from "../cn.js";

export interface BulletItem {
  id: string;
  label: string;
  sublabel?: string;
  actual: number;
  target: number;
}

export interface PrismBulletChartProps {
  items: readonly BulletItem[];
  max?: number;
  unit?: string;
  bands?: readonly [number, number];
  ariaLabel?: string;
  className?: string;
}

export function PrismBulletChart({
  items,
  max = 100,
  unit = "%",
  bands = [70, 85],
  ariaLabel = "目标达成子弹排行图",
  className,
}: PrismBulletChartProps) {
  const [hoveredId, setHoveredId] = useState<string | null>(null);
  const pct = (v: number) => Math.min(100, Math.max(0, (v / max) * 100));

  return (
    <div
      data-slot="prism-bullet-chart"
      role="group"
      aria-label={ariaLabel}
      onMouseLeave={() => setHoveredId(null)}
      className={cn("grid min-w-0 gap-2", className)}
    >
      {items.map((item) => {
        const met = item.actual >= item.target;
        const delta = Number((item.actual - item.target).toFixed(1));
        const barColor =
          item.actual >= bands[1]
            ? "var(--ole-accent-lime-ui)"
            : met
              ? "var(--ole-accent-blue-ui)"
              : "var(--ole-accent-magenta-ui)";
        const isActive = hoveredId === item.id;

        return (
          <div
            key={item.id}
            onMouseEnter={() => setHoveredId(item.id)}
            className={cn(
              "grid grid-cols-[minmax(6.5rem,9rem)_minmax(0,1fr)_5.5rem] items-center gap-3 rounded-lg px-2 py-2 transition-colors",
              isActive ? "bg-muted/55" : "hover:bg-muted/30",
            )}
          >
            <div className="min-w-0">
              <p className="truncate text-ui-body font-medium text-foreground">{item.label}</p>
              {item.sublabel && <p className="truncate text-[11px] text-muted-foreground">{item.sublabel}</p>}
            </div>

            <div className="relative h-6 w-full overflow-hidden rounded-md border border-border/60 bg-muted/20">
              <div
                aria-hidden="true"
                className="absolute inset-y-0 left-0 bg-muted/55"
                style={{ width: `${pct(bands[0])}%` }}
              />
              <div
                aria-hidden="true"
                className="absolute inset-y-0 bg-muted/30"
                style={{ left: `${pct(bands[0])}%`, width: `${pct(bands[1]) - pct(bands[0])}%` }}
              />
              <div
                className="absolute top-1/2 left-0 h-2.5 -translate-y-1/2 rounded-r-full transition-all duration-200"
                style={{ width: `${pct(item.actual)}%`, backgroundColor: barColor }}
              />
              <div
                aria-hidden="true"
                title={`目标 ${item.target}${unit}`}
                className="absolute inset-y-0.5 w-0.5 -translate-x-1/2 rounded-full bg-foreground"
                style={{ left: `${pct(item.target)}%` }}
              />
            </div>

            <div className="text-right tabular-nums">
              <p className="text-ui-body font-semibold text-foreground">
                {item.actual}
                {unit}
              </p>
              <p
                className="text-[11px] font-medium"
                style={{ color: met ? "var(--ole-accent-lime-subtle-fg)" : "var(--ole-accent-magenta-subtle-fg)" }}
              >
                {delta >= 0 ? `+${delta}` : delta} 较目标
              </p>
            </div>
          </div>
        );
      })}
    </div>
  );
}
