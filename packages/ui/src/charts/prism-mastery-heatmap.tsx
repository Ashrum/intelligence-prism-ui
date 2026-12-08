"use client";

import { useState, type KeyboardEvent } from "react";
import { cn } from "../cn.js";
import { NumericText } from "../typography.js";

export type HeatmapScaleMode = "mastery" | "diverging";

export interface HeatmapCell<Reading extends number | null = number> {
  rowId: string;
  colId: string;
  value: Reading;
  note?: string;
  sampleLabel?: string;
  denominator?: number;
  timeWindow?: string;
  evidenceLabel?: string;
}

export interface HeatmapAxisItem {
  id: string;
  label: string;
  sublabel?: string;
}

export interface HeatmapThresholds {
  /** Ascending boundaries between the four mastery bands. */
  mastery?: readonly [number, number, number];
  /** Negative and positive boundaries for significant deviation. */
  diverging?: readonly [number, number];
}

export interface PrismMasteryHeatmapProps<Reading extends number | null = number> {
  rows: readonly HeatmapAxisItem[];
  columns: readonly HeatmapAxisItem[];
  cells: readonly HeatmapCell<Reading>[];
  mode?: HeatmapScaleMode;
  thresholds?: HeatmapThresholds;
  unit?: string;
  selectedCell?: { rowId: string; colId: string } | null;
  onSelectCell?: (cell: HeatmapCell<NoInfer<Reading>>) => void;
  valueFormatter?: (value: number) => string;
  ariaLabel?: string;
  className?: string;
}

const tones = {
  lime: { backgroundColor: "var(--ole-accent-lime-subtle-bg)", color: "var(--ole-accent-lime-subtle-fg)" },
  blue: { backgroundColor: "var(--ole-accent-blue-subtle-bg)", color: "var(--ole-accent-blue-subtle-fg)" },
  neutral: { backgroundColor: "var(--ole-surface-layer-2)", color: "var(--ole-text-secondary)" },
  magenta: { backgroundColor: "var(--ole-accent-magenta-subtle-bg)", color: "var(--ole-accent-magenta-subtle-fg)" },
  softMagenta: {
    backgroundColor: "color-mix(in srgb, var(--ole-accent-magenta-subtle-bg) 55%, var(--ole-surface-layer-1))",
    color: "var(--ole-accent-magenta-subtle-fg)",
  },
};

function thresholdsFor(thresholds?: HeatmapThresholds) {
  const [a, b, c] = thresholds?.mastery ?? [68, 78, 88];
  const mastery = [a, b, c].every(Number.isFinite) && a < b && b < c ? [a, b, c] as const : [68, 78, 88] as const;
  const [low, high] = thresholds?.diverging ?? [-4, 4];
  const diverging = Number.isFinite(low) && Number.isFinite(high) && low < 0 && high > 0 ? [low, high] as const : [-4, 4] as const;
  return { mastery, diverging };
}

function heatmapBands(mode: HeatmapScaleMode, thresholds: HeatmapThresholds | undefined, unit: string) {
  const { mastery: [a, b, c], diverging: [low, high] } = thresholdsFor(thresholds);
  if (mode === "diverging") {
    return [
      { name: "显著偏弱", bounds: "≤ " + low + unit, tone: tones.magenta, matches: (v: number) => v <= low },
      { name: "略低", bounds: low + unit + " < 数值 < 0", tone: tones.softMagenta, matches: (v: number) => v < 0 },
      { name: "持平", bounds: "0" + unit, tone: tones.neutral, matches: (v: number) => v === 0 },
      { name: "略高", bounds: "0 < 数值 < " + high + unit, tone: tones.blue, matches: (v: number) => v < high },
      { name: "显著领先", bounds: "≥ " + high + unit, tone: tones.lime, matches: () => true },
    ];
  }
  return [
    { name: "待补强", bounds: "< " + a + unit, tone: tones.magenta, matches: (v: number) => v < a },
    { name: "巩固中", bounds: "[" + a + ", " + b + ")" + unit, tone: tones.neutral, matches: (v: number) => v < b },
    { name: "良好", bounds: "[" + b + ", " + c + ")" + unit, tone: tones.blue, matches: (v: number) => v < c },
    { name: "熟练", bounds: "≥ " + c + unit, tone: tones.lime, matches: () => true },
  ];
}

