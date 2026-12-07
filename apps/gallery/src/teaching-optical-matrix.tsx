import { useLayoutEffect, useRef } from "react";
import { observeOleContext } from "./observe-ole-context";
import "./teaching-optical-matrix.css";

type MatrixMode = "synthesizing" | "upgrading" | "error" | "empty";
type Point = { x: number; y: number };
type Dot = { color: string; alpha: number; radius: number; glow: number };

const heroColumns = 48;
const heroRows = 28;
const compactColumns = 24;
const compactRows = 5;
const incidentAngle = Math.PI / 4;
const refractedAngle = Math.asin(Math.sin(incidentAngle) / 1.5);
const errorAngle = 58 * Math.PI / 180;
const frameInterval = 1000 / 30;

function clamp(value: number) {
  return Math.min(1, Math.max(0, value));
}

function interpolate(start: Point, end: Point, fraction: number) {
  return {
    x: start.x + (end.x - start.x) * fraction,
    y: start.y + (end.y - start.y) * fraction,
  };
}

function segment(start: Point, end: Point) {
  const dx = end.x - start.x;
  const dy = end.y - start.y;
  const lengthSquared = dx * dx + dy * dy;
  return (x: number, y: number) => {
    const fraction = clamp(((x - start.x) * dx + (y - start.y) * dy) / lengthSquared);
    return { fraction, distance: Math.hypot(x - start.x - dx * fraction, y - start.y - dy * fraction) };
  };
}

function readPalette(canvas: HTMLCanvasElement) {
  const style = getComputedStyle(canvas);
  const color = (name: string) => style.getPropertyValue(name).trim() || style.color;

  return {
    floor: color("--ole-text-muted"),
    normal: color("--ole-text-secondary"),
    white: color("--ole-text-primary"),
    blue: color("--ole-accent-blue-ui"),
    glass: color("--ole-accent-blue-subtle-fg"),
    pink: color("--ole-accent-magenta-solid-bg"),
    lime: color("--ole-accent-lime-ui"),
  };
}

type Palette = ReturnType<typeof readPalette>;

function fillDot(context: CanvasRenderingContext2D, x: number, y: number, dot: Dot, scale: number) {
  context.fillStyle = dot.color;
  if (dot.glow > 0) {
    context.globalAlpha = dot.alpha * 0.12 * dot.glow;
    context.beginPath();
    context.arc(x, y, (dot.radius + 2.2) * scale, 0, Math.PI * 2);
    context.fill();
  }
  context.globalAlpha = dot.alpha;
  context.beginPath();
  context.arc(x, y, dot.radius * scale, 0, Math.PI * 2);
  context.fill();
}

function drawChamberGrid(context: CanvasRenderingContext2D, palette: Palette, width: number, height: number) {
  context.fillStyle = palette.blue;
  context.globalAlpha = 0.025;
  context.fillRect(0, 0, width, height);
  context.globalAlpha = 0.085;
  for (let x = 24; x < width; x += 24) context.fillRect(x, 0, 1, height);
  for (let y = 24; y < height; y += 24) context.fillRect(0, y, width, 1);
}

