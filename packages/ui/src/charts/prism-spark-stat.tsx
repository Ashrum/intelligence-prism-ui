"use client";

import { ArrowDownRight, ArrowUpRight, Minus } from "lucide-react";
import { useId, useState, type ReactNode } from "react";
import { cn } from "../cn.js";
import { NumericText } from "../typography.js";
import { Badge } from "../coss/badge.js";
import { Card } from "../coss/card.js";
import { Skeleton } from "../coss/skeleton.js";
import { buildAreaPath, buildMonotonePath, seriesColor, type ChartPoint } from "./chart-tokens.js";

export interface SparkStatDatum {
  label: string;
  value: number;
}

export interface PrismSparkStatProps {
  label: string;
  value: string;
  unit?: string;
  delta?: { label: string; tone?: "positive" | "negative" | "neutral" };
  meta?: string;
  data?: readonly SparkStatDatum[];
  variant?: "area" | "bar";
  color?: string;
  seriesIndex?: number;
  loading?: boolean;
  loadingLabel?: string;
  valueFormatter?: (value: number) => string;
  className?: string;
}

export function PrismSparkStat({
  label,
  value,
  unit,
  delta,
  meta,
  data = [],
  variant = "area",
  color,
  seriesIndex = 0,
  loading = false,
  loadingLabel,
  valueFormatter = (v) => String(v),
  className,
}: PrismSparkStatProps) {
  const gradientId = useId().replace(/:/g, "");
  const [activeIndex, setActiveIndex] = useState<number | null>(null);
  const strokeColor = seriesColor(seriesIndex, color);

  if (loading) {
    return (
      <Card
        data-slot="prism-spark-stat"
        role="status"
        aria-busy="true"
        aria-label={loadingLabel?.trim() || "统计数据加载中"}
        className={cn(
          "grid min-w-0 gap-3 rounded-(--ole-radius-floating) border-border bg-card p-4 shadow-(--ole-shadow-tooltip)",
          className,
        )}
      >
        <div className="flex items-center justify-between gap-2">
          <Skeleton aria-hidden="true" className="h-3.5 w-20" />
          <Skeleton aria-hidden="true" className="h-5 w-14 rounded-full" />
        </div>
        <Skeleton aria-hidden="true" className="h-7 w-24" />
        <Skeleton aria-hidden="true" className="h-10 w-full rounded-md" />
      </Card>
    );
  }

  const width = 200;
  const height = 44;
  const padX = 4;
  const padY = 5;
  const values = data.map((d) => d.value);
  const min = values.length ? Math.min(...values) : 0;
  const max = values.length ? Math.max(...values) : 1;
  const range = max - min || 1;

  const points: ChartPoint[] = data.map((d, i) => ({
    x: data.length <= 1 ? width / 2 : padX + (i / (data.length - 1)) * (width - padX * 2),
    y: height - padY - ((d.value - min) / range) * (height - padY * 2),
  }));

  const linePath = variant === "area" ? buildMonotonePath(points) : "";
  const areaPath = variant === "area" ? buildAreaPath(linePath, points, height - 1) : "";
  const hovered = activeIndex !== null ? data[activeIndex] : null;
  const detail = hovered?.label ?? meta;
  const reading = hovered ? valueFormatter(hovered.value) : value;
  const hasPercentSign = reading.endsWith("%");
  const activePoint = activeIndex !== null ? points[activeIndex] : points[points.length - 1];

  const deltaVariant =
    delta?.tone === "positive" ? "success" : delta?.tone === "negative" ? "error" : "secondary";
  const DeltaIcon =
    delta?.tone === "positive" ? ArrowUpRight : delta?.tone === "negative" ? ArrowDownRight : Minus;

  return (
    <Card
      render={<article />}
      data-slot="prism-spark-stat"
      className={cn(
        "group relative grid min-w-0 content-between gap-2.5 rounded-(--ole-radius-floating) border-border bg-card p-4 text-card-foreground shadow-(--ole-shadow-tooltip) transition-colors hover:border-ring/35",
        className,
      )}
    >
      <div className="flex items-center justify-between gap-2">
        <span className="truncate text-ui-meta font-medium text-muted-foreground">{label}</span>
        {delta && (
          <Badge variant={deltaVariant} size="sm" className="shrink-0 gap-0.5 tabular-nums">
            <DeltaIcon className="size-3" aria-hidden="true" />
            <NumericText className="text-inherit">{delta.label}</NumericText>
          </Badge>
        )}
      </div>

      <div className="flex min-w-0 flex-wrap items-baseline justify-between gap-x-2 gap-y-1">
        <div data-slot="spark-stat-reading" className="inline-flex max-w-full shrink-0 items-baseline gap-0.5 whitespace-nowrap">
          <NumericText className="text-2xl leading-none font-semibold tracking-tight tabular-nums">
            {hasPercentSign ? reading.slice(0, -1) : reading}
          </NumericText>
          {hasPercentSign && <span className="text-sm font-medium leading-none text-muted-foreground">%</span>}
          {unit && <span className="ml-0.5 shrink-0 text-ui-meta text-muted-foreground">{unit}</span>}
        </div>
        {detail && (
          <span title={detail} className="min-w-0 flex-[1_1_7rem] truncate text-right text-ui-meta text-muted-foreground">
            {/[0-9]/.test(detail) ? <NumericText className="inline text-inherit tabular-nums">{detail}</NumericText> : detail}
          </span>
        )}
      </div>

      {data.length > 0 && (
        <div
          className="relative h-11 w-full select-none"
          onMouseLeave={() => setActiveIndex(null)}
        >
          <svg
            viewBox={`0 0 ${width} ${height}`}
            preserveAspectRatio="none"
            className="h-full w-full overflow-visible"
            role="img"
            aria-label={`${label}迷你趋势图`}
          >
            {variant === "area" ? (
              <>
                <defs>
                  <linearGradient id={gradientId} x1="0" y1="0" x2="0" y2="1">
                    <stop offset="0%" stopColor={strokeColor} stopOpacity={0.22} />
                    <stop offset="100%" stopColor={strokeColor} stopOpacity={0} />
                  </linearGradient>
                </defs>
                {areaPath && <path d={areaPath} fill={`url(#${gradientId})`} />}
                {linePath && (
                  <path
                    d={linePath}
                    fill="none"
                    stroke={strokeColor}
                    strokeWidth={1.8}
                    strokeLinecap="round"
                    strokeLinejoin="round"
                    vectorEffect="non-scaling-stroke"
                  />
                )}
                {activePoint && activeIndex !== null && (
                  <line
                    x1={activePoint.x}
                    y1={2}
                    x2={activePoint.x}
                    y2={height - 2}
                    stroke="var(--ole-border-subtle)"
                    strokeDasharray="2 2"
                    vectorEffect="non-scaling-stroke"
                  />
                )}
              </>
            ) : (
              data.map((item, index) => {
                const barSlot = (width - padX * 2) / data.length;
                const barWidth = Math.max(4, Math.min(54, barSlot * 0.56));
                const showMicroLabels = data.length <= 3;
                const labelOffset = showMicroLabels ? 12 : 0;
                const maxBarH = Math.max(8, height - padY * 2 - labelOffset);
                const barHeight = Math.max(6, ((item.value - Math.min(0, min)) / (max - Math.min(0, min) || 1)) * maxBarH);
                const x = padX + index * barSlot + (barSlot - barWidth) / 2;
                const y = height - padY - labelOffset - barHeight;
                const isActive = activeIndex === index || (activeIndex === null && index === data.length - 1);
                return (
                  <rect
                    key={item.label}
                    x={x}
                    y={y}
                    width={barWidth}
                    height={barHeight}
                    rx={3}
                    fill={strokeColor}
                    fillOpacity={isActive ? 0.36 : 0.16}
                  />
                );
              })
            )}
          </svg>
          {variant === "area" && data.length === 1 && activePoint && (
            <span aria-hidden="true" className="pointer-events-none absolute left-1/2 size-1.5 -translate-1/2 rounded-full"
              style={{ top: activePoint.y, backgroundColor: strokeColor }} />
          )}
          {variant === "bar" && data.length <= 3 && (
            <div className="pointer-events-none absolute inset-x-0 bottom-0 flex">
              {data.map((item, index) => {
                const isActive = activeIndex === index || (activeIndex === null && index === data.length - 1);
                return (
                  <span
                    key={item.label}
                    className={cn(
                      "flex-1 truncate text-center text-[10px] leading-none",
                      isActive ? "font-medium text-foreground" : "text-muted-foreground",
                    )}
                  >
                    {item.label}
                  </span>
                );
              })}
            </div>
          )}
          <div className="absolute inset-0 flex">
            {data.map((item, index) => (
              <button
                key={item.label}
                type="button"
                aria-label={`${item.label}：${valueFormatter(item.value)}${unit ?? ""}`}
                onMouseEnter={() => setActiveIndex(index)}
                onFocus={() => setActiveIndex(index)}
                onBlur={() => setActiveIndex(null)}
                className="h-full flex-1 cursor-crosshair rounded-sm bg-transparent focus-visible:outline-2 focus-visible:-outline-offset-2 focus-visible:outline-ring"
              />
            ))}
          </div>
        </div>
      )}
    </Card>
  );
}

export interface PrismSparkStatGridProps {
  children: ReactNode;
  className?: string;
  /** An adaptive grid fills the available container with only as many columns as needed. */
  layout?: "standard" | "adaptive";
}

export function PrismSparkStatGrid({ children, className, layout = "standard" }: PrismSparkStatGridProps) {
  if (layout === "standard") {
    return (
      <div data-slot="prism-spark-stat-grid"
        className={cn("grid min-w-0 grid-cols-1 gap-3 sm:grid-cols-2 lg:grid-cols-4", className)}>
        {children}
      </div>
    );
  }

  return (
    <div
      data-slot="prism-spark-stat-grid"
      className={cn("@container min-w-0", className)}
    >
      <div
        data-slot="prism-spark-stat-grid-columns"
        className="grid min-w-0 grid-cols-1 gap-3 @min-[30rem]:grid-cols-[repeat(auto-fit,minmax(max(14rem,calc((100%_-_2.25rem)/4)),1fr))]"
      >
        {children}
      </div>
    </div>
  );
}
