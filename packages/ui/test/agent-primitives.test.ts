import assert from "node:assert/strict";
import { test } from "node:test";
import { Fragment, createElement, type ReactNode } from "react";
import { renderToStaticMarkup } from "react-dom/server";
import { AgentMessage, AgentThread, MessageActions, PromptSuggestions, type AgentMessagePart } from "@ole/ui/ai";

const noop = () => {};

test("empty action slots have no footer or action DOM and preserve a numeric body", () => {
  const noActions = { actions: [], onAction: noop };
  const empty = createElement(Fragment, null, [null, false, 0, []]);
  for (const messageActions of [
    undefined, null, false, 0, [],
    empty,
    createElement(AgentMessage.Actions, noActions),
    createElement(Fragment, null, createElement(AgentMessage.Actions, { ...noActions, domainActions: empty })),
    createElement(MessageActions, { ...noActions, domainActions: false }),
  ]) {
    const html = renderToStaticMarkup(createElement(AgentMessage, { messageActions }, 0));
    assert.match(html, />0<\/div>/);
    assert.doesNotMatch(html, /<footer|ai-message-actions|<button/);
  }

  const footer = renderToStaticMarkup(createElement(AgentMessage, { footer: "12:00", messageActions: empty }, 0));
  assert.match(footer, /<footer[^>]*>12:00<\/footer>/);
  assert.doesNotMatch(footer, /ai-message-actions|<button/);
});

test("a compound message keeps disabled, busy and supplied domain actions", () => {
  const source = { conversationId: "conversation", branchId: "branch", messageId: "message" };
  const actionSlot = createElement(AgentMessage.Actions, {
    actions: [
      { intent: { kind: "copy", source }, label: "Copy", availability: "disabled", reason: "Await permission" },
      { intent: { kind: "regenerate-message", source, sourceVersion: "v1" }, label: "Regenerate", availability: "in-progress", busyLabel: "Regenerating" },
    ],
    onAction: noop,
    domainActions: createElement(Fragment, null, 0, createElement("button", { type: "button" }, "Open details")),
  });
  const html = renderToStaticMarkup(createElement(AgentMessage, {
    messageActions: createElement(Fragment, null, false, actionSlot),
  }, createElement(AgentMessage.Body, null, 0)));
  assert.match(html, /<footer.*aria-disabled="true".*>Copy<\/button>.*Await permission/);
  assert.match(html, /<button(?=[^>]*aria-busy="true")(?=[^>]*aria-disabled="true")[^>]*>Regenerating<\/button>/);
  assert.match(html, /<button type="button">Open details<\/button>/);
  assert.doesNotMatch(html, />0<button/);
});

test("the AgentMessage data type remains valid and part renderers see only readable parts", () => {
  const message: AgentMessage = {
    schemaVersion: 1, key: "message", visibility: "readable",
    identity: { conversationId: "conversation", branchId: "branch", messageId: "message" },
    role: "assistant",
    parts: [
      { key: "visible", visibility: "readable", type: "text", format: "plain", text: "Visible output" },
      { key: "hidden", visibility: "redacted", type: "text", fallbackLabel: "Redacted output" },
    ],
  };

  const seen: AgentMessagePart[] = [];
  const html = renderToStaticMarkup(createElement(AgentMessage.Parts, {
    parts: message.parts,
    isStreaming: true,
    renderPart: ({ part, isStreaming }): ReactNode => {
      seen.push(part);
      assert.equal(isStreaming, true);
      return part.type === "text" ? part.text : null;
    },
    renderFallback: (fallback) => {
      assert.deepEqual(fallback, { visibility: "redacted", fallbackLabel: "Redacted output" });
      return fallback.fallbackLabel;
    },
  }));
  assert.deepEqual(seen, [message.parts[0]]);
  assert.match(html, /Visible output/);
  assert.match(html, /Redacted output/);
});

test("the empty thread shares one scroller log and disappears when a row is present", () => {
  const props = {
    conversationKey: "conversation",
    renderRow: (row: { id: string }) => row.id,
    announcement: "off" as const,
    empty: createElement(AgentThread.Empty, null, "Nothing to show"),
  };
  const empty = renderToStaticMarkup(createElement(AgentThread, null,
    createElement(AgentThread.Viewport, { ...props, rows: [] })));
  assert.match(empty, /data-slot="ai-thread-empty"/);
  assert.match(empty, /Nothing to show/);
  assert.equal(empty.match(/role="log"/g)?.length, 1);
  assert.equal(empty.match(/data-slot="message-scroller-viewport"/g)?.length, 1);
  const populated = renderToStaticMarkup(createElement(AgentThread.Viewport, { ...props, rows: [{ id: "row-1" }] }));
  assert.match(populated, /data-message-id="row-1"/);
  assert.match(populated, /aria-live="off"/);
  assert.doesNotMatch(populated, /Nothing to show/);
});

test("prompt suggestions default to three and preserve button and disabled semantics", () => {
  const items = [
    { id: "one", label: "First" },
    { id: "two", label: "Second", disabled: true },
    { id: "three", label: "Third" },
    { id: "four", label: "Fourth" },
  ];
  const markup = renderToStaticMarkup(createElement(PromptSuggestions, { items, onSelect: noop }));
  assert.equal(markup.match(/<button[^>]+type="button"/g)?.length, 3);
  assert.match(markup, /<button[^>]+disabled=""[^>]*>Second<\/button>/);
  assert.doesNotMatch(markup, /Fourth/);
  assert.match(renderToStaticMarkup(createElement(PromptSuggestions, { items, onSelect: noop, maxItems: 4 })), /Fourth/);
  assert.equal(renderToStaticMarkup(createElement(PromptSuggestions, { items: [], onSelect: noop })), "");
});
