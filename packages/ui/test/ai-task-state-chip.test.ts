import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { test } from "node:test";
import { createElement, createRef } from "react";
import { renderToString } from "react-dom/server";
import * as root from "@ole/ui";
import { AiStateChip, AiTaskStateChip, type AiStateChipProps, type AiTaskStateChipProps, type AiTaskStateChipState } from "@ole/ui/ai";
import { blendFrame, makeFrame, parseColor } from "../dist/ai/task-state-visual.js";
import { inHost, type Dot, type Host } from "./ai-task-state-chip.fixture.ts";

const states = ["thinking", "retrieving", "analyzing", "generating", "awaiting_human", "completed"] as const;
const chip = (state: AiTaskStateChipState = "thinking", options: Partial<AiTaskStateChipProps> & { key?: string } = {}) =>
  createElement(AiTaskStateChip, { state, label: "正在处理", ...options });
const invalid = (props: object) => createElement(AiTaskStateChip, props as AiTaskStateChipProps);
const ready = (host: Host) => host.canvas.hasAttribute("data-canvas-ready");
const paint = (host: Host, time = host.time) => { host.visible(); host.frame(time); };
const expectNear = (observed: number, expected: number, tolerance = 1e-9) =>
  assert.ok(Math.abs(observed - expected) <= tolerance, `expected ${expected}, saw ${observed}`);

test("Node/SSR imports both AI chip APIs and exports only the scoped component and precompiled CSS", () => {
  assert.equal(typeof window, "undefined");
  assert.equal(typeof document, "undefined");
  assert.equal(typeof AiTaskStateChip, "function");
  assert.equal("AiTaskStateChip" in root, false);
  assert.match(import.meta.resolve("@ole/ui/styles/ai-task-state-chip.css"), /\/styles\/ai-task-state-chip\.css$/);
  assert.throws(() => import.meta.resolve("@ole/ui/ai/task-state-visual"), { code: "ERR_PACKAGE_PATH_NOT_EXPORTED" });
  for (const tone of ["neutral", "ai", "info", "success", "warning", "error"] as const) {
    const props: AiStateChipProps = { tone, children: "Legacy", title: "Badge attribute", role: "status" };
    const rendered = renderToString(createElement(AiStateChip, props));
    assert.match(rendered, /data-slot="ai-state-chip"/);
    assert.match(rendered, /title="Badge attribute" role="status"/);
    assert.match(rendered, />Legacy<\/span>/);
  }
  for (const size of ["sm", "md"] as const) {
    const rendered = renderToString(chip("thinking", { size }));
    const edge = size === "sm" ? 16 : 20;
    assert.match(rendered, new RegExp(`<canvas[^>]+width="${edge}"[^>]+height="${edge}"`));
    assert.match(rendered, /<canvas[^>]+aria-hidden="true"/);
    assert.doesNotMatch(rendered, /data-canvas-ready|aria-live|role=|tabindex|\sstyle=/i);
  }
});

