"use client";

import { Button } from "../coss/button.js";
import { NumericText } from "../typography.js";
import { cn } from "../cn.js";
import { chartNumericStyle, chartSequentialColors } from "./chart-tokens.js";

const inks = {
  info: "var(--ole-accent-blue-ui)",
  warning: "var(--ole-feedback-warning-ui)",
  attention: "var(--ole-accent-magenta-ui)",
};

export interface RadialTimelineEvent {
  id: string;
  /** In the same time units as start and end. */
  time: number;
  label: string;
  tone?: keyof typeof inks;
}

export interface RadialTimelineProps {
  ariaLabel: string;
  start: number;
  end: number;
  /** Equal-duration intervals, in order. Null is missing; zero is observed. */
  values: readonly (number | null)[];
  /** Pass the local clock formatter for this data source, including the time zone. */
  formatTime: (time: number) => string;
  events?: readonly RadialTimelineEvent[];
  summary?: string;
  unit?: string;
  selectedId?: string | null;
  onSelect?: (id: string | null) => void;
  className?: string;
}

// The clock runs left to right. Only the length outside the inner rail encodes magnitude.
function position(fraction: number, radius: number) {
  return { x: 310 - Math.cos(Math.PI * fraction) * radius, y: 262 - Math.sin(Math.PI * fraction) * radius };
}

export function RadialTimeline({
  ariaLabel, start, end, values, formatTime, summary, events = [], unit = "", selectedId, onSelect, className,
}: RadialTimelineProps) {
  const span = end - start;
  if (!Number.isFinite(start) || !Number.isFinite(end) || !Number.isFinite(span) || span <= 0) {
    return <p role="status" className={className}>时间范围无效</p>;
  }
  const samples = values.map(n => n != null && Number.isFinite(n) && n >= 0 ? n : null);
  const peak = samples.reduce<number>((n, value) => Math.max(n, value ?? 0), 0);
  const seen = new Set<string>();
  const items = events.filter(event => {
    if (!event.id || seen.has(event.id) || !event.label.trim() || !(event.time >= start && event.time <= end)) return false;
    seen.add(event.id);
    return true;
  }).sort((a,b) => a.time - b.time);
  const active = items.find(item => item.id === selectedId);
  const clock = (n: number) => (n - start) / span;
  // Place the selected event first. Nearby annotations share a slot, while the
  // chronological list below always exposes each event and its exact time.
  const marks: RadialTimelineEvent[] = [];
  for (const event of active ? [active, ...items] : items) {
    if (marks.every(mark => Math.abs(clock(event.time) - clock(mark.time)) >= 0.12)) marks.push(event);
  }
  const width = Math.min(12, 360 / Math.max(1, samples.length));
  const measured = samples.some(value => value !== null);
  const tick = (i: number) => formatTime(start + i / samples.length * span);
  return (
    <figure data-slot="radial-timeline" aria-label={ariaLabel} className={cn("m-0 min-w-0 text-(--ole-text-primary)", className)}>
      <div className="@container relative mx-auto w-full max-w-3xl">
        <svg aria-hidden="true" focusable="false" viewBox="0 0 620 300" className="block w-full">
          <path d="M150 262A160 160 0 0 1 470 262Z" fill="var(--ole-accent-blue-subtle-bg)" />
          <path d="M38 262H582" stroke="var(--ole-border-subtle)" strokeWidth={2} />
          {samples.map((value, i) => {
            const fraction = (i + 0.5) / samples.length;
            const ratio = value && peak ? value / peak : 0;
            const base = position(fraction, 174);
            const tip = position(fraction, 174 + 48 * ratio);
            if (value === null) return <circle key={i} cx={base.x} cy={base.y} r={width/2}
              stroke="var(--ole-text-muted)" fill="none" strokeWidth={1} data-gap="" />;
            return <line key={i} x1={base.x} x2={tip.x} y1={base.y} y2={tip.y} data-bin={i}
              stroke={value === 0 ? "var(--ole-border-strong)" : chartSequentialColors[Math.ceil(ratio * 3)]}
              strokeWidth={width} strokeLinecap="round" />;
          })}
          {marks.map(event => {
            const t = clock(event.time);
            const value = samples[Math.min(samples.length - 1, Math.floor(t * samples.length))];
            const radius = 184 + (value && peak ? 48 * (value / peak) : 0);
            const point = position(t, radius);
            const label = position(t, radius + 22);
            return <g key={event.id}>
              <circle cx={point.x} cy={point.y} r={active === event ? 10 : 7} fill={inks[event.tone ?? "info"]}
                stroke="var(--ole-surface-layer-1)" strokeWidth={3} />
              <text x={Math.max(70, Math.min(550, label.x))} y={label.y} textAnchor={t < 0.28 ? "end" : t > 0.72 ? "start" : "middle"}
                fill="var(--ole-text-primary)" className="hidden @sm:block" style={chartNumericStyle} fontWeight={600} fontSize={16}>{formatTime(event.time)}</text>
            </g>;
          })}
          {[start, end].map((time, i) => <text key={i} x={i ? 520 : 100} y={289} textAnchor="middle"
            fill="var(--ole-text-secondary)" className="text-[26px] @sm:text-[17px]" style={chartNumericStyle}>{formatTime(time)}</text>)}
        </svg>
        <div className="absolute inset-x-1/4 bottom-[18%] text-center @sm:bottom-[25%]" aria-live="polite">
          {active && <NumericText className="text-xs text-(--ole-text-secondary)">{formatTime(active.time)}</NumericText>}
          <div className="truncate px-2 text-sm font-semibold @sm:text-2xl" title={active?.label ?? summary}>
            {active?.label ?? (measured ? summary : "暂无有效读数")}
          </div>
        </div>
      </div>
      {items.length > 0 && <ol className="m-0 flex list-none flex-wrap justify-center gap-2 p-0">
        {items.map(event => {
          const content = <><span className="size-2 shrink-0 rounded-full" style={{background: inks[event.tone ?? "info"]}}/>
            <NumericText>{formatTime(event.time)}</NumericText><span className="min-w-0 break-words whitespace-normal">{event.label}</span></>;
          return <li key={event.id} className="min-w-0 max-w-full">
            {onSelect ? <Button size="sm" variant={event === active ? "outline" : "ghost"} aria-pressed={event === active}
              className="h-auto max-w-full py-1.5" onClick={() => onSelect(event === active ? null : event.id)}>{content}</Button>
              : <span className="flex items-center gap-1.5 text-ui-body">{content}</span>}
          </li>;
        })}
      </ol>}
      <figcaption className="sr-only">{formatTime(start)} 至 {formatTime(end)}
        {samples.map((value, i) => <span key={i}>，{tick(i)} 至 {tick(i+1)}，{value === null ? "缺失" : value + unit}</span>)}
      </figcaption>
    </figure>
  );
}
