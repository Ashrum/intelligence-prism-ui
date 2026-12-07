import type { AiTaskStateChipState } from "../task-state-chip.js";
import { chipStates } from "../task-state-data.js";

export type AiMotionMatrixState = AiTaskStateChipState;
export type AiMotionMatrixShape = "square" | "rounded" | "circle";

export const motionMatrixStates = [...chipStates] as const;
export const motionMatrixSizes = {
  sm: { pixels: 16, grid: 5 },
  md: { pixels: 20, grid: 5 },
  lg: { pixels: 32, grid: 7 },
  xl: { pixels: 56, grid: 9 },
} as const;
export type AiMotionMatrixSize = keyof typeof motionMatrixSizes;

export const motionMatrixRestingAlpha = 0.12;
export const motionMatrixTransitionMs = { normal: 240, completed: 350 } as const;

const periods: Record<AiMotionMatrixState, number> = {
  thinking: 2880, retrieving: 1980, analyzing: 2300, generating: 1580,
  awaiting_human: 2640, completed: 0,
};
const turn = 2 * Math.PI;

export interface MotionMatrixDot {
  readonly x: number;
  readonly y: number;
  readonly radius: number;
  readonly alpha: number;
  readonly visible: boolean;
}

export interface MotionMatrixFrameOptions {
  state: AiMotionMatrixState;
  size?: AiMotionMatrixSize;
  shape?: AiMotionMatrixShape;
  /** Milliseconds since entering the state. Omit to compute its static icon. */
  elapsed?: number;
  /** Last displayed frame at the same size and shape, for an interrupted or new transition. */
  from?: readonly MotionMatrixDot[];
}

const clamp = (value: number) => Math.min(1, Math.max(0, value));
const smooth = (value: number) => {
  const t = clamp(value);
  return t * t * (3 - 2 * t);
};
const band = (distance: number, width: number) => 1 - smooth(Math.abs(distance) / width);
const mix = (from: number, to: number, amount: number) => from + (to - from) * amount;

function segmentDistance(x: number, y: number, startX: number, startY: number, endX: number, endY: number) {
  const dx = endX - startX;
  const dy = endY - startY;
  const projection = clamp(((x - startX) * dx + (y - startY) * dy) / (dx * dx + dy * dy));
  return Math.hypot(x - startX - projection * dx, y - startY - projection * dy);
}

function orbit(x: number, y: number, radius: number, head: number) {
  let light = 0;
  const trailStep = 0.72 / radius;
  // Each sample crosses neighboring cells continuously as the head travels.
  for (const [step, strength] of [1, 0.72, 0.48, 0.28, 0.14].entries()) {
    const angle = head - step * trailStep;
    const distance = Math.hypot(x - radius * Math.cos(angle), y - radius * Math.sin(angle));
    light = Math.max(light, strength * band(distance, 1.15));
  }
  return light;
}

function intensity(
  state: AiMotionMatrixState, x: number, y: number, distance: number, half: number, phase: number | undefined,
) {
  const time = phase ?? 0;
  switch (state) {
    case "thinking": {
      const breath = 0.5 - 0.5 * Math.cos(turn * (time - 0.2));
      const core = (0.58 + 0.3 * breath) * band(distance, half * 0.47 + 0.62);
      const angle = turn * (time - 0.14);
      return Math.max(core, orbit(x, y, half * 0.92, angle), 0.68 * orbit(x, y, half * 0.92, angle + Math.PI));
    }
    case "retrieving": {
      const beam = phase === undefined ? 0 : mix(-half * 1.6, half * 1.6 + 2.4, time);
      const offset = beam - (x + y * 0.6);
      return band(offset, offset >= 0 ? 2.4 : 0.94);
    }
    case "analyzing": {
      const radius = phase === undefined ? half * 0.68 : mix(half * 1.48, -0.9, time);
      const core = phase === undefined ? 0.9 : 0.36 + 0.64 * band(time - 0.79, 0.23);
      return Math.max(band(distance - radius, 1.14), core * band(distance, 0.94));
    }
    case "generating": {
      const wave = half * (0.39 * Math.sin(turn * (x / (half * 1.55) - time))
        + 0.12 * Math.sin(turn * (x / (half * 0.84) - 2 * time + 0.18)));
      const amplitude = 0.8 + 0.2 * Math.cos(turn * (x / (half * 1.9) - time));
      return amplitude * band(y - wave, 1.42);
    }
    case "awaiting_human": {
      const beat = 0.65 * band(time - 0.22, 0.13) + 0.35 * band(time - 0.43, 0.11);
      return (0.78 + 0.22 * beat) * band(distance - (0.78 + 0.035 * beat) * half, 0.95);
    }
    case "completed": {
      const left = segmentDistance(x, y, -0.7 * half, 0, -0.22 * half, 0.53 * half);
      const right = segmentDistance(x, y, -0.22 * half, 0.53 * half, 0.74 * half, -0.56 * half);
      return band(Math.min(left, right), 1.34);
    }
  }
}

export function motionMatrixIsAnimating(state: AiMotionMatrixState, elapsed: number, transitioning = false) {
  return state !== "completed" || (transitioning && elapsed < motionMatrixTransitionMs.completed);
}

export function computeMotionMatrixFrame({
  state, size = "md", shape = "rounded", elapsed, from,
}: MotionMatrixFrameOptions): MotionMatrixDot[] {
  const { pixels, grid } = motionMatrixSizes[size];
  const half = (grid - 1) / 2;
  const center = pixels / 2;
  const spacing = pixels / (grid + 0.45);
  const period = periods[state];
  const time = elapsed !== undefined && Number.isFinite(elapsed) ? Math.max(0, elapsed) : undefined;
  const phase = time !== undefined && period > 0 ? (time % period) / period : undefined;
  const duration = state === "completed" ? motionMatrixTransitionMs.completed : motionMatrixTransitionMs.normal;
  const progress = time !== undefined && from?.length === grid * grid ? smooth(time / duration) : 1;

  return Array.from({ length: grid * grid }, (_, index) => {
    const x = index % grid - half;
    const y = Math.floor(index / grid) - half;
    const distance = Math.hypot(x, y);
    const visible = shape === "square"
      || (shape === "circle" ? distance <= half + 0.47 : Math.abs(x) + Math.abs(y) <= half * 1.6 + 0.8);
    const light = visible ? intensity(state, x, y, distance, half, phase) : 0;
    const drift = state === "generating" && phase !== undefined
      ? Math.sin(turn * (x / (half * 1.55) - phase)) * light * spacing * 0.13 : 0;
    const dot = {
      x: center + x * spacing, y: center + y * spacing + drift,
      radius: spacing * mix(0.238, 0.344, light),
      alpha: visible ? mix(motionMatrixRestingAlpha, 1, light) : 0,
      visible,
    };
    const last = progress < 1 ? from?.[index] : undefined;
    return last?.visible && visible ? {
      ...dot,
      x: mix(last.x, dot.x, progress), y: mix(last.y, dot.y, progress),
      radius: mix(last.radius, dot.radius, progress), alpha: mix(last.alpha, dot.alpha, progress),
    } : dot;
  });
}
