"use client";

import { ChevronDown } from "lucide-react";
import { useId, useRef, useState, type ReactNode } from "react";
import { Button } from "../../coss/button.js";
import { Popover, PopoverTitle, PopoverTrigger } from "../../coss/popover.js";
import { Tooltip, TooltipPopup, TooltipTrigger } from "../../coss/tooltip.js";
import { AgentComposerSettingsPopup } from "../agent-composer-usage.js";

export function ToolbarPanel({ disabled, disabledReason, label, description, icon, triggerText, effortText, initialFocus, state, children }: {
  disabled?: boolean;
  disabledReason?: string;
  label: string;
  description?: string;
  icon?: ReactNode;
  triggerText?: string;
  effortText?: string;
  initialFocus?: () => HTMLElement | boolean | null;
  state?: { open: boolean; onOpenChange: (open: boolean) => void };
  children: ReactNode | ((closeSelection: () => void) => ReactNode);
}) {
  const id = useId();
  const trigger = useRef<HTMLButtonElement>(null);
  const returnFocus = useRef(false);
  const [open, setOpen] = useState(false);
  const active = state?.open ?? open;

  function updateOpen(next: boolean, restoreFocus: boolean) {
    returnFocus.current = restoreFocus;
    if (state) state.onOpenChange(next);
    else setOpen(next);
  }

  if (disabled && disabledReason) return <Tooltip>
    <TooltipTrigger render={<span role="group" tabIndex={0} aria-label={disabledReason}
      className="inline-flex min-w-0 rounded-full focus-visible:outline-2 focus-visible:outline-ring" />}>
      <Button type="button" size="sm" variant="ghost" disabled aria-label={label} aria-description={disabledReason}
        className="min-w-0 max-w-full shrink rounded-full aria-disabled:border-transparent aria-disabled:bg-transparent @max-sm/agent-actions:px-(--ole-spacing-4)">
        <span className="min-w-0 truncate">{triggerText}</span>
        {effortText && <span className="shrink-0">· {effortText}</span>}
        <ChevronDown className="size-3 shrink-0 @max-sm/agent-actions:hidden" aria-hidden="true" />
      </Button>
    </TooltipTrigger>
    <TooltipPopup>{disabledReason}</TooltipPopup>
  </Tooltip>;

  return <Popover open={active} triggerId={state ? id : undefined}
    onOpenChange={(next, details) => updateOpen(next, !next && details.reason === "escape-key")}>
    <Tooltip disabled={active}>
      <TooltipTrigger render={<PopoverTrigger id={id} ref={trigger} disabled={disabled} aria-label={label} aria-description={description}
        render={<Button type="button" variant="ghost" size={triggerText ? "sm" : "icon-sm"}
          className={triggerText ? "min-w-0 max-w-full shrink rounded-full @max-sm/agent-actions:gap-(--ole-spacing-4) @max-sm/agent-actions:px-(--ole-spacing-4)" : undefined} />} />}>
        {icon}
        {triggerText && <>
          <span className="min-w-0 max-w-28 truncate @max-sm/agent-actions:max-w-19">{triggerText}</span>
          {effortText && <>
            <span aria-hidden="true" className="shrink-0 text-muted-foreground">·</span>
            <span className="max-w-20 shrink-0 truncate text-muted-foreground @max-sm/agent-actions:max-w-12">{effortText}</span>
          </>}
          <ChevronDown aria-hidden="true" className="size-3 shrink-0 @max-sm/agent-actions:hidden" />
        </>}
      </TooltipTrigger>
      <TooltipPopup>{description ?? label}</TooltipPopup>
    </Tooltip>
    <AgentComposerSettingsPopup initialFocus={initialFocus}
      anchor={triggerText ? () => trigger.current?.closest('[data-slot="composer"]') ?? trigger.current : undefined}
      finalFocus={() => returnFocus.current ? trigger.current : false}>
      <PopoverTitle className="sr-only">{label}</PopoverTitle>
      <div className="space-y-(--ole-spacing-8)">{typeof children === "function" ? children(() => updateOpen(false, true)) : children}</div>
    </AgentComposerSettingsPopup>
  </Popover>;
}
