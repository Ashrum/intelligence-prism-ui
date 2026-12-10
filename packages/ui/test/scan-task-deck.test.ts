import assert from "node:assert/strict";
import { execFileSync } from "node:child_process";
import { readFileSync } from "node:fs";
import { test } from "node:test";
import { createElement } from "react";
import { renderToStaticMarkup } from "react-dom/server";
import {
  BatchTrack, OpticalBatchTrack, ScanTaskDeck,
  type OpticalBatchTrackProps, type ScanBatchSnapshot, type ScanTaskDeckProps,
} from "@ole/ui";
import { observeOleContext } from "../dist/layout/observe-ole-context.js";
import { proportionSlots, sliceBatch } from "../dist/layout/scan-batch-optical-track.js";

const snapshot: ScanBatchSnapshot = {
  batch: 1, state: "flowing", scanMode: "running",
  gradingStarted: true, flowPaused: false, pages: 15,
  stages: {
    receipt: { total: 12, complete: 7, active: 2, queued: 2, issues: 1, blocked: 0, waiting: 0 },
    parse: { total: 12, complete: 4, active: 1, queued: 1, issues: 1, blocked: 1, waiting: 4 },
    grading: { total: 12, complete: 2, active: 1, queued: 1, issues: 0, blocked: 2, waiting: 6 },
  },
};

function renderDeck(props: Partial<ScanTaskDeckProps> = {}) {
  return renderToStaticMarkup(createElement(ScanTaskDeck, { snapshot, ...props }));
}

function progressBars(markup: string) {
  return markup.match(/<div[^>]*role="progressbar"[^>]*>/g) ?? [];
}

test("ScanTaskDeck renders three optical tracks, the percentage axis, and accessible progress", () => {
  const markup = renderDeck({ receiptEstimateSeconds: 1.2 });
  const heading = markup.match(/<h2 id="([^"]+)">任务监控<\/h2>/)?.[1];
  assert.ok(heading);
  assert.ok(markup.includes(`aria-labelledby="${heading}"`));
  assert.match(markup, /data-monitor-state="flowing"/);
  const scale = markup.split('class="scan-task-deck-scale">')[1]!.split('</div>')[0]!;
  assert.deepEqual(Array.from(scale.matchAll(/data-slashed-zero="true"[^>]*><span>(\d+)%<\/span>/g), match => match[1]),
    ["0", "25", "50", "75", "100"]);
  assert.deepEqual(Array.from(markup.matchAll(/data-monitor-stage="([^"]+)"/g), match => match[1]), ["receipt", "parse", "grading"]);
  assert.deepEqual(Array.from(
    markup.matchAll(/class="scan-task-deck-track" data-monitor-flow="([^"]+)"[^>]*><canvas aria-hidden="true">/g),
    match => match[1],
  ), ["receipt", "parse", "grading"]);

  const bars = progressBars(markup);
  assert.equal(bars.length, 3);
  for (const bar of bars) assert.match(bar, /class="[^"]*\bsr-only\b/);
  assert.match(bars[0]!, /aria-label="答卷扫描进度"/);
  assert.match(bars[0]!, /aria-valuenow="8"/);
  assert.match(bars[0]!, /aria-valuemax="12"/);
  assert.match(bars[1]!, /aria-valuemax="12"/);
  assert.match(bars[2]!, /aria-valuemax="12"/);
  assert.match(markup.replace(/<[^>]+>/g, ""), /预计约 2 秒/);
});

test("ScanTaskDeck applies slashed zero to the built-in detail and upstream digits", () => {
  const markup = renderDeck({ receiptEstimateSeconds: 9.2, snapshot: {
    ...snapshot, batch: 10, pages: 10,
    stages: {
      ...snapshot.stages,
      receipt: { ...snapshot.stages.receipt, total: 10, complete: 0, issues: 0 },
      parse: { ...snapshot.stages.parse, total: 20, blocked: 10 },
    },
  } });
  const digits = '<span data-slot="numeric-text" data-mono="true" data-slashed-zero="true"[^>]*><span>';
  for (const [before, value, after] of [
    ["已收 ", "0/10", " 份"],
    ["第 ", "10", " 批"],
    ["", "10", " 页"],
    ["预计约 ", "10", " 秒"],
    ["", "10", " 份待补页"],
  ]) {
    assert.match(markup, new RegExp(`${before}${digits}${value}</span></span>${after}`));
  }
  assert.match(progressBars(markup)[0]!, /aria-valuetext="已收 0\/10 份"/);
});

