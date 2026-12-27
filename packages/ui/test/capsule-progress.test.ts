import assert from "node:assert/strict";
import { test } from "node:test";
import { createElement } from "react";
import { renderToStaticMarkup } from "react-dom/server";
import {
  CapsuleBarChart, ProgressRing, type CapsuleBarChartProps, type ProgressRingProps,
} from "@ole/ui/charts";

const bars = (props: CapsuleBarChartProps) => renderToStaticMarkup(createElement(CapsuleBarChart, props));
const ring = (props: ProgressRingProps) => renderToStaticMarkup(createElement(ProgressRing, props));
const items = [{ id: "a", label: "周一", value: 3 }, { id: "b", label: "周二", value: 6 }];
const fills = (html: string) => [...html.matchAll(/data-slot="capsule-fill"[^>]*height:([\d.]+)%/g)].map(match => Number(match[1]));

test("capsule columns use one shared auto scale unless overridden per observation", () => {
  assert.deepEqual(fills(bars({ items })), [50, 100]);
  assert.deepEqual(fills(bars({ items, max: 12 })), [25, 50]);
  const html = bars({ items: [items[0]!, { ...items[1]!, max: 4 }], max: 12, unit: "题" });
  assert.deepEqual(fills(html), [25, 100]);
  assert.match(html, /aria-label="周二，6\/4题，已超出上限"/);
  assert.match(html, /data-over="true"/);
  assert.doesNotMatch(html, /<button/);
});

test("empty, missing, zero and unbounded observations never paint positive bars", () => {
  assert.match(bars({ items: [] }), /暂无数据/);
  const html = bars({ items: [
    { id: "a", label: "甲", value: null }, { id: "b", label: "乙", value: 0 },
    { id: "c", label: "丙", value: 6, max: null }, { id: "d", label: "丁", value: NaN },
  ] });
  assert.match(html, /aria-label="甲，暂无数据"/);
  assert.match(html, /aria-label="乙，0"/);
  assert.match(html, /aria-label="丙，6，上限未知"/);
  assert.doesNotMatch(html, /capsule-fill|NaN|Infinity/);
});

test("selectable columns expose keyboard controls and retain names when compact", () => {
  const html = bars({ items, selectedId: "a", onSelect: () => {}, showValues: false, showLabels: false });
  assert.equal(html.match(/<button type="button"/g)?.length, 2);
  assert.equal(html.match(/aria-pressed="true"/g)?.length, 1);
  assert.match(html, /aria-label="周一，3"/);
  assert.match(html, /aria-label="周二，6"/);
  assert.doesNotMatch(html, /numeric-text/);
});

test("progress ring uses the supplied denominator and communicates the actual ratio", () => {
  const html = ring({ ariaLabel: "批阅进度", value: 7, max: 8, unit: "份" });
  assert.match(html, /role="progressbar"/);
  assert.match(html, /aria-label="批阅进度"/);
  assert.match(html, /aria-valuenow="7"/);
  assert.match(html, /aria-valuemax="8"/);
  assert.match(html, /aria-valuetext="7\/8份，88%"/);
  assert.match(html, /stroke-dasharray="87.5 100"/);
  assert.match(ring({ value: 0.75, max: 1 }), />75%</);
  assert.doesNotMatch(ring({ value: 0, max: 5 }), /progress-ring-arc/);
});

test("a ring clips the arc and ARIA range but never clips overage or rounds up to completion", () => {
  const over = ring({ value: 12, max: 10 });
  assert.match(over, /aria-valuenow="10"/);
  assert.match(over, /stroke-dasharray="100 100"/);
  assert.match(over, /aria-valuetext="12\/10，120%，已超出上限"/);
  assert.match(ring({ value: 999, max: 1000 }), /&lt;100%/);
  assert.match(ring({ value: 1001, max: 1000 }), /&gt;100%/);
});

test("missing data and unknown limits never imply a measurable completion rate", () => {
  for (const value of [null, NaN, Infinity, -1]) {
    const html = ring({ value, max: 3 });
    assert.match(html, /暂无数据/);
    assert.doesNotMatch(html, /aria-valuenow|progress-ring-arc|NaN|Infinity/);
  }
  for (const max of [null, undefined, 0, -1, NaN]) {
    const html = ring({ value: 4, max, unit: "份" });
    assert.match(html, /4份，总量未知/);
    assert.doesNotMatch(html, /aria-valuemax|progress-ring-arc|NaN/);
  }
});
