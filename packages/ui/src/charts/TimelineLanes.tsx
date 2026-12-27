"use client";

import { useEffect, useRef, useState } from "react";
import { cn } from "../cn.js";

const inks = {
  neutral: "bg-muted-foreground",
  info: "bg-(--ole-feedback-info-ui)",
  warning: "bg-(--ole-feedback-warning-ui)",
  danger: "bg-(--ole-feedback-danger-ui)",
  success: "bg-(--ole-feedback-success-ui)",
};

export interface LaneEvent {
  id: string;
  label: string;
  /** Omit end for an instant. A missing timestamp is never interpreted as zero. */
  start: number | null;
  end?: number;
  tone?: keyof typeof inks;
}
export interface TimelineLane {
  id: string;
  label: string;
  detail?: string;
  events: readonly LaneEvent[];
}
export interface TimelineLanesProps {
  ariaLabel: string;
  lanes: readonly TimelineLane[];
  /** All coordinates refer to the same clock. The caller owns time zones and units. */
  bounds: readonly [number, number];
  formatTime: (value: number) => string;
  selectedId?: string;
  onSelect?: (id: string) => void;
  className?: string;
}

// Keep glyphs on the shared axis. Only the target areas grow to aid selection;
// overlapping targets move down rather than distorting the time scale.
function place(events: readonly LaneEvent[], min: number, duration: number, width: number) {
  const placed: { event: LaneEvent; row: number; left: number; target: number; offset: number; span: number }[] = [];
  const unavailable: LaneEvent[] = [];
  const ends: number[] = [];
  const sorted = [...events].sort((a, b) => (a.start ?? Infinity) - (b.start ?? Infinity));
  for (const event of sorted) {
    const { start, end = start } = event;
    if (start == null || end == null || !Number.isFinite(start) || !Number.isFinite(end) ||
      start < min || end < start || end - min > duration) {
      unavailable.push(event);
      continue;
    }
    const x = (start - min) / duration * width;
    const span = (end - start) / duration * width;
    const target = Math.min(width, Math.max(36, span));
    const left = Math.max(0, Math.min(width - target, x - (target - span) / 2));
    const free = ends.findIndex(last => last + 2 <= left);
    const row = free < 0 ? ends.length : free;
    ends[row] = left + target;
    placed.push({ event, row, left, target, span, offset: x - left });
  }
  return { placed, unavailable, rows: Math.max(ends.length, 1) };
}

export function TimelineLanes({
  ariaLabel, lanes, bounds: [min, max], formatTime, selectedId, onSelect, className,
}: TimelineLanesProps) {
  const axis = useRef<HTMLDivElement>(null);
  const [width, setWidth] = useState(240);
  const duration = max - min;
  const all = lanes.flatMap(lane => lane.events);
  const valid = Number.isFinite(duration) && duration > 0 &&
    lanes.every(lane => !!lane.id) && all.every(event => !!event.id) &&
    new Set(lanes.map(lane => lane.id)).size === lanes.length &&
    new Set(all.map(event => event.id)).size === all.length;
  const show = valid && all.length > 0;

  useEffect(() => {
    const node = axis.current;
    if (!node || !show) return;
    const update = () => setWidth(Math.max(1, node.clientWidth));
    update();
    if (typeof ResizeObserver === "undefined") return;
    const observer = new ResizeObserver(update);
    observer.observe(node);
    return () => observer.disconnect();
  }, [show]);

  if (!show) return <div role="status" data-slot="timeline-lanes">
    {ariaLabel} · {valid ? "暂无事件" : "请核对时间范围和事件标识"}
  </div>;

  const ticks = width >= 400 ? 4 : width >= 220 ? 2 : 1;
  const rowClass = "grid min-w-0 grid-cols-[min(30%,9rem)_minmax(0,1fr)] items-center gap-3 pe-3";
  return <div data-slot="timeline-lanes" role="group" aria-label={ariaLabel} className={cn("grid min-w-0 gap-1 text-ui-meta", className)}>
    <div className={rowClass}>
      <span />
      <div dir="ltr" ref={axis} className="flex min-w-0 justify-between gap-1 text-muted-foreground tabular-nums">
        {Array.from({ length: ticks + 1 }, (_, i) =>
          <span key={i} className="min-w-0 wrap-anywhere">{formatTime(i === ticks ? max : min + duration * i / ticks)}</span>)}
      </div>
    </div>
    {lanes.map(lane => {
      const { placed, unavailable, rows } = place(lane.events, min, duration, width);
      return <div key={lane.id} data-lane-id={lane.id} className={cn(rowClass, "border-t border-border py-1")}>
        <div className="grid min-w-0 gap-0.5 wrap-anywhere">
          <span className="font-medium text-foreground">{lane.label}</span>
          {lane.detail && <span className="text-muted-foreground">{lane.detail}</span>}
        </div>
        <div className="min-w-0">
          {!lane.events.length && <span className="text-muted-foreground">无事件</span>}
          {placed.length > 0 && <div dir="ltr" className="relative" style={{ height: rows * 40 }}>
            {Array.from({ length: ticks + 1 }, (_, i) => <span key={i} aria-hidden="true"
              className="absolute inset-y-0 w-px bg-border" style={{ left: i / ticks * 100 + "%" }} />)}
            {placed.map(({ event, row, left, target, offset, span }) => {
              const selected = selectedId === event.id;
              const time = formatTime(event.start!) + (span ? " – " + formatTime(event.end!) : "");
              const label = [lane.label, event.label, time].join(" · ");
              const style = { top: row * 40 + 2, height: 36, left: left / width * 100 + "%", width: target / width * 100 + "%" };
              const mark = <span aria-hidden="true" className={cn(
                "absolute top-1/2 block -translate-y-1/2 rounded-full forced-colors:bg-[CanvasText]",
                span ? "h-3" : "size-3.5 -translate-x-1/2", inks[event.tone ?? "info"],
                selected && "ring-2 ring-foreground ring-offset-2 ring-offset-background",
              )} style={{ left: offset / target * 100 + "%", width: span ? span / target * 100 + "%" : undefined }} />;
              return onSelect
                ? <button key={event.id} type="button" data-event-id={event.id} aria-pressed={selected} aria-label={label}
                  style={style} onClick={() => onSelect(event.id)}
                  className="absolute cursor-pointer rounded-md p-0 hover:bg-muted focus-visible:outline-2 focus-visible:outline-ring">
                  {mark}
                </button>
                : <span key={event.id} data-event-id={event.id} role="img" aria-label={label} title={label} className="absolute" style={style}>{mark}</span>;
            })}
          </div>}
          {unavailable.map(event => <div key={event.id} className="text-muted-foreground wrap-anywhere">
            {event.label} · {event.start == null ? "时间未记录" : "时间不在有效范围内"}
          </div>)}
        </div>
      </div>;
    })}
  </div>;
}
