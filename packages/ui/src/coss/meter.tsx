"use client";

import { Meter as MeterPrimitive } from "@base-ui/react/meter";
import { createContext, useContext } from "react";
import type React from "react";
import { cn } from "../cn.js";

const HatchRemainder = createContext(false);

export function Meter({
  className,
  children,
  ...props
}: MeterPrimitive.Root.Props): React.ReactElement {
  return (
    <MeterPrimitive.Root
      className={cn("flex w-full flex-col gap-2", className)}
      {...props}
    >
      {children ? (
        children
      ) : (
        <MeterTrack>
          <MeterIndicator />
        </MeterTrack>
      )}
    </MeterPrimitive.Root>
  );
}

export function MeterLabel({
  className,
  ...props
}: MeterPrimitive.Label.Props): React.ReactElement {
  return (
    <MeterPrimitive.Label
      className={cn("font-medium text-foreground text-sm", className)}
      data-slot="meter-label"
      {...props}
    />
  );
}

export function MeterTrack({
  className,
  children,
  pattern = "solid",
  ...props
}: MeterPrimitive.Track.Props & { pattern?: "solid" | "hatch" }): React.ReactElement {
  return (
    <MeterPrimitive.Track
      className={cn("block h-2 w-full overflow-hidden rounded-full bg-muted contrast-more:border contrast-more:border-input",
        pattern === "hatch" && "prism-meter-hatch-track bg-card text-muted-foreground", className)}
      data-slot="meter-track"
      {...props}
    >
      <HatchRemainder.Provider value={pattern === "hatch"}>{children}</HatchRemainder.Provider>
    </MeterPrimitive.Track>
  );
}

export function MeterIndicator({
  className,
  children,
  ...props
}: MeterPrimitive.Indicator.Props): React.ReactElement {
  const hatch = useContext(HatchRemainder);
  return (
    <MeterPrimitive.Indicator
      className={cn("bg-primary transition-all duration-[var(--ole-motion-duration-normal)]", hatch && "relative", className)}
      data-slot="meter-indicator"
      {...props}
    >
      {children}
      {hatch && <span className="prism-meter-remainder" aria-hidden="true"><span className="prism-hatch-ink" /></span>}
    </MeterPrimitive.Indicator>
  );
}

export function MeterValue({
  className,
  ...props
}: MeterPrimitive.Value.Props): React.ReactElement {
  return (
    <MeterPrimitive.Value
      className={cn("text-foreground text-sm tabular-nums", className)}
      data-slot="meter-value"
      {...props}
    />
  );
}

export { MeterPrimitive };