function drawHero(context: CanvasRenderingContext2D, palette: Palette, width: number, height: number,
  progress: number, time: number | undefined, mode: MatrixMode) {
  const empty = mode === "empty";
  const error = mode === "error";
  const sceneProgress = error ? 0.84 : progress;
  const mediums = clamp(sceneProgress / 0.25);
  const normal = clamp((sceneProgress - 0.25) / 0.25);
  const rays = clamp((sceneProgress - 0.5) / 0.34);
  const reveal = error ? 0 : clamp((sceneProgress - 0.84) / 0.16);
  const incident = clamp(rays * 2);
  const refracted = clamp((rays - 0.5) * 2);
  const pulse = time === undefined ? 0.85 : 0.5 + 0.5 * Math.sin(time * 0.0052);

  const origin = { x: 0, y: 0 };
  const incidentStart = { x: -Math.sin(incidentAngle) * 14.5, y: -Math.cos(incidentAngle) * 14.5 };
  const outgoing = error ? errorAngle : refractedAngle;
  const refractedEnd = { x: Math.sin(outgoing) * 13.5, y: Math.cos(outgoing) * 13.5 };
  const incidentHead = interpolate(incidentStart, origin, incident);
  const refractedHead = interpolate(origin, refractedEnd, refracted);
  const incidentPath = incident > 0 ? segment(incidentStart, incidentHead) : undefined;
  const refractedPath = refracted > 0 ? segment(origin, refractedHead) : undefined;

  const padX = Math.min(18, width * 0.05);
  const padY = Math.min(16, height * 0.05);
  const stepX = (width - 2 * padX) / (heroColumns - 1);
  const stepY = (height - 2 * padY) / (heroRows - 1);
  const unit = Math.min(stepX, stepY);
  const radiusScale = Math.min(1, unit * 0.17);
  const centerColumn = (heroColumns - 1) / 2;
  const centerRow = (heroRows - 1) / 2;
  const boundaryHead = mediums * (heroColumns + 4) - 2;
  const normalHead = normal * (heroRows + 2) - 1;
  const revealHead = reveal * (heroColumns + 8) - 4;
  const rippleRadius = clamp((normal - 0.35) / 0.65) * 6.5;
  const glassStrength = clamp((mediums - 0.15) / 0.7);
  const dot: Dot = { color: palette.floor, alpha: 0, radius: 0, glow: 0 };

  drawChamberGrid(context, palette, width, height);
  for (let row = 0; row < heroRows; row++) {
    const air = row < centerRow;
    const boundary = Math.abs(row - centerRow) < 0.65;
    const y = padY + row * stepY;
    for (let col = 0; col < heroColumns; col++) {
      const x = padX + col * stepX;
      const distanceToNormal = Math.abs(col - centerColumn);
      dot.color = air || glassStrength === 0 ? palette.floor : palette.glass;
      dot.alpha = air ? 0.08 : 0.1 + 0.14 * glassStrength;
      dot.radius = air ? 1.25 : 1.48;
      dot.glow = 0;

      if (empty) {
        const hash = (col * 31 + row * 11 + (col ^ row) * 13) % 101;
        dot.alpha = air ? (hash > 55 ? 0.14 : 0.06) : (hash > 30 ? 0.2 : 0.1);
        if (boundary && col % 2 === 0) {
          dot.color = palette.blue;
          dot.alpha = 0.32;
          dot.radius = 1.5;
        }
        fillDot(context, x, y, dot, radiusScale);
        continue;
      }

      if (boundary && col <= boundaryHead) {
        const highlight = mediums < 1 && boundaryHead - col < 2.2;
        dot.color = highlight ? palette.white : palette.blue;
        dot.alpha = highlight ? 0.96 : 0.72;
        dot.radius = highlight ? 2.5 : 1.9;
        dot.glow = highlight ? 0.8 : 0;
      }

      // Use a common scale on both axes so a 45° ray stays 45° as the viewport changes.
      const sceneX = (x - width / 2) / unit;
      const sceneY = (y - height / 2) / unit;
      const originDistance = normal > 0 ? Math.hypot(sceneX, sceneY) : Infinity;
      if (normal > 0) {
        if (distanceToNormal < 0.65 && row <= normalHead && row % 2 === 0) {
          const highlight = normal < 1 && normalHead - row < 1.8;
          dot.color = highlight ? palette.white : palette.normal;
          dot.alpha = highlight ? 0.95 : 0.72;
          dot.radius = highlight ? 2.3 : 1.75;
          dot.glow = highlight ? 0.7 : 0;
        }
        if (normal < 1 && rippleRadius > 0 && Math.abs(originDistance - rippleRadius) < 0.95) {
          dot.color = palette.blue;
          dot.alpha = Math.max(dot.alpha, 0.85 * (1 - rippleRadius / 7));
          dot.radius = Math.max(dot.radius, 2.2);
          dot.glow = 0.6;
        }
      }

      if (incidentPath && air) {
        const { distance, fraction } = incidentPath(sceneX, sceneY);
        if (distance < 1.05) {
          const highlight = incident < 1 && Math.hypot(sceneX - incidentHead.x, sceneY - incidentHead.y) < 1.4;
          const trail = incident < 1 ? 0.55 + 0.45 * fraction : 0.92;
          dot.color = highlight ? palette.white : palette.blue;
          dot.alpha = highlight ? 1 : Math.max(dot.alpha, trail * (1 - distance * 0.42));
          dot.radius = highlight ? 2.8 : Math.max(dot.radius, 2.25);
          dot.glow = highlight ? 1 : 0.52 + 0.17 * pulse;
        }
      }

      if (refractedPath && !air) {
        const { distance } = refractedPath(sceneX, sceneY);
        if (distance < 1.15) {
          const highlight = refracted < 1 && Math.hypot(sceneX - refractedHead.x, sceneY - refractedHead.y) < 1.4;
          dot.color = error ? palette.pink : highlight ? palette.white : palette.blue;
          dot.alpha = error ? 0.52 + 0.48 * pulse : highlight ? 1 : Math.max(dot.alpha, 0.94 * (1 - distance * 0.4));
          dot.radius = error ? 2.2 + 0.55 * pulse : highlight ? 2.8 : Math.max(dot.radius, 2.3);
          dot.glow = error ? 0.9 * pulse : highlight ? 1 : 0.6 + 0.16 * pulse;
        } else if (error && sceneX > 1 && distance < 3.6) {
          dot.color = palette.pink;
          dot.alpha = (0.14 + 0.24 * pulse) * (1 - distance / 3.8);
          dot.radius = 1.65;
        }
      }

      if (originDistance < 0.95) {
        dot.color = error ? palette.pink : palette.blue;
        dot.alpha = 1;
        dot.radius = 2.6;
        dot.glow = 0.9;
      }

      if (reveal > 0) {
        const strength = 1 - Math.abs(col - revealHead) / 3.2;
        if (strength > 0) {
          dot.color = palette.lime;
          dot.alpha = Math.max(dot.alpha, 0.35 + 0.65 * strength);
          dot.radius = Math.max(dot.radius, 1.7 + 1.15 * strength);
          dot.glow = 0.8 * strength;
        } else if (col < revealHead && dot.alpha > 0.45) {
          dot.color = palette.lime;
          dot.alpha = Math.min(1, dot.alpha + 0.1);
        }
      }
      fillDot(context, x, y, dot, radiusScale);
    }
  }
}

