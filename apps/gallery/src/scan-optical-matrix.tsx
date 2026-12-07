import { useLayoutEffect, useRef } from "react";
import { observeOleContext } from "./observe-ole-context";
import "./scan-optical-matrix.css";

type MatrixPhase = "waiting" | "scanning" | "parsing" | "ready" | "missing" | "question";
type MatrixSide = "front" | "back";
type MatrixSize = { columns: number; rows: number };
type Region = { label: string; left: number; top: number; right: number; bottom: number };
type SheetLuma = { hero: Float32Array; micro: Float32Array };

const heroSize = { columns: 24, rows: 32 };
const microSize = { columns: 5, rows: 7 };
const emptyLuma: SheetLuma = {
  hero: new Float32Array(heroSize.columns * heroSize.rows),
  micro: new Float32Array(microSize.columns * microSize.rows),
};
const lumaCache = new Map<string, Promise<SheetLuma | null>>();
export const opticalScanDuration = 3200;
export const opticalParseDuration = 1200;
const settleDuration = 420;
const frameInterval = 1000 / 30;

function sheetRegion(label: string, x: number, y: number, width: number, height: number): Region {
  return { label, left: x / 1240, top: y / 1754, right: (x + width) / 1240, bottom: (y + height) / 1754 };
}

// The Gallery's 1240 × 1754 synthetic sheets share this layout. The question 8
// bounds also match the crop in the answer-sheet review drawer.
const questionEight = sheetRegion("第 8 题", 105, 1039, 1026, 541);
const sheetHeading = sheetRegion("班级、姓名与座号", 105, 65, 1030, 186);
const regionsBySide = {
  front: [
    sheetHeading,
    sheetRegion("第 1–4 题", 104, 305, 1032, 402),
    sheetRegion("第 5–7 题", 104, 733, 1032, 279),
    questionEight,
  ],
  back: [
    sheetHeading,
    sheetRegion("第 9–10 题", 104, 306, 1032, 259),
    sheetRegion("第 11 题", 104, 615, 1068, 519),
    sheetRegion("第 12 题", 104, 1196, 1068, 307),
  ],
};

function sampleSheet(image: HTMLImageElement): SheetLuma | null {
  const samplesPerCell = 8;
  const { columns, rows } = heroSize;
  const width = columns * samplesPerCell;
  const height = rows * samplesPerCell;
  const raster = document.createElement("canvas");
  raster.width = width;
  raster.height = height;
  const context = raster.getContext("2d");
  if (!context) return null;

  context.drawImage(image, 0, 0, width, height);
  const pixels = context.getImageData(0, 0, width, height).data;
  const inkByCell = new Float32Array(columns * rows);
  // Ignore the JPEG's outer paper shadow. Keep the original normalized coordinates
  // so the recognition overlays and both matrix sizes address the same sheet.
  for (let y = 2; y < height - 2; y++) {
    for (let x = 3; x < width - 3; x++) {
      const p = (y * width + x) * 4;
      const grayscale = pixels[p]! * 0.2126 + pixels[p + 1]! * 0.7152 + pixels[p + 2]! * 0.0722;
      const ink = Math.min(1, Math.max(0, (226 - grayscale) / 156));
      const cell = Math.floor(y / samplesPerCell) * columns + Math.floor(x / samplesPerCell);
      inkByCell[cell] = (inkByCell[cell] ?? 0) + ink * ink;
    }
  }

  const hero = inkByCell.map(ink => Math.min(1, Math.pow(ink * 5 / samplesPerCell ** 2, 0.72)));
  const micro = new Float32Array(microSize.columns * microSize.rows);
  for (let y = 0; y < microSize.rows; y++) {
    const top = Math.floor(y * rows / microSize.rows);
    const bottom = Math.floor((y + 1) * rows / microSize.rows);
    for (let x = 0; x < microSize.columns; x++) {
      const left = Math.floor(x * columns / microSize.columns);
      const right = Math.floor((x + 1) * columns / microSize.columns);
      let sum = 0;
      let strongest = 0;
      for (let row = top; row < bottom; row++) {
        for (let column = left; column < right; column++) {
          const value = hero[row * columns + column] ?? 0;
          sum += value;
          strongest = Math.max(strongest, value);
        }
      }
      const average = sum / ((right - left) * (bottom - top));
      micro[y * microSize.columns + x] = Math.min(1, average * 1.15 + strongest * 0.24);
    }
  }
  return { hero, micro };
}

