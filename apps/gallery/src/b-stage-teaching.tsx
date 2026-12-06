import { Badge, Button, Separator, ToggleGroup, ToggleGroupItem } from "@ole/ui";
import {
  AgentComposer, AiStateChip, AiTaskStateChip, Attachment, GenerationControls, InlineCitation, Message, MessageActions, Trace,
  captureComposerSubmission, clearAcceptedComposerDraft,
  type AgentComposerPreset, type AgentComposerReceiptHandle, type AgentDomainSlots, type AgentMessage, type ComposerAttachment, type ComposerDraft,
  type ComposerPart, type ComposerReferenceKey, type ComposerSubmitIntent,
} from "@ole/ui/ai";
import { useEffect, useRef, useState } from "react";
import "./b-stage-teaching.css";

const scenes = {
  general: { label: "通用对话", context: ["通用会话", "附件解析"] },
  teaching: { label: "教学备课", context: ["初中", "数学", "函数与图像"] },
  research: { label: "教研分析", context: ["数学教研组", "两份固定版本资料"] },
  admin: { label: "教务管理", context: ["八年级", "限课程安排"] },
} satisfies Record<AgentComposerPreset, { label: string; context: readonly string[] }>;

const sources = [
  { id: "overview", version: "v3", label: "单元复习提纲 · v3" },
  { id: "worksheet", version: "v1", label: "课堂练习 · v1" },
];
const commands = {
  general: [{ id: "summarize", label: "总结材料" }],
  teaching: [{ id: "explain", label: "讲解步骤" }, { id: "practice", label: "设计课堂练习" }],
  research: [{ id: "compare", label: "对比教研资料" }],
  admin: [{ id: "check", label: "核验课程安排" }],
};
const teachingParts: readonly ComposerPart[] = [
  { type: "text", text: "比较两条直线的斜率，并写一道当堂练习。 " },
  { type: "reference", id: "overview", version: "v3" },
];
const failedUploads: readonly ComposerAttachment[] = [
  { id: "overview-pdf", name: "单元复习提纲.pdf", status: "ready", meta: "840 KB" },
  { id: "worksheet-pdf", name: "课堂练习.pdf", status: "failed", error: { message: "上传超时", retryable: true } },
  { id: "answer-pdf", name: "参考答案.pdf", status: "failed", error: { message: "连接中断", retryable: true } },
];
const generalReply = "建议先核对材料的范围与已有结论，再列出需要补充的信息，并逐项确认下一步负责人和时间。";
const fullReply = "先从图像上找出两个格点，计算纵向变化和横向变化的比值。让学生分别写出两条直线的斜率，再比较哪一条上升更快。";
const guardDemo: AgentDomainSlots = {
  guardSubmission: (context) => ({ state: context.version === "v1" ? context.permission : "stale-version" }),
};

type ReadableMessage = Extract<AgentMessage, { visibility: "readable" }>;
type Pending = { intent: ComposerSubmitIntent; snapshot: ComposerDraft };
type Exchange = {
  intent: ComposerSubmitIntent;
  message: ReadableMessage;
  reply: string;
  generation: "running" | "stopping" | "stopped" | "completed";
};
type Demo = {
  activeDraft: string;
  parkedDraft?: string;
  drafts: Record<string, ComposerDraft>;
  pending: readonly Pending[];
  exchanges: readonly Exchange[];
  receipt?: Pending;
  announcement: string;
};

function makeDraft(id: string, parts: readonly ComposerPart[] = [], attachments: readonly ComposerAttachment[] = []): ComposerDraft {
  return {
    schemaVersion: 1, address: { scopeKey: "gallery-school", sessionId: "functions", branchId: "main", draftId: id },
    revision: 0, parts, attachments,
  };
}

function resolveReference({ id, version }: ComposerReferenceKey) {
  return sources.find((source) => source.id === id && source.version === version) ?? null;
}

function searchMentions(query: string, { signal }: { signal: AbortSignal }) {
  signal.throwIfAborted();
  return sources.filter(({ label }) => label.includes(query));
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
          ? { key: `ref-${index}`, visibility: "readable", type: "citation", citation: { label: reference.label, preview: "已发送消息里的固定版本引用。", portalReady: true } }
          : { key: `ref-${index}`, visibility: "unavailable", type: "citation" };
      }),
      ...draft.attachments.filter(({ id }) => intent.attachmentIds.includes(id)).map<ReadableMessage["parts"][number]>(({ id, name }) => ({
        key: id, visibility: "readable", type: "attachment",
        attachment: { state: "preview-unavailable", identity: { conversationId: identity.conversationId, messageId: key, fileId: id, version: "v1" }, name },
      })),
    ],
  };
}

