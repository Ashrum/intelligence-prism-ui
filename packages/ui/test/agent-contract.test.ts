import assert from "node:assert/strict";
import { test } from "node:test";
import { createElement } from "react";
import { renderToStaticMarkup } from "react-dom/server";
import {
  Composer, Confirmation, GenerationControls, Message, MessageActions, MessageScroller, Reasoning, Tool,
  type AgentAttemptIdentity, type AgentConfirmationIdentity, type AgentMessageIdentity, type ComposerDraft,
  type ConfirmationProps,
} from "@ole/ui/ai";

const run = { conversationId: "conversation", branchId: "branch", runId: "run" };
const attempt: AgentAttemptIdentity = { run, attemptId: "attempt" };
const target: AgentConfirmationIdentity = { run, confirmationId: "confirmation", version: "v2" };
const source: AgentMessageIdentity = { conversationId: "conversation", branchId: "branch", messageId: "message" };
const noop = () => {};

test("generation controls expose unavailable reasons and keep busy labels out of live regions", () => {
  const html = renderToStaticMarkup(createElement(GenerationControls, {
    actions: [
      { intent: { kind: "stop-generation", attempt }, label: "Stop", availability: "enabled" },
      { intent: { kind: "retry-attempt", attempt }, label: "Retry", availability: "disabled", reason: "Await the original result" },
      { intent: { kind: "check-stop-receipt", attempt, operationId: "original-stop" }, label: "Check", availability: "in-progress", busyLabel: "Checking" },
    ],
    onAction: noop,
  }));

  assert.match(html, /<button[^>]+type="button"[^>]*>Stop<\/button>/);
  const reasonId = html.match(/<button[^>]+aria-disabled="true"[^>]+aria-describedby="([^"]+)"[^>]*>Retry<\/button>/)?.[1];
  assert.ok(reasonId);
  assert.ok(html.includes(`id="${reasonId}"`));
  assert.match(html, />Await the original result<\/span>/);
  assert.match(html, /<button(?=[^>]*aria-busy="true")(?=[^>]*aria-disabled="true")[^>]*>Checking<\/button>/);
  assert.doesNotMatch(html, /aria-live|role="status"|original-stop/);
  assert.equal(renderToStaticMarkup(createElement(GenerationControls, { actions: [], onAction: noop })), "");
});

test("message actions follow the old footer and accept domain actions beside copy", () => {
  const actionGroup = createElement(MessageActions, {
    actions: [{ intent: { kind: "copy", source }, label: "Copy message", availability: "enabled" }],
    onAction: noop,
    domainActions: createElement("button", { type: "button" }, "Read source"),
  });
  const html = renderToStaticMarkup(createElement(Message, {
    id: "reply", footer: createElement("button", { type: "button" }, "Old footer"), messageActions: actionGroup,
  }, "Reply body"));

  assert.match(html, /<article[^>]+id="reply"/);
  assert.match(html, />Reply body<\/div><footer.*>Old footer<\/button><div[^>]+data-slot="ai-message-bar"[^>]*><div[^>]+data-slot="ai-message-actions".*>Copy message<\/button>.*>Read source<\/button>.*<\/footer>/);
});

test("reasoning defaults to disclosure for streaming and honors controlled and initial overrides", () => {
  for (const [phase, label, expanded] of [
    ["streaming", "推理中", true], ["complete", "推理已完成", false], ["interrupted", "推理已中断", false],
  ] as const) {
    const html = renderToStaticMarkup(createElement(Reasoning, { title: "Reasoning", phase }, "Reasoning detail"));
    assert.ok(html.includes(label));
    assert.match(html, new RegExp(`aria-expanded="${expanded}"`));
    assert.doesNotMatch(html, /aria-live|role="status"/);
  }
  const controlled = renderToStaticMarkup(createElement(Reasoning, { title: "Reasoning", phase: "streaming", open: false }, "Detail"));
  const defaulted = renderToStaticMarkup(createElement(Reasoning, { title: "Reasoning", phase: "complete", defaultOpen: true }, "Detail"));
  assert.match(controlled, /aria-expanded="false"/);
  assert.match(defaulted, /aria-expanded="true"/);
});

