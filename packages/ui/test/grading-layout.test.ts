import assert from "node:assert/strict";
import { test } from "node:test";
import { createElement as h } from "react";
import { renderToStaticMarkup as render, renderToString } from "react-dom/server";
import {
  CodeId, GradingQueueList, NumericText,
  type GradingQueueRowItem,
} from "@ole/ui";

test("NumericText defaults to the same mono and slashed-zero contract as CodeId", () => {
  for (const tag of [NumericText, CodeId]) {
    const markup = render(h(tag, null, "0"));
    assert.match(markup, /class="[^"]*font-mono ole-slashed-zero/);
    assert.match(markup, /font-variant-numeric:tabular-nums slashed-zero/);
    assert.match(markup, /font-feature-settings:&quot;tnum&quot; 1, &quot;zero&quot; 1/);
  }
});

test("NumericText resolves all four font and slash combinations to the matching OpenType settings", () => {
  const modes = [
    { mono: true, slashedZero: true, effectiveMono: true, features: '"tnum" 1, "zero" 1' },
    { mono: false, slashedZero: true, effectiveMono: true, features: '"tnum" 1, "zero" 1' },
    { mono: true, slashedZero: false, effectiveMono: true, features: '"tnum" 1, "ss09" 1' },
    { mono: false, slashedZero: false, effectiveMono: false, features: '"tnum" 1' },
  ];
  for (const { mono, slashedZero, effectiveMono, features } of modes) {
    const markup = render(h(NumericText, { mono, slashedZero }, "0"));
    assert.ok(markup.includes(`font-${effectiveMono ? "mono" : "sans"} ole-${slashedZero ? "slashed-zero" : "tabular-nums"}`));
    assert.equal(markup.includes('data-mono="true"'), effectiveMono);
    assert.equal(markup.includes('data-slashed-zero="true"'), slashedZero);
    assert.ok(markup.includes(`font-variant-numeric:tabular-nums${slashedZero ? " slashed-zero" : ""};`));
    assert.ok(markup.includes(`font-feature-settings:${features.replaceAll('"', "&quot;")}"`));
  }
});

const rows: GradingQueueRowItem[] = Array.from({ length: 5 }, (_, index) => ({
  id: String(index),
  title: `Task ${index}`,
  metadata: "Class A",
  needsAttention: index === 0,
  status: { label: "Pending", variant: "info" },
  timestamp: { label: "09:00", dateTime: "09:00:00" },
  primaryAction: { label: "Inspect" },
}));

test("GradingQueueList renders the first three rows with structured metadata, timestamps and actions", () => {
  const markup = render(h(GradingQueueList, { title: "Queue", items: rows, headerTrailing: h("button", null, "Filter") }));
  assert.equal(markup.match(/data-grading-queue-row=/g)?.length, 3);
  assert.match(markup, /data-slot="grading-queue-status"[^>]*><span[^>]*data-slot="badge"[^>]*>Pending<\/span><time datetime="09:00:00"[^>]*><span[^>]*data-slashed-zero="true"[^>]*><span>09:00/i);
  assert.match(markup, /<li[^>]*data-grading-queue-row="0"[^>]*data-needs-attention="true"[^>]*tabindex="-1"[^>]*>/i);
  assert.equal(markup.match(/ data-needs-attention="true"/g)?.length, 1);
  assert.match(markup, />Class A/);
  assert.match(markup, /<button[^>]*aria-label="Inspect · Task 0"[^>]*>Inspect/);
  assert.match(markup, /<span aria-hidden="true"[^>]*><svg/);
  assert.match(markup, /<button>Filter<\/button>/);
  assert.match(markup, /aria-expanded="false"/);
  assert.match(markup, /展开其余.*data-slashed-zero="true"[^>]*><span>2<\/span>/);
  assert.doesNotMatch(markup, /role="tablist"/);
});

test("GradingQueueList server markup keeps block metadata and a timestamp in valid separate slots", () => {
  const markup = renderToString(h(GradingQueueList, { title: "Queue", items: [{
    ...rows[0]!,
    metadata: h("div", null, h("p", null, "Class A"), h("p", null, "Room 10")),
    primaryAction: {
      label: "Inspect", accessibleName: "Inspect the first task",
      render: (button) => h("div", { "data-test-wrapper": "" }, button),
    },
  }] }));
  assert.match(markup, /<div data-slot="grading-queue-metadata"[^>]*><div><p>Class A<\/p><p>Room 10<\/p><\/div><\/div><\/div><div data-slot="grading-queue-status"/);
  assert.match(markup, /<time datetime="09:00:00"[^>]*>/i);
  assert.match(markup, /<div data-test-wrapper=""><button[^>]*aria-label="Inspect the first task"/);
});

test("GradingQueueList uses the controlled or default expansion and supports a custom preview limit", () => {
  const options = { title: "Queue", items: rows, previewLimit: 1 };
  const defaultOpen = render(h(GradingQueueList, { ...options, defaultExpanded: true }));
  assert.match(defaultOpen, /aria-expanded="true"/);
  assert.equal(defaultOpen.match(/data-grading-queue-row=/g)?.length, 5);
  assert.match(defaultOpen, /data-grading-queue-row="0".*data-slot="collapsible-trigger".*data-slot="collapsible-panel".*data-grading-queue-row="1"/);
  const controlledShut = render(h(GradingQueueList, { ...options, defaultExpanded: true, expanded: false }));
  assert.match(controlledShut, /aria-expanded="false"/);
  assert.equal(controlledShut.match(/data-grading-queue-row=/g)?.length, 1);
});

test("GradingQueueList renders tab counts, the active tab and distinct PageStatePanel states", () => {
  const tabs = [
    { value: "all", label: "All", items: rows },
    { value: "filtered", label: "Filtered", items: [],
      emptyState: { state: "no-results" as const, title: "No matching tasks", onReset() {} } },
  ];
  const filtered = render(h(GradingQueueList, { title: "Queue", tabs, tabValue: "filtered", tabsLabel: "Filter queue" }));
  assert.match(filtered, /role="tablist"[^>]*aria-label="Filter queue"/);
  assert.match(filtered, /All <span[^>]*data-slashed-zero="true"[^>]*><span>5<\/span>/);
  assert.match(filtered, /aria-selected="true"[^>]*>Filtered <span[^>]*data-slashed-zero="true"[^>]*><span>0<\/span>/);
  assert.match(filtered, /data-state="no-results"/);
  assert.match(filtered, /No matching tasks/);
  assert.match(filtered, /重置筛选/);
  assert.doesNotMatch(filtered, /data-grading-queue-row=/);
  assert.match(render(h(GradingQueueList, { title: "Queue" })), /data-state="empty"/);
  assert.match(render(h(GradingQueueList, { title: "Queue", tabs, defaultTabValue: "all" })), /data-grading-queue-row="0"/);
});
