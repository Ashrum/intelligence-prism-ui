import assert from "node:assert/strict";
import test from "node:test";
import { prepareComposerClipboard } from "../src/ai/draft.ts";

test("clipboard exports fixed reference keys only while the current policy allows it", () => {
  let canExport = true;
  const key = { id: "lesson-guide", version: "v3" };
  const policy = {
    resolveReference: (candidate: typeof key) => canExport && candidate.id === key.id && candidate.version === key.version
      ? { ...key, label: "Private teacher note" }
      : null,
    canCopyReference: () => canExport,
    unavailableReferenceLabel: "引用不可用",
  };
  const value = [
    { type: "text" as const, text: "前文 " },
    { type: "mention" as const, id: JSON.stringify([key.id, key.version]), label: "Private teacher note", trigger: "@", kind: key.id, data: key.version },
    { type: "text" as const, text: " 后文" },
  ];

  const allowed = prepareComposerClipboard(value.flatMap((part) => part.type === "text"
    ? [part]
    : [{ type: "reference" as const, id: part.kind!, version: part.data! }]), policy.resolveReference, policy.canCopyReference);
  assert.equal(allowed.text, "前文 [引用] 后文");
  assert.deepEqual(allowed.parts, [
    { type: "text", text: "前文 " },
    { type: "reference", id: key.id, version: key.version },
    { type: "text", text: " 后文" },
  ]);

  canExport = false;
  const denied = prepareComposerClipboard(value.flatMap((part) => part.type === "text"
    ? [part]
    : [{ type: "reference" as const, id: part.kind!, version: part.data! }]), policy.resolveReference, policy.canCopyReference);
  assert.equal(denied.text, "前文 [引用] 后文");
  assert.deepEqual(denied.parts, [
    { type: "text", text: "前文 " },
    { type: "text", text: "[引用]" },
    { type: "text", text: " 后文" },
  ]);
  assert.doesNotMatch(JSON.stringify(denied.parts), /lesson-guide|Private teacher note|v3/);
});
