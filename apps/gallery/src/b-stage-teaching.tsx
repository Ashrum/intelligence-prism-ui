import {
  AlertDialog, AlertDialogClose, AlertDialogDescription, AlertDialogFooter, AlertDialogHeader, AlertDialogPopup, AlertDialogTitle,
  Button, Menu, MenuGroup, MenuGroupLabel, MenuItem, MenuPopup, MenuTrigger, Popover, PopoverPopup, PopoverTitle, PopoverTrigger,
} from "@ole/ui";
import {
  AgentComposer, AgentComposerInfoPopup, Composer, AiStateChip, AiTaskStateChip, Attachment, InlineCitation, LocalAttachmentPreview, Message, Questionnaire, Trace, type QuestionnaireValue, type ComposerQueuedMessage,
  type AgentComposerReceiptHandle, type AgentComposerSource, type AgentDomainSlots, type ComposerDraft, type ComposerPart, type ComposerSubmitIntent,
} from "@ole/ui/ai";
import {
  ArrowUp, ImagePlus, CircleHelp, ClipboardPaste, ClipboardList, Trash2, FileCheck2, FileText,
  BookCopy, FileImage, Layers, ListChecks, ShieldCheck, SlidersHorizontal, Keyboard, Volume2,
} from "@ole/ui/icons";
import { useEffect, useLayoutEffect, useRef, useState } from "react";
import {
  hasLocalAttachmentReceipt, newTeachingDraft, readTeachingStageDrafts, teachingSessions, writeTeachingStageDrafts,
  type LocalTeachingAttachment, type TeachingSession,
} from "./b-stage-teaching-drafts";
import {
  acceptTeachingSubmission, advanceTeachingConversation, busy, cancelTeachingSubmission, changeTeachingDraft, changeTeachingHistory,
  editQueuedTeachingSubmission, hasTeachingContext, hasTeachingJob,
  localInputOptions, newConversation, pendingLabel, resolveReference, searchMentions, sendQueuedTeachingSubmission, submitToConversation,
  teachingDraftsForStorage,
  type Conversation, type Exchange, type Pending,
} from "./b-stage-teaching-flow";
import { composerCommandsForPreset, composerScenes, composerTools, teachingSources } from "./b-stage-composer-catalog";
import { useTeachingComposerVoice } from "./b-stage-composer-voice";
import { createDemoAudioFile, createDemoImageFile } from "./b-stage-demo-media";
import { teachingModels as models, teachingUsage } from "./b-stage-teaching-usage";
import { GallerySelect } from "./gallery-select";
import "./b-stage-teaching.css";

// Gallery-only IDs. HTTP LAN previews have getRandomValues but no randomUUID.
function teachingDemoId() {
  return crypto.randomUUID?.() ?? `gallery-${crypto.getRandomValues(new Uint32Array(4)).join("-")}`;
}

const sendKeys = { always: "Enter", "mod-enter": "⌘/Ctrl + Enter" };
const receiptModes = { auto: "自动回执", manual: "手动核对" };
const voiceModes = { dictate: "语音实时转文字", record: "录制语音材料" };
const draftCharacterLimit = 12_000;
const acceptedFiles = "image/*,audio/*,application/pdf,.pdf,text/plain,.txt,.md,.csv,.doc,.docx,.ppt,.pptx,.xls,.xlsx";
const otherSources = [
  { id: "clipboard", label: "从剪贴板粘贴文本", icon: <ClipboardPaste /> },
  { id: "camera", label: "拍照", description: "拍摄或选取图片", icon: <ImagePlus /> },
  { id: "demo-image", label: "插入示例图片（板书）", description: "体验图片缩略图与大图预览", icon: <FileImage /> },
  { id: "demo-audio", label: "插入示例音频（口述）", description: "体验音频卡片行内播放", icon: <Volume2 /> },
];
const commandIcons: Partial<Record<string, typeof FileText>> = { help: CircleHelp, compact: Layers, model: SlidersHorizontal, plan: ListChecks, clear: Trash2 };
const toolIcons = { "check-materials": FileCheck2, lesson: ClipboardList, "compare-sources": BookCopy, governance: ShieldCheck };
const toolOptions = composerTools.map(tool => {
  const Icon = toolIcons[tool.id];
  return { ...tool, icon: <Icon /> };
});
const guardDemo: AgentDomainSlots = {
  guardSubmission: (context) => ({ state: context.version === "v1" ? context.permission : "stale-version" }),
};
const modelOptions = Object.entries(models).map(([id, { label, tier, description, efforts }]) => ({
  id, label, tier, description, efforts, supportsThinking: true, defaultEffort: "auto", autoEffortId: "auto",
}));

type Workspace = { session: TeachingSession; conversations: Record<TeachingSession, Conversation> };
type LocalFile = { file: File; session: TeachingSession; draftId: string; attachmentId: string };

function referenceActions(parts: readonly ComposerPart[]) {
  return teachingSources.flatMap<AgentComposerSource & { removeIndex?: number }>((source) => {
    const selected = parts.flatMap((part, index) =>
      part.type === "reference" && part.id === source.id && part.version === source.version ? [index] : []);
    const title = source.label.replace(` · ${source.version}`, "");
    const reference = { title, version: source.version, typeLabel: source.typeLabel };
    if (!selected.length) return [{ id: source.id, label: source.label, reference, removeIndex: undefined }];
    return selected.map((index, occurrence) => ({
      id: `remove-${source.id}-${index}`, group: "版本资料", removeIndex: index,
      reference: { ...reference, title: `移除 ${title}${selected.length > 1 ? `（第 ${occurrence + 1} 处）` : ""}` },
      label: `移除 ${source.label}${selected.length > 1 ? `（第 ${occurrence + 1} 处）` : ""}`,
    }));
  });
}

