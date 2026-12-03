import assert from "node:assert/strict";
import { createHash } from "node:crypto";
import { readFileSync, writeFileSync } from "node:fs";

// Run with the approved OLE_AiStateChip_SPEC_v1.2.3.md path and optional --check.
const [specPath, mode] = process.argv.slice(2);
assert(specPath && (!mode || mode === "--check"));
const spec = readFileSync(specPath, "utf8");
const fromPackage = (path) => new URL(`../${path}`, import.meta.url);
const tokens = readFileSync(fromPackage("styles/tokens.css"), "utf8");
const digest = (text) => createHash("sha256").update(text).digest("hex");
const specHash = "92e57530efa3a864dbdceb0af7c466c4eba5c8679c8785a4a4db765d4296345a";
const tokensHash = "71643d51da61b404af7fdde9ac788e34d15a9e58abedf3c32475d8383d6dc003";
assert.equal(digest(spec), specHash, "Approved spec bytes");
assert.equal(digest(tokens), tokensHash, "Approved token stylesheet bytes");

function match(source, pattern) {
  const result = pattern.exec(source);
  assert(result, `Expected ${pattern}`);
  return result.slice(1);
}

const number = "([0-9]*\\.?[0-9]+)";
const numbers = (source, pattern) => match(source, new RegExp(pattern.replaceAll("N", number))).map(Number);
const [lastIndex] = numbers(spec, "r,c=0…N。");
const side = lastIndex + 1;
const sizes = numbers(spec, "sm/md 盒为 N/N CSS px");
const grid = numbers(spec, "中心分别 `N\\+Ni` / `N\\+Ni`，圆直径 N/N px。单轴位移 ≤N/N px");
const masks = {};
const periods = {};
const formulas = {};
const rowsInSpec = [...spec.matchAll(/^\| (thinking|retrieving|analyzing|generating|awaiting_human|completed) \| (.+?) \| (.+?) \|$/gm)];
assert.equal(rowsInSpec.length, 6);
for (const [, state, staticFrame, formula] of rowsInSpec) {
  const mask = staticFrame.split("/");
  if (state === "retrieving") {
    assert.equal(numbers(staticFrame, "全 N 点")[0], side ** 2);
    masks[state] = "1".repeat(side ** 2);
  } else {
    assert.equal(mask.length, side);
    assert(mask.every((line) => line.length === side && /^[01]+$/.test(line)));
    masks[state] = mask.join("");
  }
  periods[state] = Number(formula.match(/^(\d+)ms/)?.[1] ?? 0);
  formulas[state] = formula;
}

const retrievingColumns = match(rowsInSpec[1][2], /alpha=\[([\d.,]+)\]/)[0].split(",").map(Number);
const [thinkingScale, thinkingFade] = numbers(formulas.thinking, "缩放 1−Nq，alpha=1−Nq");
const [retrievingFloor, retrievingGain] = numbers(formulas.retrieving, "alpha=N\\+Nw");
const [analyzingCenterFloor, analyzingCenterGain, analyzingScale, analyzingEdgeFloor, analyzingEdgeFade] =
  numbers(formulas.analyzing, "alpha=N\\+Nq；外围 16 点缩放 1−Nq、alpha=N−Nq");
const [waveSm, waveMd, generatingFloor, generatingGain] = numbers(formulas.generating, "A=N/N px；alpha=N\\+N\\(1\\+sinθ\\)/2");
const [normal, completed, x1, y1, x2, y2] = numbers(spec, "普通换态 Nms，完成过渡总长 Nms，两者用 cubic-bezier\\(N,N,N,N\\)");
assert(completed === Number(match(formulas.completed, /一次 (\d+)ms/)[0]));
assert.deepEqual(Object.values(periods).map((period) => period > 0), [true, true, true, true, false, false]);
assert(normal > 0 && completed > normal && [x1, y1, x2, y2].every(unit));
assert(retrievingColumns.length === side && retrievingColumns.every(unit));
assert([
  thinkingScale, thinkingFade, retrievingFloor, retrievingFloor + retrievingGain,
  analyzingCenterFloor, analyzingCenterFloor + analyzingCenterGain, analyzingScale,
  analyzingEdgeFloor, analyzingEdgeFloor - analyzingEdgeFade, generatingFloor, generatingFloor + generatingGain,
].every(unit));

