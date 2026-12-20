"use client";

import { ChevronDown, Wrench } from "lucide-react";
import { useContext, useEffect, useId, useRef, useState, type ReactNode } from "react";
import { Trace } from "./trace.js";
import { TraceVisible } from "./trace-context.js";
import { cn } from "../../cn.js";
import { Collapsible, CollapsiblePanel, CollapsibleTrigger } from "../../coss/collapsible.js";
import type { TraceProps } from "./trace-frame.js";

export type ToolPhase = "active" | "complete" | "failed" | "other";

/** Shared physical ruler: the disclosure node, its detail rail, and the chain rail all use this axis. */
export const toolAxis = "[--tool-axis:--spacing(5)]";

/** Keep the trigger a sibling of retry/actions: no nested interactive elements and a fixed trailing column. */
export function ToolDisclosure({
  title, summary, status, actions, access, keepMounted, icon = <Wrench />, children, open, defaultOpen, onOpenChange,
  trace, phase = "other", flushBody = false, variant = "subtle", containDetails, streaming, detailAppearance = "rail", className,
}: TraceProps & { trace?: boolean; phase?: ToolPhase; flushBody?: boolean }) {
  const [expanded, setExpanded] = useState(defaultOpen ?? (phase === "active" || phase === "failed"));
  const current = open ?? expanded;
  const visible = useContext(TraceVisible) && current;
  const previous = useRef(phase);
  const root = useRef<HTMLDivElement>(null);
  const trigger = useRef<HTMLButtonElement>(null);
  const nameId = useId();
  const summaryId = useId();
  const statusId = useId();
  const retain = keepMounted === true && access === "public";
  const hasDetails = children != null && typeof children !== "boolean";
  const change = (next: boolean) => {
    if (open === undefined) setExpanded(next);
    onOpenChange?.(next);
  };
  useEffect(() => {
    if (previous.current === phase) return;
    previous.current = phase;
    if (phase !== "complete" && phase !== "failed") return;
    const next = phase === "failed";
    if (current === next) return;
    const panel = root.current?.querySelector('[data-slot="collapsible-panel"]');
    if (!next && panel?.contains(panel.ownerDocument.activeElement)) (trigger.current ?? root.current?.querySelector<HTMLButtonElement>('[data-slot="ai-trace-trigger"]'))?.focus({ preventScroll: true });
    if (open === undefined) setExpanded(next);
    onOpenChange?.(next);
  }, [phase, current, open, onOpenChange]);

  if (trace) return <div ref={root}>
    <Trace title={title} summary={summary} status={status} actions={actions} icon={icon}
      access={access} keepMounted={keepMounted} variant={variant} containDetails={containDetails}
      streaming={streaming} detailAppearance={detailAppearance} className={className}
      open={current} onOpenChange={change}>{children}</Trace>
  </div>;

  return <Collapsible ref={root} data-slot="ai-trace" data-variant={variant} open={current} onOpenChange={change}
    className={cn(toolAxis, "relative min-w-0 w-full rounded-lg tabular-nums [--tool-edge:0px]",
      variant === "card" && "border border-border bg-card [--tool-edge:1px]", className)}>
    <div data-slot="ai-tool-heading" className="relative grid min-h-9 min-w-0 grid-cols-[minmax(0,1fr)_auto] items-center gap-1 rounded-lg px-[calc(--spacing(2)-var(--tool-edge))]">
      {hasDetails && <CollapsibleTrigger ref={trigger} type="button" data-slot="ai-trace-trigger"
        aria-labelledby={nameId} aria-describedby={[summary != null && summaryId, status != null && statusId].filter(Boolean).join(" ") || undefined}
        className="absolute inset-0 cursor-pointer rounded-lg hover:bg-accent focus-visible:bg-accent focus-visible:outline-2 focus-visible:-outline-offset-2 focus-visible:outline-ring" />}
      <div className="pointer-events-none relative flex min-w-0 items-center gap-1.5">
        <span data-slot="ai-tool-node" aria-hidden="true" className="relative z-2 inline-grid size-6 shrink-0 place-items-center rounded-full bg-background text-muted-foreground [&_svg]:size-4">{icon}</span>
        <div className="flex min-w-0 flex-wrap items-baseline gap-x-2 text-ui-hint leading-tight">
          <span id={nameId} className="min-w-0 truncate font-medium text-foreground" title={typeof title === "string" ? title : undefined}>{title}</span>
          {summary != null && <span id={summaryId} className="min-w-0 truncate text-muted-foreground" title={typeof summary === "string" ? summary : undefined}>{summary}</span>}
        </div>
      </div>
      <div className="pointer-events-none relative flex shrink-0 items-center justify-end gap-1 whitespace-nowrap">
        {status != null && <span id={statusId} className="inline-flex items-center">{status}</span>}
        {actions && <div className="pointer-events-auto relative flex items-center gap-1">{actions}</div>}
        {hasDetails && <span data-slot="ai-tool-chevron" aria-hidden="true" className="grid size-6 shrink-0 place-items-center">
          <ChevronDown className={cn("size-3.5 text-muted-foreground motion-safe:transition-transform", current && "rotate-180")} />
        </span>}
      </div>
    </div>
    {hasDetails && <CollapsiblePanel keepMounted={retain} className={cn("motion-reduce:transition-none", streaming && "transition-none")}>
      {(current || retain) && <div className={cn("relative min-w-0 text-ui-body text-muted-foreground",
        !flushBody && "py-1.5 pr-2 pl-[calc(var(--tool-axis)+--spacing(4)-var(--tool-edge))]",
        containDetails && "max-h-[17.5rem] overflow-y-auto overscroll-contain", detailAppearance === "divider" && "border-t border-border")}>
        {detailAppearance === "rail" && <span data-slot="ai-tool-detail-rail" aria-hidden="true"
          className="pointer-events-none absolute inset-y-0 left-[calc(var(--tool-axis)-var(--tool-edge))] w-px -translate-x-1/2 bg-border" />}
        <TraceVisible value={visible}>{children}</TraceVisible>
      </div>}
    </CollapsiblePanel>}
  </Collapsible>;
}
