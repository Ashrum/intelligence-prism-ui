import assert from "node:assert/strict";
import { test } from "node:test";
import { createElement as h, type ReactElement } from "react";
import { renderToStaticMarkup } from "react-dom/server";
import {
  EvidencePopover, InlineCitation, SourcesBar, type SourcesBarGroupProps, type SourcesBarPillProps, type SourcesBarProps,
} from "../dist/ai/index.js";

test("SourcesBar hides zero sources and uses a disclosure when there is a count or summary", () => {
  const props: SourcesBarProps = { count: 0, summary: "Source summary" };
  assert.equal(renderToStaticMarkup(h(SourcesBar, props, "Hidden source")), "");

  const closed = renderToStaticMarkup(h(SourcesBar, { count: 2 }, "First source"));
  assert.match(closed, /data-slot="ai-trace" data-variant="subtle"/);
  assert.match(closed, /aria-expanded="false"/);
  assert.match(closed, /引用 2 个来源/);
  assert.doesNotMatch(closed, /First source/);

  const open = renderToStaticMarkup(h(SourcesBar, {
    summary: "Source summary", open: true, icon: h("span", null, "Custom icon"),
  }, "First source"));
  assert.match(open, /aria-expanded="true"/);
  assert.match(open, /Source summary/);
  assert.match(open, /Custom icon/);
  assert.match(open, /border-l border-border\/70/);
  assert.match(open, /First source/);
});

test("SourcesBar exposes a named scrolling region, groups, and current pill", () => {
  const group: SourcesBarGroupProps = { label: "Material" };
  const pill: SourcesBarPillProps = { "aria-current": true };
  const html = renderToStaticMarkup(h(SourcesBar, { ariaLabel: "Cited sources" },
    h(SourcesBar.Group, group, h(SourcesBar.Pill, pill, "Page 3"), h(SourcesBar.Pill, null, "Page 4"))));

  assert.doesNotMatch(html, /data-slot="ai-trace"/);
  assert.match(html, /role="region" aria-label="Cited sources"/);
  assert.match(html, /role="group" aria-label="Material"/);
  assert.match(html, /<button(?=[^>]*aria-current="true")(?=[^>]*data-slot="ai-sources-pill")[^>]*>Page 3/);
  assert.match(html, /rounded-full/);
  assert.match(html, /aria-\[current=true\]:border-\[color:var\(--ole-accent-blue-ui\)\]/);
  assert.match(html, /focus-visible:outline-2/);
  assert.match(html, /<button(?![^>]*aria-current)[^>]*>Page 4/);
});

test("EvidencePopover renders a focusable chip and forwards an elevated content card", () => {
  const trigger = renderToStaticMarkup(h(EvidencePopover, null,
    h(EvidencePopover.Trigger, { "aria-current": true, className: () => "caller-trigger" }, "Page 3")));
  assert.match(trigger, /<button(?=[^>]*data-slot="ai-evidence-trigger")(?=[^>]*aria-expanded="false")(?=[^>]*aria-current="true")[^>]*>Page 3/);
  assert.match(trigger, /rounded-full/);
  assert.match(trigger, /focus-visible:outline-2/);
  assert.match(trigger, /caller-trigger/);

  // Server rendering omits Base UI portals. Check the forwarded card and its slots directly.
  const card = EvidencePopover.Content({
    title: "Original material", description: "Page 3", children: "Excerpt", side: "right", className: "caller-card",
  });
  assert.equal(card.props["data-slot"], "ai-evidence-popover");
  assert.equal(card.props.side, "right");
  assert.equal(card.props.align, "start");
  assert.match(card.props.className, /rounded-\[14px\].*shadow-menu.*caller-card/);
  assert.match(renderToStaticMarkup(h(EvidencePopover, null, card.props.children as ReactElement)), /Original material.*Page 3.*Excerpt/);
});

test("InlineCitation retains its direct, disabled, and portal-preview entry points", () => {
  const direct = renderToStaticMarkup(h(InlineCitation, { label: "Page 3", onOpen() {} }));
  assert.match(direct, /<button(?=[^>]*data-slot="ai-inline-citation")(?![^>]* disabled=)[^>]*>Page 3/);
  const unavailable = renderToStaticMarkup(h(InlineCitation, { label: "Page 3", preview: "Excerpt" }));
  assert.match(unavailable, /<button[^>]* disabled=""[^>]*>Page 3/);
  assert.doesNotMatch(unavailable, /Excerpt|aria-haspopup/);

  const preview = renderToStaticMarkup(h(InlineCitation, { label: "Page 3", preview: "Excerpt", portalReady: true }));
  assert.match(preview, /<button(?=[^>]*data-slot="ai-inline-citation")(?=[^>]*aria-expanded="false")[^>]*>Page 3/);
});
