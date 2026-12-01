// OLE composition. Interaction reference: ReUI Base Timeline (MIT, Copyright (c) 2025 Keenthemes Inc).
// https://reui.io/docs/components/base/timeline
import type { ReactNode } from "react";
import { cn } from "../cn.js";

export interface TimelineEvent {
  id: string;
  title: ReactNode;
  dateTime: string;
  timeLabel: string;
  source?: ReactNode;
  actor?: ReactNode;
}

export interface TimelineProps<T extends TimelineEvent> {
  label: string;
  /** The host owns chronology, filtering, object versions and receipt identity. */
  events: readonly T[];
  orientation?: "vertical" | "horizontal";
  renderContent?: (event: T) => ReactNode;
  empty?: ReactNode;
  className?: string;
}

export function Timeline<T extends TimelineEvent>({ label, events, orientation = "vertical", renderContent,
  empty = "暂无事件", className }: TimelineProps<T>) {
  const horizontal = orientation === "horizontal";
  if (!events.length) return <div data-slot="timeline-empty" role="status" className={cn("text-sm text-muted-foreground", className)}>{empty}</div>;
  return <div data-slot="timeline" data-orientation={orientation}
    role={horizontal ? "region" : undefined} aria-label={horizontal ? `${label}（横向滚动）` : undefined} tabIndex={horizontal ? 0 : undefined}
    className={cn("min-w-0 max-w-full", horizontal && "overflow-x-auto rounded-sm p-1 focus-visible:outline-2 focus-visible:-outline-offset-2 focus-visible:outline-ring", className)}>
    <ol aria-label={label} className={cn("m-0 grid list-none p-0", horizontal && "grid-flow-col auto-cols-[min(18rem,100%)]")}>
      {events.map((event, index) => <li key={event.id} data-event-id={event.id}
        className={cn("relative min-w-0 break-words", horizontal ? "pe-5 pt-6" : "ps-6 pb-5 last:pb-0")}>
        {index < events.length - 1 && <span aria-hidden="true" className={cn("pointer-events-none absolute border-border",
          horizontal ? "start-1.5 -end-1.5 top-2 border-t" : "start-1.5 top-2 -bottom-2 border-s")} />}
        <span aria-hidden="true" className="pointer-events-none absolute start-px top-1 size-3 rounded-full border-2 border-current bg-background text-muted-foreground" />
        <div className="grid min-w-0 justify-items-start gap-1">
          <time dateTime={event.dateTime} className="text-ui-hint tabular-nums text-muted-foreground">{event.timeLabel}</time>
          <strong className="max-w-full text-sm font-semibold">{event.title}</strong>
          {event.source != null && <span className="min-w-0 max-w-full text-ui-hint">{event.source}</span>}
          {event.actor != null && <span className="min-w-0 max-w-full text-ui-hint text-muted-foreground">{event.actor}</span>}
          {renderContent?.(event)}
        </div>
      </li>)}
    </ol>
  </div>;
}
