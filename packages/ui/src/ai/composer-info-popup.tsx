"use client";

import type { ComponentProps, ReactNode } from "react";
import { PopoverPopup, PopoverTitle } from "../coss/popover.js";

type AgentComposerInfoPopupProps = Pick<ComponentProps<typeof PopoverPopup>,
  "align" | "side" | "initialFocus" | "finalFocus" | "children"> & {
  title: ReactNode;
  actions?: ReactNode;
  "data-slot"?: string;
};

export function AgentComposerInfoPopup({ title, actions, children, side = "top", align = "start", ...props }: AgentComposerInfoPopupProps) {
  return <PopoverPopup {...props} data-composer-info-popup="" side={side} align={align} collisionPadding={12}
    positionerClassName="w-56 max-w-[min(var(--available-width,100dvw),calc(100dvw-var(--ole-spacing-24)))] motion-reduce:transition-none"
    viewportClassName="[--viewport-inline-padding:var(--ole-spacing-12)] overscroll-y-contain"
    className="w-full min-w-0 motion-reduce:transition-none">
    <div className="mb-(--ole-spacing-4) flex min-w-0 items-center justify-between gap-(--ole-spacing-4)">
      <PopoverTitle className="min-w-0 wrap-anywhere text-ui-hint font-medium text-muted-foreground">{title}</PopoverTitle>
      {actions}
    </div>
    <div className="min-w-0 space-y-(--ole-spacing-4) text-ui-hint text-foreground">{children}</div>
  </PopoverPopup>;
}
