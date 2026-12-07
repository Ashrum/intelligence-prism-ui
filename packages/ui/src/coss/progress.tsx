"use client";

import { Progress as ProgressPrimitive } from "@base-ui/react/progress";
import type React from "react";
import { createContext, useContext, useLayoutEffect, useMemo, useRef } from "react";
import { ChipClock } from "../ai/task-state-clock.js";
import { cn } from "../cn.js";
import {
  clampUnit,
  computeDotProgressFrame,
  easeDotProgress,
  progressDotRestingAlpha,
  progressDotSettleMs,
  type ProgressDot,
  type ProgressDotTrackMode,
} from "./progress-dot-frame.js";

const ProgressContext = createContext({ value: null as number | null, max: 100, min: 0 });

export function Progress({
  className,
  children,
  value,
  max = 100,
  min = 0,
  ...props
}: ProgressPrimitive.Root.Props): React.ReactElement {
  const range = useMemo(() => ({ value, max, min }), [value, max, min]);
  return (
    <ProgressContext.Provider value={range}>
      <ProgressPrimitive.Root
        className={cn("flex w-full flex-col gap-2", className)}
        data-slot="progress"
        value={value}
        max={max}
        min={min}
        {...props}
      >
        {children ? (
          children
        ) : (
          <ProgressTrack>
            <ProgressIndicator />
          </ProgressTrack>
        )}
      </ProgressPrimitive.Root>
    </ProgressContext.Provider>
  );
}

export function ProgressLabel({
  className,
  ...props
}: ProgressPrimitive.Label.Props): React.ReactElement {
  return (
    <ProgressPrimitive.Label
      className={cn("font-medium text-sm", className)}
      data-slot="progress-label"
      {...props}
    />
  );
}

export function ProgressTrack({
  className,
  ...props
}: ProgressPrimitive.Track.Props): React.ReactElement {
  return (
    <ProgressPrimitive.Track
      className={cn(
        "block h-1.5 w-full overflow-hidden rounded-full bg-muted contrast-more:border contrast-more:border-input",
        className,
      )}
      data-slot="progress-track"
      {...props}
    />
  );
}

export function ProgressIndicator({
  className,
  ...props
}: ProgressPrimitive.Indicator.Props): React.ReactElement {
  return (
    <ProgressPrimitive.Indicator
      className={cn("rounded-full bg-[color:var(--ole-accent-blue-ui)] transition-[width] duration-[var(--ole-motion-duration-normal)] data-indeterminate:h-full data-indeterminate:border-b-2 data-indeterminate:border-dashed data-indeterminate:border-[color:var(--ole-accent-blue-ui)] data-indeterminate:bg-transparent", className)}
      data-slot="progress-indicator"
      {...props}
    />
  );
}

export function ProgressValue({
  className,
  ...props
}: ProgressPrimitive.Value.Props): React.ReactElement {
  return (
    <ProgressPrimitive.Value
      className={cn("text-sm tabular-nums", className)}
      data-slot="progress-value"
      {...props}
    />
  );
}

export type { ProgressDotTrackMode } from "./progress-dot-frame.js";
export type ProgressDotTrackTone = "accent" | "magenta" | "lime" | "success" | "warning" | "error";

export interface ProgressDotTrackProps {
  mode?: ProgressDotTrackMode;
  tone?: ProgressDotTrackTone;
  rows?: number;
  columns?: number;
  scanning?: boolean;
  /** Runs a gentle left-to-right optical shimmer through filled dots while in progress. */
  active?: boolean;
  motion?: "auto" | "static";
  className?: string;
}

type DotTrackOptions = Required<Omit<ProgressDotTrackProps, "className">> & { fraction: number };

const toneTokens: Record<ProgressDotTrackTone, string> = {
  accent: "--ole-accent-blue-ui",
  magenta: "--ole-accent-magenta-ui",
  lime: "--ole-accent-lime-ui",
  success: "--ole-feedback-success-ui",
  warning: "--ole-feedback-warning-ui",
  error: "--ole-feedback-danger-ui",
};

