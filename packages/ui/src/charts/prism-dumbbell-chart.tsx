"use client";

import { cn } from "../cn.js";
import { NumericText } from "../typography.js";

export interface DumbbellRow<Reading extends number | null = number> {
  id: string;
  label: string;
  before: Reading;
  after: Reading;
}

export interface PrismDumbbellChartProps<Reading extends number | null = number> {
  rows: readonly DumbbellRow<Reading>[];
  beforeLabel?: string;
  afterLabel?: string;
  domain?: readonly [number, number];
  improvementDirection?: "increase" | "decrease";
  unit?: string;
  ariaLabel?: string;
  className?: string;
}

function present(value: number | null): value is number {
  return value !== null && Number.isFinite(value);
}

export function PrismDumbbellChart<Reading extends number | null = number>({
  rows,
  beforeLabel = "讲评前",
  afterLabel = "补练后",
  domain = [40, 100],
  improvementDirection = "increase",
  unit = "%",
  ariaLabel = "前后测哑铃变化图",
  className,
}: PrismDumbbellChartProps<Reading>) {
  const [minVal, maxVal] = domain;
  const span = maxVal - minVal || 1;
  const pct = (value: number) => Math.min(100, Math.max(0, ((value - minVal) / span) * 100));
  const ticks = [...new Set([minVal, Math.round(minVal + span / 3), Math.round(minVal + (span * 2) / 3), maxVal])];

  return (
    <div data-slot="prism-dumbbell-chart" role="group" aria-label={ariaLabel} className={cn("min-w-0 overflow-x-auto", className)}>
      <div className="grid min-w-[19rem] gap-2.5">
        <div className="grid grid-cols-[minmax(5rem,9rem)_minmax(5rem,1fr)_5.25rem] items-center gap-3 px-2 text-[11px] text-muted-foreground">
          <span>诊断资产</span>
          <div className="flex justify-between">
            {ticks.map((tick) => <NumericText key={tick} tone="muted" unit={unit}>{tick}</NumericText>)}
          </div>
          <span className="text-right">变化幅度</span>
        </div>

        <ul className="grid gap-1.5">
          {rows.map((row) => {
            const from = present(row.before) ? pct(row.before) : null;
            const to = present(row.after) ? pct(row.after) : null;
            const delta = present(row.before) && present(row.after) ? Number((row.after - row.before).toFixed(1)) : null;
            const directionalDelta = (delta ?? 0) * (improvementDirection === "decrease" ? -1 : 1);
            const result = delta === null ? "incomplete" : directionalDelta > 0 ? "improved" : directionalDelta < 0 ? "declined" : "unchanged";
            const tone = result === "improved" ? "positive" : result === "declined" ? "negative" : "muted";
            const accent = result === "improved" ? "var(--ole-accent-blue-ui)" :
              result === "declined" ? "var(--ole-accent-magenta-ui)" : "var(--ole-text-secondary)";
            return (
              <li key={row.id} data-dumbbell-state={result}
                className="grid grid-cols-[minmax(5rem,9rem)_minmax(5rem,1fr)_5.25rem] items-center gap-3 rounded-lg px-2 py-2 hover:bg-muted/30">
                <div className="min-w-0">
                  <p className="text-ui-body font-medium text-foreground">{row.label}</p>
                  <p className="text-[11px] text-muted-foreground">
                    {beforeLabel} {present(row.before) ? <NumericText tone="muted" unit={unit}>{row.before}</NumericText> : "缺失"}
                    {" → "}{afterLabel} {present(row.after) ? <NumericText tone="muted" unit={unit}>{row.after}</NumericText> : "缺失"}
                  </p>
                </div>
                <div className="relative h-6 w-full" aria-hidden="true">
                  <div className="absolute inset-x-0 top-1/2 h-px -translate-y-1/2 bg-border" />
                  {from !== null && to !== null && (
                    <span data-slot="dumbbell-connection" className="absolute top-1/2 h-1.5 -translate-y-1/2 rounded-full"
                      style={{ left: Math.min(from, to) + "%", width: Math.abs(to - from) + "%", backgroundColor: accent }} />
                  )}
                  {from !== null && (
                    <span data-slot="dumbbell-before" className="absolute top-1/2 z-10 size-3 -translate-x-1/2 -translate-y-1/2 rounded-full border-2 border-muted-foreground bg-card"
                      style={{ left: from + "%" }} />
                  )}
                  {to !== null && (
                    <span data-slot="dumbbell-after" className="absolute top-1/2 size-3.5 -translate-x-1/2 -translate-y-1/2 rounded-full border-2 border-card shadow-xs"
                      style={{ left: to + "%", backgroundColor: accent }} />
                  )}
                </div>
                <div className="grid justify-items-end gap-0.5 text-right text-ui-meta text-muted-foreground">
                  {delta === null ? "待补测" : (
                    <>
                      <NumericText tone={tone} unit={unit} className="font-semibold">{delta > 0 ? "+" + delta : delta}</NumericText>
                      <span>{result === "improved" ? "改善" : result === "declined" ? "退步" : "持平"}</span>
                    </>
                  )}
                </div>
              </li>
            );
          })}
        </ul>
      </div>
    </div>
  );
}