test("a structured tool keeps partial and complete fields and supplemental children as readable text", () => {
  const html = renderToStaticMarkup(createElement(Tool, {
    title: "Review tool", defaultOpen: true, state: { label: "Legacy tool state" },
    toolCall: {
      identity: { attempt, toolCallId: "tool" }, status: "failed",
      input: { state: "complete", text: "<input>" }, output: { state: "partial", text: "<script>" }, detail: "可读详情",
    },
  }, "Supplement"));

  for (const text of ["工具执行失败", "输入", "&lt;input&gt;", "输出 · 接收中", "&lt;script&gt;", "可读详情", "Supplement"]) {
    assert.ok(html.includes(text), text);
  }
  assert.doesNotMatch(html, /Legacy tool state|<script|role="status"/);
  const uncertain = renderToStaticMarkup(createElement(Tool, {
    title: "Review tool", toolCall: { identity: { attempt, toolCallId: "tool" }, status: "unknown" },
  }));
  assert.match(uncertain, /<span[^>]+\bbg-warning\b[^>]*>工具结果未确认<\/span>/);
  const legacy = renderToStaticMarkup(createElement(Tool, { title: "Review tool", defaultOpen: true, state: { label: "Legacy tool state" } }, "Old detail"));
  assert.match(legacy, /Legacy tool state.*Old detail/);
});

test("confirmation keeps legacy semantics and only renders host actions in structured mode", () => {
  const legacy: ConfirmationProps = { title: "Approval", state: "pending", statusLabel: "Pending", onDecision: noop };
  const oldHtml = renderToStaticMarkup(createElement(Confirmation, legacy));
  assert.match(oldHtml, /role="status"[^>]*>Pending/);
  assert.match(oldHtml, /<button[^>]+type="button"[^>]*>拒绝<\/button>.*<button[^>]+type="button"[^>]*>批准<\/button>/);
  const submitting = renderToStaticMarkup(createElement(Confirmation, { ...legacy, state: "submitting" }));
  assert.match(submitting, /aria-busy="true"/);
  assert.equal([...submitting.matchAll(/<button[^>]+\sdisabled=""/g)].length, 2);

  const extended: ConfirmationProps = {
    ...legacy, statusLabel: "Uncertain withdrawal", announcement: "off",
    confirmation: { model: { state: "uncertain", operation: "withdrawal", identity: target } },
  };
  const readOnly = renderToStaticMarkup(createElement(Confirmation, extended));
  assert.match(readOnly, /Uncertain withdrawal/);
  assert.doesNotMatch(readOnly, /<button|role="status"|aria-live/);
  const notAccepted = renderToStaticMarkup(createElement(Confirmation, {
    ...extended, statusLabel: "Approval not accepted", confirmation: { model: { state: "not-accepted", identity: target } },
  }));
  assert.match(notAccepted, /<span[^>]+\bbg-warning\b[^>]*>Approval not accepted<\/span>/);
  const active = renderToStaticMarkup(createElement(Confirmation, {
    ...extended,
    confirmation: {
      model: { state: "uncertain", operation: "withdrawal", identity: target },
      controls: {
        actions: [{
          intent: { kind: "check-approval-receipt", target, operation: "withdrawal", operationId: "withdrawal-1" },
          availability: "enabled", label: "Check original withdrawal",
        }],
        onAction: noop,
      },
    },
  }));
  assert.match(active, /<button[^>]+type="button"[^>]*>Check original withdrawal<\/button>/);
  assert.doesNotMatch(active, /批准|拒绝|withdrawal-1/);
});

test("scroller can disable its live region while keeping log semantics", () => {
  const props = { conversationKey: "thread", rows: [{ id: "row" }], renderRow: () => "Message" };
  const implicit = renderToStaticMarkup(createElement(MessageScroller, props));
  const quiet = renderToStaticMarkup(createElement(MessageScroller, { ...props, announcement: "off" }));
  assert.match(implicit, /role="log" aria-relevant="additions"/);
  assert.doesNotMatch(implicit, /aria-live/);
  assert.match(quiet, /role="log" aria-relevant="additions" aria-live="off"/);
});

test("composer's generation controls are non-submit buttons inside the form", () => {
  const draft: ComposerDraft = {
    schemaVersion: 1, address: { scopeKey: "scope", sessionId: "conversation", branchId: "branch", draftId: "draft" },
    revision: 1, parts: [{ type: "reference", id: "unreadable", version: "v1" }], attachments: [],
  };
  const controls = createElement(GenerationControls, {
    actions: [{ intent: { kind: "stop-generation", attempt }, label: "Stop generation", availability: "enabled" }], onAction: noop,
  });
  const html = renderToStaticMarkup(createElement(Composer, {
    draft, resolveReference: () => null, onPartsChange: noop, onSubmit: noop,
    generationControls: controls, submissionFeedback: "host",
  }));
  assert.match(html, /<form[^>]*>.*<button[^>]+type="button"[^>]*>Stop generation<\/button>.*<\/form>/);
  assert.match(html, /role="status"[^>]*>引用不可用/);
});
