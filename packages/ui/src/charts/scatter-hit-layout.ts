export interface ScatterHitInput { id: string; x: number; y: number }
export interface ScatterHit extends ScatterHitInput { hitX: number }

/** Spread hit centres on the x axis, while retaining the actual plotted coordinates. */
export function spreadScatterHits(points: readonly ScatterHitInput[], width: number, size = 24): ScatterHit[] {
  if (!points.length) return [];
  const sorted = [...points].sort((a, b) => a.x - b.x || a.id.localeCompare(b.id));
  if (width < sorted.length * size) throw new RangeError("scatter canvas is too narrow for non-overlapping hit targets");
  const half = size / 2;
  const centers: number[] = [];
  sorted.forEach((point, index) => centers.push(Math.max(half, point.x, index ? centers[index - 1]! + size : half)));
  centers[centers.length - 1] = Math.min(centers[centers.length - 1]!, width - half);
  for (let index = centers.length - 2; index >= 0; index--) centers[index] = Math.min(centers[index]!, centers[index + 1]! - size);
  return sorted.map((point, index) => ({ ...point, hitX: centers[index]! }));
}
