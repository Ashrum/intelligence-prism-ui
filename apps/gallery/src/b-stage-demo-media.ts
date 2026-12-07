/**
 * Generates real in-memory PNG & WAV demo files for Gallery attachment previews
 * using live OLE CSS custom properties (0 hardcoded color literals, 0 network requests).
 */

function readToken(name: string, fallback: string) {
  if (typeof document === "undefined") return fallback;
  return getComputedStyle(document.documentElement).getPropertyValue(name).trim() || fallback;
}

function dataUrlToBytes(dataUrl: string) {
  const base64 = dataUrl.split(",")[1] ?? "";
  const binary = atob(base64);
  const bytes = new Uint8Array(binary.length);
  for (let i = 0; i < binary.length; i += 1) bytes[i] = binary.charCodeAt(i);
  return bytes;
}

export function createDemoImageFile(fileName = "高一函数单调性板书.png"): File {
  if (typeof document === "undefined") {
    return new File([new Uint8Array([137, 80, 78, 71, 13, 10, 26, 10])], fileName, { type: "image/png" });
  }
  const canvas = document.createElement("canvas");
  canvas.width = 480;
  canvas.height = 360;
  const ctx = canvas.getContext("2d");
  if (!ctx) {
    return new File([new Uint8Array([137, 80, 78, 71, 13, 10, 26, 10])], fileName, { type: "image/png" });
  }

  const surface = readToken("--ole-surface-layer-1", "Canvas");
  const grid = readToken("--ole-border-subtle", "GrayText");
  const ink = readToken("--ole-text-primary", "CanvasText");
  const muted = readToken("--ole-text-muted", "GrayText");
  const blue = readToken("--ole-accent-blue-ui", "Highlight");
  const magenta = readToken("--ole-accent-magenta-solid-bg", "Highlight");

  ctx.fillStyle = surface;
  ctx.fillRect(0, 0, canvas.width, canvas.height);

  // Subtle math coordinate grid
  ctx.strokeStyle = grid;
  ctx.lineWidth = 1;
  for (let x = 40; x < canvas.width; x += 40) {
    ctx.beginPath();
    ctx.moveTo(x, 48);
    ctx.lineTo(x, 312);
    ctx.stroke();
  }
  for (let y = 60; y <= 300; y += 40) {
    ctx.beginPath();
    ctx.moveTo(40, y);
    ctx.lineTo(440, y);
    ctx.stroke();
  }

  // Axes
  ctx.strokeStyle = muted;
  ctx.lineWidth = 2;
  ctx.beginPath();
  ctx.moveTo(40, 220);
  ctx.lineTo(440, 220);
  ctx.moveTo(200, 48);
  ctx.lineTo(200, 312);
  ctx.stroke();

  // Quadratic curve f(x) = 0.5(x - 1)^2 - 1
  ctx.strokeStyle = blue;
  ctx.lineWidth = 4;
  ctx.beginPath();
  for (let px = 68; px <= 412; px += 4) {
    const x = (px - 200) / 48;
    const y = 0.45 * (x - 1) * (x - 1) - 1.1;
    const py = 220 - y * 48;
    if (px === 68) ctx.moveTo(px, py);
    else ctx.lineTo(px, py);
  }
  ctx.stroke();

  // Vertex highlight in Smart Prism magenta
  const vx = 200 + 48;
  const vy = 220 + 1.1 * 48;
  ctx.fillStyle = magenta;
  ctx.beginPath();
  ctx.arc(vx, vy, 7, 0, Math.PI * 2);
  ctx.fill();

  // Board header & formula caption
  ctx.fillStyle = ink;
  ctx.font = "600 18px system-ui, -apple-system, sans-serif";
  ctx.fillText("高一数学 · 函数单调性板书", 28, 34);
  ctx.fillStyle = magenta;
  ctx.font = "600 15px system-ui, -apple-system, sans-serif";
  ctx.fillText("对称轴 x = 1 · 极小值点", vx + 14, vy + 5);

  const bytes = dataUrlToBytes(canvas.toDataURL("image/png"));
  return new File([bytes], fileName, { type: "image/png" });
}

export function createDemoAudioFile(fileName = "课堂口述点评-01.wav"): File {
  const sampleRate = 8000;
  const durationSeconds = 1.6;
  const numSamples = Math.floor(sampleRate * durationSeconds);
  const dataSize = numSamples * 2;
  const buffer = new ArrayBuffer(44 + dataSize);
  const view = new DataView(buffer);

  const writeAscii = (offset: number, text: string) => {
    for (let i = 0; i < text.length; i += 1) view.setUint8(offset + i, text.charCodeAt(i));
  };

  writeAscii(0, "RIFF");
  view.setUint32(4, 36 + dataSize, true);
  writeAscii(8, "WAVE");
  writeAscii(12, "fmt ");
  view.setUint32(16, 16, true);
  view.setUint16(20, 1, true);
  view.setUint16(22, 1, true);
  view.setUint32(24, sampleRate, true);
  view.setUint32(28, sampleRate * 2, true);
  view.setUint16(32, 2, true);
  view.setUint16(34, 16, true);
  writeAscii(36, "data");
  view.setUint32(40, dataSize, true);

  for (let i = 0; i < numSamples; i += 1) {
    const t = i / sampleRate;
    const envelope = Math.sin((Math.PI * i) / numSamples) * Math.exp(-t * 1.1);
    const freq = t < 0.8 ? 440 : 554.37;
    const sample = Math.sin(2 * Math.PI * freq * t) * 0.22 * envelope;
    view.setInt16(44 + i * 2, Math.max(-1, Math.min(1, sample)) * 32767, true);
  }

  return new File([buffer], fileName, { type: "audio/wav" });
}
