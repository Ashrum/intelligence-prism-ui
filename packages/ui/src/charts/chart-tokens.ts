export type ChartPoint = { x: number; y: number };

export const chartCategoricalColors = [
  "var(--ole-accent-blue-ui)",
  "var(--ole-accent-lime-ui)",
  "var(--ole-accent-magenta-ui)",
  "var(--ole-text-secondary)",
  "var(--ole-accent-blue-subtle-fg)",
  "var(--ole-accent-lime-subtle-fg)",
  "var(--ole-accent-magenta-subtle-fg)",
  "var(--ole-text-muted)",
] as const;

export const chartSequentialColors = [
  "var(--ole-accent-blue-subtle-bg)",
  "color-mix(in srgb, var(--ole-accent-blue-ui) 42%, var(--ole-surface-layer-1))",
  "color-mix(in srgb, var(--ole-accent-blue-ui) 72%, var(--ole-surface-layer-1))",
  "var(--ole-accent-blue-ui)",
] as const;

export const chartDivergingColors = {
  negative: "var(--ole-accent-magenta-solid-bg)",
  neutral: "var(--ole-surface-layer-2)",
  positive: "var(--ole-accent-blue-ui)",
} as const;

export function seriesColor(index: number, explicit?: string): string {
  if (explicit) return explicit;
  return chartCategoricalColors[Math.abs(index) % chartCategoricalColors.length]!;
}

/**
 * Computes human-readable tick marks covering [min, max] with approximately `targetCount` intervals.
 */
export function niceTicks(min: number, max: number, targetCount = 4): { ticks: number[]; domainMin: number; domainMax: number } {
  const safeMin = Number.isFinite(min) ? min : 0;
  const safeMax = Number.isFinite(max) ? max : 100;
  const span = Math.abs(safeMax - safeMin) || Math.abs(safeMax) || 10;
  const roughStep = span / Math.max(1, targetCount);
  const magnitude = Math.pow(10, Math.floor(Math.log10(roughStep)));
  const normalized = roughStep / magnitude;
  const niceNormalized = normalized <= 1 ? 1 : normalized <= 2 ? 2 : normalized <= 2.5 ? 2.5 : normalized <= 5 ? 5 : 10;
  const step = niceNormalized * magnitude;
  const domainMin = Math.floor(safeMin / step) * step;
  const domainMax = Math.ceil(safeMax / step) * step;
  const ticks: number[] = [];
  for (let value = domainMin; value <= domainMax + step * 0.001; value += step) {
    const rounded = Math.abs(value) < step * 1e-6 ? 0 : Number(value.toFixed(6));
    ticks.push(rounded);
  }
  return { ticks, domainMin, domainMax };
}

/**
 * Generates a monotone cubic Hermite spline (Fritsch-Carlson) SVG path string
 * that never overshoots local extrema.
 */
export function buildMonotonePath(points: readonly ChartPoint[]): string {
  if (points.length === 0) return "";
  if (points.length === 1) return `M ${points[0]!.x.toFixed(2)} ${points[0]!.y.toFixed(2)}`;
  if (points.length === 2) {
    return `M ${points[0]!.x.toFixed(2)} ${points[0]!.y.toFixed(2)} L ${points[1]!.x.toFixed(2)} ${points[1]!.y.toFixed(2)}`;
  }

  const n = points.length;
  const dx = new Array<number>(n - 1);
  const slopes = new Array<number>(n - 1);
  for (let i = 0; i < n - 1; i++) {
    dx[i] = points[i + 1]!.x - points[i]!.x;
    const dy = points[i + 1]!.y - points[i]!.y;
    slopes[i] = dx[i] !== 0 ? dy / dx[i]! : 0;
  }

  const tangents = new Array<number>(n);
  tangents[0] = slopes[0]!;
  tangents[n - 1] = slopes[n - 2]!;
  for (let i = 1; i < n - 1; i++) {
    const prev = slopes[i - 1]!;
    const next = slopes[i]!;
    if (prev * next <= 0) {
      tangents[i] = 0;
    } else {
      const w1 = 2 * dx[i]! + dx[i - 1]!;
      const w2 = dx[i]! + 2 * dx[i - 1]!;
      tangents[i] = (w1 + w2) / (w1 / prev + w2 / next);
    }
  }

  let d = `M ${points[0]!.x.toFixed(2)} ${points[0]!.y.toFixed(2)}`;
  for (let i = 0; i < n - 1; i++) {
    const p0 = points[i]!;
    const p1 = points[i + 1]!;
    const h = dx[i]! / 3;
    const cp1x = p0.x + h;
    const cp1y = p0.y + tangents[i]! * h;
    const cp2x = p1.x - h;
    const cp2y = p1.y - tangents[i + 1]! * h;
    d += ` C ${cp1x.toFixed(2)} ${cp1y.toFixed(2)}, ${cp2x.toFixed(2)} ${cp2y.toFixed(2)}, ${p1.x.toFixed(2)} ${p1.y.toFixed(2)}`;
  }
  return d;
}

export function buildLinearPath(points: readonly ChartPoint[]): string {
  if (points.length === 0) return "";
  return points
    .map((point, index) => `${index === 0 ? "M" : "L"} ${point.x.toFixed(2)} ${point.y.toFixed(2)}`)
    .join(" ");
}

export function buildAreaPath(linePath: string, points: readonly ChartPoint[], baselineY: number): string {
  if (!linePath || points.length < 2) return "";
  const first = points[0]!;
  const last = points[points.length - 1]!;
  return `${linePath} L ${last.x.toFixed(2)} ${baselineY.toFixed(2)} L ${first.x.toFixed(2)} ${baselineY.toFixed(2)} Z`;
}

/** Match NumericText for SVG labels, which cannot contain the HTML component. */
export const chartNumericStyle = {
  fontFamily: "var(--ole-typography-font-family-mono)",
  fontVariantNumeric: "tabular-nums slashed-zero",
  fontFeatureSettings: '"tnum" 1, "zero" 1',
} as const;
