export type ProgressDotTrackMode = "progress" | "scan-progress";

export interface ProgressDot {
  x: number;
  y: number;
  radius: number;
  alpha: number;
}

interface DotProgressFrameOptions {
  width: number;
  height: number;
  rows: number;
  columns: number;
  mode: ProgressDotTrackMode;
  fraction: number;
  scanning: boolean;
  motion: "auto" | "static";
  elapsed: number;
}

export const progressDotRestingAlpha = 0.12;
export const progressDotSettleMs = 280;

export function clampUnit(value: number): number {
  return Math.min(1, Math.max(0, value));
}

export function easeDotProgress(value: number): number {
  return value * value * (3 - 2 * value);
}

export function computeDotProgressFrame({
  width, height, rows, columns, mode, fraction, scanning, motion, elapsed,
}: DotProgressFrameOptions): ProgressDot[] {
  const columnPitch = width / columns;
  const rowPitch = Math.min(columnPitch, height / rows);
  const radius = rowPitch * 0.31;
  const top = (height - rows * rowPitch) / 2;
  const frontier = clampUnit(fraction) * columns;
  // Average two fractional edges to soften the frontier without adding or removing fill.
  const fade = mode === "progress" ? Math.min(0.5, frontier, columns - frontier) : 0;
  const phase = (elapsed % 1250) / 1250;
  const beam = motion === "static" ? columns / 2 : phase * (columns + 6.6) - 1.6;
  const columnAlphas = Array.from({ length: columns }, (_, column) => {
    const distance = beam - (column + 0.5);
    const coverage = scanning
      ? distance < 0
        ? easeDotProgress(clampUnit(1 + distance / 1.6))
        : Math.exp(-distance / 1.7) * easeDotProgress(clampUnit((5 - distance) / 3))
      : (clampUnit(frontier - column + fade) + clampUnit(frontier - column - fade)) / 2;
    return progressDotRestingAlpha + coverage * (1 - progressDotRestingAlpha);
  });

  return Array.from({ length: rows * columns }, (_, index) => ({
    x: (index % columns + 0.5) * columnPitch,
    y: top + (Math.floor(index / columns) + 0.5) * rowPitch,
    radius,
    alpha: columnAlphas[index % columns]!,
  }));
}
