export interface ComposerReferenceKey {
  id: string;
  version: string;
}

export interface ComposerReference extends ComposerReferenceKey {
  label: string;
  sourceLabel?: string;
  typeLabel?: string;
  searchTerms?: readonly string[];
}

export type ComposerReferenceResolver = (key: ComposerReferenceKey) => ComposerReference | null;

export type ComposerPart =
  | { type: "text"; text: string }
  | ({ type: "reference" } & ComposerReferenceKey);

export interface ComposerAttachment {
  id: string;
  name: string;
  status: "checking" | "uploading" | "ready" | "failed";
  error?: { message: string; retryable?: boolean };
  /** Measured transfer percentage. Completion still requires a receipt. */
  progress?: number;
  meta?: string;
  /** Optional media kind hint when a raw File object is not retained locally. */
  kind?: "image" | "audio" | "file";
  /** Optional thumbnail/preview URL for image attachments without a local File. */
  previewUrl?: string;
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

export interface ComposerRequestOptions {
  readonly modelId?: string;
  /** Explicit Thinking request for hosts that offer this mode. */
  readonly thinking?: boolean;
  readonly effortId?: string;
  readonly toolIds?: readonly string[];
  readonly responseStyleId?: string;
}

export interface ComposerSubmitIntent {
  identity: ComposerSubmissionIdentity;
  parts: readonly ComposerPart[];
  attachmentIds: readonly string[];
  mode?: "text-only";
  readonly options?: ComposerRequestOptions;
}

export interface ComposerSubmissionOptions {
  mode: "text-only";
}

export interface ComposerReceipt {
  identity: ComposerSubmissionIdentity;
  status: "accepted" | "failed";
}

export function composerIdentityMatches(
  left: ComposerSubmissionIdentity,
  right: ComposerSubmissionIdentity,
): boolean {
  return left.submissionId === right.submissionId && left.revision === right.revision &&
    sameAddress(left.address, right.address);
}

function sameAddress(left: ComposerDraftAddress, right: ComposerDraftAddress) {
  return left.scopeKey === right.scopeKey && left.sessionId === right.sessionId &&
    left.branchId === right.branchId && left.draftId === right.draftId;
}

export function composerRevisionKey({ address, revision }: Pick<ComposerDraft, "address" | "revision">): string {
  const { scopeKey, sessionId, branchId, draftId } = address;
  return JSON.stringify([scopeKey, sessionId, branchId, draftId, revision]);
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

export function captureComposerSubmission(
  draft: ComposerDraft,
  submissionId: string,
  options?: Partial<ComposerSubmissionOptions> & { selection?: ComposerRequestOptions },
): ComposerSubmitIntent {
  const textOnly = options?.mode === "text-only";
  const selection = options?.selection;
  const requestOptions = selection && Object.freeze({ ...selection,
    ...(selection.toolIds ? { toolIds: Object.freeze([...selection.toolIds]) } : {}),
  });
  return {
    identity: { address: { ...draft.address }, revision: draft.revision, submissionId },
    parts: draft.parts.filter((part) => !textOnly || part.type === "text").map((part) => ({ ...part })),
    attachmentIds: textOnly ? [] : draft.attachments.map(({ id }) => id),
    ...(textOnly ? { mode: "text-only" } : {}),
    ...(requestOptions ? { options: requestOptions } : {}),
  };
}

/** Apply the pending identity and mode retained from the original dispatch. */
export function clearAcceptedComposerDraft(
  draft: ComposerDraft,
  pending: ComposerSubmissionIdentity,
  receipt: ComposerReceipt,
  options?: ComposerSubmissionOptions,
): ComposerDraft {
  if (receipt.status !== "accepted" || !composerIdentityMatches(receipt.identity, pending) ||
      draft.revision !== pending.revision || !sameAddress(draft.address, pending.address)) {
    return draft;
  }
  if (options?.mode === "text-only") {
    return { ...draft, revision: draft.revision + 1, parts: draft.parts.filter((part) => part.type !== "text") };
  }
  return { ...draft, revision: draft.revision + 1, parts: [], attachments: [] };
}
