"use client";

import type { ComponentProps, ReactNode } from "react";
import { cn } from "../../cn.js";
import { Button } from "../../coss/button.js";
import { Popover, PopoverDescription, PopoverPopup, PopoverTitle, PopoverTrigger } from "../../coss/popover.js";

export type EvidencePopoverProps = ComponentProps<typeof Popover>;
export type EvidencePopoverTriggerProps = ComponentProps<typeof PopoverTrigger>;
export type EvidencePopoverContentProps = Omit<ComponentProps<typeof PopoverPopup>, "title"> & {
  title: ReactNode;
  description?: ReactNode;
};

function Trigger({
  openOnHover = true, delay = 180, closeDelay = 150, render, className, ...props
}: EvidencePopoverTriggerProps) {
  return <PopoverTrigger data-slot="ai-evidence-trigger" openOnHover={openOnHover} delay={delay} closeDelay={closeDelay}
    className={className} render={render ?? <Button type="button" variant="secondary" size="xs"
      className="h-auto min-h-6 min-w-6 max-w-full whitespace-normal wrap-anywhere text-start" />} {...props} />;
}

function Content({ title, description, children, className, align = "start", ...props }: EvidencePopoverContentProps) {
  return <PopoverPopup data-slot="ai-evidence-popover" align={align}
    className={cn("w-64 max-w-(--available-width) motion-reduce:transition-none", className)} {...props}>
    <div className="flex min-w-0 flex-col gap-1 wrap-anywhere">
      <PopoverTitle className="text-ui-body leading-[var(--ole-typography-scale-ui-control-line-height)]">{title}</PopoverTitle>
      {description != null && <PopoverDescription className="text-ui-hint">{description}</PopoverDescription>}
      {children}
    </div>
  </PopoverPopup>;
}

function EvidencePopoverRoot(props: EvidencePopoverProps) {
  return <Popover {...props} />;
}

export const EvidencePopover = Object.assign(EvidencePopoverRoot, { Trigger, Content });