function loadLuma(src: string) {
  const cached = lumaCache.get(src);
  if (cached) return cached;

  const image = new Image();
  image.src = src;
  const sampled = image.decode().then(() => sampleSheet(image)).catch(() => null);
  lumaCache.set(src, sampled);
  // Keep the shared cache bounded if this fixture is fed a different set of scans.
  if (lumaCache.size > 32) {
    const oldest = lumaCache.keys().next().value;
    if (oldest) lumaCache.delete(oldest);
  }
  return sampled;
}

function readPalette(canvas: HTMLCanvasElement) {
  const style = getComputedStyle(canvas);
  const color = (token: string) => style.getPropertyValue(token).trim() || style.color;
  return {
    floor: color("--ole-text-muted"),
    white: color("--ole-text-primary"),
    blue: color("--ole-accent-blue-ui"),
    lime: color("--ole-accent-lime-ui"),
    pink: color("--ole-accent-magenta-solid-bg"),
    label: color("--ole-action-ai-fg"),
    font: style.fontFamily,
  };
}

function drawMatrix(context: CanvasRenderingContext2D, palette: ReturnType<typeof readPalette>,
  luma: Float32Array, width: number, height: number, compact: boolean,
  phase: MatrixPhase, side: MatrixSide, progress: number, hasSheet: boolean) {
  const { columns, rows } = compact ? microSize : heroSize;
  const inset = compact ? Math.min(5, width * 0.14) : Math.min(16, width * 0.06);
  const xStep = (width - inset * 2) / (columns - 1);
  const yStep = (height - inset * 2) / (rows - 1);
  const spacing = Math.min(xStep, yStep);
  const unit = Math.min(compact ? 0.78 : 1, spacing * 0.13);
  const floorRadius = unit * 1.45;
  const scanRow = progress * (rows - 1);
  const waveRow = (1 - progress) * (rows + 5) - 2.5;
  const regions = regionsBySide[side];
  const regionIndex = Math.min(regions.length - 1, Math.floor(progress * regions.length));
  const parsingRegion = phase === "parsing" && hasSheet ? regions[regionIndex] : undefined;
  const anomaly = phase === "question" && side === "front" && hasSheet ? questionEight : undefined;
  const centerX = (column: number) => inset + column * xStep;
  const centerY = (row: number) => inset + row * yStep;
  const pixelX = (fraction: number) => centerX(fraction * columns - 0.5);
  const pixelY = (fraction: number) => centerY(fraction * rows - 0.5);
  const fill = (color: string, alpha: number) => {
    context.fillStyle = color;
    context.globalAlpha = Math.min(1, alpha);
  };
  const dot = (x: number, y: number, color: string, alpha: number, radius: number, glow = 0) => {
    if (glow > 0) {
      fill(color, glow * 0.2);
      context.beginPath();
      context.arc(x, y, (radius + 1.85) * unit, 0, Math.PI * 2);
      context.fill();
    }
    fill(color, alpha);
    context.beginPath();
    context.arc(x, y, radius * unit, 0, Math.PI * 2);
    context.fill();
  };

  context.clearRect(0, 0, width, height);
  if (phase === "scanning") {
    const beamY = centerY(scanRow);
    const trail = Math.min(24, yStep * 2.2);
    const gradient = context.createLinearGradient(0, beamY - trail, 0, beamY + 1);
    gradient.addColorStop(0, "transparent");
    gradient.addColorStop(1, palette.blue);
    context.globalAlpha = compact ? 0.18 : 0.32;
    context.fillStyle = gradient;
    context.fillRect(inset * 0.56, beamY - trail, width - inset * 1.12, trail + 1);
    fill(palette.blue, 0.95);
    context.fillRect(inset * 0.56, beamY - 0.6, width - inset * 1.12, compact ? 0.65 : 1.4);
  }

  fill(palette.floor, compact ? 0.23 : 0.18);
  context.beginPath();
  for (let row = 0; row < rows; row++) {
    for (let column = 0; column < columns; column++) {
      const x = centerX(column);
      const y = centerY(row);
      context.moveTo(x + floorRadius, y);
      context.arc(x, y, floorRadius, 0, Math.PI * 2);
    }
  }
  context.fill();
  if (phase === "waiting" || (phase === "missing" && side === "back")) {
    context.globalAlpha = 1;
    return;
  }

  for (let row = 0; row < rows; row++) {
    const y = centerY(row);
    const relativeY = (row + 0.5) / rows;
    const scanDistance = scanRow - row;
    const waveDistance = Math.abs(waveRow - row);
    for (let column = 0; column < columns; column++) {
      const x = centerX(column);
      const relativeX = (column + 0.5) / columns;
      const ink = hasSheet ? (luma[row * columns + column] ?? 0) : 0;
      const lit = ink >= (compact ? 0.16 : 0.12);
      if (phase === "scanning") {
        if (Math.abs(scanDistance) < 0.76) {
          dot(x, y, palette.white, 1, 2.55, 0.85);
        } else if (scanDistance > 0 && scanDistance < 4.5) {
          const trail = 1 - scanDistance / 4.5;
          dot(x, y, palette.blue, 0.16 + ink * 0.5 + trail * 0.63, 1.58 + trail * 0.88 + ink * 0.45);
        } else if (scanDistance > 0 && lit) {
          dot(x, y, palette.blue, 0.28 + ink * 0.68, 1.48 + ink * 1.12);
        }
        continue;
      }
      if (anomaly && relativeX >= anomaly.left && relativeX <= anomaly.right
        && relativeY >= anomaly.top && relativeY <= anomaly.bottom) {
        const edge = Math.min((relativeX - anomaly.left) * columns, (anomaly.right - relativeX) * columns,
          (relativeY - anomaly.top) * rows, (anomaly.bottom - relativeY) * rows) <= 1;
        dot(x, y, palette.pink, edge ? 0.85 : 0.28 + ink * 0.68, edge ? 2.22 : 1.6 + ink, edge ? 0.7 : 0);
        continue;
      }
      if (phase === "ready" && progress < 1 && waveDistance < 3.4) {
        const crest = 1 - waveDistance / 3.4;
        dot(x, y, palette.lime, 0.34 + crest * 0.66, 1.75 + crest, crest);
        continue;
      }
      if (!lit) continue;

      const isParsingRegion = parsingRegion && relativeX >= parsingRegion.left && relativeX <= parsingRegion.right
        && relativeY >= parsingRegion.top && relativeY <= parsingRegion.bottom;
      const settled = phase === "ready" && (progress === 1 || row > waveRow);
      const color = settled || isParsingRegion ? palette.lime : phase === "question" ? palette.floor : palette.blue;
      const alpha = phase === "question" ? 0.24 + ink * 0.45 : 0.26 + ink * 0.74;
      dot(x, y, color, alpha, 1.5 + ink * 1.13);
    }
  }

  if (!compact && parsingRegion) {
    for (const [index, region] of regions.entries()) {
      if (index > regionIndex) break;
      const left = pixelX(region.left);
      const top = pixelY(region.top);
      const blockWidth = pixelX(region.right) - left;
      const blockHeight = pixelY(region.bottom) - top;
      const current = index === regionIndex;
      context.strokeStyle = palette.blue;
      context.lineWidth = current ? 1.35 : 0.8;
      context.globalAlpha = current ? 0.95 : 0.38;
      context.strokeRect(left, top, blockWidth, blockHeight);
      if (!current) continue;

      fill(palette.blue, 0.09);
      context.fillRect(left, top, blockWidth, blockHeight);
      if (width < 150) continue;
      context.font = `600 9px ${palette.font}`;
      const labelWidth = Math.min(blockWidth, context.measureText(region.label).width + 9);
      fill(palette.blue, 1);
      context.fillRect(left, top - 13, labelWidth, 13);
      fill(palette.label, 1);
      context.fillText(region.label, left + 4, top - 4, labelWidth - 8);
    }
  }
  if (!compact && anomaly) {
    const left = pixelX(anomaly.left);
    const top = pixelY(anomaly.top);
    const regionWidth = pixelX(anomaly.right) - left;
    const regionHeight = pixelY(anomaly.bottom) - top;
    fill(palette.pink, 0.07);
    context.fillRect(left, top, regionWidth, regionHeight);
    context.strokeStyle = palette.pink;
    context.lineWidth = 1.1;
    context.globalAlpha = 0.8;
    context.strokeRect(left, top, regionWidth, regionHeight);
  }
  context.globalAlpha = 1;
}

