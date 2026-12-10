"use client";

import { Check, ListChecks } from "lucide-react";
import { useLayoutEffect, useRef, useState } from "react";
import { cn } from "../../cn.js";
import { ToolCallCard, type ToolCallCardProps } from "./tool-call-card.js";
import { ToolDisclosure, toolAxis } from "./tool-disclosure.js";

export interface ToolChainProps {
  steps: readonly (ToolCallCardProps & { id: string; title: string })[];
  open?: boolean;
  defaultOpen?: boolean;
  onOpenChange?: (open: boolean) => void;
  className?: string;
}

/** A pending/failed step cannot disappear into a completed roll-up. Step disclosures are independent. */
export function ToolChain({ steps, open, defaultOpen, onOpenChange, className }: ToolChainProps) {
  const complete = steps.length > 0 && steps.every(step => (step.state ?? step.toolCall?.status) === "output-available");
  const [expanded, setExpanded] = useState(defaultOpen ?? false);
  const wasComplete = useRef(complete);
  const root = useRef<HTMLDivElement>(null);
  const hadFocus = useRef(false);
  useLayoutEffect(() => {
    if (wasComplete.current === complete) return;
    wasComplete.current = complete;
    if (open === undefined) setExpanded(false);
    onOpenChange?.(!complete);
    if (hadFocus.current && root.current?.ownerDocument.activeElement === root.current?.ownerDocument.body) {
      root.current?.querySelector<HTMLButtonElement>('[data-slot="ai-trace-trigger"]')?.focus({ preventScroll: true });
    }
  }, [complete, open, onOpenChange]);
  if (!steps.length) return null;
  const timeline = <ol aria-label="工具步骤" data-slot="ai-tool-chain-timeline" className={cn(toolAxis, "m-0 grid min-w-0 list-none p-0")}>
    {steps.map(({ id, ...step }, index) => <li key={id} className="relative min-w-0 pb-1 last:pb-0">
      {steps.length > 1 && <span aria-hidden="true" data-slot="ai-tool-chain-rail"
        className={cn("pointer-events-none absolute z-1 left-(--tool-axis) w-px -translate-x-1/2 bg-border",
          index === 0 ? "top-4.5" : "top-0", index === steps.length - 1 ? "h-4.5" : "bottom-0")} />}
      <ToolCallCard {...step} />
    </li>)}
  </ol>;
  const names = steps.map(step => step.title).join("、");
  return <div ref={root} data-slot="ai-tool-chain" className={cn("min-w-0", className)}
    onFocusCapture={() => { hadFocus.current = true; }}
    onBlurCapture={event => { if (event.relatedTarget && !event.currentTarget.contains(event.relatedTarget)) hadFocus.current = false; }}>
    {complete ? <ToolDisclosure title={`已完成 ${steps.length} 步`} summary={names} icon={<ListChecks />}
      status={<span className="inline-flex items-center gap-1 text-ui-hint text-success-text"><Check aria-hidden="true" className="size-3.5" />已完成</span>}
      open={open ?? expanded} onOpenChange={next => { if (open === undefined) setExpanded(next); onOpenChange?.(next); }}
      flushBody detailAppearance="divider">{timeline}</ToolDisclosure> : timeline}
  </div>;
}
