import assert from "node:assert/strict";
import { test } from "node:test";
import { createElement } from "react";
import { renderToStaticMarkup } from "react-dom/server";
import { UnitDotChart, type UnitDotChartProps } from "@ole/ui/charts";

const groups = [
  { id: "focus", label: "重点关注", count: 13, tone: "attention" },
  { id: "watch", label: "待观察", count: 4, tone: "warning" },
  { id: "steady", label: "常态良好", count: 22, tone: "positive" },
  { id: "unknown", label: "数据不足", count: 6, tone: "muted" },
] as const;

function render(overrides: Partial<UnitDotChartProps> = {}) {
  return renderToStaticMarkup(createElement(UnitDotChart, {
    ariaLabel: "学生关注优先级", unit: "人", groups, ...overrides,
  }));
}

const units = (html: string) => [...html.matchAll(/data-unit-group="([^"]+)"/g)].map((match) => match[1]);

test("one dot per student, explicit counts, keyboard controls only for actionable legends", () => {
  const output = render({ selectedId: "watch", onSelect() {} });
  assert.match(output, /role="group" aria-label="学生关注优先级"/);
  assert.match(output, /data-slot="unit-dot-grid" aria-hidden="true"/);
  assert.equal(units(output).length, 45);
  for (const group of groups) {
    assert.equal(units(output).filter((id) => id === group.id).length, group.count);
  }
  assert.equal(output.match(/<button /g)?.length, 4);
  assert.equal(output.match(/aria-pressed="true"/g)?.length, 1);
  assert.match(output, /aria-label="待观察，4人，占 8.9%"/);
  assert.doesNotMatch(render(), /<button /);
  assert.doesNotMatch(render({ selectedId: "old", onSelect() {} }), /aria-pressed="true"/);
});

test("compact ordered units keep claim state in source order without individual identifiers", () => {
  const order = ["claimed", "open", "open", "claimed"];
  const props = {
    ariaLabel: "审核进度", compact: true, unit: "份", order,
    groups: [
      { id: "open", label: "可开始", count: 2, tone: "muted" },
      { id: "claimed", label: "已认领", count: 2, tone: "info" },
    ],
  } as const;
  assert.deepEqual(units(render(props)), order);
  for (const invalid of [["open"], [...order.slice(1), "open"], [...order.slice(1), "other"]]) {
    const partial = render({ ...props, order: invalid });
    assert.match(partial, /请核对分组与数量/);
    assert.deepEqual(units(partial), []);
  }
});

test("missing, invalid and large counts never produce fabricated units or denominators", () => {
  assert.match(render({ groups: [] }), /暂无数据/);
  assert.match(render({ groups: [{ ...groups[0], count: 0 }] }), /暂无数据/);
  assert.match(render({ groups: [groups[0], groups[0]] }), /请核对分组与数量/);
  for (const count of [-1, 0.5, NaN, Infinity]) {
    assert.match(render({ groups: [{ ...groups[0], count }] }), /请核对分组与数量/);
  }
  const summary = render({ groups: [{ ...groups[0], count: 99999 }] });
  assert.deepEqual(units(summary), []);
  assert.match(summary, /仅列分组统计/);
  assert.match(summary, /99999/);
});
