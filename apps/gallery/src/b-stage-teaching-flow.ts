import {
  captureComposerSubmission, clearAcceptedComposerDraft,
  type AgentComposerPreset, type AgentMessage, type ComposerAttachment, type ComposerDraft, type ComposerPart,
  type ComposerReceipt, type ComposerRequestOptions, type ComposerSubmissionIdentity, type ComposerSubmitIntent,
} from "@ole/ui/ai";
import { newTeachingDraft, newTeachingDrafts, type TeachingDrafts, type TeachingSession } from "./b-stage-teaching-drafts";

import { composerScenes, composerTools, replyForTeachingSubmission, resolveTeachingReference as resolveReference, searchTeachingReferences } from "./b-stage-composer-catalog";
import { estimateTeachingHistory, measureAcceptedTeachingInput, teachingModels, type TeachingInputUsage } from "./b-stage-teaching-usage";
const teachingParts: readonly ComposerPart[] = [
  { type: "text", text: "比较两条直线的斜率，并写一道当堂练习。 " },
  { type: "reference", id: "overview", version: "v3" },
];
const demoBoardAttachment = {
  id: "demo-board-png", name: "高一函数单调性板书.png", status: "ready" as const, kind: "image" as const,
  meta: "板书照片", localReceipt: { fileId: "demo-board-png", attemptId: "demo-board-png" },
};
const demoAudioAttachment = {
  id: "demo-audio-wav", name: "课堂口述点评-01.wav", status: "ready" as const, kind: "audio" as const,
  meta: "口述音频", localReceipt: { fileId: "demo-audio-wav", attemptId: "demo-audio-wav" },
};
const failedUploads: readonly ComposerAttachment[] = [
  demoBoardAttachment,
  demoAudioAttachment,
  { id: "worksheet-pdf", name: "课堂练习.pdf", status: "failed", error: { message: "上传超时", retryable: true } },
];

export type InputOptions = {
  model: keyof typeof teachingModels;
  effort: string;
  thinking: boolean;
  tools: readonly string[];
  responseStyle: string;
};
export type Dispatch = {
  intent: ComposerSubmitIntent;
  snapshot: ComposerDraft;
  options: InputOptions;
  preset: AgentComposerPreset;
  automatic: boolean;
};
export type Pending = Dispatch & { phase: "queued" | "waiting"; receiveAt?: number; fromQueue?: boolean };
type ReadableMessage = Extract<AgentMessage, { visibility: "readable" }>;
export type Exchange = Dispatch & {
  message: ReadableMessage;
  reply: string;
  fullReply: string;
  usage: TeachingInputUsage;
  generation: "running" | "stopping" | "stopped" | "completed";
  stopAt?: number;
  holdOpen?: boolean;
};
type TeachingHistory = { start: number; summary?: { first: number; text: string } };
export type Conversation = {
  workspace: TeachingDrafts;
  history: TeachingHistory;
  previousHistory?: TeachingHistory;
  pending: readonly Pending[];
  exchanges: readonly Exchange[];
  receipt?: ComposerReceipt;
  acceptedReceipt?: ComposerReceipt;
  parkedSettings?: { preset: AgentComposerPreset; options: InputOptions };
  notice?: { text: string; quiet?: boolean };
  preset: AgentComposerPreset;
  options: InputOptions;
  receiptMode: "auto" | "manual";
  sendKey: "always" | "mod-enter";
};

export { resolveReference };

export function searchMentions(query: string, { signal }: { signal: AbortSignal }) {
  signal.throwIfAborted();
  return searchTeachingReferences(query);
}

