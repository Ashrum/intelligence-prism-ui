"use client";

import { Globe } from "lucide-react";
import type { ComponentProps, ReactNode } from "react";
import { cn } from "../../cn.js";
import { Button, type ButtonProps } from "../../coss/button.js";
import { Trace } from "../presentation.js";

export type SourcesBarProps = ComponentProps<"div"> & {
  ariaLabel?: string;
  count?: number;
  summary?: ReactNode;
  icon?: ReactNode;
  open?: boolean;
  defaultOpen?: boolean;
  onOpenChange?: (open: boolean) => void;
};

export type SourcesBarGroupProps = ComponentProps<"div"> & { label?: string };
export type SourcesBarPillProps = ButtonProps;

function SourcesBarView({
  ariaLabel = "来源", count, summary, icon = <Globe />, open, defaultOpen, onOpenChange, className, ...props
}: SourcesBarProps) {
  if (count === 0) return null;

  const list = <div data-slot="ai-sources-bar" role="region" aria-label={ariaLabel} tabIndex={0}
    className={cn(
      "flex min-w-0 max-w-full items-center gap-3 overflow-x-auto overscroll-x-contain p-1 [scrollbar-width:thin] focus-visible:outline-2 focus-visible:outline-ring focus-visible:-outline-offset-2",
      className,
    )} {...props} />;

  if (count === undefined && summary == null) return list;
  return <Trace variant="subtle" detailAppearance="rail" icon={icon} title={summary ?? `引用 ${count} 个来源`}
    open={open} defaultOpen={defaultOpen} onOpenChange={onOpenChange}>{list}</Trace>;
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
    className={cn(
      "shrink-0 rounded-full whitespace-nowrap before:rounded-full aria-[current=true]:border-[color:var(--ole-accent-blue-ui)] focus-visible:ring-0 focus-visible:outline-solid focus-visible:outline-2 focus-visible:outline-ring focus-visible:outline-offset-2",
      className,
    )} {...props} />;
}

export const SourcesBar = Object.assign(SourcesBarView, { Group, Pill });
