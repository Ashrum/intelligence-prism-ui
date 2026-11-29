"use client";

import { Radio as RadioPrimitive } from "@base-ui/react/radio";
import { RadioGroup as RadioGroupPrimitive } from "@base-ui/react/radio-group";
import type React from "react";
import { cn } from "../cn.js";

export function RadioGroup({
  className,
  ...props
}: RadioGroupPrimitive.Props): React.ReactElement {
  return (
    <RadioGroupPrimitive
      className={cn("flex flex-col gap-3", className)}
      data-slot="radio-group"
      {...props}
    />
  );
}

export function Radio({
  className,
  ...props
}: RadioPrimitive.Root.Props): React.ReactElement {
  return (
    <RadioPrimitive.Root
      className={cn(
        "relative inline-flex size-4.5 shrink-0 items-center justify-center rounded-full border border-input bg-background outline-hidden transition-shadow not-data-disabled:hover:bg-accent data-checked:not-data-disabled:bg-primary data-checked:not-data-disabled:hover:bg-primary-hover focus-visible:ring-[length:var(--ole-border-focus-ring-width)] focus-visible:ring-ring focus-visible:ring-offset-[length:var(--ole-border-focus-ring-offset)] focus-visible:ring-offset-background aria-invalid:border-error-border in-[[data-slot=radio-group][aria-invalid=true]]:border-error-border text-primary-foreground data-disabled:cursor-not-allowed data-disabled:bg-card data-disabled:text-disabled-foreground sm:size-4",
        className,
      )}
      data-slot="radio"
      {...props}
    >
      <RadioPrimitive.Indicator
        className="absolute inset-0 flex items-center justify-center rounded-full before:size-2 before:rounded-full before:bg-current data-unchecked:hidden sm:before:size-1.5"
        data-slot="radio-indicator"
      />
    </RadioPrimitive.Root>
  );
}

export { RadioGroupPrimitive, RadioPrimitive, Radio as RadioGroupItem };
