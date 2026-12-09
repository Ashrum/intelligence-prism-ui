"use client";

import { AlertCircle, BarChart3, ChevronDown, ChevronUp, RotateCcw, Table2 } from "lucide-react";
import { useId, useState, type ReactNode } from "react";
import { cn } from "../cn.js";
import { NumericText } from "../typography.js";
import { Badge } from "../coss/badge.js";
import { Button } from "../coss/button.js";
import { Card } from "../coss/card.js";
import { Skeleton } from "../coss/skeleton.js";

export type ChartShellStatus = "ready" | "loading" | "empty" | "error";
export type ChartShellVariant = "card" | "plain";

export interface ChartLegendItem {
  id: string;
  label: string;
  color: string;
  value?: string;
  dashed?: boolean;
  muted?: boolean;
}

export interface ChartDataTableColumn {
  key: string;
  label: string;
  align?: "start" | "end";
}

export interface ChartDataTableRowAction {
  id?: string;
  label: string;
  accessibleLabel?: string;
  selected?: boolean;
  onAction: () => void;
}

export interface ChartShellProps {
  title: string;
  subtitle?: string;
  variant?: ChartShellVariant;
  kpiValue?: string;
  kpiUnit?: string;
  kpiDelta?: { label: string; tone?: "positive" | "negative" | "neutral" };
  controls?: ReactNode;
  legend?: readonly ChartLegendItem[];
  hiddenSeriesIds?: ReadonlySet<string>;
  onToggleSeries?: (id: string) => void;
  status?: ChartShellStatus;
  emptyTitle?: string;
  emptyDescription?: string;
  errorMessage?: string;
  onRetry?: () => void;
  footnote?: string;
  tableColumns?: readonly ChartDataTableColumn[];
  tableRows?: readonly Record<string, string | number>[];
  getTableRowAction?: (row: Record<string, string | number>, index: number) => ChartDataTableRowAction | null | undefined;
  className?: string;
  children: ReactNode;
}

