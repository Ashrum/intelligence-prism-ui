"use client";

import { useContext, type ComponentProps, type ReactNode } from "react";
import { TraceVisible } from "./trace-context.js";
import { SourceBoundary, SourcePopup } from "./source-boundary.js";
import { sourceReadable, type SourceAccess } from "./source-selection.js";
import { cn } from "../../cn.js";
import { Button } from "../../coss/button.js";
import { Popover, PopoverDescription, PopoverPopup, PopoverTitle, PopoverTrigger } from "../../coss/popover.js";

export type EvidencePopoverProps = ComponentProps<typeof Popover> & SourceAccess;
export type EvidencePopoverTriggerProps = ComponentProps<typeof PopoverTrigger>;
export type EvidencePopoverContentProps = Omit<ComponentProps<typeof PopoverPopup>, "title"> & {
  title: ReactNode;
  description?: ReactNode;
};

function Trigger({
  openOnHover = true, delay = 180, closeDelay = 150, render, className, ...props
}: EvidencePopoverTriggerProps) {
  const chip = "rounded-full before:rounded-full aria-[current=true]:border-[color:var(--ole-accent-blue-ui)] focus-visible:ring-0 focus-visible:outline-solid focus-visible:outline-2 focus-visible:outline-ring focus-visible:outline-offset-2";
  return <PopoverTrigger data-slot="ai-evidence-trigger" openOnHover={openOnHover} delay={delay} closeDelay={closeDelay}
    className={typeof className === "function" ? (state) => cn(chip, className(state)) : cn(chip, className)}
    render={render ?? <Button type="button" variant="outline" size="xs"
      className="h-auto min-h-6 min-w-6 max-w-full whitespace-normal wrap-anywhere text-start" />} {...props} />;
}

function Content({ title, description, children, className, align = "start", ...props }: EvidencePopoverContentProps) {
  return <PopoverPopup data-slot="ai-evidence-popover" align={align}
    className={cn("w-64 max-w-(--available-width) rounded-[14px] shadow-menu motion-reduce:transition-none", className)} {...props}>
    <SourcePopup className="flex min-w-0 flex-col gap-1 wrap-anywhere">
      <PopoverTitle className="text-ui-body leading-[var(--ole-typography-scale-ui-control-line-height)]">{title}</PopoverTitle>
      {description != null && <PopoverDescription className="text-ui-hint">{description}</PopoverDescription>}
      {children}
    </SourcePopup>
  </PopoverPopup>;
}

function EvidencePopoverRoot(props: EvidencePopoverProps) {
  const { scopeKey, projectionKey, access, restoreFocus, ...popover } = props;
  if (!useContext(TraceVisible) || !sourceReadable(props)) return <></>;
  return <SourceBoundary key={scopeKey} restoreFocus={restoreFocus}>
    <Popover {...popover} />
  </SourceBoundary>;
}

export const EvidencePopover = Object.assign(EvidencePopoverRoot, { Trigger, Content });
