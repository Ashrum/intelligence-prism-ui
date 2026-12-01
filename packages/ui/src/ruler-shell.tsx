import type { ComponentProps, ReactNode } from "react";
import { cn } from "./cn.js";

const paperColumns = Array.from({ length: 21 }, (_, index) => String(index).padStart(2, "0"));
const structuralPaperDivisions = paperColumns.slice(0, 8);
const paperRows = Array.from("ABCDEFGHIJKLMNOPQRSTUVWXYZ");

export interface PrismRulerShellProps extends ComponentProps<"div"> {
  maxWidth?: number | string;
  /** Paper prints the coordinates that fit, up to 20 and Z. Indexed frames the supplied labels. */
  appearance?: "paper" | "indexed";
  /** Allocate visible rails inside the assigned canvas width. */
  inset?: boolean;
  originLabel?: string;
  /** Unique labels in canvas order. */
  columns?: readonly string[];
  rows?: readonly string[];
  activeColumn?: string;
  activeRow?: string;
  formatReadout?: (row: string | undefined, column: string | undefined) => string;
  /** Additional canvas readings, such as zoom. */
  readout?: ReactNode;
}

export function PrismRulerShell({
  maxWidth = 1280,
  appearance,
  inset = false,
  originLabel,
  columns = [],
  rows = [],
  activeColumn,
  activeRow,
  formatReadout,
  readout,
  className,
  style,
  children,
  ...props
}: PrismRulerShellProps) {
  const hasColumns = columns.length > 0;
  const hasRows = rows.length > 0;
  const indexed = appearance ? appearance === "indexed" : hasColumns || hasRows || originLabel != null || inset;
  const column = activeColumn === undefined ? undefined : columns.find((label) => label === activeColumn);
  const row = activeRow === undefined ? undefined : rows.find((label) => label === activeRow);
  const activeReadings = formatReadout && (row !== undefined || column !== undefined)
    ? formatReadout(row, column)
    : [
      row !== undefined ? `Row ${row}` : undefined,
      column !== undefined ? `Column ${column}` : undefined,
    ].filter(Boolean).join(", ");

  const readings = (
    <>
      {(activeReadings || readout != null) && (
        <div className="prism-ruler-toolbar" role="group" aria-label="Canvas ruler readout">
          {activeReadings && <span aria-hidden="true">{activeReadings}</span>}
          {readout}
        </div>
      )}
      {activeReadings && <span className="prism-ruler-accessible-reading" aria-live="polite" aria-atomic="true">{activeReadings}</span>}
    </>
  );

  if (!indexed) {
    const coordinateGrid = !hasColumns && !hasRows;
    const numberedColumns = coordinateGrid ? paperColumns : structuralPaperDivisions;
    return (
      <div {...props} className={cn("prism-ruler-shell", className)} style={{ maxWidth, ...style }} data-appearance="paper">
        <div className="prism-paper-frame" data-coordinate-grid={coordinateGrid || undefined} data-has-rows={hasRows || undefined}>
          <div
            className="prism-paper-top"
            aria-hidden="true"
            style={hasColumns ? { gridTemplateColumns: `repeat(${columns.length}, minmax(0, 1fr))` } : undefined}
          >
            {hasColumns
              ? columns.map((label) => (
                <span className="prism-paper-mark" key={label} data-active={label === column || undefined}>{label}</span>
              ))
              : numberedColumns.map((number) => <span key={number}>{number}</span>)}
          </div>
          <div
            className="prism-paper-left"
            aria-hidden="true"
            style={hasRows ? { gridTemplateRows: `repeat(${rows.length}, minmax(0, 1fr))` } : undefined}
          >
            {coordinateGrid ? paperRows.map((letter) => <span key={letter}>{letter}</span>) : rows.map((label) => (
              <span className="prism-paper-mark" key={label} data-active={label === row || undefined}>{label}</span>
            ))}
          </div>
          <div className="prism-paper-surface">
            {readings}
            {children}
          </div>
        </div>
      </div>
    );
  }

  const canvas = (
    <>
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
      {readings}
      {inset ? <div className="prism-ruler-content">{children}</div> : children}
    </>
  );

  return (
    <div
      {...props}
      className={cn("prism-ruler-shell", className)}
      style={{ maxWidth, ...style }}
      data-inset={inset || undefined}
    >
      {inset ? <div className="prism-ruler-layout">{canvas}</div> : canvas}
    </div>
  );
}
