import type React from "react";
import { cn } from "../cn.js";

/** A decorative shape. Its consumer owns size, layout and the accessible loading status. */
export function Skeleton({
  animated = true,
  className,
  ...props
}: React.ComponentProps<"div"> & { animated?: boolean }): React.ReactElement {
  return (
    <div
      className={cn(
        "rounded-md bg-(--ole-border-subtle)",
        animated && "animate-[prism-shimmer_calc(var(--ole-motion-duration-slow)*8)_linear_infinite] bg-[linear-gradient(110deg,transparent,var(--prism-skeleton-highlight,var(--ole-surface-hover)),transparent)] bg-size-[min(100%,12rem)_100%] bg-no-repeat motion-reduce:animate-none motion-reduce:bg-none",
        className,
      )}
      data-slot="skeleton"
      data-motion={animated ? "shimmer" : "static"}
      {...props}
    />
  );
}
