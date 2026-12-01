export interface ComposerReferenceKey {
  id: string;
  version: string;
}

export interface ComposerReference extends ComposerReferenceKey {
  label: string;
}

export type ComposerReferenceResolver = (key: ComposerReferenceKey) => ComposerReference | null;

export type ComposerPart =
  | { type: "text"; text: string }
  | ({ type: "reference" } & ComposerReferenceKey);

export interface ComposerAttachment {
  id: string;
  name: string;
  status: "checking" | "uploading" | "ready" | "failed";
}

export interface ComposerDraftAddress {
  scopeKey: string;
  sessionId: string;
  branchId: string;
  draftId: string;
}

export interface ComposerDraft {
  schemaVersion: 1;
  address: ComposerDraftAddress;
  revision: number;
  parts: readonly ComposerPart[];
  attachments: readonly ComposerAttachment[];
}

export interface ComposerSubmissionIdentity {
  address: ComposerDraftAddress;
  revision: number;
  submissionId: string;
}

export interface ComposerSubmitIntent {
  identity: ComposerSubmissionIdentity;
  parts: readonly ComposerPart[];
  attachmentIds: readonly string[];
}

export interface ComposerReceipt {
  identity: ComposerSubmissionIdentity;
  status: "accepted" | "failed";
}

function sameAddress(left: ComposerDraftAddress, right: ComposerDraftAddress) {
  return left.scopeKey === right.scopeKey && left.sessionId === right.sessionId &&
    left.branchId === right.branchId && left.draftId === right.draftId;
}

export function resolveFixedReference(
  key: ComposerReferenceKey,
  resolve: ComposerReferenceResolver,
): ComposerReference | null {
  const reference = resolve(key);
  return reference?.id === key.id && reference.version === key.version ? reference : null;
}

export function hasAvailableComposerReferences(
  parts: readonly ComposerPart[],
  resolve: ComposerReferenceResolver,
): boolean {
  return parts.every((part) => part.type !== "reference" || resolveFixedReference(part, resolve) !== null);
}

export function prepareComposerClipboard(
  parts: readonly ComposerPart[],
  resolve: ComposerReferenceResolver,
  canCopyReference?: (key: ComposerReferenceKey) => boolean,
): { text: string; parts: readonly ComposerPart[] } {
  const safeParts = parts.flatMap<ComposerPart>((part) => {
    if (part.type !== "reference") return [part];
    return canCopyReference?.(part) && resolveFixedReference(part, resolve)
      ? [{ type: "reference", id: part.id, version: part.version }]
      : [{ type: "text", text: "[引用]" }];
  });
  return {
    text: safeParts.map((part) => part.type === "text" ? part.text : "[引用]").join(""),
    parts: safeParts,
  };
}

export function captureComposerSubmission(draft: ComposerDraft, submissionId: string): ComposerSubmitIntent {
  return {
    identity: { address: { ...draft.address }, revision: draft.revision, submissionId },
    parts: draft.parts.map((part) => ({ ...part })),
    attachmentIds: draft.attachments.map(({ id }) => id),
  };
}

/** Call with the original draft and a pending identity retained by the host. */
export function clearAcceptedComposerDraft(
  draft: ComposerDraft,
  pending: ComposerSubmissionIdentity,
  receipt: ComposerReceipt,
): ComposerDraft {
  const { identity } = receipt;
  if (receipt.status !== "accepted" || identity.submissionId !== pending.submissionId ||
      identity.revision !== pending.revision || draft.revision !== pending.revision ||
      !sameAddress(identity.address, pending.address) || !sameAddress(draft.address, pending.address)) {
    return draft;
  }
  return { ...draft, revision: draft.revision + 1, parts: [], attachments: [] };
}