class DotTrackRenderer {
  intersecting = false;
  private options?: DotTrackOptions;
  private origin = 0;
  private pausedAt?: number;
  private last?: ProgressDot[];
  private lastFraction?: number;
  private from?: number | ProgressDot[];
  private palette?: { resting: string; active: string; shimmer: string; dark: boolean };
  private context?: CanvasRenderingContext2D | null;
  private readonly resize?: ResizeObserver;

  constructor(readonly canvas: HTMLCanvasElement, private readonly clock: ChipClock) {
    clock.add(this);
    if (typeof clock.win.ResizeObserver === "function") {
      this.resize = new clock.win.ResizeObserver(() => this.refresh(clock.now(), false));
      this.resize.observe(canvas);
    }
    canvas.addEventListener("contextrestored", this.restore);
  }

  private get animates() {
    return this.options?.motion === "auto" && this.clock.motionAllowed;
  }

  update(options: DotTrackOptions) {
    const before = this.options;
    this.options = options;
    const now = this.clock.now();
    const sameGrid = before?.rows === options.rows && before.columns === options.columns;
    const scanChanged = before?.scanning !== options.scanning;
    const modeChanged = before?.mode !== options.mode;
    const measurementChanged = !options.scanning && (modeChanged || before?.fraction !== options.fraction);
    if (!sameGrid || scanChanged || measurementChanged) {
      if (sameGrid && this.animates) {
        // When transitioning from scanning -> measured result, wipe smoothly left-to-right from 0.
        this.from = scanChanged && !options.scanning ? 0
          : (!scanChanged && !modeChanged ? this.lastFraction : undefined) ?? this.last;
      } else {
        this.from = undefined;
      }
      this.origin = this.pausedAt ?? now;
      if (!sameGrid) {
        this.last = undefined;
        this.lastFraction = undefined;
      }
    }
    this.refresh(now, true);
  }

  refresh(now: number, invalidate: boolean) {
    if (invalidate) this.palette = undefined;
    if (!this.clock.visible(this)) {
      this.pausedAt ??= now;
      this.clock.work(this, false, false);
      return;
    }
    if (this.pausedAt !== undefined) {
      this.origin += now - this.pausedAt;
      this.pausedAt = undefined;
    }
    if (!this.animates) this.from = undefined;
    this.clock.work(this, false, true);
  }