function initialWorkspace(state: string, persist: boolean): Workspace {
  const saved = persist ? readTeachingStageDrafts() : undefined;
  return {
    session: saved?.session ?? "project",
    conversations: {
      project: newConversation("project", state, saved?.conversations.project),
      teaching: newConversation("teaching", state, saved?.conversations.teaching),
    },
  };
}

function SubmissionDetails({ dispatch }: { dispatch: Exchange }) {
  const { options, intent, preset, usage } = dispatch;
  const model = models[options.model];
  const toolLabels = composerTools.filter(({ id }) => options.tools.includes(id)).map(({ label }) => label);
  return <Popover>
    <PopoverTrigger render={<Button type="button" size="xs" variant="ghost" className="text-muted-foreground" />}>发送详情</PopoverTrigger>
    <AgentComposerInfoPopup title="发送详情" align="end">
      <dl className="grid min-w-0 grid-cols-[minmax(0,max-content)_minmax(0,1fr)] gap-x-(--ole-spacing-8) gap-y-(--ole-spacing-4) [&>dt]:wrap-anywhere [&>dt]:text-muted-foreground [&>dd]:wrap-anywhere [&>dd]:font-medium [&>dd]:text-foreground [&>dd]:tabular-nums">
        <dt>场景</dt><dd>{composerScenes[preset]}</dd>
        <dt>演示模型</dt><dd>{model.label}</dd>
        <dt>思考模式</dt><dd>{options.thinking ? "深度思考" : "普通"}</dd>
        {options.thinking && <><dt>推理档位</dt><dd>{model.efforts.find(({ id }) => id === options.effort)?.label ?? "默认"}</dd></>}
        <dt>工具</dt><dd>{toolLabels.join("、") || "未选择"}</dd>
        <dt>已附材料</dt><dd>{intent.attachmentIds.length} 份</dd>
        <dt>本次输入估算</dt><dd data-teaching-input-tokens={usage.inputTokens}>{usage.inputTokens.toLocaleString("zh-CN")} Token</dd>
      </dl>
    </AgentComposerInfoPopup>
  </Popover>;
}

function appendPart(parts: readonly ComposerPart[], text: string): readonly ComposerPart[] {
  const last = parts.at(-1);
  if (!last) return [{ type: "text", text }];
  if (last.type === "reference") return [...parts, { type: "text", text: "\n" + text }];
  return [...parts.slice(0, -1), { type: "text", text: last.text + (last.text.endsWith("\n") ? "" : "\n") + text }];
}

function DockSpecimen() {
  const [draft, setDraft] = useState<ComposerDraft>({
    schemaVersion: 1, revision: 0, address: { scopeKey: "gallery", sessionId: "demo", branchId: "dock", draftId: "dock" },
    parts: [{ type: "text", text: "整理本次讲评范围" }], attachments: [],
  });
  const submissions = useRef(0);
  const [guarded, setGuarded] = useState(false);
  const [missing, setMissing] = useState(false);
  const [notice, setNotice] = useState("");
  const Input = guarded ? AgentComposer : Composer;
  return <section data-stage-specimen="" aria-label="公共输入坞" className="mx-auto grid w-full max-w-[48rem] gap-4 px-2 py-3">
    <Input {...(guarded ? {
      domainContext: { id: "rubric", version: "1", permission: "allowed" as const, source: { kind: "composer" as const, address: draft.address } },
      domainSlots: { guardSubmission: () => ({ state: "denied" as const, notice: "提交受阻，请核对评分依据" }) },
    } : {})} appearance="dock" draft={draft} portalReady createSubmissionId={teachingDemoId}
      labels={{ unavailableReferenceHint: "评分依据版本无法读取，移除后可发送" }}
      submitContent={<ArrowUp />}
      renderSubmit={<Button type="button" variant="default" size="icon-sm" className="ms-auto" />}
      contextItems={["七年级二班", "本周讲评", "方程与不等式", "随堂诊断与授课范围说明"].map(label => ({ id: label, label }))}
      resolveReference={() => missing ? null : { id: "rubric", version: "1", label: "评分依据" }}
      onPartsChange={parts => setDraft(prev => ({ ...prev, revision: prev.revision + 1, parts }))}
      onSubmit={() => setNotice(`已接收第 ${++submissions.current} 次提交`)} />
    <div className="flex flex-wrap items-center gap-2">
      <Button type="button" size="sm" variant="outline" className="text-ui-hint font-medium" onClick={() => {
        setMissing(!missing);
        if (!missing) setDraft(prev => prev.parts.some(part => part.type === "reference" && part.id === "rubric" && part.version === "1")
          ? prev : { ...prev, revision: prev.revision + 1, parts: [...prev.parts, { type: "reference", id: "rubric", version: "1" }] });
      }}>{missing ? "恢复引用" : "模拟引用失效"}</Button>
      <Button type="button" size="sm" variant="outline" className="text-ui-hint font-medium"
        onClick={() => { setGuarded(!guarded); setNotice(""); }}>{guarded ? "返回公共输入坞" : "模拟教师提交守卫"}</Button>
    </div>
    {notice && <p role="status" className="text-ui-hint text-muted-foreground">{notice}</p>}
  </section>;
}

