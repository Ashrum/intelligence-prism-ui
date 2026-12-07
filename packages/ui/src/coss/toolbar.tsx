"use client";

import { Toolbar as ToolbarPrimitive } from "@base-ui/react/toolbar";
import type React from "react";
import { cn } from "../cn.js";

export type ToolbarVariant = "default" | "floating" | "subtle";

const toolbarVariants: Record<ToolbarVariant, string> = {
  default: "rounded-xl border border-border bg-card p-1 shadow-(--ole-shadow-tooltip)",
  floating: "rounded-full border border-border bg-popover/95 px-1.5 py-1 shadow-(--ole-shadow-sticky-bar) backdrop-blur-sm",
  subtle: "rounded-lg border border-transparent bg-muted/60 p-1",
};

export function Toolbar({
  className,
  variant = "default",
  ...props
}: ToolbarPrimitive.Root.Props & { variant?: ToolbarVariant }): React.ReactElement {
  return (
    <ToolbarPrimitive.Root
      className={cn(
        "relative flex items-center gap-1.5 text-card-foreground transition-[border-color,box-shadow] duration-[var(--ole-motion-duration-fast)] motion-reduce:transition-none",
        toolbarVariants[variant],
        className,
      )}
      data-slot="toolbar"
      data-variant={variant}
      {...props}
    />
  );
}

export function ToolbarButton({
  className,
  ...props
}: ToolbarPrimitive.Button.Props): React.ReactElement {
  return (
    <ToolbarPrimitive.Button
      className={cn(className)}
      data-slot="toolbar-button"
      {...props}
    />
  );
}

export function ToolbarLink({
  className,
  ...props
}: ToolbarPrimitive.Link.Props): React.ReactElement {
  return (
    <ToolbarPrimitive.Link
      className={cn(className)}
      data-slot="toolbar-link"
      {...props}
    />
  );
}

export function ToolbarInput({
  className,
  ...props
}: ToolbarPrimitive.Input.Props): React.ReactElement {
  return (
    <ToolbarPrimitive.Input
      className={cn(className)}
      data-slot="toolbar-input"
      {...props}
    />
  );
}

export function ToolbarGroup({
  className,
  ...props
}: ToolbarPrimitive.Group.Props): React.ReactElement {
  return (
    <ToolbarPrimitive.Group
      className={cn("flex items-center gap-1", className)}
      data-slot="toolbar-group"
      {...props}
    />
  );
}

export function ToolbarSeparator({
  className,
  ...props
}: ToolbarPrimitive.Separator.Props): React.ReactElement {
  return (
    <ToolbarPrimitive.Separator
      className={cn(
        "shrink-0 bg-border data-[orientation=horizontal]:mx-1 data-[orientation=horizontal]:my-0.5 data-[orientation=horizontal]:h-px data-[orientation=horizontal]:self-stretch data-[orientation=vertical]:mx-0.5 data-[orientation=vertical]:h-4 data-[orientation=vertical]:w-px data-[orientation=vertical]:self-center",
        className,
      )}
      data-slot="toolbar-separator"
      {...props}
    />
  );
}

export { ToolbarPrimitive };