export function ScanOpticalMatrix({ src, phase, side, compact = false, paused = false, surface = "inherit", getScanElapsed }: {
  src: string;
  phase: MatrixPhase;
  side: MatrixSide;
  compact?: boolean;
  paused?: boolean;
  surface?: "dark" | "light" | "inherit";
  getScanElapsed?: () => number;
}) {
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const clockRef = useRef({ phase: undefined as MatrixPhase | undefined, src: "", elapsed: 0, duration: 0 });
  const readScanElapsed = phase === "scanning" ? getScanElapsed : undefined;

  useLayoutEffect(() => {
    const canvas = canvasRef.current;
    const context = canvas?.getContext("2d");
    if (!canvas || !context) return;

    const clock = clockRef.current;
    if (clock.phase !== phase || clock.src !== src) {
      const settlesNow = phase === "ready" && clock.phase === "parsing" && clock.src === src;
      const duration = phase === "scanning" ? opticalScanDuration : phase === "parsing" ? opticalParseDuration
        : settlesNow ? settleDuration : 0;
      Object.assign(clock, { phase, src, elapsed: 0, duration });
    }

    const motion = window.matchMedia("(prefers-reduced-motion: reduce)");
    const pausedElapsed = paused ? readScanElapsed?.() : undefined;
    const hasSheet = Boolean(src) && phase !== "waiting" && !(phase === "missing" && side === "back");
    let luma = emptyLuma;
    let width = 0;
    let height = 0;
    let visible = typeof IntersectionObserver === "undefined";
    let frame: number | undefined;
    let previousTime: number | undefined;
    let lastPaint = -Infinity;
    let disposed = false;

    const paint = () => {
      if (!width || !height) return;
      if (readScanElapsed && !motion.matches) {
        const elapsed = pausedElapsed ?? readScanElapsed();
        if (Number.isFinite(elapsed)) clock.elapsed = Math.max(0, Math.min(clock.duration, elapsed));
      }
      const progress = motion.matches ? (phase === "scanning" ? 0.52 : 1)
        : clock.duration ? clock.elapsed / clock.duration : 1;
      drawMatrix(context, readPalette(canvas), compact ? luma.micro : luma.hero, width, height, compact, phase, side, progress, hasSheet);
    };

    const canAdvance = () => !disposed && !motion.matches && !paused && visible && width > 0 && height > 0
      && document.visibilityState !== "hidden" && clock.elapsed < clock.duration;

    function synchronizeFrame() {
      if (!canAdvance()) {
        if (frame !== undefined) cancelAnimationFrame(frame);
        frame = undefined;
        previousTime = undefined;
      } else if (frame === undefined) {
        frame = requestAnimationFrame(advance);
      }
    }

    function advance(time: number) {
      frame = undefined;
      if (canAdvance()) {
        if (!readScanElapsed && previousTime !== undefined) {
          clock.elapsed = Math.min(clock.duration, clock.elapsed + time - previousTime);
        }
        previousTime = time;
        if (time - lastPaint >= frameInterval || clock.elapsed >= clock.duration) {
          paint();
          lastPaint = time;
        }
      }
      synchronizeFrame();
    }

    function fit() {
      const rect = canvas!.getBoundingClientRect();
      width = rect.width;
      height = rect.height;
      if (width && height) {
        const dpr = Math.min(2, window.devicePixelRatio || 1);
        const pixelWidth = Math.round(width * dpr);
        const pixelHeight = Math.round(height * dpr);
        if (canvas!.width !== pixelWidth) canvas!.width = pixelWidth;
        if (canvas!.height !== pixelHeight) canvas!.height = pixelHeight;
        context!.setTransform(pixelWidth / width, 0, 0, pixelHeight / height, 0, 0);
        paint();
      }
      synchronizeFrame();
    }

    const resize = new ResizeObserver(fit);
    resize.observe(canvas);
    const disconnectTheme = observeOleContext(canvas, paint);

    const intersection = !paused && clock.duration > 0 && typeof IntersectionObserver !== "undefined"
      ? new IntersectionObserver(([entry]) => {
        visible = Boolean(entry?.isIntersecting);
        synchronizeFrame();
      }) : undefined;
    intersection?.observe(canvas);

    function motionChange() {
      paint();
      synchronizeFrame();
    }

    if (clock.duration > 0 && !paused) {
      document.addEventListener("visibilitychange", synchronizeFrame);
      motion.addEventListener("change", motionChange);
    }
    fit();

    canvas.dataset.opticalLuma = hasSheet ? "pending" : "none";
    if (hasSheet) void loadLuma(src).then(sampled => {
      if (disposed) return;
      canvas.dataset.opticalLuma = sampled ? "sheet" : "unavailable";
      luma = sampled ?? emptyLuma;
      paint();
    });

    return () => {
      disposed = true;
      synchronizeFrame();
      disconnectTheme();
      intersection?.disconnect();
      resize.disconnect();
      document.removeEventListener("visibilitychange", synchronizeFrame);
      motion.removeEventListener("change", motionChange);
    };
  }, [compact, paused, phase, readScanElapsed, side, src, surface]);

  return <canvas ref={canvasRef} className="scan-optical-matrix"
    data-ole-context={surface === "inherit" ? undefined : surface}
    data-optical-matrix={compact ? "micro" : "hero"} data-phase={phase} aria-hidden="true"
    width={compact ? 36 : 300} height={compact ? 48 : 400} />;
}
