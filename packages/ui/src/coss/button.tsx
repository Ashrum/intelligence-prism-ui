"use client";

import { mergeProps } from "@base-ui/react/merge-props";
import { useRender } from "@base-ui/react/use-render";
import { cva, type VariantProps } from "class-variance-authority";
import * as React from "react";
import { cn } from "../cn.js";
import { Spinner } from "./spinner.js";

export const buttonVariants = cva(
  "relative inline-flex min-w-(--ole-interaction-min-hit-target) shrink-0 cursor-pointer items-center justify-center gap-2 whitespace-nowrap rounded-md border font-medium text-ui-action outline-hidden ring-ring transition-shadow before:pointer-events-none before:absolute before:inset-0 before:rounded-[calc(var(--ole-radius-md)-1px)] focus-visible:ring-[length:var(--ole-border-focus-ring-width)] disabled:pointer-events-none aria-disabled:not-data-loading:cursor-not-allowed aria-disabled:not-data-loading:border-border aria-disabled:not-data-loading:bg-muted aria-disabled:not-data-loading:text-disabled-foreground data-loading:cursor-progress data-loading:select-none [&_svg:not([class*='opacity-'])]:opacity-80 [&_svg:not([class*='size-'])]:size-4.5 sm:[&_svg:not([class*='size-'])]:size-4 [&_svg]:pointer-events-none [&_svg]:-mx-0.5 [&_svg]:shrink-0",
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
        default: "min-h-(--ole-control-height-md) px-[calc(--spacing(3)-1px)]",
        icon: "min-h-(--ole-control-height-md) min-w-(--ole-control-height-md)",
        "icon-lg": "min-h-(--ole-control-height-lg) min-w-(--ole-control-height-lg)",
        "icon-sm": "min-h-(--ole-control-height-sm) min-w-(--ole-control-height-sm)",
        "icon-xl":
          "min-h-[calc(var(--ole-control-height-lg)+var(--ole-spacing-4))] min-w-[calc(var(--ole-control-height-lg)+var(--ole-spacing-4))] [&_svg:not([class*='size-'])]:size-5 sm:[&_svg:not([class*='size-'])]:size-4.5",
        "icon-xs":
          "min-h-(--ole-interaction-min-hit-target) rounded-md before:rounded-[calc(var(--ole-radius-md)-1px)] not-in-data-[slot=input-group]:[&_svg:not([class*='size-'])]:size-4 sm:not-in-data-[slot=input-group]:[&_svg:not([class*='size-'])]:size-3.5",
        lg: "min-h-(--ole-control-height-lg) px-[calc(--spacing(3.5)-1px)]",
        sm: "min-h-(--ole-control-height-sm) gap-1.5 px-[calc(--spacing(2.5)-1px)]",
        xl: "min-h-[calc(var(--ole-control-height-lg)+var(--ole-spacing-4))] px-[calc(--spacing(4)-1px)] text-base [&_svg:not([class*='size-'])]:size-5 sm:[&_svg:not([class*='size-'])]:size-4.5",
        xs: "min-h-(--ole-interaction-min-hit-target) gap-1 rounded-md px-[calc(--spacing(2)-1px)] text-xs before:rounded-[calc(var(--ole-radius-md)-1px)] [&_svg:not([class*='size-'])]:size-4 sm:[&_svg:not([class*='size-'])]:size-3.5",
      },
      variant: {
        default:
          "border-primary bg-primary text-primary-foreground hover:bg-primary-hover active:bg-primary-pressed data-pressed:bg-primary-pressed",
        ai:
          "border-transparent bg-ai text-ai-foreground hover:bg-ai-hover active:bg-ai-pressed data-pressed:bg-ai-pressed",
        destructive:
          "border-destructive bg-destructive text-danger-ink not-aria-disabled:[&:where([aria-pressed=true])]:bg-danger-selected not-aria-disabled:hover:bg-danger-hover not-aria-disabled:active:bg-danger-pressed not-aria-disabled:data-pressed:bg-danger-pressed",
        magenta:
          "border-transparent bg-magenta-solid text-magenta-solid-foreground hover:bg-magenta-solid-hover active:bg-magenta-solid-hover data-pressed:bg-magenta-solid-hover",
        "destructive-outline":
          "border-border bg-card text-destructive-foreground not-aria-disabled:hover:border-error-border not-aria-disabled:hover:bg-error-surface not-aria-disabled:hover:text-error-foreground not-aria-disabled:data-pressed:border-error-border not-aria-disabled:data-pressed:bg-error-surface not-aria-disabled:data-pressed:text-error-foreground",
        ghost:
          "border-transparent text-foreground hover:bg-accent data-pressed:bg-accent",
        link: "border-transparent text-foreground underline-offset-4 hover:underline data-pressed:underline",
        outline:
          "border-border bg-card text-foreground hover:bg-accent data-pressed:bg-accent contrast-more:border-input forced-colors:border-[CanvasText]",
        secondary:
          "border-transparent bg-secondary text-secondary-foreground hover:bg-secondary/90 data-pressed:bg-secondary/90 [:active,[data-pressed]]:bg-secondary/80",
      },
    },
    compoundVariants: [
      { size: ["icon-xs", "icon-sm", "icon", "icon-lg", "icon-xl"], className: "pointer-coarse:after:absolute pointer-coarse:after:top-1/2 pointer-coarse:after:left-1/2 pointer-coarse:after:size-full pointer-coarse:after:min-h-11 pointer-coarse:after:min-w-11 pointer-coarse:after:-translate-x-1/2 pointer-coarse:after:-translate-y-1/2 pointer-coarse:after:content-['']" },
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

function preventActivation(event: React.SyntheticEvent) {
  event.preventDefault();
  event.stopPropagation();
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
  const typeValue: React.ButtonHTMLAttributes<HTMLButtonElement>["type"] =
    render ? undefined : "button";

  const defaultProps = {
    children: (
      <>
        {children}
        {loading && (
          <Spinner
            aria-hidden="true"
            className="pointer-events-none opacity-100"
            data-slot="button-loading-indicator"
          />
        )}
      </>
    ),
    className: cn(buttonVariants({ className, focusMode, size, variant })),
    "data-loading": loading ? "" : undefined,
    "data-slot": "button",
    type: typeValue,
  };

  const element = useRender({
    defaultTagName: "button",
    props: mergeProps<"button">(defaultProps, props),
    render,
  }) as React.ReactElement<React.ComponentPropsWithRef<"button"> & { href?: string }>;
  const disabled = disabledProp ?? element.props.disabled;
  if (!disabled && !loading) return element;

  const link = element.type === "a";
  // Guard the resolved element so a render slot's own activation cannot run first.
  return React.cloneElement(element, {
    disabled: link ? undefined : disabled,
    "aria-busy": loading || undefined,
    "aria-disabled": true,
    ...(link && {
      href: undefined,
      role: element.props.role ?? "link",
      tabIndex: disabled ? -1 : element.props.tabIndex ?? 0,
    }),
    onClickCapture: preventActivation,
    onAuxClickCapture: preventActivation,
    onKeyDownCapture(event) {
      if (event.key === "Enter" || event.key === " ") preventActivation(event);
      else element.props.onKeyDownCapture?.(event);
    },
  });
}