test("optical slot allocation returns idle cells for invalid totals and bounds extreme counts", () => {
  // Isolate malformed inputs so an unbounded synchronous loop fails by timeout.
  const module = new URL("../dist/layout/scan-batch-optical-track.js", import.meta.url);
  execFileSync(process.execPath, ["--input-type=module", "-e", `
    import assert from "node:assert/strict";
    import { proportionSlots } from ${JSON.stringify(module.href)};
    const counts = { complete: 0, active: 1, queued: 0, issues: 0, blocked: 0, waiting: 0 };
    for (const total of [0, -5, NaN, Infinity]) {
      assert.deepEqual(proportionSlots({ ...counts, total }, 6), Array(6).fill("idle"));
    }
    for (const size of [0, -1, NaN, Infinity]) {
      assert.deepEqual(proportionSlots({ ...counts, total: 1 }, size), []);
    }
    const extreme = { ...counts, total: Number.MIN_VALUE, complete: Number.MAX_VALUE,
      active: Number.MAX_VALUE, queued: Infinity, issues: NaN, blocked: -1 };
    assert.deepEqual(proportionSlots(extreme, 6), ["complete", "complete", "complete", "active", "active", "active"]);
    assert.equal(proportionSlots(extreme, Number.MAX_VALUE).length, 12);
  `], { timeout: 3000 });
});

test("optical slot allocation preserves ordinary proportions and nonempty buckets", () => {
  assert.deepEqual(proportionSlots(snapshot.stages.receipt, 12), [
    "complete", "complete", "complete", "complete", "complete", "complete", "complete",
    "active", "active", "queued", "queued", "issues",
  ]);
  assert.deepEqual(proportionSlots(snapshot.stages.receipt, 6), [
    "complete", "complete", "complete", "active", "queued", "issues",
  ]);
});

test("accessible progress reports a waiting state when there are no eligible papers", () => {
  const markup = renderDeck({ snapshot: {
    ...snapshot,
    stages: {
      ...snapshot.stages,
      parse: { ...snapshot.stages.parse, complete: 0, active: 0, queued: 0, issues: 0, blocked: 0, waiting: 12 },
      grading: { ...snapshot.stages.grading, complete: 0, active: 0, queued: 0, blocked: 1, waiting: 12 },
    },
  } });
  const [, parse, grading] = progressBars(markup);
  for (const [bar, text] of [[parse!, "已解析 0/12 份"], [grading!, "已批 0/12 份"]]) {
    assert.doesNotMatch(bar!, /data-indeterminate/);
    assert.match(bar!, /aria-valuenow="0"/);
    assert.match(bar!, /aria-valuemax="12"/);
    assert.ok(bar!.includes(`aria-valuetext="${text}"`));
  }
  assert.match(markup, /等待完整答卷/);
  assert.match(markup, /等待可批答卷/);
  assert.doesNotMatch(markup, /0\/0 份/);
});

test("accessible progress and its visible readout use the same finite, clamped range", () => {
  const markup = renderDeck({ snapshot: {
    ...snapshot,
    stages: {
      receipt: { ...snapshot.stages.receipt, complete: 13 },
      parse: { ...snapshot.stages.parse, complete: -3, issues: 0 },
      grading: { ...snapshot.stages.grading, complete: NaN },
    },
  } });
  const [receipt, parse, grading] = progressBars(markup);
  assert.match(receipt!, /aria-valuenow="12"/);
  assert.match(receipt!, /aria-valuemax="12"/);
  assert.match(receipt!, /aria-valuetext="已收 12\/12 份"/);
  assert.match(markup, /<strong>已收 <span data-slot="numeric-text"[^>]*data-slashed-zero="true"[^>]*><span>12\/12<\/span><\/span> 份<\/strong>/);
  assert.match(parse!, /aria-valuenow="0"/);
  assert.match(parse!, /aria-valuemax="12"/);
  assert.match(parse!, /aria-valuetext="已解析 0\/12 份"/);
  assert.match(grading!, /aria-valuenow="0"/);
  assert.match(grading!, /aria-valuemax="12"/);
  assert.match(grading!, /aria-valuetext="已批 0\/12 份"/);

  const badTotal = renderDeck({ snapshot: {
    ...snapshot, stages: { ...snapshot.stages, receipt: { ...snapshot.stages.receipt, total: Infinity } },
  } });
  assert.match(progressBars(badTotal)[0]!, /aria-valuetext="等待接收"/);
  assert.doesNotMatch(progressBars(badTotal)[0]!, /aria-valuenow=|aria-valuemax=/);
});

