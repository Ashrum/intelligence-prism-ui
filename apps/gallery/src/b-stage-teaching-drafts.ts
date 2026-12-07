import type { AgentComposerPreset, ComposerAttachment, ComposerDraft, ComposerRequestOptions } from "@ole/ui/ai";

export type LocalTeachingAttachment = ComposerAttachment & { localReceipt?: { fileId: string; attemptId: string } };
export type RecoveredOptions = { preset: AgentComposerPreset; request?: ComposerRequestOptions };

export function hasLocalAttachmentReceipt(attachment: LocalTeachingAttachment) {
  const receipt = attachment.localReceipt;
  return receipt?.fileId === attachment.id && typeof receipt.attemptId === "string" && receipt.attemptId.length > 0;
}

export const teachingSessions = { project: "项目材料", teaching: "教学备课" };
export type TeachingSession = keyof typeof teachingSessions;

export type TeachingDrafts = {
  activeDraft: string;
  parkedDraft?: string;
  activeSettings?: RecoveredOptions;
  parkedSettings?: RecoveredOptions;
  drafts: Record<string, ComposerDraft>;
  recovered?: Record<string, RecoveredOptions>;
};

type StoredDraft = Pick<ComposerDraft, "revision" | "parts" | "attachments">;
type StoredSession = Omit<TeachingDrafts, "drafts"> & { drafts: Record<string, StoredDraft> };
type StoredWorkspace = {
  session: TeachingSession;
  conversations: Record<TeachingSession, StoredSession>;
};

const storageKey = "ole-gallery-agent-composer-drafts-v1";

export function newTeachingDraft(sessionId: TeachingSession, draftId: string): ComposerDraft {
  return {
    schemaVersion: 1,
    address: { scopeKey: "gallery-agent-composer", sessionId, branchId: "main", draftId },
    revision: 0,
    parts: [],
    attachments: [],
  };
}

export function newTeachingDrafts(session: TeachingSession): TeachingDrafts {
  return { activeDraft: "next", drafts: { next: newTeachingDraft(session, "next") } };
}

function restoreAttachment(attachment: LocalTeachingAttachment): LocalTeachingAttachment {
  if (attachment.status === "failed") return attachment;
  if ((attachment.status === "ready" || attachment.status === "checking") && hasLocalAttachmentReceipt(attachment)) {
    return { ...attachment, status: "checking" };
  }
  return {
    ...attachment, status: "failed", localReceipt: undefined,
    error: { message: "没有可核对的本地接收凭据，请重新选择文件。", retryable: false },
  };
}

function restoreConversation(session: TeachingSession, stored: StoredSession): TeachingDrafts {
  const drafts = Object.fromEntries(Object.entries(stored.drafts).flatMap<[string, ComposerDraft]>(([id, snapshot]) => {
    if (id !== "next" && !id.startsWith("edit-")) return [];
    if (!Number.isSafeInteger(snapshot.revision) || snapshot.revision < 0 ||
      !Array.isArray(snapshot.parts) || !Array.isArray(snapshot.attachments)) return [];
    const draft = newTeachingDraft(session, id);
    return [[id, { ...draft, revision: snapshot.revision, parts: snapshot.parts,
      attachments: snapshot.attachments.map(restoreAttachment) }]];
  }));
  drafts.next ??= newTeachingDraft(session, "next");
  const activeDraft = Object.hasOwn(drafts, stored.activeDraft) ? stored.activeDraft : "next";
  const parkedDraft = stored.parkedDraft && Object.hasOwn(drafts, stored.parkedDraft) ? stored.parkedDraft : undefined;
  return { activeDraft, parkedDraft, drafts, recovered: stored.recovered,
    activeSettings: activeDraft === stored.activeDraft ? stored.activeSettings : undefined,
    parkedSettings: parkedDraft ? stored.parkedSettings : undefined };
}

export function readTeachingStageDrafts() {
  try {
    const saved = sessionStorage.getItem(storageKey);
    if (!saved) return undefined;
    const { session, conversations }: StoredWorkspace = JSON.parse(saved);
    if (!Object.hasOwn(teachingSessions, session)) return undefined;
    return { session, conversations: {
      project: restoreConversation("project", conversations.project),
      teaching: restoreConversation("teaching", conversations.teaching),
    } };
  } catch { return undefined; }
}

export function writeTeachingStageDrafts(session: TeachingSession, project: TeachingDrafts, teaching: TeachingDrafts) {
  function snapshot({ activeDraft, parkedDraft, activeSettings, parkedSettings, drafts, recovered }: TeachingDrafts): StoredSession {
    return { activeDraft, parkedDraft, activeSettings, parkedSettings, recovered, drafts: Object.fromEntries(
      Object.entries(drafts).map(([id, { revision, parts, attachments }]) => [id, { revision, parts, attachments }]),
    ) };
  }
  try {
    sessionStorage.setItem(storageKey, JSON.stringify({
      session, conversations: { project: snapshot(project), teaching: snapshot(teaching) },
    } satisfies StoredWorkspace));
  } catch { /* The draft remains available in the mounted demo. */ }
}

export function clearTeachingStageDraftStorage() {
  if (window.self !== window.top) return;
  try { sessionStorage.removeItem(storageKey); }
  catch { /* The reset still remounts the demo when tab storage is disabled. */ }
}
