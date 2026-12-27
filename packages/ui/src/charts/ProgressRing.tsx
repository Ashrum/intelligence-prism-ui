"use client";

import { cn } from "../cn.js";
import { Progress } from "../coss/progress.js";
import { NumericText } from "../typography.js";

export interface ProgressRingProps {
  /** Completed amount. Supply a fractional value with max=1 for a ratio. */
  value: number | null;
  /** A missing or non-positive limit shows a count without a progress arc. */
  max?: number | null;
  unit?: string;
  size?: number;
  showValue?: boolean;
  ariaLabel?: string;
  className?: string;
}

// Keep missing, partial, completed and over-limit values distinct even at
// the edges of a whole-percent readout.
function percentText(ratio: number) {
  const rounded = Math.round(ratio * 100);
  if (ratio > 0 && rounded === 0) return "<1%";
  if (ratio < 1 && rounded === 100) return "<100%";
  if (ratio > 1 && (rounded === 100 || !Number.isFinite(rounded))) return ">100%";
  return rounded + "%";
}

export function ProgressRing({
  value, max, unit = "", size = 72, showValue = true, ariaLabel = "完成进度", className,
}: ProgressRingProps) {
  const diameter = Number.isFinite(size) && size > 0 ? size : 72;
  const amount = value !== null && Number.isFinite(value) && value >= 0 ? value : null;
  const limit = max != null && Number.isFinite(max) && max > 0 ? max : null;
  const ratio = amount !== null && limit !== null ? amount / limit : null;
  const over = ratio !== null && ratio > 1;
  const percentage = ratio === null ? null : percentText(ratio);
  const reading = amount === null ? "暂无数据" : limit === null ? amount + unit + "，总量未知"
    : amount + "/" + limit + unit + "，" + percentage + (over ? "，已超出上限" : "");
  const text = percentage ?? (amount === null ? "—" : amount + unit);
  const drawing = (
    <>
      <svg aria-hidden="true" viewBox="0 0 100 100" width={diameter} height={diameter}
        fill="none" strokeWidth="10" className="block">
        <circle cx="50" cy="50" r="44" stroke="var(--ole-accent-blue-subtle-bg)" />
        {ratio !== null && ratio > 0 && (
          <circle data-slot="progress-ring-arc" cx="50" cy="50" r="44" pathLength="100"
            transform="rotate(-90 50 50)" stroke="var(--ole-accent-blue-ui)"
            strokeLinecap="round" strokeDasharray={Math.min(1, ratio) * 100 + " 100"} />
        )}
      </svg>
      {showValue && <NumericText aria-hidden="true" mono={false} slashedZero={false}
        className={cn("absolute inset-0 items-center justify-center font-semibold leading-none",
          over && "text-(--ole-feedback-warning-subtle-fg)")}
        style={{ fontSize: diameter * Math.min(0.22, 0.9 / text.length) }}>{text}</NumericText>}
    </>
  );
  const shared = {
    "data-slot": "progress-ring",
    "data-over": over || undefined,
    title: ariaLabel + "，" + reading,
    className: cn("relative inline-flex shrink-0", className),
    style: { width: diameter, height: diameter },
  };
  return limit !== null && amount !== null ? (
    <Progress {...shared} value={Math.min(amount, limit)} max={limit}
      aria-label={ariaLabel} getAriaValueText={() => reading}>{drawing}</Progress>
  ) : (
    <div {...shared} role="img" aria-label={shared.title}>{drawing}</div>
  );
}
