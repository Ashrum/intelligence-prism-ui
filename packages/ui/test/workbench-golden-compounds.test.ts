import assert from "node:assert/strict";
import { test } from "node:test";
import { createElement as h } from "react";
import { renderToStaticMarkup } from "react-dom/server";
import {
  ScoreRateMeter, StatusDotBadge, WorkbenchNavRail, WorkbenchNavRailItem, WorkbenchNavTabs,
  WorkbenchNotificationMenu, WorkbenchSearchDialog, WorkbenchSearchTrigger, WorkbenchUserMenu,
} from "@ole/ui";

test("workbench route tabs keep a single current page and native link semantics", () => {
  const items = [
    { value: "papers", label: "Papers", href: "/papers", reminder: h("span", null, "Unread") },
    { value: "results", label: "Results", render: h("a", { href: "/results" }) },
  ];
  const html = renderToStaticMarkup(h(WorkbenchNavTabs, { "aria-label": "Modules", value: "papers", items }));
  assert.match(html, /data-slot="workbench-nav-tabs"/);
  assert.match(html, /data-variant="underline"/);
  assert.match(html, /<a [^>]*role="link"[^>]*>Papers<span>Unread<\/span><\/a>/);
  assert.match(html, /href="\/papers"/);
  assert.match(html, /href="\/results"/);
  assert.equal(html.match(/aria-current="page"/g)?.length, 1);
  assert.doesNotMatch(html, /aria-selected=/);

  const buttons = renderToStaticMarkup(h(WorkbenchNavTabs, {
    "aria-label": "Sections", value: "all", variant: "default", orientation: "vertical",
    items: [{ value: "all", label: "All" }],
  }));
  assert.match(buttons, /data-variant="default"/);
  assert.match(buttons, /aria-orientation="vertical"/);
  assert.match(buttons, /role="tab"/);
});

test("workbench controls expose compact search and named notification and user triggers", () => {
  const html = renderToStaticMarkup(h("div", null,
    h(WorkbenchSearchDialog, { title: "Search modules", content: null }, h(WorkbenchSearchTrigger, { compact: true })),
    h(WorkbenchNotificationMenu, { state: "active" }),
    h(WorkbenchUserMenu, { name: "Lee", fallback: "L", online: true }),
  ));
  assert.match(html, /data-slot="workbench-search-trigger"/);
  assert.match(html, /aria-keyshortcuts="Control\+K Meta\+K"/);
  assert.doesNotMatch(html, />Ctrl K</);
  assert.match(html, /data-slot="workbench-notification-menu"/);
  assert.match(html, /aria-label="Notifications, active"/);
  assert.match(html, /data-slot="workbench-user-menu"/);
  assert.match(html, /aria-label="Lee, Online"/);
  assert.match(html, /data-slot="workbench-user-online"/);
});

test("workbench rail count retains semantic reminder tokens and describes the link", () => {
  const html = renderToStaticMarkup(h(WorkbenchNavRail, null,
    h(WorkbenchNavRailItem, { label: "Mine", count: 0, href: "/mine", tone: "reminder", isActive: true }),
  ));
  assert.match(html, /data-slot="workbench-nav-rail"/);
  assert.match(html, /aria-current="page"/);
  const countId = /aria-describedby="([^"]+)"/.exec(html)?.[1];
  assert.ok(countId && html.includes(`id="${countId}"`));
  assert.match(html, /--ole-status-issue-review-recommended-bg/);
  assert.match(html, /--ole-status-issue-review-recommended-fg/);
  assert.match(html, /data-slot="numeric-text"[^>]*><span>0<\/span>/);
});

test("grading data primitives expose status text and share the meter's clamped accessible value", () => {
  const badge = renderToStaticMarkup(h(StatusDotBadge, { tone: "danger" }, "Needs review"));
  assert.match(badge, /data-slot="status-dot-badge" data-tone="danger"/);
  assert.match(badge, /aria-hidden="true"[^>]*--ole-feedback-danger-ui/);
  assert.match(badge, />Needs review<\/span>/);

  const meter = renderToStaticMarkup(h(ScoreRateMeter, { label: "Pass rate", value: 112, target: 80, locale: "en" }));
  assert.match(meter, /role="meter"/);
  assert.match(meter, /aria-label="Pass rate"/);
  assert.match(meter, /aria-valuenow="100"/);
  assert.match(meter, /aria-valuetext="100% \(target 80%\)"/);
  assert.match(meter, /data-slot="score-rate-meter-target"/);
  assert.match(meter, /data-slot="numeric-text"[^>]*><span>100%<\/span>/);

  const untargeted = renderToStaticMarkup(h(ScoreRateMeter, { label: "Pass rate", value: 0, "aria-valuetext": "No passes" }));
  assert.match(untargeted, /aria-valuetext="No passes"/);
  assert.doesNotMatch(untargeted, /score-rate-meter-target/);
});
