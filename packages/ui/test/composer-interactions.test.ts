import assert from "node:assert/strict";
import { test } from "node:test";
import { createElement } from "react";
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
