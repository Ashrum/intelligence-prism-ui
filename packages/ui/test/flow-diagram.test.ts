import assert from "node:assert/strict";
import { test } from "node:test";
import { createElement } from "react";
import { renderToStaticMarkup } from "react-dom/server";
import { FlowDiagram, type FlowDiagramProps } from "@ole/ui/charts";

const sources = [{ id: "s", label: "学生名单" }, { id: "t", label: "教师名单" }];
const targets = [{ id: "a", label: "姓名为空" }, { id: "b", label: "编号重复" }];
const render = (props: FlowDiagramProps) => renderToStaticMarkup(createElement(FlowDiagram, props));

test("public FlowDiagram describes each weighted path and marks up exact column totals", () => {
  const html = render({
    mode: "quantity", ariaLabel: "失败原因", unit: "条", sources, targets,
    links: [{ from: "s", to: "a", value: 2 }, { from: "s", to: "b", value: 1 }, { from: "t", to: "a", value: 3 }],
  });
  assert.match(html, /<figure[^>]+aria-label="失败原因"/);
  assert.equal(html.match(/<path /g)?.length, 3);
  assert.equal(html.match(/data-slot="numeric-text"/g)?.length, 4);
  assert.match(html, /<span>5<\/span>/);
  assert.match(html, /<figcaption[^>]*>带宽表示数量<ul><li>学生名单 → 姓名为空 · 2条<\/li><li>学生名单 → 编号重复 · 1条<\/li><li>教师名单 → 姓名为空 · 3条<\/li>/);
});

test("unweighted relationships via a hub give each edge the same stroke and no quantity", () => {
  const html = render({
    mode: "relation", ariaLabel: "知识关联", center: "一次函数",
    sources: [{ id: "s", label: "整式运算" }],
    targets: [{ id: "a", label: "图像" }, { id: "b", label: "斜率" }],
    links: [{ from: "s", to: "a" }, { from: "s", to: "b" }],
  });
  assert.equal(html.match(/vector-effect="non-scaling-stroke" stroke-width="2"/g)?.length, 2);
  assert.match(html, /<li>整式运算 → 一次函数 → 图像<\/li><li>整式运算 → 一次函数 → 斜率<\/li>/);
  assert.doesNotMatch(html, /numeric-text|<button/);
});

test("single destinations, absence of data and invalid endpoints are distinct", () => {
  const props = { mode: "quantity", ariaLabel: "错题来源", sources, center: "待讲评", unit: "题" } as const;
  const single = render({ ...props, links: [{ from: "s", value: 7 }] });
  assert.match(single, /<li>学生名单 → 待讲评 · 7题<\/li>/);
  const empty = render({ ...props, emptyText: "暂无错题", links: [] });
  assert.match(empty, /role="status"[^>]*>暂无错题/);
  const invalid = render({ ...props, links: [{ from: "x", value: 9 }] });
  assert.match(invalid, /无法核对流向数据/);
  assert.doesNotMatch(empty + invalid, /<svg|numeric-text/);
});
