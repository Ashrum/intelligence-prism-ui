"use client";

import { useState, type KeyboardEvent } from "react";
import { cn } from "../cn.js";
import { NumericText } from "../typography.js";
import { valueMatrixIntensity, valueMatrixRange } from "./value-matrix-scale.js";

export interface ValueMatrixAxis { id: string; label: string }
export interface ValueMatrixCell { rowId: string; colId: string; value: number | null }
export interface PrismValueMatrixProps {
  rows: readonly ValueMatrixAxis[];
  columns: readonly ValueMatrixAxis[];
  cells: readonly ValueMatrixCell[];
  rowHeader?: string;
  unit?: string;
  valueFormatter?: (value: number) => string;
  ariaLabel?: string;
  onSelectCell?: (cell: ValueMatrixCell) => void;
  className?: string;
}

/** A continuous relative scale for numbers; no interpretation of achievement or diagnosis is implied. */
export function PrismValueMatrix({ rows, columns, cells, rowHeader = "项目", unit = "", valueFormatter = String,
  ariaLabel = "数值矩阵", onSelectCell, className }: PrismValueMatrixProps) {
  const [cursor, setCursor] = useState<{ rowId: string; colId: string }>();
  const rowIds = new Set(rows.map(row => row.id));
  const colIds = new Set(columns.map(col => col.id));
  const shown = cells.filter(cell => rowIds.has(cell.rowId) && colIds.has(cell.colId));
  const byPosition = new Map(shown.map(cell => [JSON.stringify([cell.rowId, cell.colId]), cell]));
  const range = valueMatrixRange([...byPosition.values()].map(cell => cell.value));
  const position = cursor && rowIds.has(cursor.rowId) && colIds.has(cursor.colId)
    ? cursor : rows[0] && columns[0] ? { rowId: rows[0].id, colId: columns[0].id } : undefined;

  function move(event: KeyboardEvent<HTMLTableCellElement>, row: number, col: number, cell?: ValueMatrixCell) {
    switch (event.key) {
      case "ArrowUp": row = Math.max(0, row - 1); break;
      case "ArrowDown": row = Math.min(rows.length - 1, row + 1); break;
      case "ArrowLeft": col = Math.max(0, col - 1); break;
      case "ArrowRight": col = Math.min(columns.length - 1, col + 1); break;
      case "Home": col = 0; break;
      case "End": col = columns.length - 1; break;
      case "Enter": case " ":
        if (cell && onSelectCell) { event.preventDefault(); onSelectCell(cell); }
        return;
      default: return;
    }
    event.preventDefault();
    event.currentTarget.closest("table")?.querySelector<HTMLElement>(`[data-value-matrix-position="${row}-${col}"]`)?.focus();
  }

  return <div data-slot="prism-value-matrix" className={cn("grid min-w-0 gap-3", className)}>
    <p className="text-ui-meta text-muted-foreground">如未显示完整列，可横向滚动查看。</p>
    <div role="region" aria-label={`${ariaLabel}，可横向滚动`} tabIndex={0} className="min-w-0 overflow-x-auto pb-1">
      <table role="grid" aria-label={ariaLabel} aria-readonly={!onSelectCell || undefined}
        className="w-full min-w-[27rem] border-separate border-spacing-1.5">
        <thead><tr><th scope="col" className="min-w-28 px-2 text-left text-ui-meta text-muted-foreground">{rowHeader}</th>
          {columns.map(col => <th key={col.id} scope="col" className="min-w-20 px-2 text-center text-ui-meta text-muted-foreground">{col.label}</th>)}
        </tr></thead>
        <tbody>{rows.map((row, rowIndex) => <tr key={row.id}>
          <th scope="row" className="px-2 text-left text-ui-body font-medium [overflow-wrap:anywhere]">{row.label}</th>
          {columns.map((col, colIndex) => {
            const cell = byPosition.get(JSON.stringify([row.id, col.id]));
            const value = cell?.value;
            const valid = typeof value === "number" && Number.isFinite(value);
            const formatted = valid ? valueFormatter(value) : "缺测";
            const intensity = valid && range ? Math.round(valueMatrixIntensity(value, range) * 1000) / 10 : null;
            return <td key={col.id} role="gridcell" data-value-matrix-position={`${rowIndex}-${colIndex}`}
              data-value-matrix-reading={valid ? "value" : "missing"}
              aria-label={`${row.label}，${col.label}，${formatted}${valid ? unit : ""}`}
              tabIndex={position?.rowId === row.id && position.colId === col.id ? 0 : -1}
              onFocus={() => setCursor({ rowId: row.id, colId: col.id })}
              onKeyDown={event => move(event, rowIndex, colIndex, cell)}
              onClick={() => { if (cell) onSelectCell?.(cell); }}
              style={intensity === null ? undefined : { backgroundColor: `color-mix(in srgb, var(--ole-chart-sequential-high) ${intensity}%, var(--ole-chart-sequential-low))`, color: "var(--ole-text-primary)" }}
              className={cn("h-12 rounded-lg border border-border/60 bg-muted/20 px-2 text-center text-ui-body font-semibold text-muted-foreground",
                "focus-visible:outline-2 focus-visible:-outline-offset-2 focus-visible:outline-ring", onSelectCell && cell && "cursor-pointer")}>
              {valid ? <NumericText className="text-inherit" unit={unit}>{formatted}</NumericText> : formatted}
            </td>;
          })}
        </tr>)}</tbody>
      </table>
    </div>
    <div data-slot="value-matrix-legend" className="flex flex-wrap items-center gap-2 text-ui-meta text-muted-foreground">
      {range ? <><span>数值范围</span><NumericText unit={unit}>{valueFormatter(range.min)}</NumericText>
        {range.min !== range.max && <><span aria-hidden="true" className="h-2 w-20 rounded-full" style={{ background: "linear-gradient(to right, var(--ole-chart-sequential-low), var(--ole-chart-sequential-high))" }} />
          <NumericText unit={unit}>{valueFormatter(range.max)}</NumericText></>}</> : <span>暂无可读取的数值</span>}
      <span>缺测不按零计算</span>
    </div>
  </div>;
}