test("the public snapshot declaration requires no Gallery replay round", () => {
  const declarations = readFileSync(new URL("../dist/layout/scan-task-deck.d.ts", import.meta.url), "utf8");
  const snapshotDeclaration = declarations.match(/export type ScanBatchSnapshot = \{[^}]+\}/)?.[0];
  assert.ok(snapshotDeclaration);
  assert.doesNotMatch(snapshotDeclaration, /\bround\b/);
  assert.match(renderDeck(), /data-monitor-state="flowing"/);
});

test("context observation handles theme attributes added to the element and plain ancestors", t => {
  const root = { parentElement: null };
  const parent = { parentElement: root };
  const wrapper = { parentElement: parent };
  const element = { parentElement: wrapper, ownerDocument: { documentElement: root } };
  const subscriptions = new Map<object, MutationObserverInit>();
  let onChange: (() => void) | undefined;
  class Observer {
    constructor(callback: () => void) {
      onChange = callback;
    }
    observe(target: object, options: MutationObserverInit) {
      subscriptions.set(target, options);
    }
    disconnect() {
      subscriptions.clear();
    }
  }
  const previous = Object.getOwnPropertyDescriptor(globalThis, "MutationObserver");
  Object.defineProperty(globalThis, "MutationObserver", { configurable: true, value: Observer });
  t.after(() => {
    if (previous) Object.defineProperty(globalThis, "MutationObserver", previous);
    else Reflect.deleteProperty(globalThis, "MutationObserver");
  });

  const repaint = t.mock.fn();
  const disconnect = observeOleContext(element as unknown as Element, repaint);
  for (const target of [element, wrapper, parent, root]) {
    assert.deepEqual(subscriptions.get(target), {
      attributes: true, attributeFilter: ["data-ole-context", "data-prism-theme"],
    });
  }

  function addAttribute(target: object, name: string, value: string) {
    Object.assign(target, { [name]: value });
    if (subscriptions.get(target)?.attributeFilter?.includes(name)) onChange?.();
  }
  addAttribute(element, "data-ole-context", "dark");
  addAttribute(wrapper, "data-prism-theme", "light");
  addAttribute(parent, "aria-label", "Host");
  assert.equal(repaint.mock.callCount(), 2);
  disconnect();
  addAttribute(root, "data-ole-context", "dark");
  assert.equal(repaint.mock.callCount(), 2);
});

test("the package has no hardcoded Gallery badge, sample title or class", () => {
  const demoCopy = /画廊模拟|平面直角坐标系随堂练习|八年级（2）班/;
  assert.doesNotMatch(renderDeck(), demoCopy);
  for (const filename of ["scan-task-deck.tsx", "scan-batch-optical-track.tsx", "observe-ole-context.ts"]) {
    const source = readFileSync(new URL(`../src/layout/${filename}`, import.meta.url), "utf8");
    assert.doesNotMatch(source, demoCopy);
    assert.doesNotMatch(source, /(?:from|import)\s+["'][^"']+\.css["']/);
  }
});

