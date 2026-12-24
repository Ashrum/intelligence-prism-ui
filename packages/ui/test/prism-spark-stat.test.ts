import assert from "node:assert/strict";
import { test } from "node:test";
import { createElement } from "react";
import { renderToStaticMarkup } from "react-dom/server";
import { PrismSparkStat } from "@ole/ui/charts";

const render = (loading: boolean, loadingLabel?: string) =>
  renderToStaticMarkup(createElement(PrismSparkStat, { label: "参与人数", value: "30", loading, loadingLabel }));

test("loading SparkStat exposes one named, busy status and hides its decorative shapes", () => {
  const html = render(true);
  assert.match(html, /role="status"/);
  assert.match(html, /aria-busy="true"/);
  assert.match(html, /aria-label="统计数据加载中"/);
  const shapes = html.match(/<div\b[^>]*data-slot="skeleton"[^>]*>/g) ?? [];
  assert.equal(shapes.length, 4);
  for (const shape of shapes) assert.match(shape, /aria-hidden="true"/);
  assert.match(render(true, " 参与人数加载中 "), /aria-label="参与人数加载中"/);
  assert.match(render(true, " "), /aria-label="统计数据加载中"/);
});

test("ready SparkStat renders the metric without a loading status or skeletons", () => {
  const html = render(false, "参与人数加载中");
  assert.match(html, /参与人数/);
  assert.doesNotMatch(html, /role="status"|aria-busy|加载中|data-slot="skeleton"/);
});
