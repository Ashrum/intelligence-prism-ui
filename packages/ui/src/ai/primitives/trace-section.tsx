"use client";

import { ChevronRight } from "lucide-react";
import type { ReactNode } from "react";
import { Collapsible, CollapsiblePanel, CollapsibleTrigger } from "../../coss/collapsible.js";

// The compact Trace layout shared by the shadcn Base Queue, Plan and Task recipes.
export function TraceSection({ title, icon, summary, open, defaultOpen = true, onOpenChange, children, keepMounted }: {
  title: ReactNode;
  icon: ReactNode;
  summary?: ReactNode;
  open?: boolean;
  defaultOpen?: boolean;
  onOpenChange?: (open: boolean) => void;
  children: ReactNode;
  keepMounted?: boolean;
}) {
  return <Collapsible open={open} defaultOpen={defaultOpen} onOpenChange={onOpenChange} className="min-w-0">
    <CollapsibleTrigger type="button"
      className="group/section flex min-h-8 w-fit max-w-full min-w-0 cursor-pointer items-center gap-1 rounded-md text-start text-sm text-muted-foreground transition-colors hover:text-foreground focus-visible:outline-2 focus-visible:outline-ring motion-reduce:transition-none">
      <span className="flex min-w-0 items-center gap-2">
        <span aria-hidden="true" className="shrink-0 [&_svg]:size-4">{icon}</span>
        <span className="min-w-0 wrap-anywhere font-medium text-foreground">{title}</span>
        {summary != null && <span className="shrink-0 tabular-nums">{summary}</span>}
      </span>
      <ChevronRight aria-hidden="true" className="size-4 shrink-0 transition-transform group-aria-expanded/section:rotate-90 motion-reduce:transition-none" />
    </CollapsibleTrigger>
    <CollapsiblePanel keepMounted={keepMounted} className="motion-reduce:transition-none">
      <div className="ms-[calc(--spacing(2)-1px)] mt-2 mb-1 min-w-0 border-s border-border ps-4 pe-1">
        {children}
      </div>
    </CollapsiblePanel>
  </Collapsible>;
}