test("slots and stage overrides render independently of measured progress", () => {
  const markup = renderDeck({
    title: createElement("span", null, "Intake monitor"),
    badge: createElement("span", { id: "host-badge" }, "Test batch"),
    subtitle: createElement("p", null, "Biology"),
    scanAction: createElement("button", null, "Pause intake"),
    stageActions: { parse: createElement("button", null, "Inspect parsing") },
    stageOverrides: {
      parse: {
        count: createElement("em", null, "5 papers"),
        detail: createElement("b", null, "Details"),
        upstream: "Waiting on intake",
        statusLabel: "Needs review",
        statusVariant: "warning",
        progressLabel: "Parse progress",
        progressValueText: "Five of seven papers",
      },
      grading: { detail: null, upstream: null },
    },
    id: "intake-monitor",
    className: "custom-monitor",
    "aria-label": "Intake",
    "data-ole-context": "dark",
  });

  const section = markup.match(/^<section[^>]*>/)?.[0] ?? "";
  assert.match(section, /id="intake-monitor"/);
  assert.match(section, /class="scan-task-deck custom-monitor"/);
  assert.match(section, /data-ole-context="dark"/);
  assert.match(section, /aria-label="Intake"/);
  assert.doesNotMatch(section, /aria-labelledby/);
  assert.match(markup, /<h2[^>]*><span>Intake monitor<\/span><\/h2><span id="host-badge">Test batch<\/span>/);
  assert.match(markup, /<div class="scan-task-deck-subtitle"><p>Biology<\/p><\/div>.*<button>Pause intake<\/button>/);

  const parse = markup.split('data-monitor-stage="parse"')[1]!.split('data-monitor-stage="grading"')[0]!;
  assert.match(parse, /data-stage-status="warning"[^>]*><i aria-hidden="true"><\/i>Needs review/);
  assert.match(parse, /<strong><em>5 papers<\/em><\/strong><span><b>Details<\/b><\/span>/);
  assert.match(parse, /Waiting on intake/);
  assert.match(parse, /aria-label="Parse progress"/);
  assert.match(parse, /aria-valuetext="Five of seven papers"/);
  assert.match(parse, /aria-valuenow="5"/);
  assert.match(parse, /aria-valuemax="12"/);
  assert.match(parse, /class="scan-task-deck-actions"><button>Inspect parsing<\/button>/);
  assert.match(markup, /已收 8\/12 份/);
  const grading = markup.split('data-monitor-stage="grading"')[1]!;
  assert.match(grading, /class="scan-task-deck-readout"><strong>已批 <span data-slot="numeric-text"[^>]*><span>2\/12<\/span><\/span> 份<\/strong><\/div>/);
});

test("empty stage overrides omit their wrappers while numeric zero is rendered", () => {
  const markup = renderDeck({ stageOverrides: {
    parse: { detail: "", upstream: "" },
    grading: { detail: 0, upstream: 0 },
  } });
  assert.match(markup, /class="scan-task-deck-readout"><strong>已解析 <span data-slot="numeric-text"[^>]*><span>5\/12<\/span><\/span> 份<\/strong><\/div>/);
  assert.match(markup, /class="scan-task-deck-readout"><strong>已批 <span data-slot="numeric-text"[^>]*><span>2\/12<\/span><\/span> 份<\/strong><span>0<\/span><span class="scan-task-deck-upstream">0<\/span><\/div>/);
});

test("BatchTrack aliases OpticalBatchTrack and forwards its optical state attributes", () => {
  assert.equal(BatchTrack, OpticalBatchTrack);
  const props: OpticalBatchTrackProps = {
    phase: "receipt", counts: snapshot.stages.receipt, motion: "paused", compact: true, surface: "light",
  };
  const markup = renderToStaticMarkup(createElement(OpticalBatchTrack, props));
  assert.match(markup, /data-monitor-flow="receipt" data-flow-motion="paused" data-flow-complete="false" data-flow-compact="true" data-ole-context="light"/);
  assert.match(markup, /aria-hidden="true"><canvas aria-hidden="true"><\/canvas>/);
});

