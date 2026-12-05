"use client";

import type { ReactNode } from "react";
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
  const state = confidence[level];
  const text = label ?? state.label;
  const badge = { variant: state.variant, className, "data-slot": "ai-confidence-badge", "data-level": level };
  if (detail == null || typeof detail === "boolean") return <Badge {...badge}>{text}</Badge>;

  return <Tooltip>
    <TooltipTrigger closeOnClick={false} render={<Badge {...badge} render={<button type="button" />} />}>{text}</TooltipTrigger>
    <TooltipPopup portalProps={portalProps} className="max-w-72 wrap-anywhere motion-reduce:transition-none">
      {detail}
    </TooltipPopup>
  </Tooltip>;
}