test("Input truth table, optional defaults, status ownership and CSP-safe markup", ({ mock }) => {
  const warnings = mock.method(console, "warn", () => {});
  for (const state of states) {
    const rendered = renderToString(chip(state, {
      size: "md", tone: "subtle", motion: "static", announcement: "polite", className: "host-layout",
      label: " <strong>真实文案</strong> ",
    }));
    assert.match(rendered, new RegExp(`data-state="${state}"`));
    for (const attr of ['data-size="md"', 'data-tone="subtle"', 'role="status"', 'aria-live="polite"', 'aria-atomic="true"']) {
      assert.ok(rendered.includes(attr), attr);
    }
    assert.match(rendered, /host-layout/);
    assert.match(rendered, /&lt;strong&gt;真实文案&lt;\/strong&gt;/);
    assert.doesNotMatch(rendered, /<strong>|\sstyle=/);
  }
  const incoming = { size: null, tone: "unknown", motion: null, announcement: "polite", style: { color: "red" },
    role: "button", "aria-live": "assertive", children: "Hidden copy", id: "external", tabIndex: 0 };
  for (const [state, label, expected] of [
    ["bogus", "preserved label", "preserved label"],
    ["__proto__", "preserved label", "preserved label"],
    [null, undefined, "AI 状态不可用"],
    [undefined, 45, "AI 状态不可用"],
    ["thinking", "", "AI 状态不可用"],
    ["thinking", " \n\t", "AI 状态不可用"],
  ]) {
    const props = { ...incoming, state, label };
    const rendered = renderToString(invalid(props));
    const firstWarnings = warnings.mock.calls.length;
    assert.equal(renderToString(invalid(props)), rendered);
    assert.equal(warnings.mock.calls.length, firstWarnings);
    assert.match(rendered, /data-state="invalid"/);
    assert.match(rendered, /data-size="sm"/);
    assert.match(rendered, /data-tone="default"/);
    assert.match(rendered, /role="status"/);
    assert.ok(rendered.includes(expected));
    assert.doesNotMatch(rendered, /style=|assertive|Hidden copy|id=|tabindex|data-canvas-ready|role="button"/i);
  }
  assert.doesNotMatch(renderToString(invalid({ state: "thinking", label: "ordinary", announcement: null })), /role=|aria-live/);
  for (const { arguments: args } of warnings.mock.calls) {
    assert.doesNotMatch(args.map(String).join(" "), /preserved label|Hidden copy|真实文案/);
  }
  const styles = readFileSync(new URL(import.meta.resolve("@ole/ui/styles/ai-task-state-chip.css")), "utf8");
  assert.match(styles, /canvas[^{]*\{[^}]*visibility:\s*hidden/);
  assert.match(styles, /\[data-canvas-ready\][^{]*\{[^}]*visibility:\s*visible/);
  assert.match(styles, /@media\s*\(forced-colors:\s*active\)[\s\S]*visibility:\s*hidden/);
});

test("Ref and live-region identity survive fallback and duplicate renders", ({ mock }) => {
  mock.method(console, "warn", () => {});
  inHost(host => {
    const ref = createRef<HTMLSpanElement>();
    host.render(chip("thinking", { announcement: "polite", ref }));
    assert.equal(ref.current, host.chip);
    assert.equal(ready(host), false, "Initial IO has not confirmed visibility");
    paint(host);
    assert.equal(ready(host), true);
    const outer = host.chip;
    const label = outer.children[1];
    const bad = invalid({ state: "thinking", label: 42, announcement: "polite", ref });
    host.render(bad);
    assert.equal(host.chip, outer);
    assert.equal(outer.children[1], label);
    assert.equal(label.textContent, "AI 状态不可用");
    assert.equal(outer.getAttribute("aria-live"), "polite");
    assert.equal(ready(host), false);
    assert.equal(host.raf.size, 0);
    host.render(bad);
    assert.equal(outer.children[1], label);
    host.render(invalid({ state: "thinking", label: 42, ref }));
    assert.equal(outer.getAttribute("role"), null);
    assert.equal(outer.getAttribute("aria-live"), null);
  });
});

test("Client development diagnostics deduplicate by field without exposing task copy", ({ mock }) => {
  const diagnostics = mock.method(console, "warn", () => {});
  const previous = process.env.NODE_ENV;
  process.env.NODE_ENV = "development";
  try {
    inHost(host => {
      const draft = { state: "bogus", label: "Private task copy", size: null, tone: null, motion: null, announcement: null };
      host.render(invalid(draft));
      assert.equal(host.chip.textContent, "Private task copy");
      assert.equal(host.chip.getAttribute("data-size"), "sm");
      assert.equal(host.chip.getAttribute("data-tone"), "default");
      assert.equal(host.chip.getAttribute("aria-live"), null);
      const count = diagnostics.mock.calls.length;
      assert.equal(count, 5);
      host.render(invalid({ ...draft, state: "another invalid value", label: "Changed task copy" }));
      assert.equal(diagnostics.mock.calls.length, count);
      for (const { arguments: args } of diagnostics.mock.calls) {
        assert.doesNotMatch(args.map(String).join(" "), /task copy|bogus|another invalid value/);
      }
    });
  } finally {
    if (previous === undefined) delete process.env.NODE_ENV;
    else process.env.NODE_ENV = previous;
  }
});

const badColors = {
  missing: undefined,
  empty: " \t",
  syntax_invalid: "rgb(20,132,)",
  css_wide: "revert-layer",
  currentColor: "CuRrEnTcOlOr",
  transparent: "transparent",
  zero_alpha: "rgba(20,132,220,0)",
  outside_controlled_format: "color(display-p3 0.078 0.518 0.863)",
  nonfinite_or_out_of_range: "rgb(20,132,1e999)",
  trailing_input: "rgb(20,132,220) rgb(0,0,0)",
  registered_role_mismatch: "rgb(13,148,136)",
};
const accent = "--ole-accent-blue-ui";

test("Strict fixed-format color parser with numeric, format, and component integration cases", () => {
  assert.deepEqual(parseColor(" \tCoLoR(SrGb +0.25 .5 7.5e-1 / .125)\n"), [.25, .5, .75, .125]);
  assert.deepEqual(parseColor("COLOR(sRGB 0 1 .5)"), [0, 1, .5, 1]);
  assert.deepEqual(parseColor("RGB(0 , 255, 127.5)"), [0, 1, .5, 1]);
  assert.deepEqual(parseColor("RGBA(0, 255, 127.5, 2.5E-1)"), [0, 1, .5, .25]);
  for (const value of [
    ...Object.values(badColors).filter((value): value is string => typeof value === "string" && value !== badColors.registered_role_mismatch),
    "inherit", "initial", "unset", "revert", "#1484dc", "rgb(20 132 220)", "rgb(20,132,220,1)", "rgba(20,132,220)",
    "color(srgb .1.2.3)", "color(srgb 0, .5, 1)", "color(srgb 0 1 .5 / -1)", "rgba(20,132,220,1.001)",
    "rgb(256,132,220)", "rgb(20,-.001,220)", "rgba(20,132,220,100%)", "color(srgb 0. 1 2)", "rgb(20,132,220) junk",
  ]) assert.equal(parseColor(value), undefined, value);

  for (const [name, value] of Object.entries(badColors)) {
    inHost(host => {
      const originalStyle = host.view.getComputedStyle;
      host.view.getComputedStyle = canvas => {
        const style = originalStyle(canvas);
        return { ...style, color: "rgb(20,132,220)", getPropertyValue: key => key === accent ? (value ?? "") : style.getPropertyValue(key) };
      };
      host.render(chip("thinking", { motion: "static" }));
      paint(host);
      assert.equal(ready(host), false, name);
      assert.equal(host.canvas.context.draws, 0, name);
      assert.equal(host.chip.textContent, "正在处理", name);
      assert.equal(host.canvas.width, 16, name);
      assert.equal(host.chip.getAttribute("data-state"), "thinking", name);
      assert.equal(host.raf.size, 0, name);
    });
  }

  inHost(host => {
    host.render(chip("thinking", { motion: "static" }));
    host.computedOverride = "rgb(21,133,221)";
    paint(host);
    assert.equal(ready(host), true, "All channels at the 1/255 tolerance");
    host.computedOverride = "rgb(21.01,132,220)";
    host.mutate();
    host.frame(17);
    assert.equal(ready(host), false, "Computed RGB outside tolerance");
    host.computedOverride = "rgba(20,132,220,1)";
    host.noSupport.add(host.computedOverride);
    host.mutate();
    host.frame(34);
    assert.equal(ready(host), false, "CSS.supports must accept both read values");
    host.noSupport.clear();
    host.mutate();
    host.frame(51);
    assert.equal(ready(host), true);
  });
});

const mask: Record<AiTaskStateChipState, string> = {
  thinking: "00100/01110/11111/01110/00100",
  retrieving: "11111/11111/11111/11111/11111",
  analyzing: "00000/01110/01110/01110/00000",
  generating: "00100/00100/10101/11111/01010",
  awaiting_human: "00000/01010/01010/01010/00000",
  completed: "00000/00001/10010/01100/00000",
};
function expectedFrame(state: AiTaskStateChipState, size: "sm" | "md", phase: number | null): Dot[] {
  const edge = size === "sm" ? 16 : 20;
  return [...mask[state].replaceAll("/", "")].map((bit, i) => {
    const row = Math.floor(i / 5);
    const col = i % 5;
    const center = edge / 2;
    const radius = edge / 16;
    const x = 2 * radius + 3 * radius * col;
    const y = 2 * radius + 3 * radius * row;
    let alpha = Number(bit);
    let scale = 1;
    let dy = 0;
    if (state === "retrieving") alpha = [1, .8, .6, .4, .2][col];
    if (phase !== null) {
      const theta = 2 * Math.PI * phase;
      const q = (1 - Math.cos(theta)) / 2;
      if (state === "thinking") { scale = 1 - .12 * q; alpha *= 1 - .35 * q; }
      if (state === "retrieving") {
        const distance = Math.abs(col - 5 * phase);
        const ringDistance = Math.min(distance, 5 - distance);
        alpha = .2 + .8 * (ringDistance >= 1 ? 0 : .5 + .5 * Math.cos(Math.PI * ringDistance));
      }
      if (state === "analyzing") {
        scale = alpha ? 1 : 1 - .15 * q;
        alpha = alpha ? .65 + .35 * q : .45 - .30 * q;
      }
      if (state === "generating") {
        const wave = Math.sin(theta + 2 * Math.PI * col / 5);
        dy = .5 * radius * wave;
        alpha *= .55 + .45 * (1 + wave) / 2;
      }
    }
    return { x: center + (x - center) * scale, y: center + (y - center) * scale + dy, radius, alpha };
  });
}
function assertDots(observed: Dot[], expected: Dot[], tolerance = 1e-9) {
  assert.equal(observed.length, expected.length);
  for (const [index, actual] of observed.entries()) {
    const reference = expected[index];
    expectNear(actual.alpha, reference.alpha, tolerance);
    if (reference.alpha === 0) continue;
    for (const prop of ["x", "y", "radius"] as const) expectNear(actual[prop], reference[prop], tolerance);
  }
}
const painted = (points: Dot[]) => points.filter(point => point.alpha > 0);

test("All six masks at both sizes and continuous envelopes match §4 point by point", () => {
  for (const size of ["sm", "md"] as const) {
    const edge = size === "sm" ? 16 : 20;
    for (const state of states) {
      const reference = expectedFrame(state, size, null);
      assertDots(makeFrame(state, size, null), reference);
      for (const phase of [...Array.from({ length: 121 }, (_, i) => i / 121), .25, .5, .75, 1 - 1e-10]) {
        const actual = makeFrame(state, size, phase);
        assertDots(actual, expectedFrame(state, size, phase));
        for (const [index, point] of actual.entries()) {
          assert.ok(Number.isFinite(point.alpha) && point.alpha >= 0 && point.alpha <= 1);
          if (point.alpha === 0) continue;
          assert.ok(point.x - point.radius >= 0 && point.x + point.radius <= edge);
          assert.ok(point.y - point.radius >= 0 && point.y + point.radius <= edge);
          assert.ok(Math.abs(point.x - reference[index].x) <= edge / 16);
          assert.ok(Math.abs(point.y - reference[index].y) <= edge / 16);
        }
      }
      assertDots(makeFrame(state, size, 0), makeFrame(state, size, 1 - 1e-10), 1e-8);
      inHost(host => {
        host.render(chip(state, { size, motion: "static" }));
        paint(host);
        assertDots(host.canvas.context.points, painted(reference));
        assert.equal(host.raf.size, 0);
      });
    }
  }
});

test("Transitions retain each source/target index and use the approved easing", () => {
  const from = makeFrame("thinking", "md", .5);
  const to = makeFrame("completed", "md", null);
  const middle = blendFrame(from, to, .5);
  const ease = .7755613111;
  for (const [i, point] of middle.entries()) {
    expectNear(point.alpha, from[i].alpha + (to[i].alpha - from[i].alpha) * ease, 1e-5);
    if (from[i].alpha === 0 && to[i].alpha === 0) continue;
    const source = from[i].alpha ? from[i] : to[i];
    const target = to[i].alpha ? to[i] : from[i];
    expectNear(point.x, source.x + (target.x - source.x) * ease, 1e-5);
    expectNear(point.y, source.y + (target.y - source.y) * ease, 1e-5);
  }
  assertDots(blendFrame(from, to, 0), from);
  assertDots(blendFrame(from, to, 1), to);
});

const T = 1000 / 60;
function timeline(step: (i: number) => number) {
  const out: number[] = [];
  for (let i = 0; step(i) < 30_000; i++) out.push(step(i));
  return out;
}
const slot = (time: number) => Math.floor(time / T + .25);
const clockCases = [
  ...[60, 75, 90, 120, 144].map(hz => [`${hz}Hz`, timeline(i => i * 1000 / hz), 1800] as const),
  ["interval_jitter_60", timeline(i => i * T + (i % 2))],
  ["const_t_plus_1ms", timeline(i => i * (T + 1)), 1699],
  ["below_60", timeline(i => i * 20), 1500],
  ["controlled_long_frame", timeline(i => i * 1000 / 60).filter(t => t < 10_000 || t >= 10_250), 1785],
  ["120_edge_jitter", timeline(i => i * T / 2 + [0, .1, 0, -.1][i % 4]), 1800],
] as const;

for (const [name, times, expectedCount] of clockCases) test(`Shared 60fps synthetic slots: ${name}`, () => inHost(host => {
  host.render(chip("generating"));
  host.visible();
  const context = host.canvas.context;
  const batches: number[] = [];
  const expected: number[] = [];
  let lastSlot = -1;
  for (const time of times) {
    if (slot(time) !== lastSlot) {
      lastSlot = slot(time);
      expected.push(time);
    }
    const before = context.draws;
    host.frame(time);
    assert.ok(context.draws - before <= 1, "At most one draw per frame");
    assert.equal(host.raf.size, 1);
    if (context.draws > before) batches.push(time);
  }
  assert.deepEqual(batches, expected);
  if (expectedCount !== undefined) assert.equal(batches.length, expectedCount);
  if (name === "120_edge_jitter") assert.deepEqual(batches, times.filter((_, i) => i % 2 === 0));
  assertDots(context.points, painted(expectedFrame("generating", "sm", (batches.at(-1)! % 1100) / 1100)));
  assert.equal(host.reads, 1, "Continuous frames do not read computed styles");
  assert.deepEqual(host.canvas.bitmapWrites, [], "Continuous frames do not reset the bitmap");
}));

test("Eight staggered instances share the document clock, observer and rAF without dropping active instances", () => inHost(host => {
  const starts = new Map<number, number>();
  const paused = new Set<number>();
  let lastSlot = -1;
  let count = 0;
  for (let i = 0; i < 720; i++) {
    // Change mount and visibility only on the first opportunity of selected slots.
    const time = i * 1000 / 120;
    const eligible = slot(time) !== lastSlot;
    lastSlot = slot(time);
    if (eligible && i % 42 === 0 && count < 8) {
      host.time = time;
      count++;
      host.render(Array.from({ length: count }, (_, j) => chip("generating", { key: String(j) })));
      host.visible(true, [host.chips[count - 1].children[0]]);
      starts.set(count - 1, time);
    }
    if (i === 420 || i === 504) {
      host.time = time;
      const resume = i === 504;
      for (let j = 1; j < 8; j += 2) {
        const canvas = host.chips[j].children[0];
        host.visible(resume, [canvas]);
        if (resume) paused.delete(j);
        else paused.add(j);
      }
    }
    const contexts = host.chips.map(item => item.children[0].context);
    const before = contexts.map(context => context.draws);
    host.frame(time);
    for (const [j, context] of contexts.entries()) {
      assert.equal(context.draws - before[j], eligible && !paused.has(j) ? 1 : 0, `instance ${j} at ${time}`);
    }
    assert.equal(host.raf.size, 1);
  }
  assert.equal(host.intersections.length, 1);
  assert.equal(host.mutations.length, 1);
  assert.equal(host.intersections[0].targets.size, 8);
  assert.equal(host.chips.length, 8);
  for (const [i, item] of host.chips.entries()) {
    const context = item.children[0].context;
    const elapsed = context.at - starts.get(i)! - (i % 2 ? 84 * 1000 / 120 : 0);
    assertDots(context.points, painted(expectedFrame("generating", "sm", (elapsed % 1100) / 1100)));
  }
}));

test("Burst starts with the last painted frame, then stalls expire without resetting phase", () => inHost(host => {
  host.render(chip());
  paint(host);
  host.time = 50;
  host.render(chip("retrieving"));
  host.frame(50);
  assertDots(host.canvas.context.points, painted(expectedFrame("thinking", "sm", 0)));
  host.frame(75);
  const actual = [...host.canvas.context.points];
  host.time = 100;
  host.render(chip("generating"));
  host.frame(100);
  assertDots(host.canvas.context.points, actual);
  host.frame(401);
  assertDots(host.canvas.context.points, painted(expectedFrame("generating", "sm", 301 / 1100)));
  host.time = 425;
  host.render(chip("awaiting_human"));
  host.frame(425);
  assertDots(host.canvas.context.points, painted(expectedFrame("awaiting_human", "sm", null)));
  assert.equal(host.raf.size, 0);
}));

test("Completion is time-limited and consumed once per React key, including StrictMode", () => inHost(host => {
  const expectTerminal = () => {
    assertDots(host.canvas.context.points, painted(expectedFrame("completed", "sm", null)));
    assert.equal(host.raf.size, 0);
  };
  host.render(chip("completed", { key: "initial-completed" }), true);
  paint(host);
  expectTerminal();
  host.render(chip("thinking", { key: "initial-completed" }), true);
  host.frame(16.7);
  host.render(chip("completed", { key: "initial-completed" }), true);
  host.frame(33.4);
  expectTerminal();

  host.render(chip("thinking", { key: "attempt-1" }), true);
  paint(host, 50.1);
  host.time = 60;
  host.render(chip("completed", { key: "attempt-1" }), true);
  host.frame(100);
  assert.ok(host.raf.size, "Eligible new attempt has a finite completion transition");
  assert.ok(host.canvas.context.points.length > 5, "Exiting points fade");
  const completionInk = host.canvas.context.fillStyle;
  assert.deepEqual(parseColor(completionInk), [13 / 255, 148 / 255, 136 / 255, 1]);
  host.frame(409);
  assert.ok(host.raf.size, "Still inside the 350ms window");
  host.frame(430);
  expectTerminal();
  host.render(chip("thinking", { key: "attempt-1" }), true);
  host.frame(447);
  host.render(chip("completed", { key: "attempt-1" }), true);
  host.frame(464);
  expectTerminal();
}));

test("Taking motion away during completion spends the one shot even after motion returns", () => inHost(host => {
  host.render(chip("thinking"));
  paint(host);
  host.time = 20;
  host.render(chip("completed"));
  host.frame(40);
  assert.equal(host.raf.size, 1);
  host.toggleMedia("forced-colors", true);
  assert.equal(ready(host), false);
  assert.equal(host.raf.size, 0);
  host.render(chip("retrieving"));
  host.frame(60);
  host.toggleMedia("forced-colors", false);
  host.frame(60);
  assertDots(host.canvas.context.points, painted(expectedFrame("retrieving", "sm", 0)));
  host.render(chip("completed"));
  host.frame(80);
  assertDots(host.canvas.context.points, painted(expectedFrame("completed", "sm", null)));
  assert.equal(host.raf.size, 0);
}));

test("Background freezes phase, hidden updates replace targets, and a hidden completion consumes its transition", () => inHost(host => {
  host.render(chip("generating"));
  paint(host);
  host.frame(275);
  const before = host.canvas.context.draws;
  const frozen = [...host.canvas.context.points];
  host.changeVisibility(false);
  assert.equal(host.raf.size, 0);
  host.frame(300_275);
  assert.equal(host.canvas.context.draws, before);
  host.changeVisibility(true);
  host.frame(300_275);
  assertDots(host.canvas.context.points, frozen);
  host.visible(false);
  host.render(chip("thinking"));
  host.render(chip("retrieving"));
  assert.equal(host.raf.size, 0);
  host.frame(300_300);
  paint(host);
  assertDots(host.canvas.context.points, painted(expectedFrame("retrieving", "sm", 0)));
  host.changeVisibility(false);
  host.render(chip("completed"));
  host.frame(600_300);
  host.changeVisibility(true);
  host.frame(600_300);
  assertDots(host.canvas.context.points, painted(expectedFrame("completed", "sm", null)));
  assert.equal(host.raf.size, 0);
  host.render(chip("thinking"));
  host.frame(600_320);
  host.render(chip("completed"));
  host.frame(600_340);
  assert.equal(host.raf.size, 0);
}));

test("Motion preference, forced colors, and motion=static stop rendering and recover directly", () => inHost(host => {
  host.render(chip("analyzing"));
  paint(host);
  host.toggleMedia("prefers-reduced-motion", true);
  host.frame(20);
  assertDots(host.canvas.context.points, painted(expectedFrame("analyzing", "sm", null)));
  assert.equal(host.raf.size, 0);
  host.toggleMedia("prefers-reduced-motion", false);
  host.frame(40);
  assert.equal(host.raf.size, 1);
  host.toggleMedia("forced-colors", true);
  host.frame(60);
  assert.equal(ready(host), false);
  assert.equal(host.raf.size, 0);
  host.render(chip("generating", { motion: "static" }));
  host.toggleMedia("forced-colors", false);
  host.frame(80);
  assert.equal(ready(host), true);
  assertDots(host.canvas.context.points, painted(expectedFrame("generating", "sm", null)));
  assert.equal(host.raf.size, 0);
  host.toggleMedia("prefers-reduced-motion", true);
  host.render(chip("completed"));
  host.frame(100);
  host.toggleMedia("prefers-reduced-motion", false);
  host.frame(120);
  assertDots(host.canvas.context.points, painted(expectedFrame("completed", "sm", null)));
  assert.equal(host.raf.size, 0);
}));

test("Static canvases react to scoped tokens, including paperForcedLight inside dark, and coalesce invalidations", () => inHost(host => {
  host.render(chip("awaiting_human"));
  paint(host);
  const ctx = host.canvas.context;
  assert.deepEqual(parseColor(ctx.fillStyle), [17 / 255, 17 / 255, 17 / 255, 1]);
  host.document.documentElement.setAttribute("data-ole-context", "dark");
  host.mutate();
  host.mutate();
  host.frame(20);
  assert.equal(ctx.draws, 2);
  assert.deepEqual(parseColor(ctx.fillStyle), [237 / 255, 237 / 255, 237 / 255, 1]);
  host.mount.setAttribute("data-ole-context", "paperForcedLight");
  host.mutate(host.mount);
  host.frame(40);
  assert.deepEqual(parseColor(ctx.fillStyle), [17 / 255, 17 / 255, 17 / 255, 1]);
  host.visible(false);
  host.mount.removeAttribute("data-ole-context");
  host.mutate(host.mount);
  assert.equal(host.raf.size, 0);
  host.frame(60);
  assert.equal(ctx.draws, 3);
  paint(host);
  assert.deepEqual(parseColor(ctx.fillStyle), [237 / 255, 237 / 255, 237 / 255, 1]);
  assert.equal(host.raf.size, 0);
}));

test("DPR1 markup upgrades only after confirmed visibility, clamps and rounds DPR, and resizes absolutely", () => inHost(host => {
  host.view.devicePixelRatio = 2;
  host.render(chip("thinking", { size: "md", motion: "static" }));
  const canvas = host.canvas;
  assert.equal(canvas.width, 20);
  assert.equal(canvas.height, 20);
  host.frame(20);
  assert.equal(ready(host), false);
  assert.equal(canvas.context.draws, 0);
  paint(host, 40);
  assert.equal(ready(host), true);
  assert.deepEqual(canvas.bitmapWrites, [40, 40]);
  assert.deepEqual(canvas.context.transforms.at(-1), [2, 0, 0, 2, 0, 0]);
  for (const [index, dpr] of [1, 1.25, 1.5, 2, 3, 4, 4.1, 0, -2, Infinity, NaN].entries()) {
    const before = canvas.bitmapWrites.length;
    const expectedDpr = Number.isFinite(dpr) && dpr > 0 ? Math.max(1, Math.min(dpr, 3)) : 1;
    const size = 20 * expectedDpr;
    const old = canvas.width;
    host.setDpr(dpr);
    host.frame(60 + 20 * index);
    assert.equal(canvas.width, size);
    assert.equal(canvas.height, size);
    assert.equal(canvas.bitmapWrites.length - before, size === old ? 0 : 2);
    assert.deepEqual(canvas.context.transforms.at(-1), [expectedDpr, 0, 0, expectedDpr, 0, 0]);
  }
  host.setDpr(1.13);
  host.frame(300);
  assert.equal(canvas.width, 23);
  assert.deepEqual(canvas.context.transforms.at(-1), [23 / 20, 0, 0, 23 / 20, 0, 0]);
  host.render(chip("thinking", { size: "sm", motion: "static" }));
  assert.equal(canvas.width, 23, "React does not write the new nominal size to the bitmap");
  host.frame(320);
  assert.equal(canvas.width, 18);
  assert.deepEqual(canvas.context.transforms.at(-1), [18 / 16, 0, 0, 18 / 16, 0, 0]);
}));

test("Missing IO paints only reliably visible static frames", () => inHost(host => {
  host.render(chip());
  host.frame(20);
  assert.equal(ready(host), false);
  assert.equal(host.canvas.context.draws, 0);
  assert.equal(host.raf.size, 0);
  host.viewportVisible = true;
  const hitTest = host.document.elementFromPoint;
  host.document.elementFromPoint = () => null;
  host.view.dispatchEvent(new Event("scroll"));
  host.frame(40);
  assert.equal(ready(host), false, "A sized box alone does not establish visible intersection");
  host.document.elementFromPoint = hitTest;
  host.view.dispatchEvent(new Event("scroll"));
  host.frame(60);
  assert.equal(ready(host), true);
  assertDots(host.canvas.context.points, painted(expectedFrame("thinking", "sm", null)));
  assert.equal(host.raf.size, 0);
}, false));

test("Context failures hide only their own canvas, and restored context draws the latest target", () => inHost(host => {
  host.contextUnavailable = true;
  host.render(chip());
  paint(host);
  assert.equal(ready(host), false);
  assert.equal(host.raf.size, 0);
  host.contextUnavailable = false;
  host.canvas.dispatchEvent(new Event("contextrestored"));
  host.frame(20);
  assert.equal(ready(host), true);
  host.render([chip("thinking", { key: "one" }), chip("generating", { key: "two" })]);
  paint(host, 40);
  const [first, peer] = host.chips.map(item => item.children[0]);
  first.context.fail = true;
  const count = peer.context.draws;
  host.frame(60);
  assert.equal(ready(host), false);
  assert.equal(peer.context.draws, count + 1);
  assert.equal(host.raf.size, 1);
  first.context.fail = false;
  first.context.lost = true;
  const lost = new Event("contextlost", { cancelable: true });
  first.dispatchEvent(lost);
  assert.equal(lost.defaultPrevented, false);
  const faultCount = first.context.draws;
  host.render([chip("completed", { key: "one" }), chip("generating", { key: "two" })]);
  host.frame(80);
  assert.equal(first.context.draws, faultCount);
  assert.equal(ready(host), false);
  first.dispatchEvent(new Event("contextrestored"));
  host.frame(100);
  assert.equal(ready(host), false, "A restore event must not reveal a still-lost context");
  assert.equal(first.context.draws, faultCount);
  first.context.lost = false;
  first.dispatchEvent(new Event("contextrestored"));
  host.frame(120);
  assert.equal(ready(host), true);
  assertDots(first.context.points, painted(expectedFrame("completed", "sm", null)));
  assert.equal(peer.context.draws, count + 4);
}));

test("StrictMode cleans observer targets, clocks and listeners through 5 warmups and 100 cycles", () => inHost(host => {
  const baseline = host.baseline();
  const mountAndUnmount = (index: number) => {
    const initialObservers = host.intersections.length;
    const documentStarts = host.document.starts;
    const documentStops = host.document.stops;
    const viewStarts = host.view.starts;
    const viewStops = host.view.stops;
    const mediaStarts = host.mediaAdds();
    const mediaStops = host.mediaRemoves();
    host.render(chip(), true);
    assert.equal(host.intersections.length - initialObservers, 2, "StrictMode performed effect setup twice");
    const canvas = host.canvas;
    paint(host, index * 20);
    assert.equal(ready(host), true);
    assert.equal(host.raf.size, 1);
    const stale = [...host.raf.values()][0];
    host.render(null, true);
    assert.deepEqual(host.baseline(), baseline);
    assert.equal(host.document.starts - documentStarts, host.document.stops - documentStops);
    assert.equal(host.view.starts - viewStarts, host.view.stops - viewStops);
    assert.equal(host.mediaAdds() - mediaStarts, host.mediaRemoves() - mediaStops);
    assert.equal(canvas.listenerCount, 0);
    assert.ok(host.intersections.slice(initialObservers).every(item => item.disconnects === 1));
    const paints = canvas.context.draws;
    stale(index * 20 + 1);
    assert.equal(canvas.context.draws, paints, "Stale callback cannot paint detached canvas");
    assert.equal(host.raf.size, 0);
  };
  for (let i = 0; i < 5; i++) mountAndUnmount(i);
  for (let i = 5; i < 105; i++) mountAndUnmount(i);
}));
