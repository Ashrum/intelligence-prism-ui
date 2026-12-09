/** Range is derived only from finite readings in the displayed matrix. */
export type ValueMatrixRange = { min: number; max: number };

export function valueMatrixRange(values: readonly (number | null | undefined)[]): ValueMatrixRange | null {
  const valid = values.filter((value): value is number => typeof value === "number" && Number.isFinite(value));
  if (!valid.length) return null;
  return valid.reduce((range, value) => ({ min: Math.min(range.min, value), max: Math.max(range.max, value) }),
    { min: valid[0]!, max: valid[0]! });
}

export function valueMatrixIntensity(value: number, range: ValueMatrixRange): number {
  if (range.min === range.max) return 0.5;
  // Halving first avoids overflow for finite endpoints on opposite sides of zero.
  const ratio = (value / 2 - range.min / 2) / (range.max / 2 - range.min / 2);
  return Math.max(0, Math.min(1, ratio));
}
