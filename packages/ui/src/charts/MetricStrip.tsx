import type { ReactNode } from "react";
import { Skeleton } from "../coss/skeleton.js";
import { cn } from "../cn.js";
import { NumericText, type NumericTextTone } from "../typography.js";

export interface StripMetric {
  id: string;
  label: string;
  value: number | string | null;
  unit?: string;
  tone?: NumericTextTone;
  detail?: ReactNode;
}
export interface MetricStripProps {
  ariaLabel: string;
  metrics: readonly StripMetric[];
  /** Keep the metric descriptors in place while fetching values. Supply a
   * detail placeholder when the result includes a single line of metadata. */
  loading?: boolean;
  className?: string;
}

/** A compact definition list for measured values without generated sparklines. */
export function MetricStrip({ ariaLabel, metrics, loading = false, className }: MetricStripProps) {
  if (!metrics.length) return <div role="status" data-slot="metric-strip">{ariaLabel} · {loading ? "正在加载" : "暂无数据"}</div>;
  return <>
    {loading && <span role="status" className="sr-only">正在加载{ariaLabel}</span>}
    <dl data-slot="metric-strip" aria-label={ariaLabel} aria-busy={loading} className={cn(
      "m-0 grid min-w-0 grid-cols-[repeat(auto-fit,minmax(min(100%,9rem),1fr))] gap-px overflow-hidden rounded-lg border border-border bg-border",
      className,
    )}>
      {metrics.map(({ id, label, value, unit, tone, detail }) => {
        const missing = value === null || (typeof value === "number" ? !Number.isFinite(value) : !value.trim());
        return <div key={id} className="grid min-w-0 content-start gap-1 bg-card p-3 wrap-anywhere">
          <dt className="text-ui-meta text-(--ole-text-secondary)">{label}</dt>
          <dd className="m-0 grid min-h-7 content-center justify-items-start text-xl font-semibold text-card-foreground">
            {loading ? <Skeleton aria-hidden="true" className="h-4 w-16 max-w-full" />
              : missing ? <span aria-label="未记录">—</span> : <NumericText tone={tone} unit={unit}>{value}</NumericText>}
          </dd>
          {detail != null && <dd className="m-0 grid min-h-(--ole-typography-scale-metadata-line-height) content-center text-ui-meta text-(--ole-text-secondary)">
            {loading ? <Skeleton aria-hidden="true" className="h-2 w-3/4" /> : detail}
          </dd>}
        </div>;
      })}
    </dl>
  </>;
}
