import assert from "node:assert/strict";
import { test } from "node:test";
import { createElement } from "react";
import { renderToStaticMarkup } from "react-dom/server";
import {
  AgentMessage, AgentThread, ConfidenceBadge, Message, MessageActions, MessageScrollerEndButton, PromptSuggestions,
  type AgentMessageIdentity, type AgentPartRenderer, type ConfidenceLevel,
} from "@ole/ui/ai";
import type { AgentMessage as AgentMessageModel, AgentMessagePart } from "../src/ai/agent-contract.ts";

const noop = () => {};
const source: AgentMessageIdentity = { conversationId: "lesson", branchId: "main", messageId: "reply" };

test("suggestions limit the list, mark the selected draft suggestion and honor disabled states", () => {
  const items = [
    { id: "a", label: "Draw a graph" },
    { id: "b", label: "Find the slope", disabled: true },
    { id: "c", label: "Review answers" },
  ];
  const props = { items, selectedId: "a", maxItems: 2, onSelect: noop };
  const html = renderToStaticMarkup(createElement(PromptSuggestions, props));
  assert.match(html, /<button(?=[^>]*aria-current="true")[^>]*>Draw a graph<\/button>/);
  assert.match(html, /<button(?=[^>]*\sdisabled="")[^>]*>Find the slope<\/button>/);
  assert.doesNotMatch(html, /Review answers/);
  const disabled = renderToStaticMarkup(createElement(PromptSuggestions, { ...props, disabled: true }));
  assert.equal([...disabled.matchAll(/<button[^>]*\sdisabled=""/g)].length, 2);
  assert.equal(renderToStaticMarkup(createElement(PromptSuggestions, { ...props, maxItems: 0 })), "");
});

test("message-owned suggestions only appear on the latest completed reply", () => {
  const props = { messageId: "r1", latestMessageId: "r1", completed: true, items: [{ id: "a", label: "Follow up" }], onSelect: noop };
  assert.match(renderToStaticMarkup(createElement(AgentMessage.Suggestions, props)), /Follow up/);
  assert.equal(renderToStaticMarkup(createElement(AgentMessage.Suggestions, { ...props, completed: false })), "");
  assert.equal(renderToStaticMarkup(createElement(AgentMessage.Suggestions, { ...props, latestMessageId: "next-user" })), "");
});

test("confidence badges have distinct labels and make a supplied detail keyboard reachable", () => {
  for (const [level, label, tone] of [
    ["fact", "事实", "success"], ["hypothesis", "建议", "secondary"], ["warning", "需核对", "warning"],
  ] satisfies [ConfidenceLevel, string, string][]) {
    const plain = renderToStaticMarkup(createElement(ConfidenceBadge, { level }));
    assert.match(plain, new RegExp(`<span(?=[^>]*data-level="${level}")(?=[^>]*bg-${tone})[^>]*>${label}</span>`));
    const detailed = renderToStaticMarkup(createElement(ConfidenceBadge, { level, detail: "Source metadata" }));
    assert.match(detailed, new RegExp(`<button(?=[^>]*data-level="${level}")(?=[^>]*aria-describedby="[^"]+")[^>]*>${label}</button>`));
  }
});

test("AgentMessage has only the compact frame, a replaceable bubble, and independent low-level Message compatibility", () => {
  const props = { align: "end" as const, author: "Teacher", avatar: "Avatar sample", attachments: "Attachment sample" };
  const compact = renderToStaticMarkup(createElement(AgentMessage, { align: props.align, attachments: props.attachments }, "Question"));
  assert.match(compact, /data-variant="conversation"/);
  assert.match(compact, /Attachment sample<div[^>]*>Question/);
  assert.match(compact, /data-user-bubble-tone="magenta"/);
  assert.match(compact, /max-w-\[82%\].*text-\[14px\] leading-\[22px\].*--ole-accent-magenta-solid-bg.*--ole-accent-magenta-solid-fg/);
  assert.doesNotMatch(compact, /border-border\/60/);
  assert.doesNotMatch(compact, /Teacher|Avatar sample/);
  const editing = renderToStaticMarkup(createElement(AgentMessage, { align: "end", editor: createElement("form", null, "Editing") }, "Question"));
  assert.match(editing, /<form>Editing<\/form>/);
  assert.doesNotMatch(editing, /data-user-bubble-tone|ai-message-body|Question/);
  const legacy = renderToStaticMarkup(createElement(Message, props, "Question"));
  assert.match(legacy, /Avatar sample.*Teacher.*Attachment sample/);
  assert.doesNotMatch(legacy, /data-variant/);
});