  draw(now: number) {
    const { canvas, options, clock } = this;
    if (!options || !clock.visible(this)) {
      this.refresh(now, false);
      return;
    }
    const context = this.context ??= canvas.getContext("2d");
    const { width, height } = canvas.getBoundingClientRect();
    if (!context || context.isContextLost?.() || !width || !height) {
      clock.work(this, false, false);
      return;
    }
    const backingWidth = Math.max(1, Math.round(width * clock.dpr));
    const backingHeight = Math.max(1, Math.round(height * clock.dpr));
    if (canvas.width !== backingWidth) canvas.width = backingWidth;
    if (canvas.height !== backingHeight) canvas.height = backingHeight;
    context.setTransform(backingWidth / width, 0, 0, backingHeight / height, 0, 0);

    if (!this.palette) {
      const style = clock.win.getComputedStyle(canvas);
      const token = (name: string) => style.getPropertyValue(name).trim();
      const resting = token("--ole-text-primary") || style.color;
      const active = token(toneTokens[options.tone]) || resting;
      const shimmer = token("--ole-surface-layer-0") || token("--ole-surface-layer-1") || resting;
      const dark = canvas.closest("[data-ole-context]")?.getAttribute("data-ole-context") === "dark";
      this.palette = clock.forcedColors ? { resting: "CanvasText", active: "CanvasText", shimmer: "Canvas", dark: false }
        : { resting, active, shimmer, dark };
    }

    const elapsed = Math.max(0, now - this.origin);
    if (elapsed >= progressDotSettleMs) this.from = undefined;
    const settle = easeDotProgress(clampUnit(elapsed / progressDotSettleMs));
    const fraction = typeof this.from === "number"
      ? this.from + (options.fraction - this.from) * settle : options.fraction;
    // Use shared clock timestamp `now` during scanning so multiple rows stay 100% phase-synchronized.
    const frame = computeDotProgressFrame({
      ...options, width, height, fraction,
      elapsed: options.scanning || options.active ? now : elapsed,
      motion: this.animates ? "auto" : "static",
    });
    const from = this.from;
    if (Array.isArray(from)) {
      frame.forEach((dot, index) => {
        const alpha = from[index]!.alpha;
        dot.alpha = alpha + (dot.alpha - alpha) * settle;
      });
    }

    const { resting, active, shimmer, dark } = this.palette;
    context.clearRect(0, 0, width, height);
    context.shadowBlur = 0;
    context.fillStyle = resting;
    context.globalAlpha = progressDotRestingAlpha;
    context.beginPath();
    for (const { x, y, radius } of frame) {
      context.moveTo(x + radius, y);
      context.arc(x, y, radius, 0, 2 * Math.PI);
    }
    context.fill();

    context.fillStyle = active;
    context.shadowColor = active;
    for (const { x, y, radius, alpha, glint } of frame) {
      if (alpha <= progressDotRestingAlpha) continue;
      context.globalAlpha = (alpha - progressDotRestingAlpha) / (1 - progressDotRestingAlpha);
      context.shadowBlur = dark ? Math.min(3, radius) * clock.dpr * context.globalAlpha : 0;
      context.beginPath();
      context.arc(x, y, radius, 0, 2 * Math.PI);
      context.fill();
      if (glint > 0.01) {
        context.shadowBlur = 0;
        context.fillStyle = shimmer;
        context.globalAlpha = glint;
        context.beginPath();
        context.arc(x, y, radius, 0, 2 * Math.PI);
        context.fill();
        context.fillStyle = active;
      }
    }

    this.last = frame;
    this.lastFraction = options.scanning || Array.isArray(from) ? undefined : fraction;
    const keepShimmering = options.active && !options.scanning && options.fraction > 0 && options.fraction < 1;
    clock.work(this, this.animates && (options.scanning || from !== undefined || keepShimmering), false);
  }

  private restore = () => this.refresh(this.clock.now(), true);

  dispose() {
    this.resize?.disconnect();
    this.canvas.removeEventListener("contextrestored", this.restore);
    this.clock.remove(this);
  }
}

/** Decorative dot-matrix track. Place inside Progress to inherit its value and range. */
export function ProgressDotTrack({
  mode = "progress",
  tone = "accent",
  rows = 3,
  columns = 36,
  scanning = false,
  active = false,
  motion = "auto",
  className,
}: ProgressDotTrackProps): React.ReactElement {
  const { value, min, max } = useContext(ProgressContext);
  const isMeasured = value != null && Number.isFinite(value);
  const ratio = isMeasured ? (value - min) / (max - min) : 0;
  const fraction = Number.isNaN(ratio) ? 0 : clampUnit(ratio);
  const isScanning = scanning || !isMeasured;
  const rowCount = Number.isSafeInteger(rows) && rows > 0 ? rows : 3;
  const columnCount = Number.isSafeInteger(columns) && columns > 0 ? columns : 36;
  const height = rowCount * 8;
  const canvas = useRef<HTMLCanvasElement>(null);
  const instance = useRef<DotTrackRenderer>(undefined);

  useLayoutEffect(() => {
    const node = canvas.current!;
    const clock = ChipClock.for(node);
    if (!clock) return;
    const renderer = new DotTrackRenderer(node, clock);
    instance.current = renderer;
    return () => {
      renderer.dispose();
      instance.current = undefined;
    };
  }, []);

  useLayoutEffect(() => {
    instance.current?.update({
      mode, tone, rows: rowCount, columns: columnCount, scanning: isScanning, active, motion, fraction,
    });
  }, [mode, tone, rowCount, columnCount, isScanning, active, motion, fraction]);

  return (
    <span
      aria-hidden="true"
      className={cn("block w-full min-w-0", className)}
      data-slot="progress-dot-track"
      data-mode={mode}
      data-tone={tone}
    >
      <canvas ref={canvas} className="block w-full" style={{ height }} />
    </span>
  );
}

export { ProgressPrimitive };
