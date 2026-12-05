import { ChipClock } from "./task-state-clock.js";
import {
  blendFrame, chipDurations, chipTransition, geometryOk, makeFrame, motionOk, resolveInk, taskRenderSide,
  type chipSizes, type chipStates, type TaskRenderSize,
} from "./task-state-visual.js";

export type TaskState = (typeof chipStates)[number];
export type ChipSize = keyof typeof chipSizes;
type Frame = ReturnType<typeof makeFrame>;

export class TaskStateRenderer {
  static mount(canvas: HTMLCanvasElement, attempt: { completed: boolean }) {
    const clock = ChipClock.for(canvas);
    if (clock) return new TaskStateRenderer(canvas, clock, attempt);
  }

  intersecting = false;
  private state: TaskState | undefined;
  private size: TaskRenderSize = "sm";
  private auto = false;
  private origin = 0;
  private pausedAt: number | undefined;
  private transition: { source: Frame; duration: number } | undefined;
  private last: Frame | undefined;
  private context: CanvasRenderingContext2D | undefined;
  private lost = false;
  private setup = true;
  private restart = false;
  private ready = false;

  private constructor(
    readonly canvas: HTMLCanvasElement,
    private readonly clock: ChipClock,
    private readonly attempt: { completed: boolean },
  ) {
    canvas.addEventListener("contextlost", this.contextLost);
    canvas.addEventListener("contextrestored", this.contextRestored);
    clock.add(this);
  }

  private get animates() {
    return this.auto && motionOk && this.clock.motionAllowed;
  }

  update(state: TaskState | undefined, size: TaskRenderSize, auto: boolean) {
    const time = this.clock.now();
    const stationary = this.auto !== auto;
    this.auto = auto;
    if (this.size !== size) {
      const ratio = taskRenderSide(size) / taskRenderSide(this.size);
      const scale = (frame: Frame) => frame.map(({ x, y, radius, alpha }) =>
        ({ x: x * ratio, y: y * ratio, radius: radius * ratio, alpha }));
      if (this.last) this.last = scale(this.last);
      if (this.transition) this.transition.source = scale(this.transition.source);
      this.size = size;
    }
    if (state !== this.state) {
      const firstCompletion = state === "completed" && !!this.state && !this.attempt.completed;
      if (state === "completed") this.attempt.completed = true;
      this.transition = this.last && this.ready && this.clock.visible(this) && this.animates &&
        state && state !== "awaiting_human" && (state !== "completed" || firstCompletion)
        ? { source: this.last, duration: state === "completed" ? chipTransition.completed : chipTransition.normal }
        : undefined;
      this.state = state;
      this.origin = time;
      if (this.pausedAt !== undefined) this.pausedAt = time;
    } else if (stationary) {
      this.origin = this.pausedAt ?? time;
    }
    this.refresh(time, true);
  }

  refresh(time: number, invalidate: boolean) {
    this.setup ||= invalidate;
    if (!this.state || !geometryOk || this.lost || this.clock.forcedColors) {
      this.fail();
    } else if (!this.clock.visible(this)) {
      this.pausedAt ??= time;
      this.transition = undefined;
      this.hide();
      this.clock.work(this, false, false);
    } else {
      if (this.pausedAt !== undefined) this.origin += time - this.pausedAt;
      this.pausedAt = undefined;
      if (!this.animates) this.transition = undefined;
      this.clock.work(this, false, true);
    }
  }

  draw(time: number) {
    const { canvas, state } = this;
    if (!state || !this.clock.visible(this) || this.clock.forcedColors || this.lost) {
      this.refresh(time, false);
      return;
    }
    try {
      const side = taskRenderSide(this.size);
      const context = this.context ??= canvas.getContext("2d") ?? undefined;
      if (!context || context.isContextLost?.()) return this.fail();
      if (this.setup) {
        const ink = resolveInk(canvas, state, this.size);
        if (!ink) return this.fail();
        const pixels = Math.round(side * this.clock.dpr);
        if (canvas.width !== pixels) canvas.width = pixels;
        if (canvas.height !== pixels) canvas.height = pixels;
        context.setTransform(pixels / side, 0, 0, pixels / side, 0, 0);
        context.fillStyle = ink;
        this.setup = false;
      }
      if (this.restart) this.origin = time;
      this.restart = false;
      const elapsed = Math.max(0, time - this.origin);
      const period = this.animates ? chipDurations[state] : 0;
      const target = makeFrame(state, this.size, period ? (elapsed % period) / period : null);
      if (this.transition && elapsed >= this.transition.duration) this.transition = undefined;
      const frame = this.transition ? blendFrame(this.transition.source, target, elapsed / this.transition.duration) : target;
      context.clearRect(0, 0, side, side);
      for (const { x, y, radius, alpha } of frame) {
        if (!alpha) continue;
        context.globalAlpha = alpha;
        context.beginPath();
        context.arc(x, y, radius, 0, 2 * Math.PI);
        context.fill();
      }
      if (this.lost || context.isContextLost?.()) return this.fail();
      this.last = frame;
      if (!this.ready) canvas.setAttribute("data-canvas-ready", "");
      this.ready = true;
      this.clock.work(this, !!period || !!this.transition, false);
    } catch {
      this.fail();
    }
  }

  private hide() {
    if (this.ready) this.canvas.removeAttribute("data-canvas-ready");
    this.ready = false;
  }

  private fail() {
    this.hide();
    this.last = this.transition = this.context = this.pausedAt = undefined;
    this.setup = this.restart = true;
    this.clock.work(this, false, false);
  }

  private contextLost = () => {
    this.lost = true;
    this.fail();
  };

  private contextRestored = () => {
    this.lost = false;
    this.fail();
    this.refresh(this.clock.now(), true);
  };

  dispose() {
    this.clock.remove(this);
    this.hide();
    this.canvas.removeEventListener("contextlost", this.contextLost);
    this.canvas.removeEventListener("contextrestored", this.contextRestored);
  }
}