function makeMessage(intent: ComposerSubmitIntent, draft: ComposerDraft): ReadableMessage {
  const key = intent.identity.submissionId;
  const identity = { conversationId: intent.identity.address.sessionId, branchId: intent.identity.address.branchId, messageId: key };
  return {
    schemaVersion: 1, key, visibility: "readable", role: "user", identity,
    parts: [
      ...intent.parts.map<ReadableMessage["parts"][number]>((part, index) => {
        if (part.type === "text") return { key: `text-${index}`, visibility: "readable", type: "text", format: "plain", text: part.text };
        const reference = resolveReference(part);
        return reference
          ? { key: `ref-${index}`, visibility: "readable", type: "citation", citation: { label: reference.label, preview: reference.excerpt, portalReady: true } }
          : { key: `ref-${index}`, visibility: "unavailable", type: "citation" };
      }),
      ...draft.attachments.filter(({ id }) => intent.attachmentIds.includes(id)).map<ReadableMessage["parts"][number]>(({ id, name }) => ({
        key: id, visibility: "readable", type: "attachment",
        attachment: { state: "preview-unavailable", identity: { conversationId: identity.conversationId, messageId: key, fileId: id, version: "v1" }, name },
      })),
    ],
  };
}

const teachingReply = "先从图像上找出两个格点，计算纵向变化和横向变化的比值。让学生分别写出两条直线的斜率，再比较哪一条上升更快。";
const followUpExample = "再补一道比较两条直线斜率的离堂题。";

function newExchange(dispatch: Dispatch, room: Conversation, acceptedAt: number): Exchange {
  return {
    ...dispatch, message: makeMessage(dispatch.intent, dispatch.snapshot), reply: "",
    usage: measureAcceptedTeachingInput(dispatch, room, acceptedAt),
    fullReply: replyForTeachingSubmission({ preset: dispatch.preset, intent: dispatch.intent, toolIds: dispatch.options.tools }),
    generation: "running",
  };
}

export function newConversation(session: TeachingSession, state: string, workspace = newTeachingDrafts(session)): Conversation {
  const settings = workspace.activeSettings ?? workspace.recovered?.[workspace.activeDraft];
  const parked = workspace.parkedDraft ? workspace.parkedSettings : undefined;
  const defaultPreset = session === "teaching" ? "teaching" : "general";
  const conversation: Conversation = {
    workspace, pending: [], exchanges: [], history: { start: 0 },
    preset: settings && Object.hasOwn(composerScenes, settings.preset) ? settings.preset : defaultPreset,
    options: localInputOptions(settings?.request),
    parkedSettings: parked && Object.hasOwn(composerScenes, parked.preset)
      ? { preset: parked.preset, options: localInputOptions(parked.request) } : undefined,
    receiptMode: "auto", sendKey: "always",
  };
  if (session !== "project") return conversation;
  if (state === "attachment-error") {
    const draft = { ...newTeachingDraft(session, "next"), parts: teachingParts, attachments: failedUploads };
    return { ...conversation, workspace: { activeDraft: "next", drafts: { next: draft } } };
  }
  if (state !== "sent" && state !== "streaming") return conversation;
  const snapshot = {
    ...newTeachingDraft(session, "next"),
    parts: teachingParts,
    attachments: state === "sent" ? [demoBoardAttachment, demoAudioAttachment] : [],
  };
  const intent = captureComposerSubmission(snapshot, "initial-submission", {
    selection: { modelId: "basic", thinking: true, effortId: "balanced", toolIds: [], responseStyleId: "concise" },
  });
  const now = Date.now();
  const exchange = newExchange({ intent, snapshot, options: localInputOptions(intent.options), preset: "teaching", automatic: true }, conversation, now);
  const nextDraft = { ...newTeachingDraft(session, "next"), revision: 1 };
  const started: Conversation = {
    ...conversation,
    workspace: { activeDraft: "next", drafts: { next: nextDraft } },
    receipt: { status: "accepted", identity: intent.identity },
    acceptedReceipt: { status: "accepted", identity: intent.identity },
    exchanges: [{
      ...exchange, fullReply: teachingReply, reply: state === "streaming" ? teachingReply.slice(0, 13) : teachingReply,
      generation: state === "streaming" ? "running" : "completed", holdOpen: state === "streaming",
    }],
  };
  if (state === "sent") return started;
  const followUp: ComposerDraft = { ...nextDraft, parts: [{ type: "text", text: followUpExample }] };
  const followUpIntent = captureComposerSubmission(followUp, "initial-queued-submission", { selection: storedOptions(started).request });
  const queued = submitToConversation({
    ...started, workspace: { ...started.workspace, drafts: { next: followUp } },
  }, followUpIntent, now);
  return { ...queued, notice: undefined };
}

