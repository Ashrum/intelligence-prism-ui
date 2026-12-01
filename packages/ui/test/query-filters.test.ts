import assert from "node:assert/strict";
import { test } from "node:test";
import { createElement } from "react";
import { renderToStaticMarkup } from "react-dom/server";
import { QueryFilters, type QueryFilterField, type QueryFiltersValue } from "@ole/ui";

const fields: QueryFilterField[] = [{ id: "state", label: "状态", type: "select", options: [{ value: "review", label: "待复核" }] }];
function render(value: QueryFiltersValue) {
  return renderToStaticMarkup(createElement(QueryFilters, { fields, value, onChange: () => assert.fail("Rendering must preserve controlled input") }));
}

test("QueryFilters represents each host rule with its field, operation, value and removal action", () => {
  const markup = render({ conjunction: "and", rules: [
    { id: "current", field: "state", operator: "eq", value: "review" },
    { id: "retired-value", field: "state", operator: "neq", value: "archived" },
    { id: "retired-field", field: "former-field", operator: "eq", value: 0 },
  ] });
  for (const summary of ["状态 等于 待复核", "状态 不等于 已下架选项 archived", "former-field 未知字段 · 0"]) {
    assert.ok(markup.includes(`aria-label="编辑 ${summary}"`));
    assert.ok(markup.includes(`aria-label="移除 ${summary}"`));
  }
  assert.match(markup, /条件关系/);
  assert.match(markup, /清空条件/);
});

test("an empty host query offers the first condition and has no active chip or clear command", () => {
  const markup = render({ conjunction: "or", rules: [] });
  assert.match(markup, /添加条件/);
  assert.doesNotMatch(markup, /已应用条件|清空条件|条件关系/);
});