function initialDemo(state: string): Demo {
  const draft = state === "draft"
    ? makeDraft("next", [{ type: "text", text: "梳理这份项目材料的重点，列出待确认事项。" }], [
      { id: "project-materials-pdf", name: "项目材料.pdf", status: "ready", meta: "示例文件 · 2.4 MB" },
    ])
    : state === "attachment-error" ? makeDraft("next", teachingParts, failedUploads) : makeDraft("next");
  const result: Demo = { activeDraft: "next", drafts: { next: draft }, pending: [], exchanges: [], announcement: "" };
  if (state !== "sent" && state !== "streaming") return result;
  const original = { ...draft, parts: teachingParts };
  const intent = captureComposerSubmission(original, "initial-submission");
  return {
    ...result,
    drafts: { next: { ...draft, revision: 1 } },
    receipt: { intent, snapshot: original },
    exchanges: [{
      intent, message: makeMessage(intent, original), reply: state === "streaming" ? fullReply.slice(0, 13) : fullReply,
      generation: state === "streaming" ? "running" : "completed",
    }],
  };
}

export default function TeachingStage({ state }: { state: string }) {
  const [demo, setDemo] = useState(() => initialDemo(state));
  const [preset, setPreset] = useState<AgentComposerPreset>("general");
  const [sendKey, setSendKey] = useState<"always" | "mod-enter">("always");
  const input = useRef<HTMLDivElement>(null);
  const receipts = useRef<AgentComposerReceiptHandle>(null);
  const uploads = useRef(new Map<string, { attempt: string; timer: ReturnType<typeof setTimeout> }>());
  const draft = demo.drafts[demo.activeDraft] ?? makeDraft(demo.activeDraft);
  const current = demo.exchanges.at(-1);
  const generating = current?.generation === "running";
  const replyText = state === "draft" ? generalReply : fullReply;
  const stopping = current?.generation === "stopping";
  const currentId = current?.intent.identity.submissionId;
  const attempt = current && {
    run: { conversationId: current.message.identity.conversationId, branchId: current.message.identity.branchId, runId: current.message.key },
    attemptId: "1",
  };

  useEffect(() => {
    const tasks = uploads.current;
    return () => {
      for (const { timer } of tasks.values()) clearTimeout(timer);
      tasks.clear();
    };
  }, []);

  useEffect(() => {
    if (!currentId || !generating) return;
    const timer = setInterval(() => setDemo((previous) => ({
      ...previous,
      exchanges: previous.exchanges.map((exchange) => {
        if (exchange.intent.identity.submissionId !== currentId || exchange.generation !== "running") return exchange;
        const reply = replyText.slice(0, exchange.reply.length + 1);
        return { ...exchange, reply, generation: reply === replyText ? "completed" : "running" };
      }),
    })), 550);
    return () => clearInterval(timer);
  }, [currentId, generating, replyText]);

  useEffect(() => {
    if (!currentId || !stopping) return;
    const timer = setTimeout(() => setDemo((previous) => ({
      ...previous, announcement: "收到停止回执",
      exchanges: previous.exchanges.map((exchange) => exchange.intent.identity.submissionId === currentId && exchange.generation === "stopping"
        ? { ...exchange, generation: "stopped" } : exchange),
    })), 250);
    return () => clearTimeout(timer);
  }, [currentId, stopping]);

  function changeDraft(id: string, update: (current: ComposerDraft) => ComposerDraft) {
    setDemo((previous) => {
      const stored = previous.drafts[id];
      return stored ? { ...previous, drafts: { ...previous.drafts, [id]: update(stored) } } : previous;
    });
  }

  function upload(id: string, uploadId: string, file?: File) {
    const key = JSON.stringify([id, uploadId]);
    const previous = uploads.current.get(key);
    if (previous) clearTimeout(previous.timer);
    const attemptId = crypto.randomUUID();
    changeDraft(id, (owner) => ({
      ...owner,
      revision: file ? owner.revision + 1 : owner.revision,
      attachments: owner.attachments.map((item) => item.id === uploadId
        ? { ...item, ...(file ? { name: file.name, meta: `${Math.ceil(file.size / 1024)} KB` } : {}), status: "uploading", error: undefined }
        : item),
    }));
    const timer = setTimeout(() => {
      if (uploads.current.get(key)?.attempt !== attemptId) return;
      uploads.current.delete(key);
      changeDraft(id, (owner) => ({ ...owner, attachments: owner.attachments.map((item) =>
        item.id === uploadId && item.status === "uploading" ? { ...item, status: "ready" } : item) }));
    }, 700);
    uploads.current.set(key, { attempt: attemptId, timer });
  }

  function receive({ intent, snapshot }: Pending) {
    const receipt = { status: "accepted", identity: intent.identity } as const;
    receipts.current?.applyReceipt(receipt);
    setDemo((previous) => {
      const id = intent.identity.address.draftId;
      const original = previous.drafts[id];
      if (!original) return previous;
      const alreadyRead = previous.exchanges.some((exchange) => exchange.intent.identity.submissionId === intent.identity.submissionId);
      const next = clearAcceptedComposerDraft(original, intent.identity, receipt,
        intent.mode === "text-only" ? { mode: intent.mode } : undefined);
      return {
        ...previous,
        drafts: { ...previous.drafts, [id]: next },
        pending: previous.pending.filter((item) => item.intent.identity.submissionId !== intent.identity.submissionId),
        receipt: { intent, snapshot },
        exchanges: alreadyRead ? previous.exchanges : [
          ...previous.exchanges, { intent, message: makeMessage(intent, snapshot), reply: "", generation: "running" },
        ],
        announcement: next === original ? "收到原提交回执，当前草稿保留" : `收到提交回执，发送了 ${intent.attachmentIds.length} 个附件`,
      };
    });
  }

  function stop() {
    if (!currentId) return;
    setDemo((previous) => ({
      ...previous, announcement: "正在核对停止回执",
      exchanges: previous.exchanges.map((exchange) =>
        exchange.intent.identity.submissionId === currentId && exchange.generation === "running"
          ? { ...exchange, generation: "stopping" } : exchange),
    }));
  }

  function editOriginal(intent: ComposerSubmitIntent) {
    const id = `edit-${intent.identity.submissionId}`;
    setDemo((previous) => ({
      ...previous,
      activeDraft: id,
      parkedDraft: previous.parkedDraft ?? previous.activeDraft,
      drafts: { ...previous.drafts, [id]: previous.drafts[id] ?? makeDraft(id, intent.parts) },
      announcement: "原消息已另存为可编辑草稿",
    }));
  }

  return <section className="b-teaching-stage mx-auto grid min-w-0 w-full max-w-4xl gap-3"
    data-stage-specimen="" aria-label="Agent 输入与草稿">
    <div className="b-teaching-header flex flex-wrap items-center justify-between gap-2">
      <ToggleGroup className="b-teaching-modes" aria-label="Agent 场景" size="sm" value={[preset]} onValueChange={([next]) => {
        if (next && Object.hasOwn(scenes, next)) setPreset(next as AgentComposerPreset);
      }}>
        {Object.entries(scenes).map(([id, { label }]) => <ToggleGroupItem key={id} value={id}
          onMouseDown={(event) => { if (input.current === document.activeElement) event.preventDefault(); }}>{label}</ToggleGroupItem>)}
      </ToggleGroup>
      <Badge variant="secondary">模拟会话</Badge>
    </div>
    <div className="b-teaching-context flex flex-wrap items-center gap-2" aria-label="当前上下文">
      {scenes[preset].context.map((item) => <Badge key={item} variant="outline">{item}</Badge>)}
      {demo.parkedDraft && <Button size="sm" variant="ghost" onClick={() => setDemo((previous) => ({
        ...previous, activeDraft: previous.parkedDraft ?? previous.activeDraft, parkedDraft: undefined, announcement: "已返回下一稿",
      }))}>返回下一稿</Button>}
    </div>
    <Separator />
    <div className="b-teaching-content grid min-w-0 gap-3">
      {demo.exchanges.map(({ intent, message, reply, generation }) => (
        <div key={message.key} className="grid min-w-0 gap-3">
          <Message align="end" author="你" data-attachment-count={intent.attachmentIds.length}>
            {message.parts.map((part) => {
              if (part.visibility !== "readable") return null;
              if (part.type === "attachment") return <Attachment key={part.key} {...part.attachment} />;
              if (part.type === "citation") return <InlineCitation key={part.key} {...part.citation} />;
              if (part.type === "text") return <span key={part.key} className="whitespace-pre-wrap">{part.text}</span>;
              return null;
            })}
          </Message>
          <Message author="OLE Agent" messageActions={<MessageActions actions={[]} onAction={() => {}}
            domainActions={<Button size="sm" variant="ghost" onClick={() => editOriginal(intent)}>编辑原消息</Button>} />}>
            <div className="grid gap-2">
              <Trace title="规则校验轨迹" status={
                generation === "running" || generation === "stopping" ?
                  <AiTaskStateChip state="generating" label="生成中" announcement="off" /> :
                  generation === "completed" ? <AiTaskStateChip state="completed" label="已完成" motion="static" /> :
                    <AiStateChip tone="neutral">已停止</AiStateChip>
              }>
                <p>已核对原提交身份和上下文。消息附件 {intent.attachmentIds.length} 个。</p>
              </Trace>
              <p>{reply}</p>
            </div>
          </Message>
        </div>
      ))}
      <AgentComposer
        preset={preset} draft={draft} inputRef={input} resolveReference={resolveReference}
        mentionSources={searchMentions} portalReady commands={commands[preset]}
        domainContext={{ id: "functions", version: "v1", permission: "allowed", source: { kind: "composer", address: draft.address } }}
        domainSlots={guardDemo}
        allowTextOnlySubmit pendingSubmissions={demo.pending.map(({ intent }) => intent)} receiptRef={receipts} submitDisabled={generating || stopping}
        submitOnEnter={sendKey} maxInputHeight={200} accept="image/*,application/pdf,.pdf"
        onEscape={generating ? stop : undefined}
        onPartsChange={(parts) => changeDraft(draft.address.draftId, (owner) => ({ ...owner, parts, revision: owner.revision + 1 }))}
        onCommand={(command) => setDemo((previous) => ({ ...previous, announcement: `已选择指令：${command.label}` }))}
        onSubmit={(intent) => setDemo((previous) => ({
          ...previous, pending: [...previous.pending, { intent, snapshot: draft }], announcement: "已交接原提交，等待回执",
        }))}
        onAddFiles={(files) => {
          const next = files.map((file) => ({ file, id: crypto.randomUUID() }));
          changeDraft(draft.address.draftId, (owner) => ({ ...owner, revision: owner.revision + 1, attachments: [
            ...owner.attachments, ...next.map(({ id, file }) => ({
              id, name: file.name, status: "checking" as const, meta: `${Math.ceil(file.size / 1024)} KB`,
            })),
          ] }));
          for (const { id } of next) upload(draft.address.draftId, id);
        }}
        onRemoveAttachment={(id) => changeDraft(draft.address.draftId, (owner) => ({
          ...owner, revision: owner.revision + 1, attachments: owner.attachments.filter((item) => item.id !== id),
        }))}
        onRetryAttachment={(id) => upload(draft.address.draftId, id)}
        onReplaceAttachment={(id, file) => upload(draft.address.draftId, id, file)}
        onRejectFiles={() => setDemo((previous) => ({ ...previous, announcement: "此样例支持图片和 PDF" }))}
        render={() => <Button type="button" size="sm" variant="ghost"
          onClick={() => setSendKey((previous) => previous === "always" ? "mod-enter" : "always")}>
          {sendKey === "always" ? "Enter 发送" : "⌘/Ctrl + Enter 发送"}
        </Button>}
        generationControls={attempt && (generating || stopping) ? <GenerationControls actions={[
          { intent: { kind: "stop-generation", attempt }, label: "停止生成",
            ...(stopping ? { availability: "in-progress", busyLabel: "核对停止回执" } : { availability: "enabled" }) },
        ]} onAction={stop} /> : undefined}
      />
      {(demo.pending.length > 0 || demo.receipt) && <div className="flex flex-wrap gap-2">
        {demo.pending.map((pending) => <Button key={pending.intent.identity.submissionId} variant="outline" size="sm" onClick={() => receive(pending)}>
          接收原提交回执
        </Button>)}
        {demo.receipt && <Button variant="ghost" size="sm" onClick={() => receive(demo.receipt!)}>重投旧回执</Button>}
      </div>}
      <p className="text-xs text-muted-foreground empty:sr-only" role="status" aria-live="polite" aria-atomic="true">{demo.announcement}</p>
    </div>
  </section>;
}
