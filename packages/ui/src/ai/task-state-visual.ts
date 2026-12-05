import {
  chipBezier, chipColors, chipColorTokens, chipDurations, chipGeometry, chipGridSide,
  chipMasks, chipMotion, chipSizes, chipStates, chipTransition,
} from "./task-state-data.js";

export { chipDurations, chipSizes, chipStates, chipTransition };

type State = typeof chipStates[number];
export type TaskRenderSize = keyof typeof chipSizes | "activity";
export type Point = { x: number; y: number; radius: number; alpha: number };
type Rgba = readonly [number, number, number, number];

const side = chipGridSide;
const circle = 2 * Math.PI;
const motion = chipMotion;
const activitySide = 64;
const activityGeometry = { origin: 8, step: 12, radius: 4.2, wave: 2, limit: 4 } as const;
const activityAlphaFloor = 0.5;
const sizes = ["sm", "md", "activity"] as const;

export function taskRenderSide(size: TaskRenderSize) {
  return size === "activity" ? activitySide : chipSizes[size];
}

function geometryFor(size: TaskRenderSize) {
  return size === "activity" ? activityGeometry : chipGeometry[size];
}
const inUnit = (value: number) => Number.isFinite(value) && value >= 0 && value <= 1;
const positive = (value: number) => Number.isFinite(value) && value > 0;
const bounds = sizes.map((size) => {
  const { origin, step, radius, wave, limit } = geometryFor(size);
  const box = taskRenderSide(size);
  const last = origin + (side - 1) * step;
  const margin = Math.min(origin, box - last);
  const excursion = (box / 2 - margin) * Math.max(motion.thinkingScale, motion.analyzingScale);
  return {
    geometry: Number.isInteger(box) && [origin, step, radius].every(positive) && radius <= margin,
    motion: positive(limit) && inUnit(wave / limit) && radius + wave <= margin && excursion <= limit,
  };
});

export const geometryOk = Number.isInteger(side) && side > 0 && chipStates.every((state) => {
  const mask = chipMasks[state];
  return mask.length === side ** 2 && /^[01]+$/.test(mask);
}) && motion.retrievingColumns.length === side && motion.retrievingColumns.every(inUnit) && bounds.every((size) => size.geometry);

export const motionOk = chipStates.slice(0, 4).every((state) => positive(chipDurations[state])) &&
  Object.values(chipTransition).every(positive) && chipBezier.every(inUnit) && [
    motion.thinkingScale, motion.thinkingFade, motion.retrievingFloor, motion.retrievingFloor + motion.retrievingGain,
    motion.analyzingCenterFloor, motion.analyzingCenterFloor + motion.analyzingCenterGain, motion.analyzingScale,
    motion.analyzingEdgeFloor, motion.analyzingEdgeFloor - motion.analyzingEdgeFade,
    motion.generatingFloor, motion.generatingFloor + motion.generatingGain,
  ].every(inUnit) && bounds.every((size) => size.motion);

export function makeFrame(state: State, size: TaskRenderSize, phase: number | null): Point[] {
  const { origin, step, radius, wave } = geometryFor(size);
  const center = taskRenderSide(size) / 2;
  const active = motionOk && phase !== null && inUnit(phase);
  const p = active ? phase : 0;
  const q = (1 - Math.cos(circle * p)) / 2;
  const columns = active && (state === "generating" || state === "retrieving")
    ? Array.from({ length: side }, (_, col) => {
      if (state === "generating") return Math.sin(circle * (p + col / side));
      const distance = Math.abs(col - side * p);
      const shortest = Math.min(distance, side - distance);
      return shortest < 1 ? (1 + Math.cos(Math.PI * shortest)) / 2 : 0;
    }) : [];
  return Array.from(chipMasks[state], (bit, index) => {
    const col = index % side;
    const row = Math.floor(index / side);
    let alpha = bit === "1" ? 1 : 0;
    let scale = 1;
    let displacement = 0;
    if (state === "retrieving") {
      alpha = active ? motion.retrievingFloor + motion.retrievingGain * columns[col]! : motion.retrievingColumns[col]!;
    } else if (active && state === "analyzing") {
      if (alpha) alpha = motion.analyzingCenterFloor + motion.analyzingCenterGain * q;
      else {
        alpha = motion.analyzingEdgeFloor - motion.analyzingEdgeFade * q;
        scale = 1 - motion.analyzingScale * q;
      }
    } else if (active && alpha && state === "thinking") {
      alpha = 1 - motion.thinkingFade * q;
      scale = 1 - motion.thinkingScale * q;
    } else if (active && alpha && state === "generating") {
      const sine = columns[col]!;
      displacement = wave * sine;
      alpha = motion.generatingFloor + motion.generatingGain * (1 + sine) / 2;
    }
    return {
      x: center + (origin + col * step - center) * scale,
      y: center + (origin + row * step - center) * scale + displacement,
      radius,
      // Preserve the inherited wave, with more visible body dots at presentation scale.
      alpha: size === "activity" && alpha > 0 ? activityAlphaFloor + (1 - activityAlphaFloor) * alpha : alpha,
    };
  });
}