export function changeTeachingDraft(room: Conversation, id: string, update: (draft: ComposerDraft) => ComposerDraft): Conversation {
  const original = room.workspace.drafts[id];
  if (!original) return room;
  const draft = update(original);
  if (draft === original) return room;
  return { ...room, workspace: { ...room.workspace, drafts: { ...room.workspace.drafts, [id]: draft } } };
}

export function busy(room: Conversation) {
  const generation = room.exchanges.at(-1)?.generation;
  return generation === "running" || generation === "stopping" || room.pending.length > 0;
}

function clearSnapshot(room: Conversation, intent: ComposerSubmitIntent) {
  return changeTeachingDraft(room, intent.identity.address.draftId, (draft) =>
    clearAcceptedComposerDraft(draft, intent.identity, { status: "accepted", identity: intent.identity },
      intent.mode === "text-only" ? { mode: intent.mode } : undefined));
}

function sameDraftRevision(left: Pick<ComposerSubmissionIdentity, "revision" | "address">, right: ComposerDraft) {
  return left.revision === right.revision && left.address.scopeKey === right.address.scopeKey &&
    left.address.sessionId === right.address.sessionId && left.address.branchId === right.address.branchId &&
    left.address.draftId === right.address.draftId;
}

function matchesPending(pending: Pending, identity: ComposerSubmissionIdentity) {
  return pending.intent.identity.submissionId === identity.submissionId && sameDraftRevision(identity, pending.snapshot);
}

export function localInputOptions(settings: ComposerRequestOptions | undefined): InputOptions {
  const model = settings?.modelId === "analysis" ? "analysis" : "basic";
  const efforts = teachingModels[model].efforts;
  const effort = efforts.find(({ id }) => id === settings?.effortId)?.id ?? efforts[0]!.id;
  return { model, effort, thinking: settings?.thinking !== false,
    tools: composerTools.filter(tool => settings?.toolIds?.includes(tool.id)).map(tool => tool.id), responseStyle: settings?.responseStyleId ?? "concise" };
}

function draftFromPending({ intent, snapshot }: Pending, id: string): ComposerDraft {
  return {
    ...snapshot, address: { ...intent.identity.address, draftId: id }, revision: 0, parts: intent.parts,
    attachments: snapshot.attachments.filter(({ id }) => intent.attachmentIds.includes(id)),
  };
}

function storedOptions({ preset, options }: Pick<Conversation, "preset" | "options">) {
  return {
    preset,
    request: { modelId: options.model, effortId: options.effort, thinking: options.thinking,
      toolIds: options.tools, responseStyleId: options.responseStyle },
  };
}

export function teachingDraftsForStorage(room: Conversation): TeachingDrafts {
  const { workspace, pending, parkedSettings } = room;
  const settings = {
    activeSettings: storedOptions(room),
    parkedSettings: parkedSettings ? storedOptions(parkedSettings) : undefined,
  };
  if (!pending.length) return { ...workspace, ...settings };
  const drafts = { ...workspace.drafts };
  const recovered = { ...workspace.recovered };
  for (const item of pending) {
    const { intent, snapshot } = item;
    const local = workspace.drafts[snapshot.address.draftId];
    if (item.phase === "waiting" && !item.fromQueue && local?.revision === snapshot.revision) continue;
    const id = `edit-recovered-${intent.identity.submissionId}`;
    drafts[id] = draftFromPending(item, id);
    recovered[id] = { preset: item.preset, request: intent.options };
  }
  return { ...workspace, ...settings, drafts, recovered };
}

