"use client";

import { Toggle as TogglePrimitive } from "@base-ui/react/toggle";
import { cva, type VariantProps } from "class-variance-authority";
import type React from "react";
import { cn } from "../cn.js";

export const toggleVariants = cva(
  "relative inline-flex shrink-0 cursor-pointer select-none items-center justify-center gap-2 whitespace-nowrap rounded-md border font-medium text-ui-action text-foreground outline-hidden transition-[color,background-color,box-shadow,border-color] before:pointer-events-none before:absolute before:inset-0 before:rounded-[calc(var(--ole-radius-md)-1px)] focus-visible:ring-[length:var(--ole-border-focus-ring-width)] focus-visible:ring-ring focus-visible:ring-offset-[length:var(--ole-border-focus-ring-offset)] focus-visible:ring-offset-background disabled:bg-card disabled:text-disabled-foreground disabled:border-border disabled:cursor-not-allowed data-disabled:bg-card data-disabled:text-disabled-foreground data-disabled:border-border data-disabled:cursor-not-allowed not-disabled:not-data-disabled:[&_svg:not([class*='opacity-'])]:opacity-80 [&_svg:not([class*='size-'])]:size-4.5 sm:[&_svg:not([class*='size-'])]:size-4 [&_svg]:pointer-events-none [&_svg]:-mx-0.5 [&_svg]:shrink-0",
  {
    defaultVariants: {
      size: "default",
      variant: "default",
    },
    variants: {
      size: {
        default: "min-h-(--ole-control-height-md) min-w-(--ole-control-height-md) px-[calc(--spacing(2)-1px)]",
        lg: "min-h-(--ole-control-height-lg) min-w-(--ole-control-height-lg) px-[calc(--spacing(2.5)-1px)]",
        sm: "min-h-(--ole-control-height-sm) min-w-(--ole-control-height-sm) px-[calc(--spacing(1.5)-1px)]",
      },
      variant: {
        default:
          "border-transparent not-disabled:not-data-disabled:hover:bg-accent data-pressed:not-disabled:not-data-disabled:bg-[color:var(--ole-accent-blue-subtle-bg)] data-pressed:not-disabled:not-data-disabled:hover:bg-[color:var(--ole-accent-blue-subtle-bg)] data-pressed:not-disabled:not-data-disabled:text-[color:var(--ole-accent-blue-subtle-fg)] data-pressed:not-disabled:not-data-disabled:border-[color:var(--ole-accent-blue-ui)]",
        outline:
          "border-border bg-card contrast-more:border-input forced-colors:border-[CanvasText] not-disabled:not-data-disabled:hover:bg-accent data-pressed:not-disabled:not-data-disabled:bg-[color:var(--ole-accent-blue-subtle-bg)] data-pressed:not-disabled:not-data-disabled:hover:bg-[color:var(--ole-accent-blue-subtle-bg)] data-pressed:not-disabled:not-data-disabled:text-[color:var(--ole-accent-blue-subtle-fg)] data-pressed:not-disabled:not-data-disabled:border-[color:var(--ole-accent-blue-ui)]",
        segmented:
          "border-transparent bg-transparent text-muted-foreground not-disabled:not-data-disabled:hover:text-foreground data-pressed:not-disabled:not-data-disabled:border-border data-pressed:not-disabled:not-data-disabled:bg-card data-pressed:not-disabled:not-data-disabled:text-foreground data-pressed:not-disabled:not-data-disabled:font-semibold data-pressed:not-disabled:not-data-disabled:shadow-tooltip contrast-more:data-pressed:border-input forced-colors:data-pressed:border-[CanvasText]",
      },
    },
  },
);

export function Toggle({
  className,
  variant,
  size,
  ...props
}: TogglePrimitive.Props &
  VariantProps<typeof toggleVariants>): React.ReactElement {
  return (
    <TogglePrimitive
      className={cn(toggleVariants({ className, size, variant }))}
      data-slot="toggle"
      {...props}
    />
  );
}

export { TogglePrimitive };