test("AgentMessage.Parts renders readable contents and passes only fallback information for redacted parts", () => {
  const model: AgentMessage = {
    schemaVersion: 1, key: "reply", identity: source, role: "assistant", visibility: "readable",
    parts: [
      { key: "text", visibility: "readable", type: "text", format: "plain", text: "Visible" },
      { key: "private", visibility: "redacted", type: "text", fallbackLabel: "Restricted" },
    ],
  } satisfies AgentMessageModel;
  const rendered: AgentMessagePart[] = [];
  const renderPart: AgentPartRenderer = ({ part, isStreaming }) => {
    rendered.push(part);
    assert.equal(isStreaming, true);
    return part.type === "text" ? part.text : null;
  };
  const html = renderToStaticMarkup(createElement(AgentMessage.Parts, {
    parts: model.parts, renderPart, isStreaming: true,
    renderFallback: (fallback) => {
      assert.deepEqual(fallback, { visibility: "redacted", fallbackLabel: "Restricted" });
      return fallback.fallbackLabel;
    },
  }));
  assert.deepEqual(rendered, [model.parts[0]]);
  assert.match(html, /VisibleRestricted/);
});

test("AgentThread supplies the reading measure and thin scrollbar with an empty slot outside the live log", () => {
  const props = { conversationKey: "lesson", rows: [], renderRow: noop, empty: createElement(AgentThread.Empty, null, "No turns yet") };
  const html = renderToStaticMarkup(createElement(AgentThread, null, createElement(AgentThread.Viewport, props)));
  assert.match(html, /data-slot="ai-thread"/);
  assert.match(html, /max-w-\[48rem\]/);
  assert.match(html, /scrollbar-width:thin/);
  assert.match(html, /role="log"[^>]*><\/div><div[^>]*data-slot="ai-thread-empty"[^>]*>No turns yet/);
  const fill = renderToStaticMarkup(createElement(AgentThread.Viewport, {
    ...props, layout: "fill", thinScrollbar: false, rows: [{ id: "q" }], renderRow: () => "Question",
  }));
  assert.match(fill, /data-message-id="q"[^>]*>Question/);
  assert.doesNotMatch(fill, /max-w-\[48rem\]|scrollbar-width:thin|No turns yet/);
});

test("end pill announces unread messages and caps its visual count", () => {
  const props = { label: "Latest", onClick: noop };
  const empty = renderToStaticMarkup(createElement(MessageScrollerEndButton, props));
  assert.match(empty, /rounded-full.*lucide-arrow-down.*Latest/);
  assert.doesNotMatch(empty, /message-scroller-unread-count/);
  const unread = renderToStaticMarkup(createElement(MessageScrollerEndButton, { ...props, unreadCount: 101 }));
  assert.match(unread, /aria-label="Latest，101 条新消息"/);
  assert.match(unread, /aria-hidden="true" data-slot="message-scroller-unread-count"[^>]*>99\+<\/span>/);
});

test("icon-only actions preserve accessible names, copied feedback and disabled reasons", () => {
  const html = renderToStaticMarkup(createElement(MessageActions, {
    iconOnly: true, copied: true, onAction: noop,
    actions: [
      { intent: { kind: "copy", source }, label: "Copy", availability: "enabled" },
      { intent: { kind: "regenerate-message", source, sourceVersion: "1" }, label: "Regenerate", availability: "disabled", reason: "No edit permission" },
    ],
    domainActions: createElement("button", { type: "button", "aria-label": "Edit original" }),
  }));
  assert.match(html, /aria-label="已复制"[^>]*><svg[^>]*lucide-check/);
  assert.match(html, /aria-label="Regenerate"[^>]*aria-disabled="true"[^>]*aria-describedby="([^"]+)"[^>]*><svg[^>]*lucide-rotate-ccw/);
  assert.match(html, /<span id="[^"]+" class="sr-only">No edit permission<\/span>/);
  assert.match(html, /aria-label="Edit original"/);
});
