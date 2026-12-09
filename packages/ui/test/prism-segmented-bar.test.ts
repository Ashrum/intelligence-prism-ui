import assert from "node:assert/strict";
import { test } from "node:test";
import { createElement } from "react";
import { renderToStaticMarkup } from "react-dom/server";
import { PrismSegmentedBar } from "@ole/ui/charts";

const segments = [{ id: "done", label: "已完成", value: 3, tone: "success" as const },
  { id: "review", label: "待复核", value: 1, tone: "warning" as const }];

test("explicit total preserves an unclassified remainder and measured segment widths", () => {
  const html = renderToStaticMarkup(createElement(PrismSegmentedBar, { label: "进度", segments, total: 8, unit: "人", legend: "none" }));
  assert.match(html, /已完成 3 人 37\.5%/);
  assert.match(html, /余量 50\.0%/);
  assert.match(html, /data-segment-id="done"[^>]*style="width:37\.5%/);
  assert.doesNotMatch(html, /<button/);
});

test("zero or invalid inputs produce explicit status without a false negative value", () => {
  const html = renderToStaticMarkup(createElement(PrismSegmentedBar, { label: "进度", segments: [{ id: "bad", label: "缺值", value: NaN }], total: -1 }));
  assert.match(html, /数值无效，未绘制/);
  assert.match(html, /总量无效/);
  assert.match(html, /无数据/);
  assert.doesNotMatch(html, /缺值 0/);
});

test("only interactive charts expose named segment controls", () => {
  const html = renderToStaticMarkup(createElement(PrismSegmentedBar, { label: "进度", segments, onSelect() {}, legend: "none" }));
  assert.match(html, /<button[^>]*aria-label="已完成 3 75\.0%"/);
  assert.match(html, /<button[^>]*aria-label="待复核 1 25\.0%"/);
});


test("large finite segments do not overflow when converted to percentages", () => {
  const html = renderToStaticMarkup(createElement(PrismSegmentedBar, { label: "大数", segments: [{ id: "a", label: "A", value: 8e307 }], total: 1e308 }));
  assert.match(html, /style="width:80%/);
  assert.match(html, /余量 20\.0%/);
  assert.doesNotMatch(html, /Infinity|NaN/);
});

test("unrepresentable aggregate is reported unavailable, never as an empty dataset", () => {
  const html = renderToStaticMarkup(createElement(PrismSegmentedBar, { label: "大数", segments: [{ id: "a", label: "A", value: 1e308 }, { id: "b", label: "B", value: 1e308 }] }));
  assert.match(html, /总量超出可表示范围，无法绘制/);
  assert.match(html, /占比不可计算/);
  assert.doesNotMatch(html, /无数据|NaN|Infinity|0\.0%/);
  assert.doesNotThrow(() => renderToStaticMarkup(createElement(PrismSegmentedBar, { label: "大数",
    segments: [{ id: "a", label: "A", value: 1e308 }, { id: "b", label: "B", value: 1e308 }], total: 1e308,
    shareFormatter: () => { throw new Error("must not format overflow"); } })));
});
