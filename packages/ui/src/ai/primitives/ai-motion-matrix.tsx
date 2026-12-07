"use client";

import { useLayoutEffect, useRef } from "react";
import { cn } from "../../cn.js";
import { ChipClock } from "../task-state-clock.js";
import {
  computeMotionMatrixFrame, motionMatrixIsAnimating, motionMatrixRestingAlpha, motionMatrixSizes, motionMatrixTransitionMs,
  type AiMotionMatrixShape, type AiMotionMatrixSize, type AiMotionMatrixState, type MotionMatrixDot,
} from "./ai-motion-matrix-frame.js";

export interface AiMotionMatrixProps {
  state: AiMotionMatrixState;
  size?: AiMotionMatrixSize;
  shape?: AiMotionMatrixShape;
  motion?: "auto" | "static";
  /** Accessible text for the icon. Leave unset when adjacent text identifies the state. */
  label?: string;
  announcement?: "off" | "polite";
  className?: string;
}

const sizeClasses: Record<AiMotionMatrixSize, string> = {
  sm: "size-[16px]", md: "size-[20px]", lg: "size-[32px]", xl: "size-[56px]",
};

type MatrixOptions = Required<Pick<AiMotionMatrixProps, "state" | "size" | "shape" | "motion">>;

const themeSelector = '[data-ole-context="dark"], [data-ole-context="light"], [data-ole-context="paperForcedLight"], '
  + '[data-prism-theme="dark"], [data-prism-theme="light"], .dark';

function isDark(canvas: HTMLCanvasElement) {
  const scope = canvas.closest(themeSelector);
  const theme = scope?.getAttribute("data-ole-context") ?? scope?.getAttribute("data-prism-theme");
  if (theme === "dark") return true;
  if (theme === "light" || theme === "paperForcedLight") return false;
  return scope?.classList.contains("dark") ?? false;
}

class MotionMatrixRenderer {
  intersecting = false;
  private options?: MatrixOptions;
  private origin = 0;
  private pausedAt?: number;
  private last?: MotionMatrixDot[];
  private from?: MotionMatrixDot[];
  private palette?: { resting: string; active: string; dark: boolean };
  private context?: CanvasRenderingContext2D | null;

  constructor(readonly canvas: HTMLCanvasElement, private readonly clock: ChipClock) {
    clock.add(this);
    canvas.addEventListener("contextrestored", this.restore);
  }

  private get animates() {
    return this.options?.motion === "auto" && this.clock.motionAllowed;
  }