function unit(value) {
  return Number.isFinite(value) && value >= 0 && value <= 1;
}

const dimensions = {};
const geometry = {};
const sizeNames = ["sm", "md"];
for (const [index, size] of sizeNames.entries()) {
  const box = sizes[index];
  const origin = grid[index * 2];
  const step = grid[index * 2 + 1];
  const radius = grid[index + 4] / 2;
  const limit = grid[index + 6];
  const wave = [waveSm, waveMd][index];
  const end = origin + (side - 1) * step;
  const fromCenter = Math.max(box / 2 - origin, end - box / 2);
  assert(Number.isInteger(box) && [origin, step, radius, limit, wave].every((value) => Number.isFinite(value) && value > 0));
  assert(origin - radius - wave >= 0 && end + radius + wave <= box);
  assert(Math.max(wave, fromCenter * thinkingScale, fromCenter * analyzingScale) <= limit);
  dimensions[size] = box;
  geometry[size] = { origin, step, radius, wave, limit };
}

const bindings = {
  accent: "--ole-accent-blue-ui",
  success: "--ole-feedback-success-ui",
  foreground: "--ole-text-primary",
};
// The neutral-foreground ink and text foreground are the same registered color role binding.
const typography = { sm: "--ole-typography-scale-metadata", md: "--ole-typography-scale-ui-control" };
const cssScopes = [...tokens.matchAll(/^(:root|\[data-ole-context="(light|dark|paperForcedLight)"\]) \{([^}]+)\}/gm)];
assert.deepEqual(cssScopes.map(([, , scope]) => scope ?? "root"), ["root", "light", "dark", "paperForcedLight"]);
const colorSets = {};
const styles = {};
for (const [, , scope = "root", css] of cssScopes) {
  const property = (token) => match(css, new RegExp(`^  ${token}: ([^;]+);$`, "m"))[0];
  colorSets[scope] = Object.fromEntries(Object.entries(bindings).map(([role, token]) => {
    const [red, green, blue, alpha] = numbers(property(token), "^color\\(srgb N N N / N\\)$");
    assert([red, green, blue, alpha].every(unit) && alpha > 0);
    // Token sRGB channels are byte-aligned. The fourth channel remains straight alpha.
    const channels = [red, green, blue].map((channel) => {
      const byte = Math.round(channel * 255);
      assert(Math.abs(channel - byte / 255) < 1e-12);
      return byte;
    });
    return [role, [...channels, alpha]];
  }));
  for (const size of sizeNames) {
    const boxToken = `--ole-spacing-${dimensions[size]}`;
    assert.equal(property(boxToken), `${dimensions[size]}px`);
    const font = typography[size];
    const [fontSize] = numbers(property(`${font}-font-size`), "^Npx$");
    const [lineHeight] = numbers(property(`${font}-line-height`), "^Npx$");
    const ratio = Number((lineHeight / fontSize).toFixed(8));
    assert(fontSize > 0 && lineHeight >= dimensions[size]);
    if (scope === "root") styles[size] = { boxToken, font, ratio };
    else assert.equal(styles[size].ratio, ratio);
  }
}

const header = `Generated by test/generate-ai-task-state-chip.mjs from OLE_AiStateChip_SPEC_v1.2.3.md\n` +
  ` * Spec SHA-256: ${specHash}\n * Token CSS SHA-256: ${tokensHash}`;