function cellKey(rowId: string, colId: string) {
  return JSON.stringify([rowId, colId]);
}

type HeatmapPosition = { rowId: string; colId: string };

export function PrismMasteryHeatmap<Reading extends number | null = number>({
  rows,
  columns,
  cells,
  mode = "mastery",
  thresholds,
  unit = "%",
  selectedCell,
  onSelectCell,
  valueFormatter = (v) => (Number.isInteger(v) ? String(v) : v.toFixed(1)),
  ariaLabel = "诊断热力矩阵",
  className,
}: PrismMasteryHeatmapProps<Reading>) {
  const [hovered, setHovered] = useState<HeatmapPosition | null>(null);
  const [cursor, setCursor] = useState<HeatmapPosition | null>(null);
  const [focused, setFocused] = useState<HeatmapPosition | null>(null);
  const cellMap = new Map(cells.map((cell) => [cellKey(cell.rowId, cell.colId), cell]));
  const bands = heatmapBands(mode, thresholds, unit);
  const visiblePosition = (position: HeatmapPosition | null | undefined): position is HeatmapPosition =>
    Boolean(position && rows.some((row) => row.id === position.rowId) && columns.some((col) => col.id === position.colId));
  const active = [hovered, focused, selectedCell].find(visiblePosition);
  const tabPosition = [cursor, selectedCell].find(visiblePosition);
  const tabKey = tabPosition ? cellKey(tabPosition.rowId, tabPosition.colId) : cellKey(rows[0]?.id ?? "", columns[0]?.id ?? "");
  const activeCell = active ? cellMap.get(cellKey(active.rowId, active.colId)) : undefined;
  const activeRow = rows.find((row) => row.id === active?.rowId);
  const activeColumn = columns.find((col) => col.id === active?.colId);

  function moveFocus(event: KeyboardEvent<HTMLButtonElement>, row: number, col: number) {
    switch (event.key) {
      case "ArrowUp": row = Math.max(0, row - 1); break;
      case "ArrowDown": row = Math.min(rows.length - 1, row + 1); break;
      case "ArrowLeft": col = Math.max(0, col - 1); break;
      case "ArrowRight": col = Math.min(columns.length - 1, col + 1); break;
      case "Home": col = 0; break;
      case "End": col = columns.length - 1; break;
      default: return;
    }
    event.preventDefault();
    setHovered(null);
    event.currentTarget.closest("table")?.querySelector<HTMLButtonElement>(
      '[data-heatmap-position="' + row + "-" + col + '"]',
    )?.focus();
  }

  return (
    <div data-slot="prism-mastery-heatmap" data-heatmap-mode={mode} className={cn("grid min-w-0 gap-3", className)}>
      <div className="overflow-x-auto pb-1">
        <table role="grid" aria-label={ariaLabel} className="w-full min-w-[34rem] border-separate border-spacing-1.5"
          onMouseLeave={() => setHovered(null)}
          onBlur={(event) => {
            if (!event.currentTarget.contains(event.relatedTarget)) setFocused(null);
          }}>
          <thead>
            <tr>
              <th scope="col" className="min-w-28 px-2 pb-1 text-left text-ui-meta font-medium text-muted-foreground">班级 / 资产</th>
              {columns.map((col) => (
                <th key={col.id} scope="col" className={cn("min-w-18 rounded-md px-1.5 py-1 text-center text-ui-meta font-medium", active?.colId === col.id && "bg-muted/70")}>
                  {col.label}
                  {col.sublabel && <span className="block text-muted-foreground">{col.sublabel}</span>}
                </th>
              ))}
            </tr>
          </thead>
          <tbody>
            {rows.map((row, rowIndex) => (
              <tr key={row.id}>
                <th scope="row" className={cn("rounded-md px-2 py-2 text-left text-ui-body font-medium", active?.rowId === row.id && "bg-muted/70")}>
                  {row.label}
                  {row.sublabel && <span className="block text-ui-meta text-muted-foreground">{row.sublabel}</span>}
                </th>
                {columns.map((col, colIndex) => {
                  const position = { rowId: row.id, colId: col.id };
                  const key = cellKey(row.id, col.id);
                  const cell = cellMap.get(key);
                  const value = cell?.value;
                  const reading = typeof value === "number" && Number.isFinite(value) ? value : null;
                  const band = reading === null ? undefined : bands.find((candidate) => candidate.matches(reading));
                  const selected = selectedCell?.rowId === row.id && selectedCell?.colId === col.id;
                  const action = cell && onSelectCell ? () => onSelectCell(cell) : undefined;
                  const formatted = reading === null ? "缺失" : (mode === "diverging" && reading > 0 ? "+" : "") + valueFormatter(reading);
                  const accessibleLabel = [
                    row.label, col.label, reading === null ? formatted : formatted + unit, band?.name,
                    cell?.sampleLabel, cell?.denominator === undefined ? "" : "分母 " + cell.denominator,
                    cell?.timeWindow, cell?.evidenceLabel, cell?.note,
                  ].filter(Boolean).join("，");

                  return (
                    <td key={col.id} aria-selected={onSelectCell ? selected : undefined} className="p-0">
                      <button
                        type="button"
                        data-heatmap-position={rowIndex + "-" + colIndex}
                        data-heatmap-band={band?.name}
                        aria-label={accessibleLabel}
                        aria-disabled={!action || undefined}
                        tabIndex={key === tabKey ? 0 : -1}
                        onMouseEnter={() => setHovered(position)}
                        onFocus={() => { setCursor(position); setFocused(position); }}
                        onKeyDown={(event) => moveFocus(event, rowIndex, colIndex)}
                        onClick={action}
                        style={band?.tone}
                        className={cn(
                          "flex h-12 w-full items-center justify-center rounded-lg border border-border/60 bg-muted/20 px-2 text-ui-body font-semibold text-muted-foreground",
                          "focus-visible:outline-2 focus-visible:-outline-offset-2 focus-visible:outline-ring",
                          action && "cursor-pointer", selected && "ring-2 ring-ring",
                        )}
                      >
                        {reading === null ? formatted : <NumericText className="text-inherit" unit={unit}>{formatted}</NumericText>}
                      </button>
                    </td>
                  );
                })}
              </tr>
            ))}
          </tbody>
        </table>
      </div>
      {activeRow && activeColumn && (
        <div data-slot="heatmap-cell-details" className="flex flex-wrap items-baseline gap-x-3 gap-y-1 text-ui-meta">
          <strong>{activeRow.label} · {activeColumn.label}</strong>
          {!Number.isFinite(activeCell?.value ?? Number.NaN) && <span>缺失</span>}
          {activeCell?.sampleLabel && <span>{activeCell.sampleLabel}</span>}
          {activeCell?.denominator !== undefined && <span>分母 <NumericText>{activeCell.denominator}</NumericText></span>}
          {activeCell?.timeWindow && <span>{activeCell.timeWindow}</span>}
          {activeCell?.evidenceLabel && <span>{activeCell.evidenceLabel}</span>}
          {activeCell?.note && <span>{activeCell.note}</span>}
        </div>
      )}
      <div className="flex flex-wrap items-center gap-3 pt-1 text-ui-meta text-muted-foreground">
        {bands.map((band) => (
          <span key={band.name} className="inline-flex items-center gap-1.5">
            <span aria-hidden="true" className="size-3 rounded-xs border border-border/60" style={{ backgroundColor: band.tone.backgroundColor }} />
            <NumericText className="text-inherit">{band.bounds}</NumericText>{band.name}
          </span>
        ))}
      </div>
    </div>
  );
}
