import assert from "node:assert/strict";
import { test } from "node:test";
import { createElement as h } from "react";
import { renderToStaticMarkup as render } from "react-dom/server";
import {
  MetricStrip, StatusMatrix, TimelineLanes, type MatrixStatus, type StatusMatrixItem,
  type LaneEvent, type TimelineLanesProps,
} from "@ole/ui/charts";

const statuses: MatrixStatus[] = [
  { id: "error", label: "异常", symbol: "!", tone: "danger" },
  { id: "done", label: "已核定", symbol: "✓", tone: "neutral" },
];
const items: StatusMatrixItem[] = [
  { id: "a", label: "第一份", code: "01", status: "done", disabled: true },
  { id: "b", label: "第二份", code: "02", status: "error" },
  { id: "c", label: "第三份", code: "03", status: "done" },
];
const matrix = { statuses, items, ariaLabel: "复核状态" };
const onSelect = () => assert.fail("Rendering never changes the selection");

test("matrix keeps host order and independently reports each status total without mutating selection", () => {
  const html = render(h(StatusMatrix, { ...matrix, selectedId: "b", onSelect }));
  const buttons = html.match(/<button\b[^>]*>/g) ?? [];
  assert.equal(buttons.length, 3);
  assert.match(buttons[0]!, /disabled=""/);
  assert.match(buttons[1]!, /aria-label="02 · 第二份 · 异常"/);
  assert.match(buttons[1]!, /aria-pressed="true"/);
  assert.equal((html.match(/tabindex="0"/ig) ?? []).length, 1);
  assert.match(html.replace(/<[^>]+>/g, ""), /!异常1✓已核定2/);
  assert.doesNotMatch(render(h(StatusMatrix, { ...matrix, selectedId: "stale" })), /<button|aria-pressed=/);
});

test("matrix does not silently drop unmatched cells or duplicate identifiers", () => {
  for (const invalid of [
    { items: [...items, items[0]!] },
    { items: [{ ...items[0]!, status: "other" }] },
    { statuses: [...statuses, statuses[0]!] },
  ]) {
    const html = render(h(StatusMatrix, { ...matrix, ...invalid }));
    assert.match(html, /请核对对象和状态标识/);
    assert.doesNotMatch(html, /data-status-id/);
  }
  assert.match(render(h(StatusMatrix, { ...matrix, items: [] })), /暂无数据/);
});

const events: LaneEvent[] = [
  { id: "later", label: "重试", start: 15, end: 20, tone: "success" },
  { id: "start", label: "发起", start: 10 },
  { id: "failed", label: "超时", start: 10, end: 14, tone: "danger" },
];
const trace = (data: LaneEvent[], options?: Partial<TimelineLanesProps>) =>
  render(h(TimelineLanes, { ariaLabel: "时序", lanes: [{ id: "a", label: "答复", events: data }],
    formatTime: (n: number) => n + "秒", bounds: [10, 20], ...options }));

test("timed spans and point events share one coordinate origin and stacked targets never conceal a coincident mark", () => {
  const html = trace(events, { selectedId: "failed", onSelect });
  const buttons = html.match(/<button\b[^>]*>/g) ?? [];
  assert.equal(buttons.length, 3);
  assert.match(buttons[0]!, /aria-label="答复 · 发起 · 10秒"/);
  assert.match(buttons[1]!, /aria-pressed="true"/);
  assert.match(buttons[1]!, /aria-label="答复 · 超时 · 10秒 – 14秒"/);
  assert.notEqual(buttons[0]!.match(/top:\d+px/)?.[0], buttons[1]!.match(/top:\d+px/)?.[0]);
  assert.match(buttons[2]!, /left:50%;width:50%/);
  assert.equal(events[0]!.id, "later");
  assert.doesNotMatch(trace(events), /<button/);
});

test("zero-length event remains an instant and missing or reversed timing never creates a bar", () => {
  const html = trace([
    { id: "a", label: "提交", start: 14, end: 14 },
    { id: "b", label: "缺失", start: null },
    { id: "c", label: "无效", start: NaN },
    { id: "d", label: "倒置", start: 13, end: 12 },
    { id: "e", label: "越界", start: 20, end: 21 },
  ], { onSelect });
  assert.equal((html.match(/data-event-id=/g) ?? []).length, 1);
  assert.match(html, /提交 · 14秒"/);
  assert.match(html, /缺失 · 时间未记录/);
  assert.equal((html.match(/时间不在有效范围内/g) ?? []).length, 3);
  assert.doesNotMatch(html, /NaN|Infinity/);
});

test("invalid, empty and ambiguous timeline input produces an explicit fallback", () => {
  assert.match(trace([]), /暂无事件/);
  for (const bounds of [[0, 0], [10, 1], [0, Infinity]] as const) {
    assert.match(trace(events, { bounds }), /请核对时间范围/);
  }
  assert.match(trace([...events, ...events]), /请核对时间范围/);
});

test("metric strip retains observed zero and skips unavailable values and their units", () => {
  const html = render(h(MetricStrip, { ariaLabel: "指标", metrics: [
    { id: "zero", label: "重试", value: 0, unit: "次" },
    { id: "empty", label: "用量", value: null, unit: "Token" },
    { id: "invalid", label: "时长", value: Infinity, unit: "秒" },
    { id: "fixed", label: "占比", value: "2.00", unit: "%" },
  ] }));
  assert.equal((html.match(/aria-label="未记录"/g) ?? []).length, 2);
  assert.match(html.replace(/<[^>]+>/g, ""), /重试0次用量—时长—占比2.00%/);
  assert.doesNotMatch(html, /Infinity|Token/);
});

test("loading metrics preserve descriptors and hide stale readings behind a single status", () => {
  const metrics = [
    { id: "review", label: "待核对", value: 731, unit: "份", detail: "不应提前显示" },
    { id: "count", label: "合计", value: null, unit: "人" },
  ];
  const html = render(h(MetricStrip, { ariaLabel: "本次测验", metrics, loading: true }));
  assert.equal((html.match(/role="status"/g) ?? []).length, 1);
  assert.match(html, /aria-busy="true"/);
  assert.match(html, /待核对/);
  assert.match(html, /合计/);
  assert.doesNotMatch(html, /731|份|不应提前显示|未记录|暂无数据/);
  const shapes = html.match(/<div[^>]+data-slot="skeleton"[^>]*>/g) ?? [];
  assert.equal(shapes.length, 3);
  for (const shape of shapes) {
    assert.match(shape, /aria-hidden="true"/);
    assert.match(shape, /data-motion="shimmer"/);
  }
  const ready = render(h(MetricStrip, { ariaLabel: "本次测验", metrics }));
  assert.match(ready, /aria-busy="false"/);
  assert.match(ready, /data-slot="numeric-unit"[^>]*>份/);
  assert.match(ready, /未记录/);
  assert.doesNotMatch(ready, /role="status"|data-slot="skeleton"/);
  const pending = render(h(MetricStrip, { ariaLabel: "本次测验", metrics: [], loading: true }));
  assert.match(pending, /正在加载/);
  assert.doesNotMatch(pending, /暂无数据/);
});
