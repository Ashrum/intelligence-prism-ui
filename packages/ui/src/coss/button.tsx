"use client";

import { mergeProps } from "@base-ui/react/merge-props";
import { useRender } from "@base-ui/react/use-render";
import { cva, type VariantProps } from "class-variance-authority";
import type * as React from "react";
import { cn } from "../cn.js";
import { Spinner } from "./spinner.js";

export const buttonVariants = cva(
  "relative inline-flex shrink-0 cursor-pointer items-center justify-center gap-2 whitespace-nowrap rounded-md border font-medium text-base outline-hidden ring-ring transition-shadow before:pointer-events-none before:absolute before:inset-0 before:rounded-[calc(var(--ole-radius-md)-1px)] pointer-coarse:after:absolute pointer-coarse:after:size-full pointer-coarse:after:min-h-11 pointer-coarse:after:min-w-11 focus-visible:ring-[length:var(--ole-border-focus-ring-width)] aria-invalid:border-error-border focus-visible:aria-invalid:border-error-border disabled:pointer-events-none disabled:not-data-loading:border-input disabled:not-data-loading:bg-card disabled:not-data-loading:text-disabled-foreground data-loading:select-none sm:text-sm [&_svg:not([class*='opacity-'])]:opacity-80 [&_svg:not([class*='size-'])]:size-4.5 sm:[&_svg:not([class*='size-'])]:size-4 [&_svg]:pointer-events-none [&_svg]:-mx-0.5 [&_svg]:shrink-0",
  {
    defaultVariants: {
      focusMode: "outer",
      size: "default",
      variant: "default",
    },
    variants: {
      focusMode: {
        outer: "focus-visible:ring-offset-[length:var(--ole-border-focus-ring-offset)] focus-visible:ring-offset-background",
        inset: "focus-visible:ring-inset focus-visible:ring-offset-0",
      },
      size: {
        default: "h-9 px-[calc(--spacing(3)-1px)] sm:h-8",
        icon: "size-9 sm:size-8",
        "icon-lg": "size-10 sm:size-9",
        "icon-sm": "size-8 sm:size-7",
        "icon-xl":
          "size-11 sm:size-10 [&_svg:not([class*='size-'])]:size-5 sm:[&_svg:not([class*='size-'])]:size-4.5",
        "icon-xs":
          "size-7 rounded-md before:rounded-[calc(var(--ole-radius-md)-1px)] sm:size-6 not-in-data-[slot=input-group]:[&_svg:not([class*='size-'])]:size-4 sm:not-in-data-[slot=input-group]:[&_svg:not([class*='size-'])]:size-3.5",
        lg: "h-10 px-[calc(--spacing(3.5)-1px)] sm:h-9",
        sm: "h-8 gap-1.5 px-[calc(--spacing(2.5)-1px)] sm:h-7",
        xl: "h-11 px-[calc(--spacing(4)-1px)] text-lg sm:h-10 sm:text-base [&_svg:not([class*='size-'])]:size-5 sm:[&_svg:not([class*='size-'])]:size-4.5",
        xs: "h-7 gap-1 rounded-md px-[calc(--spacing(2)-1px)] text-sm before:rounded-[calc(var(--ole-radius-md)-1px)] sm:h-6 sm:text-xs [&_svg:not([class*='size-'])]:size-4 sm:[&_svg:not([class*='size-'])]:size-3.5",
      },
      variant: {
        default:
          "border-primary bg-primary text-primary-foreground hover:bg-primary-hover active:bg-primary-pressed data-pressed:bg-primary-pressed",
        ai:
          "border-transparent bg-ai text-ai-foreground hover:bg-ai-hover active:bg-ai-pressed data-pressed:bg-ai-pressed",
        destructive:
          "border-destructive bg-destructive text-danger-ink hover:bg-danger-hover active:bg-danger-pressed data-pressed:bg-danger-pressed",
        magenta:
          "border-transparent bg-magenta-solid text-magenta-solid-foreground hover:bg-magenta-solid-hover active:bg-magenta-solid-hover data-pressed:bg-magenta-solid-hover",
        "destructive-outline":
          "border-input bg-popover text-destructive-foreground hover:border-error-border hover:bg-error-surface data-pressed:border-error-border data-pressed:bg-error-surface",
        ghost:
          "border-transparent text-foreground hover:bg-accent data-pressed:bg-accent",
        link: "border-transparent text-foreground underline-offset-4 hover:underline data-pressed:underline",
        outline:
          "border-input bg-popover text-foreground hover:bg-accent/50 data-pressed:bg-accent/50",
        secondary:
          "border-transparent bg-secondary text-secondary-foreground hover:bg-secondary/90 data-pressed:bg-secondary/90 [:active,[data-pressed]]:bg-secondary/80",
      },
    },
    compoundVariants: [
      { focusMode: "inset", variant: "default", className: "focus-visible:ring-focus-inset-primary" },
      { focusMode: "inset", variant: "ai", className: "focus-visible:ring-focus-inset-ai" },
      { focusMode: "inset", variant: "destructive", className: "focus-visible:ring-focus-inset-danger" },
      { focusMode: "inset", variant: "magenta", className: "focus-visible:ring-focus-inset-magenta" },
    ],
  },
);

export interface ButtonProps extends useRender.ComponentProps<"button"> {
  focusMode?: "outer" | "inset";
  variant?: VariantProps<typeof buttonVariants>["variant"];
  size?: VariantProps<typeof buttonVariants>["size"];
  loading?: boolean;
}

export function Button({
  className,
  focusMode,
  variant,
  size,
  render,
  children,
  loading = false,
  disabled: disabledProp,
  ...props
}: ButtonProps): React.ReactElement {
  const isDisabled: boolean = Boolean(loading || disabledProp);
  const typeValue: React.ButtonHTMLAttributes<HTMLButtonElement>["type"] =
    render ? undefined : "button";

  const defaultProps = {
    children: (
      <>
        {children}
        {loading && (
          <Spinner
            className="pointer-events-none opacity-100"
            data-slot="button-loading-indicator"
          />
        )}
      </>
    ),
    className: cn(buttonVariants({ className, focusMode, size, variant })),
    "aria-busy": loading || undefined,
    "aria-disabled": loading || undefined,
    "data-loading": loading ? "" : undefined,
    "data-slot": "button",
    disabled: isDisabled,
    type: typeValue,
  };

  return useRender({
    defaultTagName: "button",
    props: mergeProps<"button">(defaultProps, props),
    render,
  });
}