  update(options: MatrixOptions) {
    const before = this.options;
    const now = this.clock.now();
    this.options = options;
    const newLayout = before?.size !== options.size || before?.shape !== options.shape;
    const stateChanged = before?.state !== options.state;
    const motionChanged = before?.motion !== options.motion;
    if (newLayout || stateChanged || motionChanged) {
      this.from = undefined;
      if (before && stateChanged && !motionChanged && this.animates && this.last) {
        // Sample the previous state on the new grid when the host changes layout and state together.
        this.from = newLayout ? computeMotionMatrixFrame({
          ...options, state: before.state, elapsed: Math.max(0, (this.pausedAt ?? now) - this.origin),
        }) : this.last;
      }
      if (newLayout) this.last = undefined;
      if (stateChanged || motionChanged) this.origin = this.pausedAt ?? now;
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
    const { canvas, options } = this;
    if (!options || !this.clock.visible(this)) {
      this.refresh(now, false);
      return;
    }
    const context = this.context ??= canvas.getContext("2d");
    if (!context || context.isContextLost?.()) {
      this.clock.work(this, false, false);
      return;
    }

    const { pixels } = motionMatrixSizes[options.size];
    const backing = Math.round(pixels * this.clock.dpr);
    if (canvas.width !== backing) canvas.width = backing;
    if (canvas.height !== backing) canvas.height = backing;
    context.setTransform(backing / pixels, 0, 0, backing / pixels, 0, 0);

    if (!this.palette) {
      const style = this.clock.win.getComputedStyle(canvas);
      const token = (name: string) => style.getPropertyValue(name).trim();
      const resting = token("--ole-text-primary") || style.color;
      const accent = token("--ole-accent-blue-ui");
      const stateInk = {
        thinking: accent,
        retrieving: accent || token("--ole-feedback-info-ui"),
        analyzing: accent,
        generating: accent,
        awaiting_human: token("--ole-feedback-warning-ui"),
        completed: token("--ole-feedback-success-ui"),
      };
      this.palette = this.clock.forcedColors ? { resting: "CanvasText", active: "CanvasText", dark: false }
        : { resting, active: stateInk[options.state] || resting, dark: isDark(canvas) };
    }

    const elapsed = Math.max(0, now - this.origin);
    const duration = options.state === "completed" ? motionMatrixTransitionMs.completed : motionMatrixTransitionMs.normal;
    if (elapsed >= duration) this.from = undefined;
    const frame = computeMotionMatrixFrame({ ...options, elapsed: this.animates ? elapsed : undefined, from: this.from });
    const { resting, active, dark } = this.palette;
    context.clearRect(0, 0, pixels, pixels);
    context.shadowBlur = 0;
    context.fillStyle = resting;
    context.globalAlpha = motionMatrixRestingAlpha;
    context.beginPath();
    for (const { x, y, radius, visible } of frame) {
      if (!visible) continue;
      context.moveTo(x + radius, y);
      context.arc(x, y, radius, 0, 2 * Math.PI);
    }
    context.fill();

    context.fillStyle = active;
    context.shadowColor = active;
    for (const { x, y, radius, alpha, visible } of frame) {
      if (!visible || alpha <= motionMatrixRestingAlpha) continue;
      context.globalAlpha = (alpha - motionMatrixRestingAlpha) / (1 - motionMatrixRestingAlpha);
      context.shadowBlur = dark && alpha >= 0.72
        ? Math.min(3, radius * 1.4) * this.clock.dpr * ((alpha - 0.72) / 0.28) : 0;
      context.beginPath();
      context.arc(x, y, radius, 0, 2 * Math.PI);
      context.fill();
    }

    this.last = frame;
    this.clock.work(this, this.animates && motionMatrixIsAnimating(options.state, elapsed, !!this.from), false);
  }

  private restore = () => this.refresh(this.clock.now(), true);

  dispose() {
    this.canvas.removeEventListener("contextrestored", this.restore);
    this.clock.remove(this);
  }
}

export function AiMotionMatrix({
  state, size = "md", shape = "rounded", motion = "auto", label, announcement = "off", className,
}: AiMotionMatrixProps) {
  const canvas = useRef<HTMLCanvasElement>(null);
  const instance = useRef<MotionMatrixRenderer>(undefined);
  const initialPixels = useRef(motionMatrixSizes[size].pixels);
  const status = label?.trim();

  useLayoutEffect(() => {
    const node = canvas.current!;
    const clock = ChipClock.for(node);
    if (!clock) return;
    const renderer = new MotionMatrixRenderer(node, clock);
    instance.current = renderer;
    return () => {
      renderer.dispose();
      instance.current = undefined;
    };
  }, []);

  useLayoutEffect(() => {
    instance.current?.update({ state, size, shape, motion });
  }, [state, size, shape, motion]);

  return <span data-slot="ai-motion-matrix" data-state={state} data-size={size} data-shape={shape}
    className={cn("relative inline-flex shrink-0 align-middle", className)}
    role={status ? "status" : undefined} aria-live={status ? announcement : undefined}
    aria-atomic={status ? true : undefined} aria-hidden={status ? undefined : true}>
    <canvas ref={canvas} className={cn("block", sizeClasses[size])}
      width={initialPixels.current} height={initialPixels.current} aria-hidden="true" />
    {status && <span className="sr-only">{status}</span>}
  </span>;
}
