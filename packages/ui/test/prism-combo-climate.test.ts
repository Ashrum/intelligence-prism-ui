import assert from "node:assert/strict";
import { test } from "node:test";
import { createElement } from "react";
import { renderToStaticMarkup } from "react-dom/server";
import { PrismComboChart } from "@ole/ui/charts";

test("climate axes stay independent and null readings create line gaps, not zeros", () => {
  const html = renderToStaticMarkup(createElement(PrismComboChart, {
    categories: ["1月", "2月", "3月", "4月"], barLabel: "降水", barValues: [12, 0, null, 20], barUnit: "mm", barAxis: "right", barDomain: [0, 20],
    lineLabel: "气温", lineValues: [3, null, 7, 9], lineUnit: "°C", lineDomain: [-10, 10], lineInterpolation: "linear", selectedIndex: 1, onSelect: () => {},
  }));
  assert.match(html, /-10°C/); assert.match(html, /20mm/);
  assert.match(html, /data-combo-bar="1"/); assert.doesNotMatch(html, /data-combo-bar="2"/);
  assert.doesNotMatch(html, /data-combo-point="1"/); assert.equal((html.match(/data-combo-line-segment/g) ?? []).length, 2);
  assert.match(html, /tabindex="0"/);
  assert.doesNotMatch(html, /data-combo-line-segment=""[^>]*d="[^"]* C /);
});