function TeachingFollowUp({ clarify }: { clarify: boolean }) {
  const area = useRef<HTMLElement>(null);
  const [question, setQuestion] = useState<QuestionnaireValue>({ item: "class", answers: {} });
  const [asking, setAsking] = useState(clarify);
  const [nextTopic, setNextTopic] = useState(false);
  function editor() {
    return area.current?.querySelector<HTMLElement>('[data-slot="composer-input"]') ?? null;
  }
  function leaveQuestion(message: string, fresh = false) {
    setQuestion({ item: "class", answers: {} });
    if (fresh) {
      setNextTopic(true);
      setDraft(prev => ({ ...prev, parts: [], attachments: [], revision: 0,
        address: { ...prev.address, sessionId: "new-topic", draftId: "new" } }));
    }
    setNotice(message);
    setAsking(false);
  }
  const [notice, setNotice] = useState("");
  const [draft, setDraft] = useState<ComposerDraft>({
    schemaVersion: 1, revision: 0, address: { scopeKey: "gallery", sessionId: "demo", branchId: "main", draftId: "next" },
    parts: [{ type: "text", text: "再列出需要复习的知识点。" }], attachments: [],
  });
  const [running, setRunning] = useState(!clarify);
  const [messages, setMessages] = useState<ComposerQueuedMessage[]>([
    { id: "1", status: "paused", statusReason: "上一轮已停止，请核对内容后继续发送。", text: "补充两道同类练习。", scopeLabel: "七年级二班 · 数学" },
    { id: "2", status: "locked", statusReason: "另一窗口正在处理", text: "整理本节课的板书。" },
  ]);
  function update(parts: readonly ComposerPart[]) {
    setDraft(prev => ({ ...prev, parts, revision: prev.revision + 1 }));
  }
  const text = draft.parts.map(part => part.type === "text" ? part.text : "").join("").trim();
  return <section ref={area} data-stage-specimen="" className="mx-auto grid w-full min-w-0 max-w-[48rem] gap-3 px-2 py-3 text-foreground">
    {asking ? <Questionnaire autoFocus className="mx-auto max-w-md py-3" scopeKey="lesson:class"
      items={[{ name: "class", title: "要查询哪个班级？", required: true,
        description: "选择本次复习范围，确认后继续编辑原草稿。",
        choices: [{ value: "一班", label: "七年级一班 · 数学" }, { value: "二班", label: "七年级二班 · 数学" }],
        input: { label: "其他班科", placeholder: "输入班级和学科" } }]}
      value={question} onChange={setQuestion} restoreFocus={editor}
      onConfirm={async () => true}
      onConfirmed={() => {
        const answer = question.answers.class;
        if (!answer || answer.skipped) return;
        leaveQuestion(`已确认 ${answer.text || "七年级" + answer.choices[0] + " · 数学"}`);
      }}
      onCancel={() => leaveQuestion("已取消，原草稿已恢复。")}
      onNewTopic={() => leaveQuestion("已另起话题。", true)} /> :
    <Composer appearance="conversation" draft={draft} portalReady resolveReference={() => null} onPartsChange={update}
      queuedMessages={clarify ? undefined : messages.map(message => ({
        ...message,
        onSteer: running ? id => {
          setNotice("已立即发送");
          setMessages(items => items.filter(item => item.id !== id));
        } : undefined,
        onResume: id => setMessages(items => items.map(item => item.id === id
          ? { ...item, status: "queued", statusReason: undefined } : item)),
        onWithdraw: id => setMessages(items => items.filter(item => item.id !== id)),
      }))}
      activeGeneration={running ? { onStop: () => setRunning(false), queueLabel: "发送入队", queueAsSend: true } : undefined}
      createSubmissionId={teachingDemoId}
      submitContent={<ArrowUp />}
      renderSubmit={<Button type="button" variant="default" size="icon-sm" className="ms-auto" />}
      onSubmit={({ identity }) => {
        if (running) {
          const id = identity.submissionId;
          setMessages(items => [...items, { id, status: "queued", text }]);
        } else setNotice(nextTopic ? "已接收新话题" : "已接收新消息");
        update([]);
      }} />}
    {notice && <p role="status" className="text-ui-hint">{notice}</p>}
  </section>;
}

export default function TeachingStage({ state }: { state: string }) {
  if (state === "queue" || state === "clarify") return <TeachingFollowUp key={state} clarify={state === "clarify"} />;
  return state === "dock" ? <DockSpecimen /> : <TeachingConversation state={state} />;
}