function drawCompact(context: CanvasRenderingContext2D, palette: Palette, width: number, height: number,
  progress: number, time: number | undefined) {
  const stepX = (width - 10) / (compactColumns - 1);
  const stepY = (height - 8) / (compactRows - 1);
  const scale = Math.min(1, Math.min(stepX, stepY) * 0.28);
  const flowHead = time === undefined ? -3 : (time * 0.015) % (compactColumns + 6) - 3;
  const dot: Dot = { color: palette.floor, alpha: 0.16, radius: 0.95, glow: 0 };

  for (let col = 0; col < compactColumns; col++) {
    const pathRow = col < 12 ? col * 2.2 / 12 : 2.2 + (col - 12) * 1.6 / 12;
    const revealed = col / (compactColumns - 1) <= progress;
    for (let row = 0; row < compactRows; row++) {
      const onRay = Math.abs(row - pathRow) < 0.75;
      const highlight = onRay && Math.abs(col - flowHead) < 2.4;
      dot.color = highlight ? palette.white : onRay || row === 2 ? palette.blue : palette.floor;
      dot.alpha = highlight ? 1 : onRay ? (revealed ? 1 : 0.4) : row === 2 ? 0.25 : 0.16;
      dot.radius = highlight ? 1.45 : onRay ? (revealed ? 1.25 : 1.1) : 0.95;
      fillDot(context, 5 + col * stepX, 4 + row * stepY, dot, scale);
    }
  }
}

function matrixAct(mode: MatrixMode, progress: number) {
  if (mode === "error" || mode === "empty") return mode;
  if (mode === "upgrading") return "upgrade";
  if (progress >= 0.84) return "reveal";
  if (progress >= 0.5) return "rays";
  if (progress >= 0.25) return "normal";
  return "medium";
}

