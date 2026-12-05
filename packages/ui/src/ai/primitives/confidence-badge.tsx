"use client";

import { useId, type ReactNode } from "react";
import { cn } from "../../cn.js";
import { Badge, type BadgeProps } from "../../coss/badge.js";
import { Tooltip, TooltipPopup, TooltipTrigger } from "../../coss/tooltip.js";
import type { ConfidenceLevel } from "../contracts.js";

const confidence: Record<ConfidenceLevel, { label: string; variant: BadgeProps["variant"] }> = {
  fact: { label: "事实", variant: "success" },
  hypothesis: { label: "假设", variant: "secondary" },
  warning: { label: "警告", variant: "warning" },
};

export interface ConfidenceBadgeProps {
  level: ConfidenceLevel;
  label?: ReactNode;
  detail?: ReactNode;
  className?: string;
  portalProps?: Parameters<typeof TooltipPopup>[0]["portalProps"];
}

export function ConfidenceBadge({ level, label, detail, className, portalProps }: ConfidenceBadgeProps) {
  const descriptionId = useId();
  const state = confidence[level];
  const text = label ?? state.label;
  const badge = { variant: state.variant, className, "data-slot": "ai-confidence-badge", "data-level": level };
  if (detail == null || typeof detail === "boolean") return <Badge {...badge}>{text}</Badge>;

  const triggerClass = cn(
    "min-h-6 min-w-6 sm:min-w-6 forced-colors:focus-visible:outline-solid forced-colors:focus-visible:outline-2 forced-colors:focus-visible:outline-[Highlight]",
    className,
  );
  return <Tooltip>
    <TooltipTrigger closeOnClick={false} aria-describedby={descriptionId}
      render={<Badge {...badge} className={triggerClass} render={<button type="button" />} />}>{text}</TooltipTrigger>
    <TooltipPopup id={descriptionId} role="tooltip" portalProps={{ keepMounted: true, ...portalProps }}
      className="max-w-72 wrap-anywhere motion-reduce:transition-none">
      {detail}
    </TooltipPopup>
  </Tooltip>;
}
