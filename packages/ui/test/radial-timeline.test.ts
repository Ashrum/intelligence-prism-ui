import assert from "node:assert/strict";
import { test } from "node:test";
import { createElement } from "react";
import { renderToStaticMarkup } from "react-dom/server";
import { RadialTimeline, type RadialTimelineProps } from "@ole/ui/charts";

const render = (props: Partial<RadialTimelineProps> = {}) => renderToStaticMarkup(createElement(RadialTimeline, {
  ariaLabel: "批阅时段", start: 8, end: 12, formatTime: (n: number) => n + "点",
  values: [0, null, 7, 12], unit: "份", ...props,
}));

test("time bins expose exact measurements and distinguish zero, missing, and invalid", () => {
  const output = render();
  assert.match(output, /data-slot="radial-timeline"/);
  assert.equal(output.match(/data-bin=/g)?.length, 3);
  assert.equal(output.match(/data-gap=/g)?.length, 1);
  assert.match(output, /8点 至 9点，0份/);
  assert.match(output, /9点 至 10点，缺失/);
  assert.match(output, /11点 至 12点，12份/);
  assert.match(render({ end: 8 }), /时间范围无效/);
  assert.match(render({ values: [null, -9, NaN] }), /暂无有效读数/);
  assert.doesNotMatch(render({ values: [0, 0], summary: "没有批阅" }), /暂无有效读数|NaN|Infinity/);
});

test("events use actual time, keep a chronological equivalent when close and honor controlled selection", () => {
  const events = [
    { id: "last", time: 12, label: "收卷完成" },
    { id: "middle", time: 8.02, label: "补扫" },
    { id: "first", time: 8, label: "开始" },
    { id: "later", time: 15, label: "区间以外" },
  ];
  const html = render({ events, selectedId: "middle", onSelect() {} });
  assert.equal(html.match(/<button /g)?.length, 3);
  assert.equal(html.match(/aria-pressed="true"/g)?.length, 1);
  assert.match(html, /<ol.*开始.*补扫.*收卷完成/);
  assert.doesNotMatch(html, /区间以外|NaN|Infinity/);
  assert.doesNotMatch(render({ events, values: [] }), /<button |NaN|Infinity/);
});
