"use client";

import { cn } from "../cn.js";
import { Button } from "../coss/button.js";
import { NumericText } from "../typography.js";

const ink = {
  info: "var(--ole-accent-blue-ui)",
  positive: "var(--ole-accent-lime-ui)",
  attention: "var(--ole-accent-magenta-ui)",
  warning: "var(--ole-feedback-warning-ui)",
  muted: "var(--ole-text-muted)",
} as const;

export interface UnitDotGroup {
  /** Stable group key. No individual or record identifiers are needed. */
  id: string;
  label: string;
  count: number;
  /** Muted groups use an open circle, for example for missing observations. */
  tone?: keyof typeof ink;
}

export interface UnitDotChartProps {
  ariaLabel: string;
  groups: readonly UnitDotGroup[];
  /** An optional list of group keys in display order, one per unit. */
  order?: readonly string[];
  unit?: string;
  columns?: number;
  /** Controlled selection. Selecting the active group again clears it. */
  selectedId?: string | null;
  onSelect?: (id: string | null) => void;
  compact?: boolean;
  className?: string;
}

// This is a unit chart, never a rounded sample. Use exact legend totals for
// oversized populations instead of creating an unbounded number of DOM nodes.
const maxDots = 1200;

function distribution(groups: readonly UnitDotGroup[], order?: readonly string[]) {
  const byId = new Map<string, UnitDotGroup>();
  let total = 0;
  for (const group of groups) {
    if (!group.id.trim() || byId.has(group.id) || !group.label.trim()
      || !Number.isSafeInteger(group.count) || group.count < 0) return null;
    byId.set(group.id, group);
    total += group.count;
  }
  if (!Number.isSafeInteger(total)) return null;
  if (order) {
    if (order.length !== total) return null;
    const remaining = new Map(groups.map(({ id, count }) => [id, count]));
    for (const id of order) {
      const count = remaining.get(id);
      if (!count) return null;
      remaining.set(id, count - 1);
    }
  }
  const dots = total > maxDots
    ? []
    : order
      ? order.map((id) => byId.get(id)!)
      : groups.flatMap((group) => Array.from({ length: group.count }, () => group));
  return { total, dots, byId };
}

function Dot({ tone = "info", dimmed }: { tone?: UnitDotGroup["tone"]; dimmed?: boolean }) {
  const color = dimmed ? "var(--ole-border-strong)" : ink[tone];
  return (
    <span
      aria-hidden="true"
      data-tone={tone}
      className="block aspect-square w-full rounded-full"
      style={tone === "muted" ? { border: `1.5px solid ${color}` } : { backgroundColor: color }}
    />
  );
}

export function UnitDotChart({
  ariaLabel,
  groups,
  order,
  unit = "个",
  columns = 15,
  selectedId,
  onSelect,
  compact = false,
  className,
}: UnitDotChartProps) {
  const data = distribution(groups, order);
  if (!data?.total) {
    return (
      <div data-slot="unit-dot-chart" role="status" className={cn("text-ui-body text-muted-foreground", className)}>
        {ariaLabel} · {data ? "暂无数据" : "请核对分组与数量"}
      </div>
    );
  }
  const { dots, total, byId } = data;
  const active = selectedId && byId.get(selectedId)?.count ? selectedId : null;
  const width = Math.min(total, Number.isSafeInteger(columns) && columns > 0 ? columns : 15);
  return (
    <div
      data-slot="unit-dot-chart"
      role="group"
      aria-label={ariaLabel}
      className={cn("flex min-w-0 flex-wrap items-center text-foreground", compact ? "gap-3" : "gap-5", className)}
    >
      <div className={cn("grid min-w-0 max-w-full gap-2", !compact && "justify-items-center")}>
        {dots.length > 0 && (
          <div
            data-slot="unit-dot-grid"
            aria-hidden="true"
            className="grid max-w-full items-center justify-items-center"
            style={{
              width: width * (compact ? 12 : 16),
              gridTemplateColumns: `repeat(${width}, minmax(0, 1fr))`,
            }}
          >
            {dots.map((group, i) => (
              <span key={i} data-unit-group={group.id} className="block w-2/3">
                <Dot tone={group.tone} dimmed={active !== null && active !== group.id} />
              </span>
            ))}
          </div>
        )}
        <div className="text-ui-meta text-muted-foreground">
          {dots.length ? "每点" : "仅列分组统计"}
          {dots.length > 0 && <NumericText unit={unit}>1</NumericText>}
          {" · 共 "}<NumericText unit={unit}>{total}</NumericText>
        </div>
      </div>
      <ul className={cn("m-0 flex min-w-0 flex-wrap items-center p-0", compact ? "gap-1" : "gap-3")}>
        {groups.map(({ id, label, count, tone }) => {
          const selected = active === id;
          const rate = (100 * count / total).toFixed(1) + "%";
          const key = (
            <>
              <span className="inline-flex min-w-0 items-center gap-1.5 text-ui-body">
                <span className="w-2 shrink-0"><Dot tone={tone} /></span>
                <span className="wrap-anywhere">{label}</span>
              </span>
              <span className="flex flex-wrap items-baseline gap-1.5">
                <NumericText unit={unit} className="font-semibold">{count}</NumericText>
                {!compact && <NumericText className="text-ui-meta text-muted-foreground">{rate}</NumericText>}
              </span>
            </>
          );
          const layout = compact ? "flex flex-wrap items-center gap-2" : "grid justify-items-start gap-1";
          return (
            <li key={id} className="min-w-0 max-w-full">
              {onSelect ? (
                <Button
                  type="button"
                  size="sm"
                  variant={selected ? "secondary" : "ghost"}
                  className={cn("min-w-0 max-w-full whitespace-normal py-1", layout)}
                  disabled={!count}
                  aria-pressed={selected}
                  aria-label={`${label}，${count}${unit}，占 ${rate}`}
                  onClick={() => onSelect(selected ? null : id)}
                >
                  {key}
                </Button>
              ) : (
                <div className={cn(layout, "px-1 py-1")}>{key}</div>
              )}
            </li>
          );
        })}
      </ul>
    </div>
  );
}
