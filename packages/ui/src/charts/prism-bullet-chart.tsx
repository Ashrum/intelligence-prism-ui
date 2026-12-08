"use client";

import { useState } from "react";
import { cn } from "../cn.js";
import { NumericText } from "../typography.js";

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
  ariaLabel = "目标达成基准排行图",
  className,
}: PrismBulletChartProps) {
  const [hoveredId, setHoveredId] = useState<string | null>(null);
  const pct = (v: number) => Math.min(100, Math.max(0, (v / max) * 100));
  const sharedTarget = items[0]?.target ?? 80;
  const targetPct = pct(sharedTarget);

  return (
    <div
      data-slot="prism-bullet-chart"
      role="group"
      aria-label={ariaLabel}
      onMouseLeave={() => setHoveredId(null)}
      className={cn("grid min-w-0 gap-1", className)}
    >
      {/* Top unified target ruler header */}
      <div className="grid grid-cols-[minmax(6.5rem,9rem)_minmax(0,1fr)_5.75rem] items-end gap-3 px-2.5 pb-1 text-[11px] text-muted-foreground tabular-nums">
        <span>班级</span>
        <div className="relative h-5 w-full">
          <span
            className="absolute bottom-0 -translate-x-1/2 rounded-full border border-border bg-card px-2 py-0.5 text-[10.5px] font-medium text-foreground shadow-xs"
            style={{ left: `${targetPct}%` }}
          >
            目标 <NumericText className="text-inherit" unit={unit}>{sharedTarget}</NumericText>
          </span>
        </div>
        <span className="text-right">实际 / 差值</span>
      </div>

      {/* Rows with pixel-exact aligned target guideline */}
      <div className="relative grid gap-1">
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
                "grid grid-cols-[minmax(6.5rem,9rem)_minmax(0,1fr)_5.75rem] items-center gap-3 rounded-lg px-2.5 py-2 transition-colors",
                isActive ? "bg-muted/55" : "hover:bg-muted/30",
              )}
            >
              <div className="min-w-0">
                <p className="truncate text-ui-body font-medium text-foreground">{item.label}</p>
                {item.sublabel && <p className="truncate text-[11px] text-muted-foreground">{item.sublabel}</p>}
              </div>

              {/* Ultra-clean single-rail capsule track with pixel-exact target tick */}
              <div className="relative flex h-5 w-full items-center">
                <span
                  aria-hidden="true"
                  className="pointer-events-none absolute -inset-y-2.5 w-px -translate-x-1/2 border-l border-dashed border-foreground/35"
                  style={{ left: `${pct(item.target)}%` }}
                />
                <div className="relative h-2.5 w-full overflow-hidden rounded-full bg-muted/60">
                  <div
                    className="h-full rounded-full transition-all duration-200"
                    style={{ width: `${pct(item.actual)}%`, backgroundColor: barColor }}
                  />
                </div>
                <span
                  aria-hidden="true"
                  title={`目标 ${item.target}${unit}`}
                  className="pointer-events-none absolute top-0.5 bottom-0.5 w-0.5 -translate-x-1/2 rounded-full bg-foreground/85"
                  style={{ left: `${pct(item.target)}%` }}
                />
              </div>

              <div className="text-right tabular-nums">
                <p><NumericText className="text-ui-body font-semibold" unit={unit}>{item.actual}</NumericText></p>
                <p
                  className="text-[11px] font-medium"
                  style={{ color: met ? "var(--ole-accent-lime-subtle-fg)" : "var(--ole-accent-magenta-subtle-fg)" }}
                >
                  <NumericText className="text-inherit" unit={unit}>{delta >= 0 ? `+${delta}` : delta}</NumericText>
                </p>
              </div>
            </div>
          );
        })}
      </div>
    </div>
  );
}