test("the package exports the semantic monitor stylesheet and the workbench theme imports it once", () => {
  const css = readFileSync(new URL(import.meta.resolve("@ole/ui/styles/scan-task-deck.css")), "utf8");
  const theme = readFileSync(new URL(import.meta.resolve("@ole/ui/styles/theme-workbench.css")), "utf8");
  assert.equal(Array.from(theme.matchAll(/@import "\.\/scan-task-deck\.css";/g)).length, 1);
  assert.match(css, /\.scan-task-deck\s*\{/);
  assert.match(css, /\.scan-task-deck-track > canvas\s*\{/);
  assert.match(css, /var\(--ole-surface-layer-1\)/);
  assert.doesNotMatch(css, /#[\da-f]{3,8}\b|\brgba?\(/i);
});

test("the subtitle uses the monitor metadata styling and narrow rules leave paper frames alone", () => {
  const css = readFileSync(new URL(import.meta.resolve("@ole/ui/styles/scan-task-deck.css")), "utf8");
  assert.match(css, /\.scan-task-deck-subtitle\s*\{\s*margin: 0;/);
  assert.match(css, /\.scan-task-deck-subtitle\s*\{\s*margin-block-start: var\(--ole-spacing-2\);/);
  assert.match(css, /\.scan-task-deck-subtitle,[^{]*\{[^}]*color: var\(--ole-text-muted\);[^}]*font-size: var\(--ole-typography-scale-metadata-font-size\);[^}]*line-height: var\(--ole-typography-scale-metadata-line-height\);/);
  assert.doesNotMatch(css, /\.scan-task-deck-header p|\.scan-task-deck-register|\.prism-paper-frame/);
});

test("NaN issue counts do not erase valid completed work in receipt or parse readouts", () => {
  const malformed: ScanBatchSnapshot = {
    ...snapshot,
    stages: {
      receipt: { total: 12, complete: 12, active: 0, queued: 0, issues: Number.NaN, blocked: 0, waiting: 0 },
      parse: { total: 12, complete: 8, active: 0, queued: 4, issues: Number.NaN, blocked: 0, waiting: 0 },
      grading: { total: 12, complete: 4, active: 0, queued: 4, issues: 0, blocked: Number.NaN, waiting: 4 },
    },
  };
  const markup = renderDeck({ snapshot: malformed });
  assert.match(markup, /已收 12\/12 份/);
  assert.match(markup, /已解析 8\/12 份/);
  assert.match(markup, /已批 4\/12 份/);
  const bars = markup.match(/<div[^>]*role="progressbar"[^>]*>/g) ?? [];
  assert.match(bars[0]!, /aria-valuenow="12"/);
  assert.match(bars[1]!, /aria-valuenow="8"/);
});

test("proportionSlots keeps unaccounted capacity idle instead of inflating partial buckets to 100%", async () => {
  const { proportionSlots } = await import("../dist/layout/scan-batch-optical-track.js");
  const slots = proportionSlots(
    { total: 12, complete: 1, active: 0, queued: Number.NaN, issues: 0, blocked: 0, waiting: 0 },
    12,
  );
  assert.equal(slots.length, 12);
  assert.equal(slots.filter((s: string) => s === "complete").length, 1);
  assert.equal(slots.filter((s: string) => s === "idle").length, 11);
});

test("source-order slices preserve true counts, contiguous equal ranges and visible rare exceptions", () => {
  for (const total of [1, 7, 12, 13, 37, 48, 144, 145, 320, 321, 2048]) {
    const paperStates: ("complete" | "issues")[] = Array(total).fill("complete");
    for (const ix of new Set([0, Math.floor(total * .74), total - 1])) paperStates[ix] = "issues";
    const issues = paperStates.filter(s => s === "issues").length;
    const buckets = sliceBatch({ ...snapshot.stages.receipt, total, complete: total - issues, active: 0, queued: 0, issues, paperStates });
    assert.equal(buckets.length, Math.min(12, total));
    assert.equal(buckets.at(-1)?.end, total);
    assert.equal(buckets.reduce((sum, b) => sum + b.counts.issues, 0), issues);
    for (const [index, b] of buckets.entries()) {
      assert.equal(b.start, (buckets[index - 1]?.end ?? 0) + 1);
      assert.ok(b.counts.total === Math.floor(total / buckets.length) || b.counts.total === Math.ceil(total / buckets.length));
      assert.equal(b.counts.issues, paperStates.slice(b.start - 1, b.end).filter(s => s === "issues").length);
      assert.equal(b.dots.length, 12);
      assert.ok(b.counts.issues ? b.dots.filter(s => s === "issues").length >= 2 : !b.dots.includes("issues"));
    }
  }
});

test("one exception in the final paper of a 320-paper batch lights two dots without inflating the readout", () => {
  const stage = { total: 320, complete: 319, active: 0, queued: 0, issues: 1, blocked: 0, waiting: 0 };
  const buckets = sliceBatch(stage);
  assert.deepEqual(buckets.filter(b => b.counts.issues).map(b => [b.start, b.end, b.counts.complete, b.counts.issues]), [[294, 320, 26, 1]]);
  assert.equal(buckets[11]!.dots.filter(dot => dot === "issues").length, 2);
});
