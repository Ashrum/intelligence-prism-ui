import assert from "node:assert/strict";
import { test } from "node:test";
import { createElement, type ComponentProps } from "react";
import { renderToStaticMarkup } from "react-dom/server";
import { Composer, type ComposerDraft, type ComposerQueuedMessage } from "@ole/ui/ai";
import { captureFilePaste, queueActions } from "../src/ai/composer-interactions.ts";

test("a file paste is consumed once, without suppressing text or a later deliberate paste", () => {
  const file = new File(["image"], "image.png", { type: "image/png" });
  const pasted: File[] = [];
  const add = (files: readonly File[]) => pasted.push(...files);
  const event = { defaultPrevented: false, clipboardData: { files: [file] }, preventDefault() { this.defaultPrevented = true; } };
  captureFilePaste(event, add);
  captureFilePaste(event, add);
  assert.deepEqual(pasted, [file]);
  captureFilePaste({ ...event, defaultPrevented: false }, add);
  assert.equal(pasted.length, 2);
  const text = { ...event, defaultPrevented: false, clipboardData: { files: [] } };
  captureFilePaste(text, add);
  assert.equal(text.defaultPrevented, false);
});

const draft: ComposerDraft = { schemaVersion: 1, revision: 0, parts: [], attachments: [],
  address: { scopeKey: "test", sessionId: "s", branchId: "b", draftId: "d" } };

test("attached context enables Send on an empty draft without bypassing submission guards", () => {
  const send = (props: Partial<ComponentProps<typeof Composer>>) => {
    const html = renderToStaticMarkup(createElement(Composer, {
      draft, resolveReference: () => null, onPartsChange() {}, onSubmit() {}, ...props,
    }));
    const button = html.match(/<button[^>]*data-slot="composer-submit"[^>]*>/)?.[0];
    assert.ok(button);
    return button;
  };
  const contextItems = [{ id: "material", label: "课堂练习" }];
  assert.match(send({ contextItems: [] }), /aria-disabled="true"/);
  assert.doesNotMatch(send({ contextItems }), / (?:aria-)?disabled=/);
  assert.match(send({ contextItems, submitDisabled: true }), /aria-disabled="true"/);
  assert.match(send({ contextItems, readOnly: true }), /aria-disabled="true"/);
  assert.match(send({ contextItems, draft: { ...draft, attachments: [
    { id: "a", name: "a.pdf", status: "uploading" },
  ] } }), /aria-disabled="true"/);
});

function render(...queuedMessages: ComposerQueuedMessage[]) {
  return renderToStaticMarkup(createElement(Composer, { draft, queuedMessages, resolveReference: () => null,
    onPartsChange() {}, onSubmit() {}, draftActions: "下一稿" }));
}

test("only readable paused items resume, locks disable mutations, and legacy queues still collapse", () => {
  const item: ComposerQueuedMessage = { id: "a", text: "私有内容", status: "paused", scopeLabel: "班级",
    onResume() {}, onEdit() {}, onWithdraw() {} };
  assert.equal(queueActions(item, false, false).resume, true);
  assert.match(render(item), /继续发送/);
  assert.equal(queueActions(item, false, true).resume, false);
  assert.equal(queueActions(item, true, false).resume, false);
  for (const status of ["locked", "sending"] as const) {
    const locked = { ...item, status };
    assert.deepEqual(queueActions(locked, false, false), { resume: false, edit: false, withdraw: false, send: false });
    assert.doesNotMatch(render(locked), /继续发送/);
  }
  assert.doesNotMatch(render({ ...item, scopeUnavailable: true }), /私有内容|班级|继续发送|编辑待发消息/);
  const legacy = render({ id: "1", text: "第一项" }, { id: "2", text: "第二项" });
  assert.match(legacy, /排队中 \(2\)/);
  assert.match(legacy, /其余 1 条待发消息/);
  assert.match(legacy, /composer-draft-actions/);
});

test("direct queue offers a second submit only for plain text and steer only on available queued items", () => {
  const toolbar = (value: ComposerDraft) => renderToStaticMarkup(createElement(Composer, {
    draft: value, appearance: "conversation", resolveReference: () => null,
    activeGeneration: { onStop() {}, queueLabel: "发送入队", queueAsSend: true },
    onPartsChange() {}, onSubmit() {},
  }));
  const text: ComposerDraft = { ...draft, parts: [{ type: "text", text: "下一题" }] };
  const html = toolbar(text);
  assert.match(html, /aria-label="停止生成"/);
  assert.match(html, /aria-label="发送入队"/);
  for (const value of [draft, { ...text, attachments: [{ id: "a", name: "a.png", status: "ready" as const }] }]) {
    assert.doesNotMatch(toolbar(value), /发送入队/);
  }
  const item: ComposerQueuedMessage = { id: "a", text: "继续", status: "queued", onSteer() {} };
  assert.match(render(item), /立即发送/);
  for (const status of ["sending", "locked", "paused"] as const) assert.doesNotMatch(render({ ...item, status }), /立即发送/);
  assert.doesNotMatch(render({ ...item, scopeUnavailable: true }), /立即发送/);
  for (const [status, hint] of [["uploading", "34%"], ["failed", "重试"], ["ready", "已就绪"]] as const) {
    assert.ok(toolbar({ ...text, attachments: [{ id: "a", name: "a.png", kind: "image",
      status, progress: 34, error: status === "failed" ? { message: "请重试", retryable: true } : undefined }] }).includes(
        status === "failed" ? "失败" : hint));
  }
});
