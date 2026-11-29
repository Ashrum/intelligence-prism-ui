import type { ComponentProps, ReactNode } from "react";
import { cn } from "./cn.js";

export interface PrismRulerShellProps extends ComponentProps<"div"> {
  maxWidth?: number | string;
  originLabel?: string;
  /** Unique labels in canvas order. */
  columns?: readonly string[];
  rows?: readonly string[];
  activeColumn?: string;
  activeRow?: string;
  /** Additional canvas readings, such as zoom. */
  readout?: ReactNode;
}

export function PrismRulerShell({
  maxWidth = 1280,
  originLabel,
  columns = [],
  rows = [],
  activeColumn,
  activeRow,
  readout,
  className,
  style,
  children,
  ...props
}: PrismRulerShellProps) {
  const hasColumns = columns.length > 0;
  const hasRows = rows.length > 0;
  const column = activeColumn === undefined ? undefined : columns.find((label) => label === activeColumn);
  const row = activeRow === undefined ? undefined : rows.find((label) => label === activeRow);
  const activeReadings = [
    row !== undefined ? `Row ${row}` : undefined,
    column !== undefined ? `Column ${column}` : undefined,
  ].filter(Boolean).join(", ");

  return (
    <div
      {...props}
      className={cn("prism-ruler-shell", className)}
      style={{ maxWidth, ...style }}
    >
      {(hasColumns || hasRows) && (
        <div className="prism-ruler-marks" aria-hidden="true">
          {hasColumns && hasRows && <div className="prism-ruler-origin">{originLabel}</div>}
          {hasColumns && (
            <div className="prism-ruler-top">
              {columns.map((label) => (
                <span className="prism-ruler-mark" key={label} data-active={label === column || undefined}>{label}</span>
              ))}
            </div>
          )}
          {hasRows && (
            <div className="prism-ruler-left">
              {rows.map((label) => (
                <span className="prism-ruler-mark" key={label} data-active={label === row || undefined}>{label}</span>
              ))}
            </div>
          )}
        </div>
      )}
      {(activeReadings || readout != null) && (
        <div className="prism-ruler-toolbar" role="group" aria-label="Canvas ruler readout">
          {activeReadings && <span aria-live="polite" aria-atomic="true">{activeReadings}</span>}
          {readout}
        </div>
      )}
      {children}
    </div>
  );
}
