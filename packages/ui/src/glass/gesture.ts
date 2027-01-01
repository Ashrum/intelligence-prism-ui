export type HoldEdge = "left" | "right" | "bottom";
export type Point = { x: number; y: number };
export type Fan = {
  origin: Point;
  width: number;
  height: number;
  radius: number;
  sweep: 0 | 1;
  choices: Point[];
};

const clamp = (value: number, min: number, max: number) => Math.max(min, Math.min(value, max));
export const inside = (p: Point, width: number, height: number) =>
  p.x >= 0 && p.x < width && p.y >= 0 && p.y < height;
export const distance = (a: Point, b: Point) => Math.hypot(a.x - b.x, a.y - b.y);
export const holdSlop = 13;
export const progress = (elapsed: number, duration: number) => clamp(elapsed / duration, 0, 1);

// Keep the finger fixed. Only the orbit's center can move away from a corner.
export function placeFan(origin: Point, edge: HoldEdge, count: number, width: number, height: number): Fan {
  if (!Number.isInteger(count) || count < 1 || count > 6) throw new RangeError("Choose 1–6 actions");
  const bottom = edge === "bottom";
  const reverse = bottom ? origin.x > width / 2 : edge === "right";
  const sweep = reverse ? 0 : 1;
  const direction = bottom ? -Math.PI / 2 : reverse ? Math.PI : 0;
  const slots = count - 1;
  const room = 39;
  const center = {
    x: bottom ? clamp(origin.x, 110, width - 110) : origin.x,
    y: bottom ? Math.min(origin.y, height - 74) : clamp(origin.y, 110, height - 110),
  };
  for (let radius = 115; radius <= 340; radius += 2) {
    function point(angle: number) {
      return { x: center.x + radius * Math.cos(direction + angle), y: center.y + radius * Math.sin(direction + angle) };
    }
    function extent(sign: number) {
      let angle = 0;
      for (; angle < 1.5; angle += 0.015) {
        const { x, y } = point(sign * angle);
        if (x < room || x > width - room || y < room || y > height - room) break;
        if (!bottom && Math.abs(x - origin.x) < 64) break;
      }
      return Math.max(0, angle - 0.015);
    }
    const left = extent(-1), right = extent(1);
    if (!left && !right) continue;
    const arc = Math.min(Math.PI * 0.86, slots * 0.72, left + right);
    const step = arc / Math.max(1, slots);
    if (slots && 2 * radius * Math.sin(step / 2) < 72) continue;
    const start = clamp(-arc / 2, -left, right - arc);
    const choices = Array.from({ length: count }, (_, i) => point(start + step * (reverse ? slots - i : i)));
    return { origin, width, height, radius, sweep, choices };
  }

  // Very short viewports cannot fit a six-stop arc. Preserve the target size
  // in two rows along the opposite edge, with direct hits instead of sectors.
  const columns = bottom || width >= height ? 3 : 2;
  const rows = Math.ceil(count / columns);
  const firstX = bottom ? width / 2 - 72 : Math.min(120, width - room - (columns - 1) * 72);
  const firstY = bottom ? Math.max(room, origin.y - rows * 72)
    : clamp(origin.y - (rows - 1) * 36, room, height - room - (rows - 1) * 72);
  const choices = Array.from({ length: count }, (_, i) => {
    const px = firstX + (i % columns) * 72;
    return { x: reverse ? width - px : px, y: firstY + Math.floor(i / columns) * 72 };
  });
  return { origin, width, height, radius: 0, sweep, choices };
}

export function targetAt({ origin, width, height, radius, choices }: Fan, at: Point, down: Point = origin) {
  // A stationary finger near the edge of a wide trigger may be outside the center dead zone.
  if (!inside(at, width, height) || distance(at, down) <= holdSlop) return -1;
  const travel = distance(at, origin);
  if (travel < Math.max(40, radius * 0.29)) return -1;
  const direct = choices.findIndex(choice => distance(at, choice) <= 32);
  if (direct >= 0 || !radius) return direct;

  const angle = (p: Point) => Math.atan2(p.y - origin.y, p.x - origin.x);
  let best = -1, gap = 0.37;
  choices.forEach((point, index) => {
    const delta = angle(at) - angle(point);
    const diff = Math.abs(Math.atan2(Math.sin(delta), Math.cos(delta)));
    if (diff < gap && travel < distance(origin, point) + 64) {
      best = index;
      gap = diff;
    }
  });
  return best;
}
