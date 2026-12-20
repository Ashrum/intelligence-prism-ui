"use client";

import { ChevronDown, ChevronRight } from "lucide-react";
import { Fragment, isValidElement, useContext, useId, useState, type ReactNode } from "react";
import { cn } from "../../cn.js";

import { Collapsible, CollapsiblePanel, CollapsibleTrigger } from "../../coss/collapsible.js";
import { TraceDetail, TraceVisible } from "./trace-context.js";
import { readable, type ProjectionAccess } from "./access.js";

export interface TraceProps extends ProjectionAccess {
  /** Requires explicitly public data. Unclassified and sensitive details unmount on close. */
  keepMounted?: boolean;
  title: ReactNode;
  children?: ReactNode;
  icon?: ReactNode;
  status?: ReactNode;
  summary?: ReactNode;
  actions?: ReactNode;
  variant?: "subtle" | "card";
  detailAppearance?: "divider" | "rail";
  /** Bound the disclosure body independently of the surrounding message viewport. */
  containDetails?: boolean;
  /** Avoid height easing from changing output while preserving the disclosure transition. */
  streaming?: boolean;
  open?: boolean;
  defaultOpen?: boolean;
  onOpenChange?: (open: boolean) => void;
  className?: string;
}

const disclosureFocus = "active:border-transparent focus-visible:ring-0 focus-visible:outline-solid focus-visible:outline-2 focus-visible:outline-ring";

// Composite slots can render arbitrary controls. Only known inert content belongs inside a button.
function inertSlot(node: ReactNode): boolean {
  if (node == null || typeof node !== "object") return true;
  if (Array.isArray(node)) return node.every(inertSlot);
  if (!isValidElement<Record<string, unknown>>(node)) return false;
  if (node.type !== Fragment && (typeof node.type !== "string" || !["span", "small", "strong", "em", "b", "i", "time", "code"].includes(node.type))) return false;
  const props = node.props;
  return !props["aria-live"] && !Object.keys(props).some(k => /^on[A-Z]|^(?:tabIndex|contentEditable|dangerouslySetInnerHTML)$/.test(k)) &&
    !props.role && inertSlot(props.children as ReactNode);
}

export function hasDetails(node: ReactNode): boolean {
  if (Array.isArray(node)) return node.some(hasDetails);
  return node != null && typeof node !== "boolean" && node !== "";
}

type FrameProps = TraceProps & { compact?: boolean; passiveIcon?: boolean };

export function TraceFrame(props: FrameProps) {
  if (!readable(props)) return <div data-slot="ai-trace">详情不可用</div>;
  return <Disclosure key={props.scopeKey} {...props} />;
}

