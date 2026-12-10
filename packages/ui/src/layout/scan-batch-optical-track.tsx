"use client";

import { useLayoutEffect, useRef } from "react";
import { observeOleContext } from "./observe-ole-context.js";

export type ScanBatchStageId = "receipt" | "parse" | "grading";
export type ScanBatchStageSnapshot = {
  total: number;
  complete: number;
  active: number;
  queued: number;
  issues: number;
  blocked: number;
  waiting: number;
};

export type OpticalBatchTrackMotion = "running" | "paused" | "still";

export interface OpticalBatchTrackProps {
  phase: ScanBatchStageId;
  counts: ScanBatchStageSnapshot;
  motion: OpticalBatchTrackMotion;
  settled?: boolean;
  compact?: boolean;
  surface?: "dark" | "light" | "inherit";
}

const segments = ["complete", "active", "queued", "issues", "blocked", "waiting"] as const;
type Segment = typeof segments[number] | "idle";

const columns = 4;
const rows = 3;
const maxSlots = 12;
const frameInterval = 1000 / 30;
const stillTime = 260;

export function proportionSlots(counts: ScanBatchStageSnapshot, slotCount: number): Segment[] {
  const size = Number.isFinite(slotCount) ? Math.min(maxSlots, Math.floor(slotCount)) : 0;
  if (size <= 0) return [];

  const { total } = counts;
  if (!Number.isFinite(total) || total <= 0) return Array.from({ length: size }, () => "idle");

  const fractions: Array<{ segment: Segment; fraction: number }> = segments
    .filter(segment => Number.isFinite(counts[segment]) && counts[segment] > 0)
    .slice(0, size)
    .map(segment => ({ segment, fraction: Math.min(counts[segment], total) / total }));
  if (fractions.length === 0) return Array.from({ length: size }, () => "idle");

  // Keep unaccounted capacity idle instead of inflating partial buckets to 100%.
  const sum = fractions.reduce((acc, { fraction }) => acc + fraction, 0);
  if (1 - sum > 1e-6 && fractions.length < size) {
    fractions.push({ segment: "idle", fraction: 1 - sum });
  }
  // Normalize overreported buckets before allocating slots.
  const scale = Math.max(1, sum);
  const buckets = fractions.map(({ segment, fraction }) => {
    const share = fraction / scale * size;
    return { segment, share, slots: Math.max(1, Math.floor(share)) };
  });

  // Preserve a visible cell for every nonempty bucket, then assign the remaining
  // cells by largest difference from the batch proportions.
  const unassigned = size - buckets.reduce((sum, bucket) => sum + bucket.slots, 0);
  const direction = Math.sign(unassigned);
  const adjustments = Math.min(size, Math.abs(unassigned));
  for (let i = 0; i < adjustments; i++) {
    const [bucket] = buckets.filter(bucket => direction > 0 || bucket.slots > 1).sort((a, b) =>
      direction * ((b.share - b.slots) - (a.share - a.slots)));
    if (bucket) bucket.slots += direction;
  }
  return buckets.flatMap(({ segment, slots }) => Array.from({ length: slots }, () => segment));
}

function readPalette(canvas: HTMLCanvasElement) {
  const style = getComputedStyle(canvas);
  const color = (token: string) => style.getPropertyValue(token).trim() || style.color;
  return {
    white: color("--ole-text-primary"),
    muted: color("--ole-text-muted"),
    blue: color("--ole-accent-blue-ui"),
    lime: color("--ole-accent-lime-ui"),
    magenta: color("--ole-accent-magenta-solid-bg"),
    radius: Number.parseFloat(style.getPropertyValue("--ole-radius-sm")) || 4,
  };
}

function roundedBox(context: CanvasRenderingContext2D, x: number, y: number, width: number, height: number, radius: number) {
  const right = x + width;
  const bottom = y + height;
  const corner = Math.min(radius, width / 2, height / 2);
  context.beginPath();
  context.moveTo(x + corner, y);
  context.arcTo(right, y, right, bottom, corner);
  context.arcTo(right, bottom, x, bottom, corner);
  context.arcTo(x, bottom, x, y, corner);
  context.arcTo(x, y, right, y, corner);
  context.closePath();
}