export function TeachingOpticalMatrix({ progress, mode, compact = false, surface,
  running = mode === "synthesizing" || mode === "upgrading" }: {
  progress: number;
  mode: MatrixMode;
  compact?: boolean;
  surface?: "dark" | "light" | "inherit";
  running?: boolean;
}) {
  const resolvedSurface = surface ?? "inherit";
  const fraction = Number.isFinite(progress) ? clamp(progress) : 0;
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const state = useRef({ progress: fraction, mode, running });
  const refreshRef = useRef<() => void>(undefined);

  useLayoutEffect(() => {
    state.current = { progress: fraction, mode, running };
    refreshRef.current?.();
  }, [fraction, mode, running]);

  useLayoutEffect(() => {
    const canvas = canvasRef.current;
    const context = canvas?.getContext("2d");
    if (!canvas || !context) return;

    const palette = readPalette(canvas);
    const motion = window.matchMedia("(prefers-reduced-motion: reduce)");
    let width = 0;
    let height = 0;
    let visible = true;
    let disposed = false;
    let frame: number | undefined;
    let previousTime: number | undefined;
    let lastPaint = -Infinity;
    let motionTime = 0;

    const canPaint = () => !disposed && width > 0 && height > 0 && visible && document.visibilityState !== "hidden";
    const canAnimate = () => {
      const { mode, progress, running } = state.current;
      return running && !motion.matches && (mode === "error" || (mode === "upgrading" && progress < 1)
        || (mode === "synthesizing" && matrixAct(mode, progress) === "rays"));
    };

    const paint = (time?: number) => {
      const { mode, progress } = state.current;
      const livePalette = readPalette(canvas);
      context.clearRect(0, 0, width, height);
      if (compact) drawCompact(context, livePalette, width, height, progress, time);
      else drawHero(context, livePalette, width, height, progress, time, mode);
      context.globalAlpha = 1;
    };

    const stop = () => {
      if (frame !== undefined) cancelAnimationFrame(frame);
      frame = undefined;
      previousTime = undefined;
    };

    const tick = (time: number) => {
      frame = undefined;
      if (!canPaint() || !canAnimate()) {
        stop();
        return;
      }
      motionTime += previousTime === undefined ? 0 : time - previousTime;
      previousTime = time;
      if (time - lastPaint >= frameInterval) {
        paint(motionTime);
        lastPaint = time;
      }
      frame = requestAnimationFrame(tick);
    };

    const refresh = () => {
      if (!canPaint()) {
        stop();
      } else if (canAnimate()) {
        if (frame === undefined) frame = requestAnimationFrame(tick);
      } else {
        stop();
        paint();
      }
    };

    const fit = () => {
      const bounds = canvas.getBoundingClientRect();
      const dpr = Math.min(2, window.devicePixelRatio || 1);
      const pixelWidth = Math.max(1, Math.round(bounds.width * dpr));
      const pixelHeight = Math.max(1, Math.round(bounds.height * dpr));
      if (width === bounds.width && height === bounds.height && canvas.width === pixelWidth && canvas.height === pixelHeight) return;
      width = bounds.width;
      height = bounds.height;
      if (width && height) {
        if (canvas.width !== pixelWidth) canvas.width = pixelWidth;
        if (canvas.height !== pixelHeight) canvas.height = pixelHeight;
        context.setTransform(pixelWidth / width, 0, 0, pixelHeight / height, 0, 0);
      }
      refresh();
    };

    const resize = new ResizeObserver(fit);
    const disconnectTheme = observeOleContext(canvas, refresh);
    const intersection = typeof IntersectionObserver === "undefined" ? undefined : new IntersectionObserver(([entry]) => {
      const isVisible = Boolean(entry?.isIntersecting);
      if (isVisible === visible) return;
      visible = isVisible;
      refresh();
    });
    refreshRef.current = refresh;
    resize.observe(canvas);
    intersection?.observe(canvas);
    document.addEventListener("visibilitychange", refresh);
    motion.addEventListener("change", refresh);
    fit();

    return () => {
      disposed = true;
      refreshRef.current = undefined;
      stop();
      disconnectTheme();
      resize.disconnect();
      intersection?.disconnect();
      document.removeEventListener("visibilitychange", refresh);
      motion.removeEventListener("change", refresh);
    };
  }, [compact, resolvedSurface]);

  return <canvas ref={canvasRef} className="teaching-optical-matrix"
    data-ole-context={resolvedSurface === "inherit" ? undefined : resolvedSurface}
    data-teaching-optical-matrix={compact ? "compact" : "hero"} data-mode={mode}
    data-progress={fraction} data-act={matrixAct(mode, fraction)} aria-hidden="true"
    width={compact ? 96 : 680} height={compact ? 24 : 425} />;
}
