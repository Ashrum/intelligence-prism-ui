"use client";

import { useState } from "react";
import { cn } from "../cn.js";

export type HeatmapScaleMode = "mastery" | "diverging";

export interface HeatmapCell {
  rowId: string;
  colId: string;
  value: number;
  note?: string;
}

export interface HeatmapAxisItem {
  id: string;
  label: string;
  sublabel?: string;
}

export interface PrismMasteryHeatmapProps {
  rows: readonly HeatmapAxisItem[];
  columns: readonly HeatmapAxisItem[];
  cells: readonly HeatmapCell[];
  mode?: HeatmapScaleMode;
  unit?: string;
  selectedCell?: { rowId: string; colId: string } | null;
  onSelectCell?: (cell: HeatmapCell) => void;
  valueFormatter?: (value: number) => string;
  ariaLabel?: string;
  className?: string;
}

function masteryStyle(value: number): { backgroundColor: string; color: string } {
  if (value >= 88) {
    return {
      backgroundColor: "var(--ole-chart-heatmap-high)",
      color: "var(--ole-text-primary)",
    };
  }
  if (value >= 78) {
    return {
      backgroundColor: "var(--ole-chart-heatmap-mid)",
      color: "var(--ole-text-primary)",
    };
  }
  if (value >= 68) {
    return {
      backgroundColor: "var(--ole-chart-heatmap-low)",
      color: "var(--ole-text-primary)",
    };
  }
  return {
    backgroundColor: "var(--ole-feedback-warning-subtle-bg)",
    color: "var(--ole-feedback-warning-subtle-fg)",
  };
}

function divergingStyle(value: number): { backgroundColor: string; color: string } {
  if (value >= 4) {
    return {
      backgroundColor: "var(--ole-chart-heatmap-high)",
      color: "var(--ole-text-primary)",
    };
  }
  if (value > 0) {
    return {
      backgroundColor: "var(--ole-chart-heatmap-low)",
      color: "var(--ole-text-primary)",
    };
  }
  if (value <= -4) {
    return {
      backgroundColor: "var(--ole-feedback-danger-subtle-bg)",
      color: "var(--ole-feedback-danger-subtle-fg)",
    };
  }
  if (value < 0) {
    return {
      backgroundColor: "var(--ole-feedback-warning-subtle-bg)",
      color: "var(--ole-feedback-warning-subtle-fg)",
    };
  }
  return {
    backgroundColor: "var(--ole-surface-layer-2)",
    color: "var(--ole-text-secondary)",
  };
}

