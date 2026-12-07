export type ProgressDotTrackMode = "progress" | "scan-progress";

export interface ProgressDot {
  x: number;
  y: number;
  radius: number;
  alpha: number;
  glint: number;
}

interface DotProgressFrameOptions {
  width: number;
  height: number;
  rows: number;
  columns: number;
  mode: ProgressDotTrackMode;
  fraction: number;
  scanning: boolean;
  active?: boolean;
  motion: "auto" | "static";
  elapsed: number;
}

export const progressDotRestingAlpha = 0.12;
export const progressDotSettleMs = 320;

export function clampUnit(value: number): number {
  return Math.min(1, Math.max(0, value));
}

export function easeDotProgress(value: number): number {
  return value * value * (3 - 2 * value);
}

export function computeDotProgressFrame({
  width, height, rows, columns, mode, fraction, scanning, active = false, motion, elapsed,
}: DotProgressFrameOptions): ProgressDot[] {
  const pitch = Math.min(width / columns, height / rows);
  const radius = pitch * 0.37;
  const left = (width - columns * pitch) / 2;
  const top = (height - rows * pitch) / 2;
  const frontier = clampUnit(fraction) * columns;
  const fade = mode === "progress" ? Math.min(0.65, frontier, columns - frontier) : 0;

  // Synchronized smooth ping-pong beam for scan-progress.
  const scanPhase = (elapsed % 1600) / 1600;
  const pingPong = (1 - Math.cos(2 * Math.PI * scanPhase)) / 2;
  const beam = motion === "static" ? (columns - 1) / 2 : pingPong * Math.max(0, columns - 1);

  // Subtle left-to-right traveling energy shimmer inside filled dots when active.
  const showShimmer = !scanning && active && motion === "auto" && frontier > 0.5 && fraction < 1;
  const shimmerPhase = (elapsed % 1800) / 1800;
  const shimmerCenter = shimmerPhase * (frontier + 5) - 2.5;

  return Array.from({ length: rows * columns }, (_, index) => {
    const column = index % columns;
    const row = Math.floor(index / columns);
    let coverage: number;
    let glint = 0;

    if (scanning) {
      const dist = column - beam;
      coverage = Math.exp(-(dist * dist) / 2.2);
    } else {
      // Zero-mean center-row lead on the fractional frontier column while actively charging.
      const rowLead = active && rows === 3 && mode === "progress" && frontier > 1 && frontier < columns - 1
        ? (row === 1 ? 0.2 : -0.1)
        : 0;
      const effectiveFrontier = frontier + rowLead;
      coverage = (clampUnit(effectiveFrontier - column + fade) + clampUnit(effectiveFrontier - column - fade)) / 2;
      if (showShimmer && coverage > 0.35) {
        const sDist = column - shimmerCenter;
        glint = Math.exp(-(sDist * sDist) / 3.2) * coverage * 0.34;
      }
    }

    return {
      x: left + (column + 0.5) * pitch,
      y: top + (row + 0.5) * pitch,
      radius,
      alpha: progressDotRestingAlpha + coverage * (1 - progressDotRestingAlpha),
      glint,
    };
  });
}