export function ChartShell({
  title,
  subtitle,
  variant = "card",
  kpiValue,
  kpiUnit,
  kpiDelta,
  controls,
  legend,
  hiddenSeriesIds,
  onToggleSeries,
  status = "ready",
  emptyTitle = "暂无可展示的数据",
  emptyDescription = "当前筛选条件下尚无已归档的测评记录。",
  errorMessage = "数据加载失败，请稍后重试。",
  onRetry,
  footnote,
  tableColumns,
  tableRows,
  getTableRowAction,
  className,
  children,
}: ChartShellProps) {
  const headingId = useId();
  const tableId = useId();
  const [tableOpen, setTableOpen] = useState(false);

  const deltaVariant =
    kpiDelta?.tone === "positive" ? "success" : kpiDelta?.tone === "negative" ? "error" : "secondary";

  const isPlain = variant === "plain";
  const content = (
    <>
      <header className={cn(
        "flex flex-wrap items-start justify-between gap-x-4 gap-y-3",
        isPlain ? "pb-3" : "px-5 pt-4 pb-3",
      )}>
        <div className="grid min-w-0 gap-1">
          <div className="flex flex-wrap items-baseline gap-x-2.5 gap-y-1">
            <h3 id={headingId} className="text-ui-title font-semibold tracking-tight text-foreground">
              {title}
            </h3>
            {kpiValue && status === "ready" && (
              <span className="inline-flex items-baseline gap-1 font-semibold text-foreground tabular-nums">
                {isPlain
                  ? <NumericText className="text-xl leading-none tracking-tight">{kpiValue}</NumericText>
                  : <span className="text-xl leading-none tracking-tight">{kpiValue}</span>}
                {kpiUnit && <span className="text-ui-meta font-normal text-muted-foreground">{kpiUnit}</span>}
              </span>
            )}
            {kpiDelta && status === "ready" && (
              <Badge variant={deltaVariant} size="sm" className="tabular-nums">
                {isPlain ? <NumericText className="text-inherit">{kpiDelta.label}</NumericText> : kpiDelta.label}
              </Badge>
            )}
          </div>
          {subtitle && <p className="text-ui-meta text-muted-foreground">{subtitle}</p>}
        </div>
        {controls && <div className="flex shrink-0 flex-wrap items-center gap-2">{controls}</div>}
      </header>

      {legend && legend.length > 0 && status === "ready" && (
        <div
          className={cn("flex flex-wrap items-center gap-x-3 gap-y-1.5", isPlain ? "pb-3" : "px-5 pb-2")}
          role="group"
          aria-label="图例与序列筛选"
        >
          {legend.map((item) => {
            const hidden = hiddenSeriesIds?.has(item.id) ?? false;
            const interactive = Boolean(onToggleSeries);
            const swatch = (
              <span
                aria-hidden="true"
                className={cn("inline-block shrink-0", item.dashed ? "h-0 w-3.5 border-t-2 border-dashed" : "size-2 rounded-full")}
                style={item.dashed ? { borderColor: item.color } : { backgroundColor: item.color }}
              />
            );
            if (!interactive) {
              return (
                <span key={item.id} className="inline-flex items-center gap-1.5 text-ui-meta text-muted-foreground">
                  {swatch}
                  <span>{item.label}</span>
                  {item.value && <strong className="font-medium text-foreground tabular-nums">{item.value}</strong>}
                </span>
              );
            }
            return (
              <button
                key={item.id}
                type="button"
                aria-pressed={!hidden}
                onClick={() => onToggleSeries?.(item.id)}
                className={cn(
                  "inline-flex cursor-pointer items-center gap-1.5 rounded-full border border-transparent px-2 py-0.5 text-ui-meta transition-colors",
                  "hover:bg-muted focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ring",
                  hidden ? "text-muted-foreground/50 line-through" : "text-muted-foreground",
                )}
              >
                {swatch}
                <span>{item.label}</span>
                {item.value && !hidden && (
                  <strong className="font-medium text-foreground tabular-nums">{item.value}</strong>
                )}
              </button>
            );
          })}
        </div>
      )}

      <div className={cn("relative min-w-0", !isPlain && "px-5 pt-1 pb-4")} aria-busy={status === "loading" || undefined}>
        {status === "loading" ? (
          <div className="grid gap-3 py-3" aria-label="图表加载中">
            <div className="flex items-end gap-3 h-48 pt-6">
              {[42, 68, 55, 84, 72, 90, 64].map((height, index) => (
                <Skeleton key={index} className="flex-1 rounded-t-md" style={{ height: `${height}%` }} />
              ))}
            </div>
            <div className="flex justify-between gap-2">
              {[1, 2, 3, 4, 5].map((item) => (
                <Skeleton key={item} className="h-3 w-10 rounded-sm" />
              ))}
            </div>
          </div>
        ) : status === "empty" ? (
          <div className="flex min-h-48 flex-col items-center justify-center gap-2 rounded-lg border border-dashed border-border bg-muted/20 px-4 py-8 text-center">
            <span className="grid size-10 place-items-center rounded-xl border border-border bg-card text-muted-foreground">
              <BarChart3 className="size-4" aria-hidden="true" />
            </span>
            <p className="text-ui-body font-medium text-foreground">{emptyTitle}</p>
            <p className="max-w-xs text-ui-meta text-muted-foreground">{emptyDescription}</p>
          </div>
        ) : status === "error" ? (
          <div
            role="alert"
            className="flex min-h-48 flex-col items-center justify-center gap-3 rounded-lg border border-border bg-muted/20 px-4 py-8 text-center"
          >
            <span className="grid size-10 place-items-center rounded-xl border border-border bg-card text-destructive">
              <AlertCircle className="size-4" aria-hidden="true" />
            </span>
            <p className="text-ui-body font-medium text-foreground">{errorMessage}</p>
            {onRetry && (
              <Button type="button" size="sm" variant="outline" onClick={onRetry}>
                <RotateCcw className="size-3.5" aria-hidden="true" />
                重新加载
              </Button>
            )}
          </div>
        ) : (
          children
        )}
      </div>

      {(footnote || (tableColumns && tableRows && status === "ready")) && (
        <footer className={cn("border-t border-border py-2.5", !isPlain && "bg-muted/25 px-5")}>
          <div className="flex flex-wrap items-center justify-between gap-2">
            <p className="text-ui-meta text-muted-foreground">{footnote ?? ""}</p>
            {tableColumns && tableRows && status === "ready" && (
              <Button
                type="button"
                size="xs"
                variant="ghost"
                aria-expanded={tableOpen}
                aria-controls={tableId}
                onClick={() => setTableOpen((open) => !open)}
                className="text-muted-foreground hover:text-foreground"
              >
                <Table2 className="size-3.5" aria-hidden="true" />
                <span>{tableOpen ? "收起明细数据" : "查看数据"}</span>
                {tableOpen ? <ChevronUp className="size-3.5" aria-hidden="true" /> : <ChevronDown className="size-3.5" aria-hidden="true" />}
              </Button>
            )}
          </div>
          {tableOpen && tableColumns && tableRows && status === "ready" && (
            <div id={tableId} className="mt-2.5 overflow-x-auto rounded-md border border-border bg-card">
              <table className="w-full border-collapse text-ui-meta tabular-nums">
                <thead>
                  <tr className="border-b border-border bg-muted/50 text-muted-foreground">
                    {tableColumns.map((col) => (
                      <th
                        key={col.key}
                        scope="col"
                        className={cn("px-3 py-1.5 font-medium", col.align === "end" ? "text-right" : "text-left")}
                      >
                        {col.label}
                      </th>
                    ))}
                    {getTableRowAction && <th scope="col" className="px-3 py-1.5 text-right font-medium">操作</th>}
                  </tr>
                </thead>
                <tbody className="divide-y divide-border">
                  {tableRows.map((row, index) => {
                    const action = getTableRowAction?.(row, index);
                    return (
                      <tr key={action?.id ?? index} className="transition-colors hover:bg-muted/30">
                        {tableColumns.map((col, colIdx) => (
                          <td
                            key={col.key}
                            className={cn(
                              "px-3 py-1.5",
                              col.align === "end" ? "text-right" : "text-left",
                              colIdx === 0 ? "font-medium text-foreground" : "text-muted-foreground",
                            )}
                          >
                            {row[col.key]}
                          </td>
                        ))}
                        {getTableRowAction && (
                          <td className="px-3 py-1.5 text-right">
                            {action && (
                              <Button type="button" size="sm" variant="ghost" aria-label={action.accessibleLabel}
                                aria-pressed={action.selected} onClick={action.onAction}>
                                {action.label}
                              </Button>
                            )}
                          </td>
                        )}
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            </div>
          )}
        </footer>
      )}
    </>
  );

  if (isPlain) {
    return (
      <section aria-labelledby={headingId} data-slot="chart-shell" data-chart-variant="plain" data-chart-status={status}
        className={cn("min-w-0 text-foreground", className)}>
        {content}
      </section>
    );
  }

  return (
    <Card
      render={<section />}
      aria-labelledby={headingId}
      data-slot="chart-shell"
      data-chart-variant="card"
      data-chart-status={status}
      className={cn(
        "min-w-0 overflow-hidden rounded-(--ole-radius-floating) border-border bg-card text-card-foreground shadow-(--ole-shadow-tooltip)",
        className,
      )}
    >
      {content}
    </Card>
  );
}