export function PrismMasteryHeatmap({
  rows,
  columns,
  cells,
  mode = "mastery",
  unit = "%",
  selectedCell,
  onSelectCell,
  valueFormatter = (v) => (Number.isInteger(v) ? String(v) : v.toFixed(1)),
  ariaLabel = "诊断热力矩阵",
  className,
}: PrismMasteryHeatmapProps) {
  const [hovered, setHovered] = useState<{ rowId: string; colId: string } | null>(null);

  const cellMap = new Map<string, HeatmapCell>();
  for (const cell of cells) {
    cellMap.set(`${cell.rowId}::${cell.colId}`, cell);
  }

  const scaleSteps =
    mode === "diverging"
      ? [
          { label: "≤ -4% 显著偏弱", bg: "var(--ole-feedback-danger-subtle-bg)" },
          { label: "-4 ~ 0% 略低", bg: "var(--ole-feedback-warning-subtle-bg)" },
          { label: "0 ~ +4% 略高", bg: "var(--ole-chart-heatmap-low)" },
          { label: "≥ +4% 显著领先", bg: "var(--ole-chart-heatmap-high)" },
        ]
      : [
          { label: "<68% 待补强", bg: "var(--ole-feedback-warning-subtle-bg)" },
          { label: "68–77% 巩固中", bg: "var(--ole-chart-heatmap-low)" },
          { label: "78–87% 良好", bg: "var(--ole-chart-heatmap-mid)" },
          { label: "≥88% 熟练", bg: "var(--ole-chart-heatmap-high)" },
        ];

  return (
    <div
      data-slot="prism-mastery-heatmap"
      data-heatmap-mode={mode}
      className={cn("grid min-w-0 gap-3", className)}
    >
      <div className="overflow-x-auto pb-1">
        <div
          role="grid"
          aria-label={ariaLabel}
          onMouseLeave={() => setHovered(null)}
          className="grid min-w-[34rem] gap-1.5"
          style={{
            gridTemplateColumns: `minmax(6.75rem, 8.5rem) repeat(${columns.length}, minmax(4.5rem, 1fr))`,
          }}
        >
          <div role="columnheader" className="flex items-end px-2 pb-1 text-ui-meta font-medium text-muted-foreground">
            班级 / 资产
          </div>
          {columns.map((col) => {
            const colActive = hovered?.colId === col.id || selectedCell?.colId === col.id;
            return (
              <div
                key={col.id}
                role="columnheader"
                className={cn(
                  "flex flex-col items-center justify-end rounded-md px-1.5 py-1 text-center text-ui-meta transition-colors",
                  colActive ? "bg-muted/70 font-semibold text-foreground" : "text-muted-foreground",
                )}
              >
                <span className="leading-tight">{col.label}</span>
              </div>
            );
          })}

          {rows.map((row) => {
            const rowActive = hovered?.rowId === row.id || selectedCell?.rowId === row.id;
            return (
              <div key={row.id} role="row" className="contents">
                <div
                  role="rowheader"
                  className={cn(
                    "flex flex-col justify-center rounded-md px-2 py-2 text-left transition-colors",
                    rowActive ? "bg-muted/70 text-foreground" : "text-muted-foreground",
                  )}
                >
                  <span className={cn("text-ui-body leading-tight", rowActive ? "font-semibold" : "font-medium text-foreground")}>
                    {row.label}
                  </span>
                  {row.sublabel && <span className="text-[11px] text-muted-foreground tabular-nums">{row.sublabel}</span>}
                </div>

                {columns.map((col) => {
                  const cell = cellMap.get(`${row.id}::${col.id}`);
                  if (!cell) {
                    return (
                      <div
                        key={col.id}
                        role="gridcell"
                        className="flex h-12 items-center justify-center rounded-lg border border-border/60 bg-muted/20 text-ui-meta text-muted-foreground"
                      >
                        —
                      </div>
                    );
                  }
                  const isSelected = selectedCell?.rowId === row.id && selectedCell?.colId === col.id;
                  const isHovered = hovered?.rowId === row.id && hovered?.colId === col.id;
                  const isCrosshair = hovered !== null && (hovered.rowId === row.id || hovered.colId === col.id);
                  const dimmed = hovered !== null && !isCrosshair && !isSelected;
                  const toneStyle = mode === "diverging" ? divergingStyle(cell.value) : masteryStyle(cell.value);
                  const formatted =
                    mode === "diverging" && cell.value > 0
                      ? `+${valueFormatter(cell.value)}${unit}`
                      : `${valueFormatter(cell.value)}${unit}`;

                  return (
                    <button
                      key={col.id}
                      type="button"
                      role="gridcell"
                      aria-pressed={isSelected}
                      aria-label={`${row.label} · ${col.label}：${formatted}`}
                      onMouseEnter={() => setHovered({ rowId: row.id, colId: col.id })}
                      onFocus={() => setHovered({ rowId: row.id, colId: col.id })}
                      onClick={() => onSelectCell?.(cell)}
                      style={toneStyle}
                      className={cn(
                        "relative flex h-12 cursor-pointer flex-col items-center justify-center rounded-lg border border-border/40 text-ui-body font-semibold tabular-nums transition-all duration-150",
                        "focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ring",
                        isSelected && "z-10 ring-2 ring-ring ring-offset-2 ring-offset-card",
                        isHovered && !isSelected && "z-10 scale-[1.03] border-ring/50 shadow-(--ole-shadow-tooltip)",
                        dimmed && "opacity-55",
                      )}
                    >
                      <span>{formatted}</span>
                    </button>
                  );
                })}
              </div>
            );
          })}
        </div>
      </div>

      <div className="flex flex-wrap items-center justify-between gap-2 pt-1 text-ui-meta text-muted-foreground">
        <div className="flex flex-wrap items-center gap-3">
          {scaleSteps.map((step) => (
            <span key={step.label} className="inline-flex items-center gap-1.5">
              <span
                aria-hidden="true"
                className="inline-block size-3 rounded-xs border border-border/60"
                style={{ backgroundColor: step.bg }}
              />
              <span>{step.label}</span>
            </span>
          ))}
        </div>
        <span>点击任意单元格下钻错因模式</span>
      </div>
    </div>
  );
}
