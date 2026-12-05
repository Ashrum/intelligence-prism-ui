"use client";

import { Field as FieldPrimitive } from "@base-ui/react/field";
import { createContext } from "react";
import type React from "react";
import { cn } from "../cn.js";

export const FieldReadOnlyContext = createContext(false);

export interface FieldProps extends FieldPrimitive.Root.Props {
  readOnly?: boolean;
}

export function Field({
  className,
  readOnly = false,
  ...props
}: FieldProps): React.ReactElement {
  return (
    <FieldReadOnlyContext.Provider value={readOnly}>
      <FieldPrimitive.Root
        className={cn("flex flex-col items-start gap-2", className)}
        data-slot="field"
        data-readonly={readOnly || undefined}
        {...props}
      />
    </FieldReadOnlyContext.Provider>
  );
}

export function FieldLabel({
  className,
  ...props
}: FieldPrimitive.Label.Props): React.ReactElement {
  return (
    <FieldPrimitive.Label
      className={cn(
        "inline-flex items-center gap-2 font-medium text-base/4.5 text-foreground data-disabled:opacity-64 sm:text-sm/4",
        className,
      )}
      data-slot="field-label"
      {...props}
    />
  );
}

export function FieldItem({
  className,
  ...props
}: FieldPrimitive.Item.Props): React.ReactElement {
  return (
    <FieldPrimitive.Item
      className={cn("flex", className)}
      data-slot="field-item"
      {...props}
    />
  );
}

export function FieldDescription({
  className,
  ...props
}: FieldPrimitive.Description.Props): React.ReactElement {
  return (
    <FieldPrimitive.Description
      className={cn("text-muted-foreground text-xs", className)}
      data-slot="field-description"
      {...props}
    />
  );
}

export function FieldError({
  className,
  ...props
}: FieldPrimitive.Error.Props): React.ReactElement {
  return (
    <FieldPrimitive.Error
      className={cn("text-foreground text-ui-hint", className)}
      data-slot="field-error"
      {...props}
    />
  );
}

export const FieldControl: typeof FieldPrimitive.Control =
  FieldPrimitive.Control;
export const FieldValidity: typeof FieldPrimitive.Validity =
  FieldPrimitive.Validity;

export { FieldPrimitive };
