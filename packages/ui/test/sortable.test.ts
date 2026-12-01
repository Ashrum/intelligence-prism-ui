import assert from "node:assert/strict";
import { test } from "node:test";
import { createElement as h } from "react";
import { renderToStaticMarkup } from "react-dom/server";
import { Sortable, type SortableProps } from "@ole/ui";

function render(options: Partial<SortableProps<string>> = {}) {
  return renderToStaticMarkup(h(Sortable<string>, {
    label: "教学记录顺序", value: ["a", "b", "c", "d"], getItemId: (value) => value, getItemLabel: (value) => value,
    renderItem: (value, index) => h("span", null, `${index + 1}: ${value}`), onValueChange: () => assert.fail("unexpected reorder"), ...options,
  }));
}

function unavailable(html: string, name: string) {
  const button = html.match(new RegExp(`<button[^>]+aria-label="${name}"[^>]*>`))?.[0];
  assert.ok(button, `missing ${name}`);
  return /\sdisabled(?:=|\s|>)/.test(button);
}

test("controlled order uses a native list, named handles, single-point moves and fixed boundaries", () => {
  const html = render({ isItemDisabled: (item) => item === "c" });
  assert.match(html, /<ol[^>]*aria-label="教学记录顺序"/);
  assert.deepEqual([...html.matchAll(/<li[^>]+data-item-id="([^"]+)"/g)].map((match) => match[1]), ["a", "b", "c", "d"]);
  assert.equal(unavailable(html, "上移：a"), true);
  assert.equal(unavailable(html, "下移：a"), false);
  assert.equal(unavailable(html, "上移：b"), false);
  assert.equal(unavailable(html, "下移：b"), true);
  assert.equal(unavailable(html, "拖动排序：c"), true);
  assert.equal(unavailable(html, "上移：d"), true);
  assert.equal(unavailable(html, "下移：d"), true);
  assert.equal(unavailable(render({ disabled: true }), "拖动排序：a"), true);
});

test("a missing or duplicated identity disables the operation before registering dnd-kit rows", () => {
  for (const value of [["", "a"], ["a", "a"]]) {
    const html = render({ value });
    assert.match(html, /role="alert"/);
    assert.doesNotMatch(html, /data-slot="sortable-item"/);
  }
});

test("the grid keeps ordered-list semantics and exposes single-point moves in reading order", () => {
  const html = render({ layout: "grid" });
  assert.match(html, /<ol[^>]+data-layout="grid"/);
  assert.equal(unavailable(html, "前移：a"), true);
  assert.equal(unavailable(html, "后移：a"), false);
  assert.equal(unavailable(html, "前移：d"), false);
  assert.equal(unavailable(html, "后移：d"), true);
});
