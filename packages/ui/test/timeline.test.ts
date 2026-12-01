import assert from "node:assert/strict";
import { test } from "node:test";
import { createElement as h } from "react";
import { renderToStaticMarkup } from "react-dom/server";
import { Timeline, type TimelineEvent } from "@ole/ui";

const events: TimelineEvent[] = [
  { id: "teacher", title: "人工复核", dateTime: "2026-12-01T09:02:00+08:00", timeLabel: "09:02", source: "教师决定", actor: "演示教师" },
  { id: "model", title: "建议分", dateTime: "2026-12-01T09:00:00+08:00", timeLabel: "09:00", source: "模型建议" },
];

test("both orientations preserve the given receipt order, native list and machine-readable times", () => {
  for (const orientation of ["vertical", "horizontal"] as const) {
    const html = renderToStaticMarkup(h(Timeline<TimelineEvent>, { label: "复核轨迹", events, orientation,
      renderContent: (event) => h("button", null, `查看 ${event.id}`) }));
    assert.match(html, /<ol aria-label="复核轨迹"/);
    assert.deepEqual([...html.matchAll(/<li[^>]+data-event-id="([^"]+)"/g)].map((match) => match[1]), ["teacher", "model"]);
    assert.match(html, /<time dateTime="2026-12-01T09:02:00\+08:00"[^>]*>09:02<\/time>/i);
    assert.match(html, /教师决定/); assert.match(html, /演示教师/); assert.match(html, /<button>查看 model<\/button>/);
    assert.equal((html.match(/aria-hidden="true"/g) ?? []).length, 3);
    assert.equal(html.includes('role="region"'), orientation === "horizontal");
    assert.equal(/tabindex="0"/i.test(html), orientation === "horizontal");
  }
});

test("an empty source filter exposes the host's zero-result status", () => {
  const html = renderToStaticMarkup(h(Timeline, { label: "复核轨迹", events: [], empty: "暂无人工复核" }));
  assert.match(html, /role="status"[^>]*>暂无人工复核<\/div>/);
  assert.doesNotMatch(html, /<li|<time/);
});
