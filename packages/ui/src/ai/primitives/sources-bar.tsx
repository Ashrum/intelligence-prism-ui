"use client";

import type { ComponentProps } from "react";
import { cn } from "../../cn.js";
import { Button, type ButtonProps } from "../../coss/button.js";

export type SourcesBarProps = ComponentProps<"div"> & { ariaLabel?: string };
export type SourcesBarGroupProps = ComponentProps<"div"> & { label?: string };
export type SourcesBarPillProps = ButtonProps;

function SourcesBarView({ ariaLabel = "来源", className, ...props }: SourcesBarProps) {
  return <div data-slot="ai-sources-bar" role="region" aria-label={ariaLabel} tabIndex={0}
    className={cn("flex min-w-0 max-w-full items-center gap-3 overflow-x-auto overscroll-x-contain pb-1 focus-visible:outline-2 focus-visible:outline-ring", className)}
    {...props} />;
}

function Group({ label, children, className, ...props }: SourcesBarGroupProps) {
  return <div data-slot="ai-sources-group" role="group" aria-label={label}
    className={cn("flex shrink-0 items-center gap-2", className)} {...props}>
    {label && <span aria-hidden="true" className="whitespace-nowrap text-ui-hint text-muted-foreground">{label}</span>}
    {children}
  </div>;
}

function Pill({ className, variant = "outline", size = "xs", ...props }: SourcesBarPillProps) {
  return <Button data-slot="ai-sources-pill" type="button" variant={variant} size={size}
    className={cn("shrink-0 rounded-full whitespace-nowrap", className)} {...props} />;
}

export const SourcesBar = Object.assign(SourcesBarView, { Group, Pill });
