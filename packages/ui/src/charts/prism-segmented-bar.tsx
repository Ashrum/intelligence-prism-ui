"use client";

import { useEffect, useRef, useState } from "react";
import { cn } from "../cn.js";
import { Button } from "../coss/button.js";

export type PrismSegmentTone = "neutral" | "info" | "success" | "warning" | "destructive" | "chart-1" | "chart-2" | "chart-3" | "chart-4" | "chart-5";
export interface PrismSegment {
  id: string;
  label: string;
  value: number;
  tone?: PrismSegmentTone;
  color?: string;
  description?: string;
}
export type PrismSegmentShareFormatter = (value: number, total: number, segment: PrismSegment | undefined) => { text: string; ariaText?: string };
export interface PrismSegmentedBarProps {
  label: string;
  segments: readonly PrismSegment[];
  total?: number;
  unit?: string;
  legend?: "none" | "below";
  size?: "sm" | "default";
  valueFormatter?: (value: number, segment: PrismSegment) => string;
  shareFormatter?: PrismSegmentShareFormatter;
  percentDecimals?: 0 | 1;
  onSelect?: (segment: PrismSegment) => void;
  className?: string;
}

const toneClasses: Record<PrismSegmentTone, string> = {
  neutral: "bg-muted-foreground", info: "bg-info", success: "bg-success", warning: "bg-warning", destructive: "bg-destructive",
  "chart-1": "bg-chart-1", "chart-2": "bg-chart-2", "chart-3": "bg-chart-3", "chart-4": "bg-chart-4", "chart-5": "bg-chart-5",
};

/** Compact part-to-whole display. A supplied total includes any unclassified remainder. */
export function PrismSegmentedBar({ label, segments, total, unit = "", legend = "below", size = "default", valueFormatter,
  shareFormatter, percentDecimals = 1, onSelect, className }: PrismSegmentedBarProps) {
  const track = useRef<HTMLDivElement>(null);
  const [trackWidth, setTrackWidth] = useState(0);
  useEffect(() => {
    const node = track.current;
    if (!node) return;
    const measure = () => setTrackWidth(node.getBoundingClientRect().width);
    measure();
    if (typeof ResizeObserver === "undefined") return;
    const observer = new ResizeObserver(measure);
    observer.observe(node);
    return () => observer.disconnect();
  }, []);
  const valid = segments.filter((s) => Number.isFinite(s.value) && s.value >= 0);
  const invalid = segments.length - valid.length;
  const sum = valid.reduce((n, s) => n + s.value, 0);
  const overflow = !Number.isFinite(sum);
  const invalidTotal = total !== undefined && (!Number.isFinite(total) || total < sum || total < 0);
  const effectiveTotal = overflow ? 0 : total !== undefined && !invalidTotal ? total : sum;
  const remainder = Math.max(0, effectiveTotal - sum);
  const percent = (value: number, segment?: PrismSegment) => {
    if (overflow) return { text: "占比不可计算" };
    const custom = shareFormatter?.(value, effectiveTotal, segment);
    if (custom) return custom;
    const ratio = effectiveTotal > 0 ? value / effectiveTotal : 0;
    const text = percentDecimals === 1 && ratio > 0 && ratio < .001 ? "<0.1%" : `${(ratio * 100).toFixed(percentDecimals)}%`;
    return { text };
  };
  const rows = valid.map((segment) => {
    const share = percent(segment.value, segment);
    const amount = `${valueFormatter?.(segment.value, segment) ?? segment.value}${unit ? ` ${unit}` : ""}`;
    return { segment, share, amount, width: effectiveTotal ? segment.value / effectiveTotal * 100 : 0,
      accessible: `${segment.label} ${amount} ${share.ariaText ?? share.text}${segment.description ? `；${segment.description}` : ""}` };
  });
  const remainderShare = percent(remainder);
  const description = [label, ...rows.map((r) => r.accessible), ...(remainder > 0 ? [`余量 ${remainderShare.ariaText ?? remainderShare.text}`] : []),
    ...(overflow ? ["总量超出可表示范围，无法绘制"] : effectiveTotal === 0 ? ["无数据"] : []), ...(invalid ? [`${invalid} 项数值无效，未绘制`] : []), ...(invalidTotal && !overflow ? ["总量无效，按有效分段之和显示"] : [])].join("；");

  const visible = overflow ? [] : rows.filter((row) => row.segment.value > 0);
  const coveredWidth = effectiveTotal ? Math.min(trackWidth, (sum / effectiveTotal) * trackWidth) : 0;
  const showOverlayControls = !!onSelect && visible.length > 0 && visible.every((row) => row.width / 100 * trackWidth >= 24);
  let running = 0;
  let previous = 0;
  const hitAreas = visible.map((row, index) => {
    running += row.width / 100 * trackWidth;
    const remaining = visible.length - index - 1;
    const end = index === visible.length - 1 ? coveredWidth : Math.max(previous + 24, Math.min(running, coveredWidth - remaining * 24));
    const area = { left: previous, width: end - previous };
    previous = end;
    return area;
  });

  return <div data-slot="prism-segmented-bar" className={cn("grid min-w-0 gap-2", className)}>
    <div role="img" aria-label={description} className="sr-only" />
    <div ref={track} className={cn("relative flex w-full min-w-0 items-center", onSelect ? "min-h-6" : "min-h-2")}>
      <div className={cn("flex w-full min-w-0 overflow-hidden rounded-full bg-muted contrast-more:border contrast-more:border-input", size === "sm" ? "h-1.5" : "h-2")}
        aria-hidden="true" data-segment-track="">
        {visible.map(({ segment, width }) => <span key={segment.id} data-segment-id={segment.id}
          className={cn("block h-full shrink-0", toneClasses[segment.tone ?? "neutral"])}
          style={{ width: `${width}%`, background: segment.color }} />)}
      </div>
      {showOverlayControls && visible.map(({ segment, accessible }, index) => <button key={segment.id} type="button"
        data-segment-action={segment.id} aria-label={accessible} onClick={() => onSelect?.(segment)}
        className="absolute inset-y-0 rounded-xs bg-transparent focus-visible:outline-2 focus-visible:-outline-offset-2 focus-visible:outline-ring"
        style={hitAreas[index]} />)}
    </div>
    {onSelect && !showOverlayControls ? <div className="flex flex-wrap gap-1" aria-label={`${label}：选择分段`}>
      {visible.map(({ segment, accessible }) => <Button key={segment.id} size="sm" variant="ghost"
        aria-label={accessible} onClick={() => onSelect(segment)}>{segment.label}</Button>)}
    </div> : !onSelect && legend === "below" ? <ul aria-label={`${label}：图例`} className="grid min-w-0 gap-2">
      {rows.map(({ segment, amount, share }) => <li key={segment.id} className="flex min-w-0 items-start gap-2 text-ui-body">
        <span aria-hidden className={cn("mt-1.5 size-2 shrink-0 rounded-full", toneClasses[segment.tone ?? "neutral"])} style={{ background: segment.color }} />
        <span className="min-w-0 break-words">{segment.label} {amount} · {share.text}{segment.description && ` · ${segment.description}`}</span>
      </li>)}
    </ul> : null}
    {(invalid > 0 || invalidTotal || overflow) && <p role="status" className="text-ui-meta text-muted-foreground">{invalid > 0 && `${invalid} 项数值无效，未绘制。`}{invalidTotal && !overflow && "总量无效，按有效分段之和显示。"}{overflow && "总量超出可表示范围，无法绘制。"}</p>}
  </div>;
}