export function submitToConversation(room: Conversation, intent: ComposerSubmitIntent, now: number): Conversation {
  const snapshot = room.workspace.drafts[room.workspace.activeDraft];
  const { identity } = intent;
  if (!snapshot || !sameDraftRevision(identity, snapshot) ||
    room.pending.some(({ intent }) => intent.identity.submissionId === identity.submissionId) ||
    room.exchanges.some(({ intent }) => intent.identity.submissionId === identity.submissionId)) return room;
  const queued = busy(room);
  const automatic = room.receiptMode === "auto";
  const dispatch: Pending = {
    intent, snapshot, preset: room.preset, options: localInputOptions(intent.options),
    phase: queued ? "queued" : "waiting", automatic,
    receiveAt: !queued && automatic ? now + 550 : undefined,
  };
  const next = queued ? clearSnapshot(room, intent) : room;
  return {
    ...next, pending: [...room.pending, dispatch],
    notice: queued ? { text: "已加入待发消息", quiet: true } :
      automatic ? { text: "正在发送…" } : { text: "已交接原提交，等待回执" },
  };
}

export function acceptTeachingSubmission(room: Conversation, pending: Pending, now: number): Conversation {
  const current = room.pending[0];
  if (current?.phase !== "waiting" || !matchesPending(current, pending.intent.identity)) return room;
  const { intent, automatic } = current;
  const next = clearSnapshot(room, intent);
  return {
    ...next, pending: room.pending.slice(1),
    exchanges: [...room.exchanges, newExchange(current, room, now)],
    receipt: { status: "accepted", identity: intent.identity },
    acceptedReceipt: { status: "accepted", identity: intent.identity },
    notice: {
      text: current.fromQueue || next !== room ? `收到提交回执，发送了 ${intent.attachmentIds.length} 个附件` :
        "收到原提交回执，当前草稿保留",
      quiet: automatic,
    },
  };
}

export function pendingLabel({ intent, snapshot }: Dispatch) {
  const text = intent.parts.map((part) => part.type === "text" ? part.text : resolveReference(part)?.label ?? "").join("").trim();
  return text || snapshot.attachments.filter(({ id }) => intent.attachmentIds.includes(id)).map(({ name }) => name).join("、");
}

export function hasTeachingContext(room: Conversation) {
  return room.history.start < room.exchanges.length || Boolean(room.history.summary);
}

function compactExcerpt(text: string, limit: number) {
  const characters = [...text.replace(/\s+/g, " ").trim()];
  return characters.length <= limit ? characters.join("") : characters.slice(0, limit - 1).join("") + "…";
}

export function changeTeachingHistory(room: Conversation, action: "clear" | "compact" | "undo"): Conversation {
  if (busy(room)) return { ...room, notice: { text: "请在生成和待发消息处理结束后调整上下文。" } };
  if (action === "undo") {
    if (!room.previousHistory) return room;
    return { ...room, history: room.previousHistory, previousHistory: undefined, notice: { text: "已恢复上一次上下文。" } };
  }
  if (action === "clear") {
    if (!hasTeachingContext(room)) return { ...room, notice: { text: "当前上下文没有历史消息。" } };
    return {
      ...room, history: { start: room.exchanges.length }, previousHistory: room.history,
      notice: { text: "已开始新的上下文，可在输入区撤销。" },
    };
  }

  // Keep the newest exchange in full and shorten only the preceding active history.
  const start = room.exchanges.length - 1;
  if (start <= room.history.start) return { ...room, notice: { text: "当前上下文没有足够的较早对话可压缩。" } };
  const excerpts = room.exchanges.slice(room.history.start, start).map((exchange) => [
    compactExcerpt(pendingLabel(exchange), 24), compactExcerpt(exchange.reply, 36),
  ].filter(Boolean).join(" / "));
  const combined = [room.history.summary?.text, ...excerpts].filter(Boolean).join("\n");
  const characters = [...combined];
  const text = characters.length > 360 ? characters.slice(0, 359).join("") + "…" : combined;
  if (!text) return { ...room, notice: { text: "较早对话没有可摘录的文字。" } };
  const history = { start, summary: { first: room.history.summary?.first ?? room.history.start + 1, text } };
  const saved = estimateTeachingHistory(room) - estimateTeachingHistory({ exchanges: room.exchanges, history });
  if (saved <= 0) return { ...room, notice: { text: "本地摘要不会缩短上下文，已保留当前内容。" } };
  return {
    ...room, history, previousHistory: room.history,
    notice: { text: "已压缩较早对话，当前上下文约减少 " + saved + " Token。" },
  };
}

