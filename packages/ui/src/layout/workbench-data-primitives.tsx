"use client";

import type { ComponentProps, ReactNode } from "react";
import { cn } from "../cn.js";
import { Meter, MeterIndicator, MeterTrack, MeterValue } from "../coss/meter.js";
import { NumericText } from "../typography.js";

const statusDotClasses = {
  neutral: "bg-muted-foreground",
  info: "bg-(--ole-feedback-info-ui)",
  warning: "bg-(--ole-feedback-warning-ui)",
  danger: "bg-(--ole-feedback-danger-ui)",
  success: "bg-(--ole-feedback-success-ui)",
};

export type StatusDotBadgeTone = keyof typeof statusDotClasses;

export interface StatusDotBadgeProps extends ComponentProps<"span"> {
  tone?: StatusDotBadgeTone;
  children: ReactNode;
}

export function StatusDotBadge({ tone = "neutral", children, className, ...props }: StatusDotBadgeProps) {
  return (
    <span {...props} data-slot="status-dot-badge" data-tone={tone}
      className={cn("inline-flex items-center gap-1 text-ui-meta", className)}>
      <span aria-hidden="true" className={cn("size-2 shrink-0 rounded-full forced-colors:bg-[CanvasText]", statusDotClasses[tone])} />
      {children}
    </span>
  );
}

export interface ScoreRateMeterProps {
  label: string;
  /** The current percentage on a 0–100 scale. */
  value: number;
  /** The threshold on the same 0–100 scale. */
  target?: number;
  locale?: ComponentProps<typeof Meter>["locale"];
  fractionDigits?: number;
  /** Formats the target clause using the localized percentage. */
  formatTargetText?: (targetText: string) => string;
  "aria-valuetext"?: string;
  className?: string;
}

export function ScoreRateMeter({
  label,
  value,
  target,
  locale,
  fractionDigits = 1,
  formatTargetText,
  "aria-valuetext": valueText,
  className,
}: ScoreRateMeterProps) {
  const threshold = target === undefined || Number.isNaN(target) ? undefined : Math.min(100, Math.max(0, target));
  const format = {
    style: "unit",
    unit: "percent",
    unitDisplay: "narrow",
    minimumFractionDigits: fractionDigits,
    maximumFractionDigits: fractionDigits,
  } satisfies Intl.NumberFormatOptions;
  let targetAnnouncement: string | undefined;
  if (threshold !== undefined && valueText === undefined) {
    const formatter = new Intl.NumberFormat(locale, format);
    const targetText = formatter.format(threshold);
    const isChinese = formatter.resolvedOptions().locale.startsWith("zh");
    targetAnnouncement = formatTargetText?.(targetText) ?? (isChinese ? `目标 ${targetText}` : `target ${targetText}`);
  }

  return (
    <Meter data-slot="score-rate-meter" value={value} locale={locale} format={format} aria-label={label}
      getAriaValueText={(percentage) => valueText ?? (targetAnnouncement === undefined ? percentage : `${percentage} (${targetAnnouncement})`)}
      className={cn("grid grid-cols-[minmax(0,1fr)_auto] items-center gap-(--ole-inline-gap)", className)}>
      <MeterTrack className="relative">
        <MeterIndicator />
        {threshold !== undefined && (
          <span aria-hidden="true" data-slot="score-rate-meter-target"
            className="pointer-events-none absolute inset-y-0 w-[calc(3*var(--ole-border-width))] border-x border-background bg-foreground forced-colors:bg-[CanvasText]"
            style={{ insetInlineStart: `clamp(0%, calc(${threshold}% - var(--ole-border-width)), calc(100% - 3 * var(--ole-border-width)))` }} />
        )}
      </MeterTrack>
      <MeterValue className="text-ui-meta">
        {(percentage) => <NumericText>{percentage}</NumericText>}
      </MeterValue>
    </Meter>
  );
}
