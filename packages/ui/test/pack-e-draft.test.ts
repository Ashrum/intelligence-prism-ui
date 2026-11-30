import assert from "node:assert/strict";
import { test } from "node:test";
import {
  captureComposerSubmission, clearAcceptedComposerDraft,
  type ComposerDraft, type ComposerReceipt,
} from "@ole/ui/ai";
import { hasAvailableComposerReferences } from "../src/ai/draft.ts";

const draft: ComposerDraft = {
  schemaVersion: 1,
  address: { scopeKey: "school-a", sessionId: "thread-a", branchId: "main", draftId: "draft-a" },
  revision: 7,
  parts: [{ type: "text", text: "请检查这一段" }, { type: "reference", id: "asset", version: "v3" }],
  attachments: [{ id: "pdf", name: "sample.pdf", status: "ready" }],
};

test("accepted Composer receipts clear only the originally submitted draft revision and operation", () => {
  const intent = captureComposerSubmission(draft, "submit-1");
  const accepted: ComposerReceipt = { identity: intent.identity, status: "accepted" };
  const after = clearAcceptedComposerDraft(draft, intent.identity, accepted);
  assert.equal(after.revision, 8);
  assert.deepEqual(after.parts, []);
  assert.deepEqual(after.attachments, []);
  assert.equal(draft.parts.length, 2);
  assert.notEqual(intent.parts, draft.parts);
  assert.notEqual(intent.parts[1], draft.parts[1]);
  assert.notEqual(intent.identity.address, draft.address);
  assert.deepEqual(intent.attachmentIds, ["pdf"]);

  for (const changed of [
    { ...draft, address: { ...draft.address, scopeKey: "school-b" } },
    { ...draft, address: { ...draft.address, sessionId: "thread-b" } },
    { ...draft, address: { ...draft.address, branchId: "retry-branch" } },
    { ...draft, address: { ...draft.address, draftId: "same-text-new-draft" } },
    { ...draft, revision: 8, attachments: [] },
  ]) assert.equal(clearAcceptedComposerDraft(changed, intent.identity, accepted), changed);

  const otherOperation = { ...accepted, identity: { ...accepted.identity, submissionId: "submit-2" } };
  assert.equal(clearAcceptedComposerDraft(draft, intent.identity, otherOperation), draft);
  assert.equal(clearAcceptedComposerDraft(draft, intent.identity, { ...accepted, status: "failed" }), draft);
});

test("submission re-resolves fixed references immediately before dispatch", () => {
  let visible = true;
  const parts = [{ type: "reference" as const, id: "guide", version: "v3" }];
  const resolve = (key: { id: string; version: string }) =>
    visible && key.id === "guide" && key.version === "v3"
      ? { ...key, label: "Review guide" }
      : null;

  assert.equal(hasAvailableComposerReferences(parts, resolve), true);
  visible = false;
  assert.equal(hasAvailableComposerReferences(parts, resolve), false);
  visible = true;
  assert.equal(hasAvailableComposerReferences(parts, (key) => ({ ...key, version: "v4", label: "New version" })), false);
});