function drawTrack(context: CanvasRenderingContext2D, palette: ReturnType<typeof readPalette>,
  width: number, height: number, phase: ScanBatchStageId, slots: Segment[], elapsed: number | undefined,
  settled: boolean, compact: boolean) {
  const gap = Math.min(compact ? 2 : 4, width / slots.length / 5);
  const slotWidth = (width - (slots.length - 1) * gap) / slots.length;
  const insetX = Math.min(Math.max(4, slotWidth * 0.12), slotWidth * 0.23);
  const insetY = Math.min(6, height * 0.24);
  const stepX = (slotWidth - insetX * 2) / (columns - 1);
  const stepY = (height - insetY * 2) / (rows - 1);
  const unit = Math.min(compact ? 0.5 : 1, stepX * 0.21, stepY * 0.25);
  const time = elapsed ?? stillTime;
  const pulse = 0.5 + 0.5 * Math.sin(time * 0.004);
  const { white, muted, blue, lime, magenta } = palette;

  function dot(x: number, y: number, radius: number, color: string, alpha: number, glow = 0) {
    context.fillStyle = color;
    if (glow > 0) {
      context.globalAlpha = glow * 0.19;
      context.beginPath();
      context.arc(x, y, (radius + 1.65) * unit, 0, Math.PI * 2);
      context.fill();
    }
    context.globalAlpha = alpha;
    context.beginPath();
    context.arc(x, y, radius * unit, 0, Math.PI * 2);
    context.fill();
  }

  context.clearRect(0, 0, width, height);
  for (const [index, segment] of slots.entries()) {
    const start = index * (slotWidth + gap);
    const left = start + insetX;
    const sweep = elapsed === undefined ? 1.55 + (index % 2) * 0.55 : (time * 0.008 + index * 0.7) % 5;
    context.fillStyle = white;
    context.globalAlpha = 0.032;
    roundedBox(context, start, 1, slotWidth, height - 2, palette.radius);
    context.fill();

    if (phase === "grading" && segment === "blocked") {
      const centerX = start + slotWidth / 2;
      const centerY = height / 2;
      const radius = Math.min(5.5, (height - 2) * 0.34, slotWidth * 0.29);
      const corner = radius * 0.55;
      context.strokeStyle = blue;
      context.globalAlpha = 0.68;
      context.lineWidth = compact ? 0.65 : 1.1;
      context.beginPath();
      for (const x of [-1, 1]) {
        for (const y of [-1, 1]) {
          context.moveTo(centerX + x * radius, centerY + y * (radius - corner));
          context.lineTo(centerX + x * radius, centerY + y * radius);
          context.lineTo(centerX + x * (radius - corner), centerY + y * radius);
        }
      }
      context.stroke();
      dot(centerX, centerY, 1.5, blue, 0.76);
      continue;
    }

    for (let row = 0; row < rows; row++) {
      for (let column = 0; column < columns; column++) {
        const x = left + column * stepX;
        const y = insetY + row * stepY;

        if (segment === "complete") {
          dot(x, y, 1.8, phase === "receipt" && !settled ? blue : lime, 1);
        } else if (segment === "active") {
          if (phase === "receipt") {
            const head = Math.abs(column - sweep) < 0.75;
            dot(x, y, head ? 2.15 : 1.75, head ? white : blue, head || column <= sweep ? 1 : 0.25, head ? 1 : 0);
          } else if (phase === "parse") {
            const shimmer = 0.5 + 0.5 * Math.sin(time * 0.011 + column * 1.1 + row * 0.8 + index);
            const lit = shimmer > 0.78;
            dot(x, y, 1.55 + shimmer * 0.6, lit ? white : blue, lit ? 1 : 0.38 + shimmer * 0.62, lit ? shimmer : 0);
          } else {
            const angle = elapsed === undefined ? 1.8 - column * 0.9 : time * 0.01 - column * 0.9 + index * 0.5;
            const wave = 0.5 + 0.5 * Math.sin(angle);
            dot(x, y, 1.65 + wave * 0.5, wave > 0.55 ? lime : blue, 0.45 + wave * 0.55, wave > 0.8 ? wave : 0);
          }
        } else if (segment === "issues") {
          if (phase === "receipt") {
            if (column < 2) dot(x, y, 1.85, blue, 1);
          } else if (row >= 1 && column >= 2) {
            dot(x, y, 1.7 + 0.5 * pulse, magenta, 0.62 + 0.38 * pulse, pulse);
          } else {
            dot(x, y, 1.6, muted, 0.48);
          }
        } else if (segment !== "blocked" || (row + column) % 2 === 0) {
          dot(x, y, 1.35, muted, segment === "queued" ? 0.28 : 0.19);
        }
      }
    }

    if (segment === "issues" && phase === "receipt") {
      const outlineStart = left + stepX * 1.53;
      context.strokeStyle = magenta;
      context.globalAlpha = 0.66 + 0.34 * pulse;
      context.lineWidth = compact ? 0.75 : 1.25;
      context.setLineDash(compact ? [1.4, 1] : [2.5, 2]);
      roundedBox(context, outlineStart, insetY - 2 * unit,
        left + stepX * 3 - outlineStart + 2 * unit, height - insetY * 2 + 4 * unit, palette.radius / 2);
      context.stroke();
      context.setLineDash([]);
    } else if (segment === "blocked") {
      context.strokeStyle = muted;
      context.globalAlpha = 0.36;
      context.lineWidth = compact ? 0.6 : 1;
      context.beginPath();
      context.moveTo(left, height - insetY);
      context.lineTo(start + slotWidth - insetX, insetY);
      context.stroke();
    }
  }
  context.globalAlpha = 1;
}

