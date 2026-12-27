"use client";

import { cn } from "../cn.js";
import { Button } from "../coss/button.js";
import { NumericText } from "../typography.js";

export interface CapsuleBarDatum {
  id: string;
  label: string;
  /** A missing observation is distinct from an observed zero. */
  value: number | null;
  /** Override the shared scale. Null means the limit is unknown. */
  max?: number | null;
}

export interface CapsuleBarChartProps {
  items: readonly CapsuleBarDatum[];
  /** Omit to scale by the largest observation. Null leaves readings unscaled. */
  max?: number | null;
  unit?: string;
  /** Track height in CSS pixels, excluding labels. */
  height?: number;
  showLabels?: boolean;
  showValues?: boolean;
  valueFormatter?: (value: number) => string;
  selectedId?: string | null;
  onSelect?: (id: string) => void;
  ariaLabel?: string;
  className?: string;
}

function valid(value: number | null): value is number {
  return value !== null && Number.isFinite(value) && value >= 0;
}

export function CapsuleBarChart({
  items, max, unit = "", height = 112, showLabels = true, showValues = true,
  valueFormatter = String, selectedId, onSelect, ariaLabel = "分类数量", className,
}: CapsuleBarChartProps) {
  const ceiling = max === undefined
    ? items.reduce((peak, item) => valid(item.value) ? Math.max(peak, item.value) : peak, 0)
    : max;
  const trackHeight = Number.isFinite(height) && height > 0 ? height : 112;
  return (
    <div data-slot="capsule-bar-chart" role="group" aria-label={ariaLabel}
      className={cn("@container min-w-0 overflow-x-auto text-ui-meta", className)}>
      {!items.length ? <p className="text-muted-foreground">暂无数据</p> : (
        <ul className="m-0 grid list-none grid-flow-col gap-0.5 p-0 @sm:gap-1" style={{ gridAutoColumns: "minmax(max-content, 1fr)" }}>
          {items.map(({ id, label, value, max: itemMax }) => {
            const ceilingValue = itemMax === undefined ? ceiling : itemMax;
            const limit = valid(ceilingValue) && ceilingValue > 0 ? ceilingValue : null;
            const amount = valid(value) ? value : null;
            const fraction = amount !== null && limit !== null ? amount / limit : null;
            const over = fraction !== null && fraction > 1;
            const selected = selectedId === id;
            const showLimit = itemMax !== undefined || over;
            const text = amount === null ? "—" : valueFormatter(amount)
              + (limit !== null && showLimit ? "/" + valueFormatter(limit) : "");
            const reading = amount === null ? "暂无数据" : String(amount)
              + (limit !== null && showLimit ? "/" + limit : "") + unit
              + (over ? "，已超出上限" : limit === null && (itemMax !== undefined || max !== undefined) ? "，上限未知" : "");
            const description = label + "，" + reading;
            const content = (
              <>
                {showValues && <NumericText mono={false} slashedZero={false} unit={amount === null ? undefined : unit}
                  className={cn("font-medium", over && "text-(--ole-feedback-warning-subtle-fg)")}>{text}</NumericText>}
                <span aria-hidden="true" data-slot="capsule-track"
                  className={cn("flex w-5 items-end rounded-full bg-(--ole-accent-blue-subtle-bg)",
                    fraction === null && amount !== 0 && "border border-dashed border-(--ole-text-muted) bg-transparent",
                    selected && "outline-2 outline-offset-2 outline-(--ole-accent-blue-text)")}
                  style={{ height: trackHeight }}>
                  {fraction !== null && fraction > 0 && (
                    <span data-slot="capsule-fill" className={cn("w-full rounded-full",
                      selected ? "bg-(--ole-accent-blue-text)" : "bg-(--ole-accent-blue-ui)")}
                      style={{ height: Math.min(1, fraction) * 100 + "%" }} />
                  )}
                </span>
                {showLabels && <span className={cn("max-w-40 truncate text-(--ole-text-secondary)",
                  selected && "font-semibold text-(--ole-accent-blue-text) underline underline-offset-4")}>{label}</span>}
              </>
            );
            const column = "flex h-auto min-w-8 flex-col items-center justify-center gap-2 px-0.5 py-1 text-ui-meta @sm:min-w-9 @sm:px-1";
            return (
              <li key={id} data-selected={selected || undefined} data-over={over || undefined} title={description}>
                {onSelect ? (
                  <Button variant="ghost" focusMode="inset" className={cn(column, "w-full")}
                    aria-pressed={selected} aria-label={description} onClick={() => onSelect(id)}>{content}</Button>
                ) : (
                  <div role="img" aria-label={description} className={column}>{content}</div>
                )}
              </li>
            );
          })}
        </ul>
      )}
    </div>
  );
}
