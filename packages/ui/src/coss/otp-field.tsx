"use client";

import { OTPField as OTPFieldPrimitive } from "@base-ui/react/otp-field";
import * as React from "react";
import { cn } from "../cn.js";
import { FieldReadOnlyContext } from "./field.js";

const InvalidContext = React.createContext<React.AriaAttributes["aria-invalid"]>(undefined);

export type OTPFieldProps = OTPFieldPrimitive.Root.Props & React.RefAttributes<HTMLDivElement> & {
  size?: "default" | "lg";
  /** Shorthand for onValueComplete. The native handler takes precedence if both are supplied. */
  onComplete?: (value: string) => void;
};

export function OTPField({
  className, size = "default", onComplete, onValueComplete, readOnly, ...props
}: OTPFieldProps): React.ReactElement {
  const fieldReadOnly = React.useContext(FieldReadOnlyContext);
  return (
    <InvalidContext.Provider value={props["aria-invalid"]}>
      <OTPFieldPrimitive.Root
        data-slot="otp-field"
        data-size={size}
        className={state => cn("group/otp inline-flex min-w-0 max-w-full items-center gap-1",
          typeof className === "function" ? className(state) : className)}
        readOnly={readOnly ?? fieldReadOnly}
        onValueComplete={onValueComplete ?? onComplete}
        {...props}
      />
    </InvalidContext.Provider>
  );
}

export function OTPFieldGroup({ className, ...props }: React.ComponentProps<"div">): React.ReactElement {
  return <div data-slot="otp-field-group" className={cn("flex min-w-0 items-center gap-1", className)} {...props} />;
}

export function OTPFieldSeparator({
  className, ...props
}: React.ComponentProps<typeof OTPFieldPrimitive.Separator>): React.ReactElement {
  return (
    <OTPFieldPrimitive.Separator
      data-slot="otp-field-separator"
      aria-hidden="true"
      className={state => cn("h-px w-2 shrink-0 bg-muted-foreground",
        typeof className === "function" ? className(state) : className)}
      {...props}
    />
  );
}

export function OTPFieldInput({
  className, ...props
}: React.ComponentProps<typeof OTPFieldPrimitive.Input>): React.ReactElement {
  const invalid = React.useContext(InvalidContext);
  return (
    <OTPFieldPrimitive.Input
      data-slot="otp-field-input"
      className={state => cn(
        "h-10 w-9 min-w-0 rounded-md border border-border bg-card px-0 text-center text-base text-foreground tabular-nums outline-hidden transition-shadow",
        "group-data-[size=lg]/otp:h-11 group-data-[size=lg]/otp:w-10 enabled:hover:bg-accent disabled:cursor-not-allowed disabled:bg-muted disabled:text-disabled-foreground",
        "ring-ring focus-visible:border-ring focus-visible:ring-[length:var(--ole-border-focus-ring-width)] focus-visible:ring-offset-[length:var(--ole-border-focus-ring-offset)] focus-visible:ring-offset-background",
        "aria-invalid:border-field-invalid focus-visible:aria-invalid:border-field-invalid contrast-more:border-input forced-colors:border-[CanvasText]",
        typeof className === "function" ? className(state) : className,
      )}
      {...(invalid !== undefined && { "aria-invalid": invalid })}
      {...props}
    />
  );
}