export function sendQueuedTeachingSubmission(room: Conversation, id: string, now: number): Conversation {
  const selected = room.pending.find(({ intent, phase }) => intent.identity.submissionId === id && phase === "queued");
  if (!selected || room.pending.some(({ phase }) => phase === "waiting")) return room;
  const last = room.exchanges.at(-1);
  const exchanges: Conversation["exchanges"] = last?.generation === "running" || last?.generation === "stopping"
    ? [...room.exchanges.slice(0, -1), { ...last, generation: "stopped" }] : room.exchanges;
  return advanceTeachingConversation({
    ...room, exchanges, pending: [selected, ...room.pending.filter((item) => item !== selected)],
    notice: { text: selected.automatic ? "正在发送…" : "已交接原提交，等待回执" },
  }, now);
}

export function cancelTeachingSubmission(room: Conversation, submissionId: string): Conversation {
  const current = room.pending.find(({ intent }) => intent.identity.submissionId === submissionId);
  if (current?.phase !== "queued") return room;
  const { intent } = current;
  const id = `edit-cancelled-${intent.identity.submissionId}`;
  const draft = draftFromPending(current, id);
  return {
    ...room,
    workspace: {
      ...room.workspace, drafts: { ...room.workspace.drafts, [id]: draft },
      recovered: { ...room.workspace.recovered, [id]: { preset: current.preset, request: intent.options } },
    },
    pending: room.pending.filter((item) => item !== current),
    receipt: { status: "failed", identity: intent.identity },
    notice: { text: "已取消待发。草稿可恢复。" },
  };
}

export function editQueuedTeachingSubmission(room: Conversation, submissionId: string): Conversation {
  const current = room.pending.find(({ intent }) => intent.identity.submissionId === submissionId);
  if (current?.phase !== "queued") return room;
  const { intent } = current;
  const id = `edit-queued-${intent.identity.submissionId}`;
  const draft = draftFromPending(current, id);
  return {
    ...room,
    workspace: {
      ...room.workspace,
      activeDraft: id,
      parkedDraft: room.workspace.parkedDraft ?? room.workspace.activeDraft,
      drafts: { ...room.workspace.drafts, [id]: draft },
      recovered: { ...room.workspace.recovered, [id]: { preset: current.preset, request: intent.options } },
    },
    pending: room.pending.filter((item) => item !== current),
    receipt: { status: "failed", identity: intent.identity },
    notice: { text: "排队消息已载入输入框，可直接编辑后发送。" },
  };
}

export function hasTeachingJob(room: Conversation) {
  const exchange = room.exchanges.at(-1);
  const next = room.pending[0];
  if (exchange?.generation === "running") return !exchange.holdOpen || exchange.reply !== exchange.fullReply;
  return exchange?.generation === "stopping" || next?.phase === "queued" || next?.receiveAt !== undefined;
}

export function advanceTeachingConversation(room: Conversation, now: number): Conversation {
  const exchange = room.exchanges.at(-1);
  if (exchange?.generation === "running") {
    if (exchange.holdOpen && exchange.reply === exchange.fullReply) return room;
    const chunk = Math.max(3, Math.ceil(exchange.fullReply.length / 32));
    const reply = exchange.fullReply.slice(0, exchange.reply.length + chunk);
    return { ...room, exchanges: [...room.exchanges.slice(0, -1), {
      ...exchange, reply, generation: reply === exchange.fullReply && !exchange.holdOpen ? "completed" : "running",
    }] };
  }
  if (exchange?.generation === "stopping") {
    if ((exchange.stopAt ?? now) > now) return room;
    return { ...room, exchanges: [...room.exchanges.slice(0, -1), { ...exchange, generation: "stopped" }],
      notice: { text: "收到停止回执" } };
  }
  const [pending, ...rest] = room.pending;
  if (pending?.phase === "queued") {
    return { ...room, pending: [{ ...pending, phase: "waiting", receiveAt: pending.automatic ? now + 550 : undefined,
      fromQueue: true }, ...rest] };
  }
  return pending?.receiveAt !== undefined && pending.receiveAt <= now ? acceptTeachingSubmission(room, pending, now) : room;
}
