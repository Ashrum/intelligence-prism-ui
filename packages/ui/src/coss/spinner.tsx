import { EllipsisIcon } from "lucide-react";
import type React from "react";
import { cn } from "../cn.js";

export function Spinner({
  className,
  ...props
}: React.ComponentProps<typeof EllipsisIcon>): React.ReactElement {
  const decorative = props["aria-hidden"] === true || props["aria-hidden"] === "true";
  return (
    <EllipsisIcon
      className={cn("animate-waiting motion-reduce:animate-none", className)}
      {...props}
      role={decorative ? undefined : props.role ?? "status"}
      aria-label={decorative ? undefined : props["aria-label"] ?? "Loading"}
    />
  );
}
