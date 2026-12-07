import assert from "node:assert/strict";
import { test } from "node:test";
import { captureComposerSubmission, clearAcceptedComposerDraft, type ComposerDraft } from "../src/ai/draft.ts";

const draft: ComposerDraft = {
  schemaVersion: 1,
  address: { scopeKey: "school-a", sessionId: "thread-a", branchId: "main", draftId: "draft-a" },
  revision: 5,
  parts: [
    { type: "text", text: "先解释" },
    { type: "reference", id: "lesson", version: "v3" },
    { type: "text", text: "，再比较。" },
    { type: "reference", id: "worksheet", version: "v1" },
  ],
  attachments: [
    { id: "ready", name: "lesson.pdf", status: "ready" },
    { id: "failed", name: "worksheet.pdf", status: "failed", error: { message: "网络超时", retryable: true } },
  ],
};
const mode = { mode: "text-only" } as const;

test("text-only captures ordinary text in order with zero attachments and leaves the legacy shape intact", () => {
  const legacy = captureComposerSubmission(draft, "legacy");
  assert.equal(Object.hasOwn(legacy, "mode"), false);
  assert.deepEqual(legacy.parts, draft.parts);
  assert.deepEqual(legacy.attachmentIds, ["ready", "failed"]);
  const intent = captureComposerSubmission(draft, "text", mode);
  assert.equal(intent.mode, "text-only");
  assert.deepEqual(intent.parts, [{ type: "text", text: "先解释" }, { type: "text", text: "，再比较。" }]);
  assert.deepEqual(intent.attachmentIds, []);
  assert.notEqual(intent.parts[0], draft.parts[0]);
  assert.notEqual(intent.identity.address, draft.address);
});

test("only a matching accepted receipt clears text once and leaves all attached items and references", () => {
  const { identity } = captureComposerSubmission(draft, "text", mode);
  const acknowledged = { identity, status: "accepted" } as const;
  const current = clearAcceptedComposerDraft(draft, identity, acknowledged, mode);
  assert.equal(current.revision, draft.revision + 1);
  assert.deepEqual(current.parts, [draft.parts[1], draft.parts[3]]);
  assert.equal(current.attachments, draft.attachments);
  assert.equal(clearAcceptedComposerDraft(current, identity, acknowledged, mode), current);
  for (const field of ["scopeKey", "sessionId", "branchId", "draftId"] as const) {
    const another = { ...draft, address: { ...draft.address, [field]: "other" } };
    assert.equal(clearAcceptedComposerDraft(another, identity, acknowledged, mode), another);
  }
  assert.equal(clearAcceptedComposerDraft(draft, identity, {
    ...acknowledged, identity: { ...identity, submissionId: "different" },
  }, mode), draft);
  assert.equal(clearAcceptedComposerDraft(draft, identity, { identity, status: "failed" }, mode), draft);
});

test("an accepted text-only receipt leaves an attachment-only draft; normal receipt still clears all", () => {
  const withoutReferences = { ...draft, parts: draft.parts.filter((part) => part.type === "text") };
  const { identity } = captureComposerSubmission(withoutReferences, "text", mode);
  const receipt = { identity, status: "accepted" } as const;
  assert.deepEqual(clearAcceptedComposerDraft(withoutReferences, identity, receipt, mode), {
    ...withoutReferences, revision: draft.revision + 1, parts: [],
  });
  assert.deepEqual(clearAcceptedComposerDraft(withoutReferences, identity, receipt), {
    ...withoutReferences, revision: draft.revision + 1, parts: [], attachments: [],
  });
});

test("dispatch options are immutable, belong to their submission, and survive text-only retries", () => {
  const toolIds = ["lookup", "outline"];
  const selection = { modelId: "model-a", effortId: "low", responseStyleId: "brief", toolIds };
  const intent = captureComposerSubmission(draft, "text", { ...mode, selection });

  selection.modelId = "model-b";
  toolIds.splice(0, 1);
  assert.deepEqual(intent.options, {
    modelId: "model-a", effortId: "low", responseStyleId: "brief", toolIds: ["lookup", "outline"],
  });
  assert.ok(Object.isFrozen(intent.options));
  assert.ok(Object.isFrozen(intent.options?.toolIds));
  assert.equal(Object.hasOwn(captureComposerSubmission(draft, "legacy"), "options"), false);

  const retry = captureComposerSubmission(draft, "retry", { mode: intent.mode, selection: intent.options });
  assert.equal(retry.mode, "text-only");
  assert.deepEqual(retry.options, intent.options);
  assert.notEqual(retry.options, intent.options);
  assert.deepEqual(retry.attachmentIds, []);
});