export function OpticalBatchTrack({ phase, counts, motion, settled, compact = false, surface = "inherit" }: OpticalBatchTrackProps) {
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const elapsed = useRef(stillTime);
  const complete = counts.total > 0 && counts.complete === counts.total;
  const showSettled = settled ?? complete;

  useLayoutEffect(() => {
    const canvas = canvasRef.current;
    const context = canvas?.getContext("2d");
    if (!canvas || !context) return;

    const reducedMotion = window.matchMedia("(prefers-reduced-motion: reduce)");
    const moving = !compact && !showSettled && motion === "running" && (counts.active > 0 || counts.issues > 0);
    let visible = typeof IntersectionObserver === "undefined";
    let disposed = false;
    let width = 0;
    let height = 0;
    let slots: Segment[] = [];
    let frame: number | undefined;
    let lastTime: number | undefined;

    const canPaint = () => !disposed && visible && document.visibilityState !== "hidden" && width > 0 && height > 2;
    const canAnimate = () => canPaint() && moving && !reducedMotion.matches;
    const paint = () => drawTrack(context, readPalette(canvas), width, height, phase, slots,
      reducedMotion.matches || compact || motion === "still" ? undefined : elapsed.current, showSettled, compact);

    function stop() {
      if (frame !== undefined) cancelAnimationFrame(frame);
      frame = undefined;
      lastTime = undefined;
    }

    function tick(time: number) {
      frame = undefined;
      if (!canAnimate()) {
        stop();
        return;
      }
      if (lastTime === undefined) lastTime = time;
      if (time - lastTime >= frameInterval) {
        elapsed.current += time - lastTime;
        lastTime = time;
        paint();
      }
      frame = requestAnimationFrame(tick);
    }

    function refresh() {
      if (!canAnimate()) stop();
      else if (frame === undefined) frame = requestAnimationFrame(tick);
      if (canPaint()) paint();
    }

    const fit = () => {
      if (disposed) return;
      const bounds = canvas.getBoundingClientRect();
      const dpr = Math.min(2, window.devicePixelRatio || 1);
      const pixelWidth = Math.max(1, Math.round(bounds.width * dpr));
      const pixelHeight = Math.max(1, Math.round(bounds.height * dpr));
      if (width === bounds.width && height === bounds.height && canvas.width === pixelWidth && canvas.height === pixelHeight) return;
      width = bounds.width;
      height = bounds.height;
      if (canvas.width !== pixelWidth) canvas.width = pixelWidth;
      if (canvas.height !== pixelHeight) canvas.height = pixelHeight;
      const slotCount = Math.max(segments.length, Math.min(maxSlots, Math.floor(width / (compact ? 15 : 23))));
      slots = proportionSlots(counts, slotCount);
      if (width > 0 && height > 0) context.setTransform(pixelWidth / width, 0, 0, pixelHeight / height, 0, 0);
      refresh();
    };

    const resize = new ResizeObserver(fit);
    const intersection = typeof IntersectionObserver === "undefined" ? undefined : new IntersectionObserver(([entry]) => {
      visible = Boolean(entry?.isIntersecting);
      refresh();
    });
    resize.observe(canvas);
    intersection?.observe(canvas);
    const disconnectTheme = observeOleContext(canvas, refresh);
    document.addEventListener("visibilitychange", refresh);
    reducedMotion.addEventListener("change", refresh);
    fit();

    return () => {
      disposed = true;
      stop();
      disconnectTheme();
      resize.disconnect();
      intersection?.disconnect();
      document.removeEventListener("visibilitychange", refresh);
      reducedMotion.removeEventListener("change", refresh);
    };
  }, [compact, counts, motion, phase, showSettled, surface]);

  return <div className="scan-task-deck-track" data-monitor-flow={phase} data-flow-motion={motion}
    data-flow-complete={complete} data-flow-compact={compact}
    data-ole-context={surface === "inherit" ? undefined : surface} aria-hidden="true">
    <canvas ref={canvasRef} />
  </div>;
}
