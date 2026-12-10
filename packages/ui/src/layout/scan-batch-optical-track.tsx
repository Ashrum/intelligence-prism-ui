"use client";

import { useLayoutEffect, useMemo, useRef, useState } from "react";
import { Popover, PopoverPopup, PopoverPrimitive, PopoverTitle } from "../coss/popover.js";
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
  /** Optional source order. Counts alone describe a status distribution, not paper identities. */
  paperStates?: readonly (typeof segments[number])[];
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

type Bucket = { start: number; end: number; counts: ScanBatchStageSnapshot; dots: Segment[] };
const int = (n: number) => Number.isSafeInteger(n) && n > 0 ? n : 0;
const emptyCounts = (total: number): ScanBatchStageSnapshot => ({ total, complete: 0, active: 0, issues: 0, queued: 0, blocked: 0, waiting: 0 });

export function sliceBatch(counts: ScanBatchStageSnapshot): Bucket[] {
  const total = int(counts.total);
  const size = Math.min(total, maxSlots);
  // Without source-order input, partition the aggregate by status; do not invent seat numbers.
  const states = counts.paperStates?.length === total ? counts.paperStates : undefined;
  let cursor = 0;
  const runs = segments.map(segment => {
    const start = cursor;
    cursor += Math.min(total - cursor, int(counts[segment]));
    return { start, end: cursor, segment };
  });
  return Array.from({ length: size }, (_, i) => {
    const start = Math.floor(i * total / size);
    const end = Math.floor((i + 1) * total / size);
    const slice = emptyCounts(end - start);
    if (states) {
      for (let n = start; n < end; n++) slice[states[n]!]++;
    } else {
      for (const run of runs) slice[run.segment] = Math.max(0, Math.min(end, run.end) - Math.max(start, run.start));
    }
    const dots = proportionSlots(slice, columns * rows);
    // A minimum visible signal is NOT a second exceptional paper.
    if (slice.issues > 0 && dots.filter(dot => dot === "issues").length === 1) {
      const donor = [...new Set(dots)].filter(dot => dot !== "issues")
        .sort((a, b) => dots.filter(dot => dot === b).length - dots.filter(dot => dot === a).length)[0]!;
      dots[dots.lastIndexOf(donor)] = "issues";
    }
    return { start: start + 1, end, counts: slice, dots };
  });
}

function readPalette(canvas: HTMLCanvasElement) {
  const style = getComputedStyle(canvas);
  const token = (key: string) => style.getPropertyValue(key).trim() || style.color;
  return { complete: token("--ole-accent-lime-subtle-fg"), active: token("--ole-accent-blue-ui"),
    issues: token("--ole-accent-magenta-ui"), neutral: token("--ole-border-control"),
    tile: token("--ole-surface-layer-2") };
}

function drawTrack(ctx: CanvasRenderingContext2D, palette: ReturnType<typeof readPalette>, width: number, height: number,
  phase: ScanBatchStageId, buckets: Bucket[], time: number | undefined, compact: boolean) {
  ctx.clearRect(0, 0, width, height);
  const cell = width / buckets.length;
  for (const [index, bucket] of buckets.entries()) {
    const x = index * cell, gutter = Math.min(compact ? 1 : 2, cell / 12);
    ctx.beginPath();
    ctx.roundRect(x + gutter, 1, cell - 2 * gutter, height - 2, Math.min(3, cell / 8));
    ctx.fillStyle = palette.tile;
    ctx.fill();
    // Each 4×3 matrix occupies the same footprint as its hit target. Animated activity
    // changes radius, never colour semantics or the measured count.
    const innerW = Math.min(cell - 2 * gutter, compact ? 22 : 44);
    const dx = innerW / columns, dy = Math.min(height / (rows + 1), compact ? 3 : 5);
    for (const [j, dot] of bucket.dots.entries()) {
      const col = j % columns, row = Math.floor(j / columns);
      const active = dot === "active";
      const phaseOffset = phase === "parse" ? row : phase === "grading" ? -col : col;
      const pulse = active && time !== undefined ? Math.sin(time / 180 + col + phaseOffset) : 0;
      const radius = Math.min(dx / 3, dy / 2.35, compact ? 1 : dot === "issues" ? 2.15 : 1.7) * (1 + pulse / 5);
      ctx.beginPath();
      ctx.arc(x + cell / 2 - innerW / 2 + dx * (col + .5), height / 2 + (row - 1) * dy, radius, 0, 2 * Math.PI);
      ctx.fillStyle = dot === "complete" || dot === "active" || dot === "issues" ? palette[dot] : palette.neutral;
      ctx.fill();
    }
  }
}

