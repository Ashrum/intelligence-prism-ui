import { EllipsisIcon } from "lucide-react";
import type React from "react";
import { cn } from "../cn.js";

export function Spinner({
  className,
  ...props
}: React.ComponentProps<typeof EllipsisIcon>): React.ReactElement {
  return (
    <EllipsisIcon
      aria-label="Loading"
      className={cn("animate-waiting motion-reduce:animate-none", className)}
      role="status"
      {...props}
    />
  );
}
