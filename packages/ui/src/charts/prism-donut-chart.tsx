"use client";

import { useMemo, useState } from "react";
import { cn } from "../cn.js";
import { NumericText } from "../typography.js";
import { seriesColor } from "./chart-tokens.js";

export interface DonutSlice {
  id: string;
  label: string;
  value: number;
  color?: string;
  detail?: string;
  /** Keep a reading visible while preventing selection when it has no target. */
  disabled?: boolean;
}

export interface PrismDonutChartProps {
  slices: readonly DonutSlice[];
  layout?: "bar" | "donut";
  totalLabel?: string;
  /** Called for a selectable slice from its mark or detail button. */
  onSelectSlice?: (id: string) => void;
  legendPlacement?: "below" | "right";
  unit?: string;
  size?: number;
  thickness?: number;
  ariaLabel?: string;
  className?: string;
}

export function PrismDonutChart({
  slices,
  layout = "bar",
  totalLabel = "总计",
  onSelectSlice,
  legendPlacement = "right",
  unit = "",
  size = 216,
  thickness = 18,
  ariaLabel = "比例构成图",
  className,
}: PrismDonutChartProps) {
  const [activeId, setActiveId] = useState<string | null>(null);

  const total = useMemo(() => slices.reduce((sum, s) => sum + (Number.isFinite(s.value) && s.value >= 0 ? s.value : 0), 0), [slices]);
  const radius = (size - thickness) / 2 - 4;
  const circumference = 2 * Math.PI * radius;
  const cx = size / 2;
  const cy = size / 2;

  const segments = useMemo(() => {
    let offset = 0;
    return slices.map((slice, idx) => {
      const valid = Number.isFinite(slice.value) && slice.value >= 0;
      const ratio = total > 0 && valid ? slice.value / total : 0;
      const length = ratio * circumference;
      const gap = slices.length > 1 ? Math.min(5, length * 0.22) : 0;
      const seg = {
        ...slice,
        valid,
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
  const reading = (seg: (typeof segments)[number]) => seg.valid
    ? seg.detail ?? `${seg.percent.toFixed(1)}% (${seg.value}${unit})` : "数值无效，未绘制";
  const select = (seg: (typeof segments)[number]) => {
    if (seg.valid && !seg.disabled) onSelectSlice?.(seg.id);
  };

  if (layout === "bar") {
    return (
      <div
        data-slot="prism-donut-chart"
        data-donut-layout="bar"
        role="group"
        aria-label={ariaLabel}
        onMouseLeave={() => setActiveId(null)}
        className={cn("grid w-full min-w-0 gap-4", className)}
      >
        {/* Modern macOS / GitHub / Vercel horizontal segmented proportion bar */}
        <div className="flex h-4 w-full items-center gap-1 overflow-hidden rounded-full bg-muted/40 p-0.5">
          {segments.filter((seg) => seg.percent > 0).map((seg) => {
            const isActive = activeId === seg.id;
            const dimmed = activeId !== null && !isActive;
            return (
              <button
                key={seg.id}
                type="button"
                aria-label={`${seg.label}：${reading(seg)}`}
                aria-disabled={!!onSelectSlice && (seg.disabled || !seg.valid) || undefined}
                onClick={() => select(seg)}
                onMouseEnter={() => setActiveId(seg.id)}
                onFocus={() => setActiveId(seg.id)}
                onBlur={() => setActiveId(null)}
                className="h-full cursor-pointer rounded-full transition-all duration-150 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ring"
                style={{
                  width: `${seg.percent}%`,
                  backgroundColor: seg.resolvedColor,
                  opacity: dimmed ? 0.32 : 0.96,
                }}
              />
            );
          })}
        </div>

        <ul className="grid grid-cols-1 gap-2.5 sm:grid-cols-2" aria-label="构成明细">
          {segments.map((seg) => {
            const isActive = activeId === seg.id;
            return (
              <li key={seg.id}>
                <button
                  type="button"
                  onMouseEnter={() => setActiveId(seg.id)}
                  onFocus={() => setActiveId(seg.id)}
                  onBlur={() => setActiveId(null)}
                  onClick={() => select(seg)}
                  aria-label={`${seg.label}：${reading(seg)}`}
                  aria-disabled={!!onSelectSlice && (seg.disabled || !seg.valid) || undefined}
                  className={cn(
                    "flex w-full cursor-pointer items-center justify-between gap-3 rounded-xl border px-3.5 py-2.5 text-left transition-colors focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ring",
                    isActive ? "border-ring/45 bg-muted/55" : "border-border/75 bg-card hover:bg-muted/30",
                  )}
                >
                  <span className="inline-flex min-w-0 items-center gap-2 text-ui-body font-medium text-foreground">
                    <span className="size-2.5 shrink-0 rounded-full" style={{ backgroundColor: seg.resolvedColor }} />
                    <span className="truncate">{seg.label}</span>
                  </span>
                  <span className="shrink-0 text-ui-meta tabular-nums text-muted-foreground">
                    {seg.valid ? seg.detail ?? <><NumericText className="font-semibold" unit="%">{seg.percent.toFixed(1)}</NumericText> · <NumericText tone="muted" unit={unit}>{seg.value}</NumericText></> : "数值无效，未绘制"}
                  </span>
                </button>
              </li>
            );
          })}
        </ul>
      </div>
    );
  }

  return (
    <div
      data-slot="prism-donut-chart"
      data-donut-layout="donut"
      onMouseLeave={() => setActiveId(null)}
      className={cn("mx-auto flex w-full min-w-0 flex-col items-center justify-center gap-6", legendPlacement === "right" && "sm:flex-row sm:gap-8", className)}
    >
      <div className="relative shrink-0" style={{ width: size, height: size }}>
        <svg width={size} height={size} viewBox={`0 0 ${size} ${size}`} role={onSelectSlice ? "group" : "img"} aria-label={ariaLabel} className="block -rotate-90">
          <circle
            cx={cx}
            cy={cy}
            r={radius}
            fill="none"
            stroke="var(--ole-surface-layer-2)"
            strokeWidth={thickness}
          />
          {segments.filter((seg) => seg.percent > 0).map((seg) => {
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
                strokeLinecap="round"
                strokeOpacity={dimmed ? 0.35 : 0.96}
                onMouseEnter={() => setActiveId(seg.id)}
                onFocus={() => setActiveId(seg.id)}
                onBlur={() => setActiveId(null)}
                onClick={() => select(seg)}
                onKeyDown={(event) => {
                  if (event.key === "Enter" || event.key === " ") { event.preventDefault(); select(seg); }
                }}
                role={onSelectSlice && seg.valid && !seg.disabled && seg.value > 0 ? "button" : undefined}
                tabIndex={onSelectSlice && seg.valid && !seg.disabled && seg.value > 0 ? 0 : undefined}
                aria-label={onSelectSlice && seg.valid && !seg.disabled && seg.value > 0 ? `${seg.label}：${reading(seg)}` : undefined}
                className="cursor-pointer transition-all duration-150 focus-visible:outline-2 focus-visible:outline-ring"
              />
            );
          })}
        </svg>

        <div className="pointer-events-none absolute inset-0 flex flex-col items-center justify-center px-6 text-center tabular-nums">
          <span className="truncate text-ui-meta text-muted-foreground">{active ? active.label : totalLabel}</span>
          <NumericText className="mt-0.5 text-2xl leading-tight font-semibold tracking-tight">
            {active ? active.valid ? `${active.percent.toFixed(1)}%` : "无效值" : `${total}${unit}`}
          </NumericText>
          <NumericText tone="muted" className="text-[11px]">
            {active ? active.valid ? `${active.value}${unit}` : "未绘制" : `${slices.length} 项`}
          </NumericText>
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
                onClick={() => select(seg)}
                aria-label={`${seg.label}：${reading(seg)}`}
                aria-disabled={!!onSelectSlice && (seg.disabled || !seg.valid) || undefined}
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
                    {seg.valid ? seg.detail ?? <><NumericText className="font-semibold" unit="%">{seg.percent.toFixed(1)}</NumericText> · <NumericText tone="muted" unit={unit}>{seg.value}</NumericText></> : "数值无效，未绘制"}
                  </span>
                </div>
                <div className="h-1.5 w-full overflow-hidden rounded-full bg-muted">
                  <div
                    className="h-full rounded-full transition-all duration-200"
                    style={{ width: `${seg.percent}%`, backgroundColor: seg.resolvedColor }}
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