function Disclosure({ title, icon, status, summary, actions, children, variant = "subtle", compact, passiveIcon,
  detailAppearance = "divider", containDetails, streaming, open, defaultOpen, onOpenChange, className,
  keepMounted, access }: FrameProps) {
  const [local, setLocal] = useState(defaultOpen ?? false);
  const expanded = open ?? local;
  const visible = useContext(TraceVisible) && expanded;
  const retain = keepMounted === true && access === "public";
  const card = variant === "card";
  const rail = detailAppearance === "rail" && !card;
  const details = hasDetails(children);
  const titleId = useId();
  const safeTitle = !details || inertSlot(title);
  const safeIcon = !details || compact || passiveIcon || inertSlot(icon);
  // Live regions keep their identity when the heading changes between static and collapsible.
  const safeStatus = inertSlot(status);
  const safeSummary = !details || inertSlot(summary);
  const heading = <>
    {icon && safeIcon && <span aria-hidden="true" data-slot="ai-trace-icon"
      className="grid size-4 shrink-0 place-items-center [&_svg]:size-4">{icon}</span>}
    <span className={cn("flex min-w-0 flex-1 items-baseline gap-x-2 gap-y-0.5", !containDetails && !rail && "flex-wrap")}>
      <span className={cn("min-w-0", (rail || compact) && "font-medium text-foreground", containDetails || rail ? "truncate" : "wrap-anywhere")}>{safeTitle ? title : <span className="sr-only">详情</span>}</span>
      {summary != null && safeSummary && <span className={cn("min-w-0 text-ui-hint font-normal text-muted-foreground", containDetails || rail ? "truncate" : "wrap-anywhere")}>{summary}</span>}
      {safeStatus && status}
    </span>
  </>;
  const row = cn("flex min-h-8 min-w-0 items-center gap-2 text-start", compact
    ? "w-fit max-w-full cursor-pointer rounded-md text-sm text-muted-foreground hover:text-foreground"
    : rail ? "flex-1 rounded-md bg-transparent py-1 ps-2 pe-1 text-[13px] text-foreground hover:bg-[var(--ole-surface-hover)]"
    : cn("flex-1 rounded-md px-2 py-1 text-ui-hint hover:bg-accent", card ? "text-card-foreground" : "text-muted-foreground"));
  const Arrow = compact ? ChevronRight : ChevronDown;
  return <Collapsible data-slot="ai-trace" data-variant={variant}
    className={cn("w-full min-w-0", card && "rounded-[14px] border border-border bg-card", className)}
    open={expanded} onOpenChange={next => {
      if (open === undefined) setLocal(next);
      onOpenChange?.(next);
    }}>
    <div data-slot="ai-trace-header" className={cn("flex min-w-0 flex-wrap items-center gap-1.5", card && "px-2 py-1.5")}>
      {!safeIcon && <span className="shrink-0 [&_svg]:size-4">{icon}</span>}
      {!details ? <div className={row}>{heading}</div>
        : <CollapsibleTrigger type="button" aria-labelledby={safeTitle ? undefined : titleId}
            data-slot="ai-trace-trigger" className={cn("group/trace h-auto shrink justify-start whitespace-normal", row, disclosureFocus)}>
            {heading}
            <Arrow aria-hidden="true" className={cn("size-3.5 shrink-0 text-muted-foreground transition-transform motion-reduce:transition-none",
              compact ? "group-aria-expanded/trace:rotate-90" : "group-aria-expanded/trace:rotate-180")} />
          </CollapsibleTrigger>}
      {!safeTitle && <div id={titleId} className="min-w-0 wrap-anywhere">{title}</div>}
      {!safeSummary && summary}
      {!safeStatus && status}
      {actions && <div data-slot="ai-trace-actions" className="flex min-w-0 max-w-full flex-wrap items-center gap-1">{actions}</div>}
    </div>
    {details && <CollapsiblePanel keepMounted={retain} className={cn("motion-reduce:transition-none",
      containDetails && "duration-150", streaming && "not-data-starting-style:not-data-ending-style:transition-none")}>
      {(expanded || retain) && (
        <div data-slot="ai-trace-details" className={cn(
          "min-w-0 text-ui-body text-muted-foreground",
          compact && "ms-[calc(--spacing(2)-1px)] mt-2 mb-1 border-s border-border ps-4 pe-1",
          card && "border-t border-border px-4 py-3",
          !compact && !card && (rail
            ? "ms-[calc(var(--ole-spacing-16)-0.5px)] border-l border-border/70 ps-3.5"
            : "mx-2 border-t border-border py-2"),
          rail && !containDetails && "py-1.5",
          containDetails && "has-[[data-slot=ai-trace-scrollport]:focus-visible]:outline-2 has-[[data-slot=ai-trace-scrollport]:focus-visible]:-outline-offset-2 has-[[data-slot=ai-trace-scrollport]:focus-visible]:outline-ring",
        )}>
          <TraceVisible value={visible}><TraceDetail value={true}>{children}</TraceDetail></TraceVisible>
        </div>
      )}
    </CollapsiblePanel>}
  </Collapsible>;
}
