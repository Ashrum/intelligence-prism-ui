"use client";

import { useId, type ComponentProps, type ReactNode } from "react";
import { cn } from "../../cn.js";
import { messagePill } from "../message-chrome.js";
import { Badge, type BadgeProps } from "../../coss/badge.js";
import { Tooltip, TooltipPopup, TooltipTrigger } from "../../coss/tooltip.js";

export type ConfidenceLevel = "fact" | "hypothesis" | "warning";

const confidence: Record<ConfidenceLevel, { label: string; variant: BadgeProps["variant"] }> = {
  fact: { label: "事实", variant: "success" },
  hypothesis: { label: "建议", variant: "secondary" },
  warning: { label: "需核对", variant: "warning" },
};

export interface ConfidenceBadgeProps {
  level: ConfidenceLevel;
  label?: ReactNode;
  detail?: ReactNode;
  className?: string;
  portalProps?: ComponentProps<typeof TooltipPopup>["portalProps"];
}

export function ConfidenceBadge({ level, label, detail, className, portalProps }: ConfidenceBadgeProps) {
  const descriptionId = useId();
  const state = confidence[level];
  const text = label ?? state.label;
  const badge = { variant: state.variant, "data-slot": "ai-confidence-badge", "data-level": level };
  if (detail == null || typeof detail === "boolean") return <Badge {...badge} className={cn(messagePill, className)}>{text}</Badge>;

  return <Tooltip>
    <TooltipTrigger aria-describedby={descriptionId} closeOnClick={false}
      render={<Badge {...badge} render={<button type="button" />} className={cn(
        messagePill, "focus-visible:ring-0 focus-visible:outline-solid focus-visible:outline-2 focus-visible:outline-ring", className,
      )} />}>
      {text}
    </TooltipTrigger>
    <TooltipPopup id={descriptionId} role="tooltip" portalProps={{ ...portalProps, keepMounted: true }}
      className="max-w-72 wrap-anywhere motion-reduce:transition-none">
      {detail}
    </TooltipPopup>
  </Tooltip>;
}
