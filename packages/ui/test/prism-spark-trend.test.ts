import assert from "node:assert/strict";
import { test } from "node:test";
import { createElement } from "react";
import { renderToStaticMarkup } from "react-dom/server";
import { PrismAreaLineChart } from "@ole/ui/charts";

test("compact trend retains the target line and accessible first reading in a 48px surface", () => {
  const html = renderToStaticMarkup(createElement(PrismAreaLineChart, {
    variant: "spark", ariaLabel: "班级趋势", unit: "%", yDomain: [50, 90],
    categories: [{ id: "a", label: "第一次", detail: "均分 60 / 100" }, { id: "b", label: "第二次" }],
    series: [{ id: "class", label: "班级", values: [60, 75] }], referenceLine: { value: 70, label: "目标线" },
  }));
  assert.match(html, /height:48px/);
  assert.match(html, /role="slider"[^>]*aria-label="班级趋势读数"/);
  assert.match(html, /aria-valuetext="第一次，班级 60%，均分 60 \/ 100"/);
  assert.match(html, /stroke-dasharray="5 4"/);
});

test("missing readings are identified and not rendered as a false zero", () => {
  const html = renderToStaticMarkup(createElement(PrismAreaLineChart, { variant: "spark", categories: [{ id: "a", label: "测次" }],
    series: [{ id: "class", label: "班级", values: [null] }] }));
  assert.match(html, /aria-valuetext="测次，暂无读数"/);
  assert.doesNotMatch(html, /data-chart-reading="a"/);
});
