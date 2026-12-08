import assert from "node:assert/strict";
import { test } from "node:test";
import { createElement as h } from "react";
import { renderToStaticMarkup as render, renderToString } from "react-dom/server";
import {
  CodeId, GradingProcessStepsTable, GradingQueueList, NumericText, RubricPointItem, RubricScoreSummary,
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

test("manual rubric scores omit missing suggestions and keep numeric and string zero suggestions", () => {
  for (const suggestedScore of [undefined, null, 0, "0"]) {
    const summary = render(h(RubricScoreSummary, {
      title: "Manual rubric", totalScore: 0, maxScore: 10, suggestedScore, defaultValue: ["p1"],
      suggestedLabel: "Suggested total", suggestionBadge: { label: "AI" },
      children: h(RubricPointItem, {
        value: "p1", label: "Manual point", score: 0, maxScore: 2, suggestedScore,
        suggestedLabel: "Suggested point", basis: "Show the result",
        scoreEditor: h("input", { "aria-label": "Edit manual score" }),
      }),
    }));
    assert.match(summary, /Show the result/);
    assert.match(summary, /aria-label="Edit manual score"/);
    if (suggestedScore == null) {
      assert.doesNotMatch(summary, /Suggested total|Suggested point|data-slot="badge"/);
      assert.equal(summary.match(/<dt/g)?.length, 1);
    } else {
      assert.match(summary, /Suggested total/);
      assert.match(summary, /Suggested point <span[^>]*data-slashed-zero="true"[^>]*><span>0 \/ 2 分<\/span>/);
      assert.equal(summary.match(/<dt/g)?.length, 2);
    }
  }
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

test("RubricScoreSummary and RubricPointItem render slashed scores, a badge and an open basis with an editor", () => {
  const point = h(RubricPointItem, {
    value: "p1", label: "Explanation", score: 0, suggestedScore: 2, maxScore: 10,
    basis: h("em", null, "Cite the result"), scoreEditor: h("input", { "aria-label": "Edit score" }),
  });
  const markup = render(h(RubricScoreSummary, {
    title: "Rubric", suggestedScore: 2, totalScore: 0, maxScore: 10, defaultValue: ["p1"],
    suggestionBadge: { label: "Suggested", variant: "info" },
    changes: [{ id: "p1", label: "Explanation", before: 2, after: 0 }],
    children: point,
  }));
  assert.match(markup, /<h2[^>]*>Rubric<\/h2>/);
  assert.match(markup, /data-slot="badge"[^>]*>Suggested/);
  assert.match(markup, /aria-live="polite" aria-atomic="true"/);
  for (const value of ["0", "/ 10 分", "0 / 10 分", "2 / 10 分", "2 → 0 分"]) {
    assert.ok(new RegExp(`data-slashed-zero="true"[^>]*><span>${value}</span>`).test(markup), value);
  }
  assert.match(markup, /aria-expanded="true"/);
  assert.match(markup, /<em>Cite the result<\/em>/);
  assert.match(markup, /aria-label="Edit score"/);
});

test("GradingProcessStepsTable renders time, stage, facts, version and an optional disclosure", () => {
  const steps = [{
    id: "1", time: { label: "09:00", dateTime: "09:00:00" }, stage: "Reviewed", version: "V01",
    facts: [{ label: "Points", kind: "number" as const, value: 0 }, { label: "Author", value: "Reviewer" }],
    detail: h("p", null, "Evidence"), detailLabel: "Show evidence",
  }];
  const markup = render(h(GradingProcessStepsTable, { label: "Activity", steps }));
  assert.match(markup, /<caption[^>]*>Activity<\/caption>/);
  assert.equal(markup.match(/scope="col"/g)?.length, 3);
  assert.match(markup, /<th scope="row"[^>]*>Reviewed/);
  assert.match(markup, /<time datetime="09:00:00"><span[^>]*data-slashed-zero="true"[^>]*><span>09:00/i);
  assert.match(markup, /<code[^>]*ole-slashed-zero[^>]*>V01<\/code>/);
  assert.match(markup, /<dt[^>]*>Points<\/dt><dd[^>]*><span[^>]*data-slashed-zero="true"[^>]*><span>0<\/span>/);
  assert.match(markup, /<dd[^>]*>Reviewer<\/dd>/);
  assert.match(markup, /aria-expanded="false"[^>]*>Show evidence/);
  assert.doesNotMatch(markup, />Evidence<\/p>/);
  assert.match(render(h(GradingProcessStepsTable, { label: "Activity", steps: [] })), /colSpan="3"[^>]*>暂无记录/i);
});

test("process steps show semantic scan counts, visible AI supplements, and a completed version", () => {
  const time = { label: "10:00" };
  const markup = render(h(GradingProcessStepsTable, { label: "Pipeline", steps: [
    { id: "scan", stage: "Scan", time, facts: [
      { label: "Exceptions", kind: "number", value: 10, tone: "danger" },
      { label: "To verify", kind: "number", value: 0, tone: "warning" },
    ] },
    { id: "ai", stage: "AI", time, supplement: h("p", null, "OCR could not read one answer."), detail: "Hidden log" },
    { id: "done", stage: "Completed", time, version: "V02" },
  ] }));
  assert.match(markup, /Exceptions<\/dt><dd[^>]*><span[^>]*data-slashed-zero="true"[^>]*--ole-feedback-danger-text[^>]*><span>10<\/span>/);
  assert.match(markup, /To verify<\/dt><dd[^>]*><span[^>]*data-slashed-zero="true"[^>]*--ole-feedback-warning-text[^>]*><span>0<\/span>/);
  assert.match(markup, /data-slot="grading-process-supplement"[^>]*><p>OCR could not read one answer\.<\/p>/);
  assert.doesNotMatch(markup, /Hidden log/);
  assert.match(markup, /Completed<\/th>.*<code[^>]*ole-slashed-zero[^>]*>V02<\/code>/);
});
