"use client";

import { mergeProps } from "@base-ui/react/merge-props";
import { useRender } from "@base-ui/react/use-render";
import { cva, type VariantProps } from "class-variance-authority";
import type React from "react";
import { cn } from "../cn.js";

export const badgeVariants = cva(
  "relative inline-flex shrink-0 items-center justify-center gap-1 whitespace-nowrap rounded-sm border border-transparent font-medium tabular-nums outline-none transition-shadow focus-visible:ring-[length:var(--ole-border-focus-ring-width)] focus-visible:ring-ring focus-visible:ring-offset-[length:var(--ole-border-focus-ring-offset)] focus-visible:ring-offset-background disabled:pointer-events-none disabled:border-input disabled:bg-card disabled:text-disabled-foreground [&_svg:not([class*='size-'])]:size-3.5 sm:[&_svg:not([class*='size-'])]:size-3 [&_svg]:pointer-events-none [&_svg]:shrink-0 [button&,a&]:cursor-pointer [button&,a&]:pointer-coarse:after:absolute [button&,a&]:pointer-coarse:after:size-full [button&,a&]:pointer-coarse:after:min-h-11 [button&,a&]:pointer-coarse:after:min-w-11",
  {
    defaultVariants: {
      size: "default",
      variant: "default",
    },
    variants: {
      size: {
        default:
          "h-5.5 min-w-5.5 px-[calc(--spacing(1)-1px)] text-sm sm:h-4.5 sm:min-w-4.5 sm:text-xs",
        lg: "h-6.5 min-w-6.5 px-[calc(--spacing(1.5)-1px)] text-base sm:h-5.5 sm:min-w-5.5 sm:text-sm",
        sm: "h-5 min-w-5 px-[calc(--spacing(1)-1px)] text-xs sm:h-4 sm:min-w-4 sm:text-[.625rem]",
      },
      variant: {
        default:
          "bg-primary text-primary-foreground [button&,a&]:hover:bg-primary-hover",
        destructive:
          "bg-destructive text-danger-ink [button&,a&]:hover:bg-danger-hover",
        error:
          "bg-error-surface text-destructive-foreground",
        info: "bg-info text-info-foreground",
        outline:
          "border-input bg-background text-foreground [button&,a&]:hover:bg-accent",
        secondary:
          "bg-secondary text-secondary-foreground [button&,a&]:hover:bg-accent",
        success: "bg-success text-success-foreground",
        warning: "bg-warning text-warning-foreground",
        "ai-suggested":
          "border-[color:var(--ole-status-positive-ai-suggested-border)] bg-[color:var(--ole-status-positive-ai-suggested-bg)] text-[color:var(--ole-status-positive-ai-suggested-fg)]",
        "rule-verified":
          "border-[color:var(--ole-status-positive-rule-verified-border)] bg-[color:var(--ole-status-positive-rule-verified-bg)] text-[color:var(--ole-status-positive-rule-verified-fg)]",
        "human-verified":
          "border-[color:var(--ole-status-positive-human-verified-border)] bg-[color:var(--ole-status-positive-human-verified-bg)] text-[color:var(--ole-status-positive-human-verified-fg)]",
        "review-recommended":
          "border-[color:var(--ole-status-issue-review-recommended-border)] bg-[color:var(--ole-status-issue-review-recommended-bg)] text-[color:var(--ole-status-issue-review-recommended-fg)]",
        "action-required":
          "border-[color:var(--ole-status-issue-action-required-border)] bg-[color:var(--ole-status-issue-action-required-bg)] text-[color:var(--ole-status-issue-action-required-fg)]",
        "blocking-error":
          "border-[color:var(--ole-status-issue-blocking-error-border)] bg-[color:var(--ole-status-issue-blocking-error-bg)] text-[color:var(--ole-status-issue-blocking-error-fg)]",
      },
    },
  },
);

export interface BadgeProps extends useRender.ComponentProps<"span"> {
  variant?: VariantProps<typeof badgeVariants>["variant"];
  size?: VariantProps<typeof badgeVariants>["size"];
}

export function Badge({
  className,
  variant,
  size,
  render,
  ...props
}: BadgeProps): React.ReactElement {
  const defaultProps = {
    className: cn(badgeVariants({ className, size, variant })),
    "data-slot": "badge",
  };

  return useRender({
    defaultTagName: "span",
    props: mergeProps<"span">(defaultProps, props),
    render,
  });
}
