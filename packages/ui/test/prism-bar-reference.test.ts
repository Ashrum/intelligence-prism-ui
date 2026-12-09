import assert from "node:assert/strict";
import { test } from "node:test";
import { createElement } from "react";
import { renderToStaticMarkup } from "react-dom/server";
import { PrismBarChart, barCategoryPosition } from "@ole/ui/charts";

const ranges = [{ from: 0, to: 30 }, { from: 30, to: 70 }, { from: 70, to: 100 }];

test("reference scores interpolate within score bins, never along the count axis", () => {
  assert.equal(barCategoryPosition(50, ranges), .5);
  assert.equal(barCategoryPosition(100, ranges), 1);
  assert.equal(barCategoryPosition(101, ranges), null);
  assert.equal(barCategoryPosition(50, [{from: 0, to: 30}, {from: 20, to: 70}]), null);
  assert.equal(barCategoryPosition(50, [{from: 0, to: 30}, {from: 60, to: 70}]), null);
});

test("bar reference is drawn on category axis and null data are not painted as zeros", () => {
  const html = renderToStaticMarkup(createElement(PrismBarChart, {
    categories: ["0–30", "30–70", "70–100"], series: [{ id: "people", label: "人数", values: [0, null, 12] }],
    yDomain: [0, 12], ariaLabel: "分数段", categoryReferences: [{ id: "pass", label: "及格 50 分", position: .5 }],
    valueLabelFormatter: (value) => value === 0 ? "" : String(value),
  }));
  assert.match(html, /data-bar-reference="pass"/);
  assert.match(html, /及格 50 分/);
  assert.match(html, /data-bar-category="0"/);
  assert.doesNotMatch(html, /data-bar-category="1"/);
  assert.match(html, /data-bar-category="2"/);
  assert.match(html, /tabindex="0"/);
});