const constDecl = (name, value) => `export const ${name} = ${JSON.stringify(value, null, 2)} as const;`;
const uniquePalettes = Object.entries(colorSets).filter(([, palette], index, all) =>
  all.findIndex(([, other]) => JSON.stringify(palette) === JSON.stringify(other)) === index);
const data = `/* ${header} */\n\n` + [
  constDecl("chipStates", Object.keys(masks)),
  constDecl("chipGridSide", side),
  constDecl("chipSizes", dimensions),
  constDecl("chipGeometry", geometry),
  constDecl("chipMasks", masks),
  constDecl("chipDurations", periods),
  constDecl("chipTransition", { normal, completed }),
  constDecl("chipBezier", [x1, y1, x2, y2]),
  constDecl("chipMotion", {
    retrievingColumns, thinkingScale, thinkingFade, retrievingFloor, retrievingGain,
    analyzingCenterFloor, analyzingCenterGain, analyzingScale, analyzingEdgeFloor, analyzingEdgeFade,
    generatingFloor, generatingGain,
  }),
  constDecl("chipColorTokens", bindings),
  ...uniquePalettes.map(([scope, palette]) => constDecl(`${scope}Colors`, palette).replace(/^export /, "")),
  `export const chipColors = {\n${Object.entries(colorSets).map(([scope, palette]) => {
    const [owner] = uniquePalettes.find(([, other]) => JSON.stringify(other) === JSON.stringify(palette));
    return `  ${scope}: ${owner}Colors,`;
  }).join("\n")}\n} as const;`,
].join("\n\n") + "\n";

const chip = ".ole-ai-task-state-chip";
function sizeCss(size) {
  const selector = size === "sm" ? chip : `${chip}[data-size="md"]`;
  const { boxToken, font, ratio } = styles[size];
  return `${selector} {
  font-size: var(${font}-font-size);
  line-height: max(var(${boxToken}), ${ratio}em);
}

${selector} > canvas {
  inline-size: var(${boxToken});
  block-size: var(${boxToken});
  margin-block-start: calc((max(var(${boxToken}), ${ratio}em) - var(${boxToken})) / 2);
  margin-block-start: calc((1lh - var(${boxToken})) / 2);
}`;
}

const css = `/* ${header} */

${chip} {
  display: inline-flex;
  align-items: flex-start;
  vertical-align: middle;
  box-sizing: border-box;
  max-inline-size: 100%;
  gap: var(--ole-density-compact-inline-gap);
  padding: var(--ole-spacing-2) var(--ole-spacing-8);
  border: var(--ole-border-width) solid var(--ole-border-control);
  border-radius: var(--ole-radius-pill);
  background-color: var(--ole-surface-layer-2);
  color: var(${bindings.foreground});
  font-family: var(--ole-typography-font-family-sans);
}

${chip}[data-tone="subtle"] {
  border-color: var(--ole-border-subtle);
  background-color: var(--ole-surface-layer-1);
}

${chip} > span {
  min-inline-size: 0;
  white-space: pre-wrap;
  overflow-wrap: anywhere;
}

${chip} > canvas {
  flex: none;
  pointer-events: none;
  visibility: hidden;
  color: var(${bindings.accent});
}

${chip}[data-state="awaiting_human"] > canvas {
  color: var(${bindings.foreground});
}

${chip}[data-state="completed"] > canvas {
  color: var(${bindings.success});
}

${chip} > canvas[data-canvas-ready] {
  visibility: visible;
}

${sizeNames.map(sizeCss).join("\n\n")}

@media (forced-colors: active) {
  ${chip} > canvas[data-canvas-ready] {
    visibility: hidden;
  }
}
`;

for (const [path, contents] of [["src/ai/task-state-data.ts", data], ["styles/ai-task-state-chip.css", css]]) {
  const url = fromPackage(path);
  if (mode === "--check") assert.equal(readFileSync(url, "utf8"), contents, path);
  else writeFileSync(url, contents);
}
