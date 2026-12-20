"use client";

import { Input as InputPrimitive } from "@base-ui/react/input";
import type * as React from "react";
import { cn } from "../cn.js";

export type InputProps = Omit<
  InputPrimitive.Props & React.RefAttributes<HTMLInputElement>,
  "size"
> & {
  size?: "sm" | "default" | "lg" | number;
  variant?: "default" | "subtle";
  unstyled?: boolean;
  nativeInput?: boolean;
};

export function Input({
  className,
  size = "default",
  variant = "default",
  unstyled = false,
  nativeInput = false,
  style,
  ...props
}: InputProps): React.ReactElement {
  const inputClassName = cn(
    "h-8.5 w-full min-w-0 rounded-[inherit] px-[calc(--spacing(3)-1px)] text-foreground leading-8.5 outline-none disabled:text-disabled-foreground disabled:cursor-not-allowed placeholder:text-placeholder-foreground placeholder:opacity-100 sm:h-7.5 sm:leading-7.5 autofill:[-webkit-text-fill-color:var(--ole-text-primary)] disabled:autofill:[-webkit-text-fill-color:var(--ole-text-disabled)]",
    size === "sm" &&
      "h-7.5 px-[calc(--spacing(2.5)-1px)] leading-7.5 sm:h-6.5 sm:leading-6.5",
    size === "lg" && "h-9.5 leading-9.5 sm:h-8.5 sm:leading-8.5",
    props.type === "search" &&
      "[&::-webkit-search-cancel-button]:appearance-none [&::-webkit-search-decoration]:appearance-none [&::-webkit-search-results-button]:appearance-none [&::-webkit-search-results-decoration]:appearance-none",
    props.type === "file" &&
      "text-muted-foreground file:me-3 file:bg-transparent file:font-medium file:text-foreground disabled:file:text-disabled-foreground file:text-sm",
  );

  return (
    <span
      className={
        cn(
          !unstyled &&
            "relative inline-flex w-full rounded-md border border-border contrast-more:border-input forced-colors:border-[CanvasText] text-base ring-ring not-has-disabled:hover:bg-accent transition-shadow has-focus-visible:has-aria-invalid:border-field-invalid has-aria-invalid:border-field-invalid has-focus-visible:border-transparent has-autofill:not-has-disabled:bg-muted has-disabled:cursor-not-allowed has-disabled:bg-muted has-focus-visible:outline-hidden has-focus-visible:ring-[length:var(--ole-border-focus-ring-width)] has-focus-visible:ring-offset-[length:var(--ole-border-focus-ring-offset)] has-focus-visible:not-has-aria-invalid:ring-offset-0 has-focus-visible:ring-offset-background sm:text-sm",
          !unstyled && (variant === "subtle" ? "bg-muted" : "bg-card"),
          className,
        ) || undefined
      }
      data-size={size}
      data-slot="input-control"
      data-variant={variant}
    >
      {nativeInput ? (
        <input
          className={inputClassName}
          data-slot="input"
          size={typeof size === "number" ? size : undefined}
          style={typeof style === "function" ? undefined : style}
          {...props}
        />
      ) : (
        <InputPrimitive
          className={inputClassName}
          data-slot="input"
          size={typeof size === "number" ? size : undefined}
          style={style}
          {...props}
        />
      )}
    </span>
  );
}

export { InputPrimitive };