function TeachingConversation({ state }: { state: string }) {
  const persist = state === "draft" && window.self === window.top;
  const [quotaClock, setQuotaClock] = useState(() => {
    const now = Date.now();
    return { openedAt: now, refreshedAt: now };
  });
  const [workspace, setWorkspace] = useState(() => initialWorkspace(state, persist));
  const [voiceMode, setVoiceMode] = useState<keyof typeof voiceModes>("dictate");
  const [replySettingsOpen, setReplySettingsOpen] = useState(false);
  const [clearContextFor, setClearContextFor] = useState<TeachingSession | null>(null);
  const cancelClear = useRef<HTMLButtonElement>(null);
  const composerRegion = useRef<HTMLDivElement>(null);
  const receipts = useRef<AgentComposerReceiptHandle>(null);
  const cameraInput = useRef<HTMLInputElement>(null);
  const uploads = useRef(new Map<string, ReturnType<typeof setTimeout>>());
  const files = useRef<Map<string, LocalFile>>(new Map());
  const seededDemoMedia = useRef(false);
  if (!seededDemoMedia.current) {
    seededDemoMedia.current = true;
    files.current.set("demo-board-png", {
      file: createDemoImageFile(), session: "project", draftId: "next", attachmentId: "demo-board-png",
    });
    files.current.set("demo-audio-wav", {
      file: createDemoAudioFile(), session: "project", draftId: "next", attachmentId: "demo-audio-wav",
    });
  }
  const { session, conversations: { project, teaching } } = workspace;
  const room = workspace.conversations[session];
  const { activeDraft, parkedDraft, drafts } = room.workspace;
  const draft = drafts[activeDraft] ?? newTeachingDraft(session, activeDraft);
  const current = room.exchanges.at(-1);
  const generating = current?.generation === "running";
  const stopping = current?.generation === "stopping";
  const queuedMessages = room.pending.filter(({ phase }) => phase === "queued").map((pending) => ({
    id: pending.intent.identity.submissionId, text: pendingLabel(pending),
  }));
  const waiting = room.pending.find(({ phase }) => phase === "waiting");
  const hasJob = hasTeachingJob(project) || hasTeachingJob(teaching);
  const requiresCheck = draft.attachments.some((item) => item.status === "checking" && hasLocalAttachmentReceipt(item));
  const currentReferenceActions = referenceActions(draft.parts);
  const selection = room.options;
  const { usage, nextResetAt } = teachingUsage(room, draft, [project, teaching], quotaClock);
  const recoverableDrafts = Object.entries(room.workspace.recovered ?? {}).flatMap(([id]) => {
    const item = drafts[id];
    if (!item || id === activeDraft || (!item.parts.length && !item.attachments.length)) return [];
    return [[id, item] as const];
  });
  const commands = composerCommandsForPreset(room.preset);
  const characters = draft.parts.reduce((count, part) => count + (part.type === "text" ? [...part.text].length : 0), 0);

  useEffect(() => {
    const timer = setTimeout(() => {
      setQuotaClock((previous) => ({ ...previous, refreshedAt: Date.now() }));
    }, Math.max(0, nextResetAt - Date.now()));
    return () => clearTimeout(timer);
  }, [nextResetAt]);

  useLayoutEffect(() => {
    if (persist) writeTeachingStageDrafts(session, teachingDraftsForStorage(project), teachingDraftsForStorage(teaching));
  }, [persist, session, project.workspace, project.pending, project.options, project.preset, project.parkedSettings,
    teaching.workspace, teaching.pending, teaching.options, teaching.preset, teaching.parkedSettings]);

  useLayoutEffect(() => {
    if (!files.current.size) return;
    const retained = new Set<string>();
    function keep(attachment: LocalTeachingAttachment) {
      if (attachment.localReceipt && hasLocalAttachmentReceipt(attachment)) retained.add(attachment.localReceipt.attemptId);
    }
    for (const previous of [project, teaching]) {
      for (const draft of Object.values(previous.workspace.drafts)) draft.attachments.forEach(keep);
      for (const { intent, snapshot } of [...previous.pending, ...previous.exchanges]) {
        for (const attachment of snapshot.attachments) {
          if (intent.attachmentIds.includes(attachment.id)) keep(attachment);
        }
      }
    }
    for (const [id, file] of files.current) {
      const owner = workspace.conversations[file.session].workspace.drafts[file.draftId];
      const uploading = owner?.attachments.some((item) => item.id === file.attachmentId && item.status === "uploading");
      if (!retained.has(id) && !uploading) files.current.delete(id);
    }
  }, [project.workspace, project.pending, project.exchanges.length, teaching.workspace, teaching.pending, teaching.exchanges.length]);

  useEffect(() => {
    for (const receipt of [project.receipt, teaching.receipt]) {
      if (receipt) receipts.current?.applyReceipt(receipt);
    }
  }, [project.receipt, teaching.receipt]);

  useEffect(() => {
    const tasks = uploads.current;
    const localFiles = files.current;
    return () => {
      for (const timer of tasks.values()) clearTimeout(timer);
      tasks.clear();
      localFiles.clear();
    };
  }, []);

  useEffect(() => {
    if (!hasJob) return;
    const timer = setInterval(() => {
      const now = Date.now();
      setWorkspace((previous) => {
        const nextProject = advanceTeachingConversation(previous.conversations.project, now);
        const nextTeaching = advanceTeachingConversation(previous.conversations.teaching, now);
        if (nextProject === previous.conversations.project && nextTeaching === previous.conversations.teaching) return previous;
        return { ...previous, conversations: { project: nextProject, teaching: nextTeaching } };
      });
    }, 150);
    return () => clearInterval(timer);
  }, [hasJob]);

  function changeRoom(owner: TeachingSession, update: (conversation: Conversation) => Conversation) {
    setWorkspace((previous) => {
      const original = previous.conversations[owner];
      const updated = update(original);
      return original === updated ? previous : { ...previous, conversations: { ...previous.conversations, [owner]: updated } };
    });
  }

  function updateDraft(update: (owner: ComposerDraft) => ComposerDraft) {
    changeRoom(session, (previous) => changeTeachingDraft(previous, activeDraft, update));
  }

  function notify(text: string) {
    changeRoom(session, (previous) => ({ ...previous, notice: { text } }));
  }

  function insertText(text: string) {
    updateDraft((owner) => ({ ...owner, revision: owner.revision + 1, parts: appendPart(owner.parts, text) }));
  }

  function runComposerCommand(id: string) {
    if (id === "help") {
      notify("输入 @ 查找材料，输入 / 选择命令。按 ↑ 或 ↓ 导航，按 Enter 或 Tab 选择，按 Esc 关闭。");
      return;
    }
    if (id === "model") {
      setReplySettingsOpen(true);
      return;
    }
    if (id === "compact") {
      changeRoom(session, (previous) => changeTeachingHistory(previous, "compact"));
      return;
    }
    if (id === "clear") {
      if (busy(room) || !hasTeachingContext(room)) {
        changeRoom(session, (previous) => changeTeachingHistory(previous, "clear"));
      } else {
        setClearContextFor(session);
      }
      return;
    }
    const command = commands.find((item) => item.id === id);
    if (command?.instruction) insertText(command.instruction);
  }

  async function addSource(id: string) {
    if (id === "camera") {
      cameraInput.current?.click();
      return;
    }
    if (id === "demo-image") {
      addFiles([createDemoImageFile()]);
      return;
    }
    if (id === "demo-audio") {
      addFiles([createDemoAudioFile()]);
      return;
    }
    const removed = currentReferenceActions.find((action) => action.id === id)?.removeIndex;
    if (removed !== undefined) {
      updateDraft((owner) => owner.revision === draft.revision ? {
        ...owner, revision: owner.revision + 1, parts: owner.parts.filter((_, index) => index !== removed),
      } : owner);
      return;
    }
    if (id === "clipboard") {
      try {
        const text = (await navigator.clipboard.readText()).trim();
        if (!text) {
          notify("剪贴板没有文本。也可在输入区使用 Ctrl/⌘ + V。");
          return;
        }
        updateDraft((owner) => owner.revision === draft.revision
          ? { ...owner, revision: owner.revision + 1, parts: appendPart(owner.parts, text) } : owner);
      } catch {
        notify("浏览器未允许读取剪贴板。请在输入区使用 Ctrl/⌘ + V。");
      }
      return;
    }
    const source = teachingSources.find((item) => item.id === id);
    if (!source) return;
    updateDraft((owner) => {
      if (owner.parts.some((part) => part.type === "reference" && part.id === id && part.version === source.version)) return owner;
      return { ...owner, revision: owner.revision + 1,
        parts: [...owner.parts, { type: "reference", id, version: source.version }] };
    });
  }

  function descriptor(file: File) {
    return { name: file.name, meta: `${Math.max(1, Math.ceil(file.size / 1024))} KB` };
  }

  function startUpload(id: string, file?: File, replacing = false) {
    const key = JSON.stringify([session, activeDraft, id]);
    const previous = uploads.current.get(key);
    if (previous) clearTimeout(previous);
    const attemptId = teachingDemoId();
    if (file) files.current.set(attemptId, { file, session, draftId: activeDraft, attachmentId: id });
    const nextFile = replacing && file ? descriptor(file) : undefined;
    if (nextFile) updateDraft((owner) => ({
      ...owner, revision: owner.revision + 1,
      attachments: owner.attachments.map((item) => item.id === id
        ? { ...item, ...nextFile, status: "uploading", localReceipt: undefined, error: undefined } : item),
    }));
    const timer = setTimeout(() => {
      if (uploads.current.get(key) !== timer) return;
      uploads.current.delete(key);
      updateDraft((owner) => {
        if (!owner.attachments.some((item) => item.id === id && item.status === "uploading")) return owner;
        return { ...owner, attachments: owner.attachments.map<LocalTeachingAttachment>((item) => item.id === id
          ? { ...item, status: "ready", localReceipt: { fileId: item.id, attemptId } } : item) };
      });
    }, 700);
    uploads.current.set(key, timer);
  }

  function addFiles(selected: readonly File[]) {
    const queued = selected.map((file) => ({
      file, attachment: { ...descriptor(file), id: teachingDemoId(), status: "uploading" as const },
    }));
    updateDraft((owner) => ({ ...owner, revision: owner.revision + 1,
      attachments: [...owner.attachments, ...queued.map(({ attachment }) => attachment)] }));
    for (const { attachment, file } of queued) startUpload(attachment.id, file);
  }

  function previewFile(attachment: LocalTeachingAttachment, sourceSession: string = session) {
    const receipt = attachment.localReceipt;
    if (!receipt || !hasLocalAttachmentReceipt(attachment)) return undefined;
    const selected = files.current.get(receipt.attemptId);
    return selected?.session === sourceSession && selected.attachmentId === attachment.id ? selected.file : undefined;
  }

  function retryAttachment(id: string) {
    updateDraft((owner) => ({
      ...owner, attachments: owner.attachments.map((item) => item.id === id
        ? { ...item, status: "uploading", error: undefined } : item),
    }));
    startUpload(id);
  }

  function removeAttachment(id: string) {
    const key = JSON.stringify([session, activeDraft, id]);
    const timer = uploads.current.get(key);
    if (timer) clearTimeout(timer);
    uploads.current.delete(key);
    updateDraft((owner) => ({
      ...owner, revision: owner.revision + 1, attachments: owner.attachments.filter((item) => item.id !== id),
    }));
  }

  function stop() {
    const stopAt = Date.now() + 250;
    const exchangeId = current?.message.key;
    changeRoom(session, (previous) => {
      const last = previous.exchanges.at(-1);
      if (!last || last.message.key !== exchangeId || last.generation !== "running") return previous;
      return { ...previous, exchanges: [...previous.exchanges.slice(0, -1), { ...last, generation: "stopping", stopAt }],
        notice: { text: "正在核对停止回执", quiet: true } };
    });
  }

  function restoreDraft(id: string, intent?: ComposerSubmitIntent) {
    changeRoom(session, (previous) => {
      const currentWorkspace = previous.workspace;
      const nextDraft = currentWorkspace.drafts[id] ?? (intent && { ...newTeachingDraft(session, id), parts: intent.parts });
      if (!nextDraft || currentWorkspace.activeDraft === id) return previous;
      const settings = currentWorkspace.recovered?.[id];
      const previousSettings = { preset: previous.preset, options: previous.options };
      return {
        ...previous,
        ...(settings && Object.hasOwn(composerScenes, settings.preset) ? {
          preset: settings.preset, options: localInputOptions(settings.request),
          parkedSettings: previous.parkedSettings ?? previousSettings,
        } : {}),
        workspace: {
          ...currentWorkspace, activeDraft: id, parkedDraft: currentWorkspace.parkedDraft ?? currentWorkspace.activeDraft,
          drafts: { ...currentWorkspace.drafts, [id]: nextDraft },
        },
        notice: { text: intent ? "原消息已另存为可编辑草稿" : "待发内容已恢复为可编辑草稿。" },
      };
    });
  }

  function accept(pending: Pending) {
    const now = Date.now();
    changeRoom(session, (previous) => acceptTeachingSubmission(previous, pending, now));
  }

  const voice = useTeachingComposerVoice({
    identity: JSON.stringify([session, activeDraft]),
    append: insertText, attach: (file) => addFiles([file]), notify, mode: voiceMode,
  });

  const voiceBusy = voice?.state === "recording" || voice?.state === "processing";
  const empty = room.exchanges.length === 0;
  const enqueue = busy(room);
  const historySummary = room.history.summary;

  return <section className="b-teaching-stage" data-stage-specimen="" data-teaching-session={session}
    data-teaching-empty={empty || undefined} aria-label="Agent 输入与草稿">
    <header className="b-teaching-header">
      <GallerySelect label="会话" options={teachingSessions} size="sm" value={session}
        onValueChange={(next) => setWorkspace((previous) => ({ ...previous, session: next }))} />
      <Popover>
        <PopoverTrigger render={<Button type="button" size="sm" variant="ghost" className="text-muted-foreground" />}>会话设置</PopoverTrigger>
        <PopoverPopup align="end" className="b-teaching-popup" data-teaching-settings="">
          <PopoverTitle className="text-sm">会话设置</PopoverTitle>
          <p className="b-teaching-demo-note">本地演示。材料由当前浏览器处理，回执和回复在此生成。</p>
          <div className="b-teaching-settings">
            <GallerySelect label="Agent 场景" showLabel size="sm" options={composerScenes} value={room.preset}
              onValueChange={(preset) => changeRoom(session, (previous) => ({ ...previous, preset }))} />
            <GallerySelect label="发送快捷键" showLabel size="sm" options={sendKeys} value={room.sendKey}
              onValueChange={(sendKey) => changeRoom(session, (previous) => ({ ...previous, sendKey }))} />
            <GallerySelect label="语音输入方式" showLabel size="sm" options={voiceModes} value={voiceMode} onValueChange={setVoiceMode} />
            <GallerySelect label="回执方式" showLabel size="sm" options={receiptModes} value={room.receiptMode}
              onValueChange={(receiptMode) => changeRoom(session, (previous) => ({ ...previous, receiptMode }))} />
            {waiting && !waiting.automatic && <Button type="button" size="sm" variant="outline" onClick={() => accept(waiting)}>接收原提交回执</Button>}
            {room.acceptedReceipt && <Button type="button" size="sm" variant="ghost" onClick={() => {
              if (room.acceptedReceipt) receipts.current?.applyReceipt(room.acceptedReceipt);
              notify("收到原提交回执，当前草稿保留");
            }}>重投旧回执</Button>}
            {current && <Trace title="规则校验轨迹" status={generating || stopping ?
              <AiTaskStateChip state="generating" label="生成中" announcement="off" /> :
              current.generation === "completed" ? <AiTaskStateChip state="completed" label="已完成" motion="static" /> :
              <AiStateChip tone="neutral">已停止</AiStateChip>}>
              <p>已核对原提交身份和上下文。消息附件 {current.intent.attachmentIds.length} 个。</p>
            </Trace>}
          </div>
        </PopoverPopup>
      </Popover>
    </header>
    <AlertDialog open={clearContextFor !== null} onOpenChange={(open) => { if (!open) setClearContextFor(null); }}>
      <AlertDialogPopup initialFocus={cancelClear}
        finalFocus={() => composerRegion.current?.querySelector<HTMLElement>('[contenteditable="true"]') ?? true}>
        <AlertDialogHeader>
          <AlertDialogTitle>开始新的上下文？</AlertDialogTitle>
          <AlertDialogDescription>后续请求将从这里积累会话历史。你仍可回读已发消息、查看累计用量或撤销此操作。</AlertDialogDescription>
        </AlertDialogHeader>
        <AlertDialogFooter>
          <AlertDialogClose ref={cancelClear} render={<Button variant="outline" />}>取消</AlertDialogClose>
          <AlertDialogClose render={<Button />} onClick={() => {
            if (clearContextFor) changeRoom(clearContextFor, (previous) => changeTeachingHistory(previous, "clear"));
          }}>确认开始</AlertDialogClose>
        </AlertDialogFooter>
      </AlertDialogPopup>
    </AlertDialog>
    <div className="b-teaching-workspace">
      <div className="b-teaching-conversation" data-teaching-conversation="" aria-label="会话消息">
        {empty && <p className="b-teaching-prompt">{session === "project" ? "我们先看哪份材料？" : "这节课想准备什么？"}</p>}
        {room.exchanges.map((exchange) => {
          const { intent, message, reply, generation, options } = exchange;
          const attachments = message.parts.flatMap((part) => {
            if (part.visibility !== "readable" || part.type !== "attachment") return [];
            const { attachment } = part;
            if (attachment.state !== "unavailable") {
              const { identity } = attachment;
              const captured = exchange.snapshot.attachments.find(({ id }) => id === identity.fileId);
              const file = captured && previewFile(captured, identity.conversationId);
              if (file) return [<li key={part.key}><LocalAttachmentPreview file={file} identity={identity}
                name={attachment.name} versionLabel={attachment.versionLabel} appearance="tile" /></li>];
            }
            return [<li key={part.key}><Attachment {...attachment} appearance="tile" /></li>];
          });
          const body = message.parts.flatMap((part) => {
            if (part.visibility !== "readable") return [];
            if (part.type === "citation") return [<InlineCitation key={part.key} {...part.citation} />];
            if (part.type === "text") return [<p key={part.key} className="whitespace-pre-wrap">{part.text}</p>];
            return [];
          });
          return <div key={message.key} className="b-teaching-exchange">
            <Message align="end" variant="conversation" author="你" className="b-teaching-user-message" data-attachment-count={intent.attachmentIds.length}
              attachments={attachments.length ? <ul role="list" data-slot="message-attachments" aria-label="消息附件"
                className="flex min-w-0 max-w-full flex-wrap justify-end gap-(--ole-spacing-8)">{attachments}</ul> : undefined}
              data-teaching-model={options.model} data-teaching-thinking={options.thinking ? "on" : "off"}
              data-teaching-effort={options.thinking ? options.effort : undefined} data-teaching-tools={options.tools.join(",")}
              data-teaching-response-style={options.responseStyle} messageActions={<>
                <SubmissionDetails dispatch={exchange} />
                <Button type="button" size="xs" variant="ghost" className="text-muted-foreground"
                  onClick={() => restoreDraft(`edit-${intent.identity.submissionId}`, intent)}>编辑原消息</Button>
              </>}>
              {body.length ? <div className="b-teaching-message-parts">{body}</div> : undefined}
            </Message>
            <Message variant="conversation" author="OLE Agent">
              <p className="whitespace-pre-wrap">{reply || (generation === "stopped" ? "已停止" : "正在回复…")}</p>
            </Message>
          </div>;
        })}
      </div>
      <div ref={composerRegion} className="b-teaching-composer">
        {(parkedDraft || recoverableDrafts.length > 0 || requiresCheck || room.history.start > 0) && <div className="b-teaching-recovery">
          {historySummary && <Popover>
            <PopoverTrigger render={<Button type="button" size="xs" variant="outline" />}>查看上下文摘要</PopoverTrigger>
            <AgentComposerInfoPopup title="上下文摘要">
              <div data-teaching-context-summary="" className="space-y-(--ole-spacing-4)">
                <p className="text-muted-foreground tabular-nums">会话第 {historySummary.first} 至 {room.history.start} 轮的本地摘录。</p>
                <p className="whitespace-pre-wrap wrap-anywhere">{historySummary.text}</p>
              </div>
            </AgentComposerInfoPopup>
          </Popover>}
          {room.history.start > 0 && !historySummary && <span data-teaching-context-boundary="" className="text-ui-meta text-muted-foreground">
            上下文从第 {room.history.start + 1} 轮开始
          </span>}
          {room.previousHistory && <Button type="button" size="xs" variant="ghost" disabled={enqueue}
            onClick={() => changeRoom(session, (previous) => changeTeachingHistory(previous, "undo"))}>撤销上下文更改</Button>}
          {parkedDraft && <Button type="button" size="xs" variant="ghost" onClick={() => {
            changeRoom(session, (previous) => ({ ...previous, ...previous.parkedSettings, parkedSettings: undefined, workspace: {
              ...previous.workspace, activeDraft: previous.workspace.parkedDraft ?? previous.workspace.activeDraft, parkedDraft: undefined,
            }, notice: { text: "已返回下一稿" } }));
          }}>返回下一稿</Button>}
          {recoverableDrafts.map(([id, saved]) =>
            <Button key={id} type="button" size="xs" variant="ghost"
              title={saved.parts.find((part) => part.type === "text")?.text ?? saved.attachments[0]?.name}
              onClick={() => restoreDraft(id)}>{id.startsWith("edit-cancelled-") ? "恢复已取消稿" : "恢复待发草稿"}</Button>)}
          {requiresCheck && <Button type="button" size="xs" variant="outline" onClick={() => {
            updateDraft((owner) => ({ ...owner, attachments: owner.attachments.map((item) =>
              item.status === "checking" && hasLocalAttachmentReceipt(item) ? { ...item, status: "ready" } : item) }));
            notify("已核对本地附件接收凭据。");
          }}>重新核对附件</Button>}
        </div>}
        <input ref={cameraInput} type="file" accept="image/*" capture="environment" hidden aria-label="拍照或选择图片"
          onChange={(event) => {
            const file = event.currentTarget.files?.[0];
            event.currentTarget.value = "";
            if (file) addFiles([file]);
          }} />
        <AgentComposer preset={room.preset} draft={draft} usage={usage} resolveReference={resolveReference} mentionSources={searchMentions}
          appearance="conversation"
          portalReady commands={commands} domainContext={{ id: session, version: "v1", permission: "allowed", source: { kind: "composer", address: draft.address } }}
          domainSlots={guardDemo} allowTextOnlySubmit pendingSubmissions={room.pending.map(({ intent }) => intent)} receiptRef={receipts}
          submitDisabled={voiceBusy || characters > draftCharacterLimit} submitOnEnter={room.sendKey}
          accept={acceptedFiles}
          labels={{ send: enqueue ? "加入待发" : "发送", placeholder: "输入消息，使用 @ 引用或 / 选择命令" }}
          submitContent={<ArrowUp />}
          renderSubmit={<Button type="button" variant="default" size="icon-sm" className="ms-auto" />}
          createSubmissionId={teachingDemoId}
          activeGeneration={generating || stopping ? {
            onStop: stop, stopping, queueLabel: "加入待发",
            queueAsSend: !draft.attachments.length && draft.parts.every(part => part.type === "text"),
          } : undefined}
          queuedMessages={queuedMessages}
          onSendQueuedMessage={waiting ? undefined : ({ id }) => {
            const now = Date.now();
            changeRoom(session, (previous) => sendQueuedTeachingSubmission(previous, id, now));
          }}
          onEditQueuedMessage={({ id }) => changeRoom(session, (previous) => editQueuedTeachingSubmission(previous, id))}
          onRemoveQueuedMessage={({ id }) => changeRoom(session, (previous) => cancelTeachingSubmission(previous, id))}
          controls={{
            replySettings: { open: replySettingsOpen, onOpenChange: setReplySettingsOpen },
            model: { options: modelOptions, value: selection.model, effort: selection.effort, onChange: ({ modelId, effortId }) => {
              if (!Object.hasOwn(models, modelId)) return;
              changeRoom(session, (previous) => ({ ...previous, options: {
                ...previous.options, model: modelId as keyof typeof models, effort: effortId ?? "auto",
              } }));
            } },
            thinking: { value: selection.thinking, onChange: (thinking) =>
              changeRoom(session, (previous) => ({ ...previous, options: { ...previous.options, thinking } })) },
            tools: { options: toolOptions, value: selection.tools, onChange: (tools) =>
              changeRoom(session, (previous) => ({ ...previous, options: { ...previous.options, tools } })) },
            sources: { options: [...otherSources, ...currentReferenceActions], onAction: (id) => void addSource(id) },
            voice,
          }}
          render={() => <Menu>
            <MenuTrigger aria-label="命令" title="命令" render={<Button type="button" size="icon-sm" variant="ghost" />}>
              <Keyboard />
            </MenuTrigger>
            <MenuPopup align="start" side="top" aria-label="命令"
              className="w-80 max-w-[min(var(--available-width,100dvw),calc(100dvw-var(--ole-spacing-24)))] [&>div]:max-h-(--available-height) [&>div]:scroll-pb-3 [&>div]:pb-3">
              {(["scene", "conversation"] as const).map(group => <MenuGroup key={group}
                className={group === "conversation" ? "mt-2" : undefined}>
                <MenuGroupLabel>{group === "scene" ? composerScenes[room.preset] : "对话命令"}</MenuGroupLabel>
                {commands.filter(command => command.group === group).map(command => {
                  const Icon = commandIcons[command.id] ?? FileText;
                  return <MenuItem key={command.id} label={command.label} aria-label={command.label} aria-description={command.description}
                    onClick={() => runComposerCommand(command.id)}>
                    <span aria-hidden="true" className="flex h-5 shrink-0 items-center self-start"><Icon className="size-4" /></span>
                    <span className="flex min-w-0 flex-col gap-0.5">
                      <span className="truncate text-sm font-medium leading-5">{command.label}</span>
                      {command.description && <span className="truncate text-xs text-muted-foreground">{command.description}</span>}
                    </span>
                    <kbd aria-hidden="true" className="ms-auto shrink-0 font-mono text-xs text-muted-foreground tabular-nums">/{command.id}</kbd>
                  </MenuItem>;
                })}
              </MenuGroup>)}
            </MenuPopup>
          </Menu>}
          onEscape={generating ? stop : undefined}
          onPartsChange={(parts) => updateDraft((owner) => ({ ...owner, parts, revision: owner.revision + 1 }))}
          onCommand={({ id }) => runComposerCommand(id)}
          onSubmit={(intent) => {
            if (voiceBusy) return;
            const now = Date.now();
            changeRoom(session, (previous) => submitToConversation(previous, intent, now));
          }}
          onAddFiles={addFiles} onRemoveAttachment={removeAttachment} onRetryAttachment={retryAttachment}
          getAttachmentPreviewFile={previewFile} onReplaceAttachment={(id, file) => startUpload(id, file, true)} onRejectFiles={() => notify("可添加图片、音频、PDF、文本、表格及常见 Office 文档。")} />
        <p className={room.notice && !room.notice.quiet ? "b-teaching-notice" : "sr-only"}
          role="status" aria-live="polite" aria-atomic="true">{room.notice?.text}</p>
        {characters > draftCharacterLimit && <p className="b-teaching-notice" role="status">草稿已超过 12,000 字符，请精简后再发送。</p>}
      </div>
    </div>
  </section>;
}