const inspectLabels = { complete: "已完成", active: "进行中", queued: "排队", issues: "异常", blocked: "待上游核对", waiting: "待上游" };
const phaseNames = { receipt: "收卷", parse: "试卷解析", grading: "AI 批阅" };
const rangeText = (item: Bucket) => item.start === item.end ? `第 ${item.start} 份` : `第 ${item.start}–${item.end} 份`;
const detailText = (item: Bucket) => segments.filter(key => item.counts[key] > 0 || key === "complete" || key === "issues")
  .map(key => `${inspectLabels[key]} ${item.counts[key]}`).join(" · ");

export function OpticalBatchTrack({ phase, counts, motion, settled, compact = false, surface = "inherit" }: OpticalBatchTrackProps) {
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const buckets = useMemo(() => sliceBatch(counts), [counts]);
  const [tabStop, setTabStop] = useState(0);
  const elapsed = useRef(stillTime);
  const complete = counts.total > 0 && counts.complete === counts.total;
  const showSettled = settled ?? complete;

  useLayoutEffect(() => {
    const canvas = canvasRef.current;
    const context = canvas?.getContext("2d");
    if (!canvas || !context) return;

    const reducedMotion = window.matchMedia("(prefers-reduced-motion: reduce)");
    const moving = !compact && !showSettled && motion === "running" && counts.active > 0;
    let visible = typeof IntersectionObserver === "undefined";
    let disposed = false;
    let width = 0;
    let height = 0;
    let palette = readPalette(canvas);
    let frame: number | undefined;
    let lastTime: number | undefined;

    const canPaint = () => !disposed && visible && document.visibilityState !== "hidden" && width > 0 && height > 2;
    const canAnimate = () => canPaint() && moving && !reducedMotion.matches;
    const paint = () => drawTrack(context, palette, width, height, phase, buckets,
      reducedMotion.matches || compact || motion === "still" ? undefined : elapsed.current, compact);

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
    const disconnectTheme = observeOleContext(canvas, () => { palette = readPalette(canvas); refresh(); });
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
  }, [buckets, compact, counts, motion, phase, showSettled, surface]);

  return <div className="scan-task-deck-track" data-monitor-flow={phase} data-flow-motion={motion}
    data-flow-complete={complete} data-flow-compact={compact}
    data-ole-context={surface === "inherit" ? undefined : surface} aria-hidden={compact || undefined}>
    <canvas ref={canvasRef} aria-hidden="true" />
    {!compact && buckets.length > 0 && <PopoverPrimitive.Root<number>>
      {({ payload }) => {
        const item = buckets[payload ?? -1];
        return <>
          <div className="scan-task-deck-hits" role="group" aria-label={`${phaseNames[phase]}分桶，用左右方向键切换`}
            onKeyDown={event => {
              const buttons = [...event.currentTarget.querySelectorAll("button")];
              const i = buttons.indexOf(event.target as HTMLButtonElement);
              if (i < 0) return;
              const last = buttons.length - 1;
              const next = { ArrowLeft: Math.max(0, i - 1), ArrowRight: Math.min(last, i + 1), Home: 0, End: last }[event.key];
              if (next !== undefined) { event.preventDefault(); buttons[next]?.focus(); }
            }}>
            {buckets.map((bucket, index) => <PopoverPrimitive.Trigger key={index} payload={index} openOnHover delay={140}
              tabIndex={index === Math.min(tabStop, buckets.length - 1) ? 0 : -1} onFocus={() => setTabStop(index)}
              data-scan-bucket={index + 1} data-bucket-start={bucket.start} data-bucket-end={bucket.end}
              data-bucket-issues={bucket.counts.issues}
              aria-label={`${phaseNames[phase]} · ${rangeText(bucket)} · ${detailText(bucket)}`} />)}
          </div>
          {item && <PopoverPopup tooltipStyle initialFocus={false} className="scan-bucket-popup">
            <PopoverTitle className="text-xs font-medium">{rangeText(item)}</PopoverTitle>
            <p>{detailText(item)}</p>
            {!counts.paperStates && <small>按阶段状态分布，不代表座号顺序</small>}
          </PopoverPopup>}
        </>;
      }}
    </PopoverPrimitive.Root>}
  </div>;
}
