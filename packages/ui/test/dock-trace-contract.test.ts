import assert from "node:assert/strict";
import { test } from "node:test";
import { createElement as h } from "react";
import { renderToStaticMarkup as render } from "react-dom/server";
import { AgentComposer, Composer, ExecutionTrace, type ComposerContextItem, type ComposerDraft } from "@ole/ui/ai";

const draft: ComposerDraft = { schemaVersion: 1, revision: 0, address: { scopeKey: "s", sessionId: "s", branchId: "b", draftId: "d" },
  parts: [{ type: "text", text: "Question" }, { type: "reference", id: "r", version: "v" }], attachments: [] };
const base = { draft, resolveReference: () => null, onPartsChange() {}, onSubmit() {} };
const items: readonly ComposerContextItem[] = ["A", "B", "C", "D"].map(id => ({ id, label: id }));

test("public bare dock provides a single form, readable scope disclosure and the send action", () => {
  const html = render(h(Composer, { ...base, appearance: "dock", contextItems: items }));
  assert.match(html, /data-composer-appearance="dock"/);
  assert.equal((html.match(/<form\b/g) ?? []).length, 1);
  assert.match(html, /aria-label="查看其余 2 项范围"/);
  assert.match(html, /data-slot="composer-context"/);
  assert.match(html, /aria-label="发送"/);
});
test("dock+host keeps unavailable reference visible without a second live region; conversation retains existing feedback", () => {
  const dock = render(h(Composer, { ...base, appearance: "dock", submissionFeedback: "host" }));
  assert.match(dock, /<p\b[^>]*>引用不可用<\/p>/);
  assert.doesNotMatch(dock, /<p\b[^>]*(?:role="status"|aria-live=)[^>]*>引用不可用/);
  const ordinary = render(h(AgentComposer, { ...base, preset: "teaching", appearance: "conversation", submissionFeedback: "host" }));
  assert.match(ordinary, /<p\b[^>]*role="status"[^>]*>引用不可用/);
});
test("AgentComposer defaults to a compact editor, keeps host limits and omits idle expansion controls", () => {
  const props = { ...base, draft: { ...draft, parts: draft.parts.slice(0, 1) } };
  const conversation = render(h(AgentComposer, { ...props, appearance: "conversation" }));
  assert.match(conversation, /--composer-max-height:140px/);
  assert.doesNotMatch(conversation, /展开输入区|收起输入区|data-draft-expanded=/);
  assert.match(render(h(AgentComposer, { ...props, maxInputHeight: "7rem" })), /--composer-max-height:7rem/);
  assert.doesNotMatch(render(h(Composer, { ...props, appearance: "dock" })), /data-slot="composer-editor"/);
});
test("ExecutionTrace stays visible in off mode and polite by default", () => {
  const props = { title: "任务", state: "running" as const, open: true };
  const silent = render(h(ExecutionTrace, { ...props, announcement: "off" }, "步骤"));
  assert.match(silent, /思考中/);
  assert.doesNotMatch(silent, /aria-live="(?:assertive|polite)"/);
  assert.match(render(h(ExecutionTrace, props)), /aria-live="polite">思考中/);
});
test("Trace constrains long details and suppresses stable streaming transitions only when requested", () => {
  const props = { title: "长标题", state: "running" as const, open: true };
  const contained = render(h(ExecutionTrace, { ...props, containDetails: true, streaming: true }, "步骤"));
  assert.match(contained, /overflow-y-auto overscroll-y-contain/);
  assert.match(contained, /truncate[^>]*>长标题/);
  assert.match(contained, /not-data-starting-style:not-data-ending-style:transition-none/);
  assert.doesNotMatch(render(h(ExecutionTrace, props, "步骤")), /overscroll-y-contain|not-data-starting-style/);
});