function ease(progress: number) {
  if (progress >= 1) return 1;
  if (!(progress > 0)) return 0;
  const [x1, y1, x2, y2] = chipBezier;
  const sample = (t: number, first: number, second: number) =>
    3 * t * (1 - t) * ((1 - t) * first + t * second) + t ** 3;
  let low = 0;
  let high = 1;
  for (let i = 0; i < 24; i++) {
    const mid = (low + high) / 2;
    if (sample(mid, x1, x2) < progress) low = mid;
    else high = mid;
  }
  return sample((low + high) / 2, y1, y2);
}

export function blendFrame(source: Point[], target: Point[], progress: number): Point[] {
  const weight = ease(progress);
  const interpolate = (a: number, b: number) => a + (b - a) * weight;
  return target.map((next, index) => {
    const last = source[index]!;
    const alpha = interpolate(last.alpha, next.alpha);
    if (!last.alpha) return { ...next, alpha };
    if (!next.alpha) return { ...last, alpha };
    return {
      x: interpolate(last.x, next.x), y: interpolate(last.y, next.y),
      radius: interpolate(last.radius, next.radius), alpha,
    };
  });
}

const cssSpace = "[ \\t\\r\\n\\f]";
const whitespace = `${cssSpace}*`;
const number = "([+-]?(?:[0-9]*\\.[0-9]+|[0-9]+)(?:e[+-]?[0-9]+)?)";
const numbers = [number, number, number];
const functionalSyntax = (name: string, channels: string) => new RegExp(
  `^${whitespace}${name}\\(${whitespace}${channels}${whitespace}\\)${whitespace}$`, "i",
);
const comma = `${whitespace},${whitespace}`;
const srgb = functionalSyntax("color", `srgb${cssSpace}+${numbers.join(`${cssSpace}+`)}(?:${whitespace}/${whitespace}${number})?`);
const rgb = functionalSyntax("rgb", numbers.join(comma));
const rgba = functionalSyntax("rgba", [...numbers, number].join(comma));

export function parseColor(value: string): Rgba | undefined {
  const modern = srgb.exec(value);
  const match = modern ?? rgb.exec(value) ?? rgba.exec(value);
  if (!match || match[0] !== value) return;
  const [, red, green, blue, alpha = "1"] = match;
  const scale = modern ? 1 : 255;
  const channels: Rgba = [Number(red) / scale, Number(green) / scale, Number(blue) / scale, Number(alpha)];
  if (channels.every(inUnit) && channels[3] > 0) return channels;
}

export function resolveInk(canvas: HTMLCanvasElement, state: State, size: TaskRenderSize = "sm"): string | undefined {
  const view = canvas.ownerDocument.defaultView;
  if (!view?.CSS?.supports) return;
  const scope = canvas.closest('[data-ole-context="light"],[data-ole-context="dark"],[data-ole-context="paperForcedLight"]')
    ?.getAttribute("data-ole-context") as keyof typeof chipColors | null | undefined;
  const palette = chipColors[scope ?? "root"];
  const role = size === "activity" || state === "awaiting_human" ? "foreground"
    : state === "completed" ? "success" : "accent";
  const style = view.getComputedStyle(canvas);
  const matches = (value: string, expected: Rgba) => view.CSS.supports("color", value) &&
    parseColor(value)?.every((channel, i) => Math.abs(channel - expected[i]! / (i === 3 ? 1 : 255)) <= 1 / 255 + Number.EPSILON);
  const ink = palette[role];
  if (!matches(style.getPropertyValue(chipColorTokens[role]), ink) || !matches(style.color, ink)) return;
  if (role !== "foreground" && !matches(style.getPropertyValue(chipColorTokens.foreground), palette.foreground)) return;
  // Serialize the generated byte-scale channels in the Canvas-compatible comma format.
  return ["rgba", `(${ink.join(",")})`].join("");
}
