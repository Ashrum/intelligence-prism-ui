import { Button, Collapsible, CollapsiblePanel, CollapsibleTrigger, Textarea } from "@ole/ui";
import { ChevronDown, Paperclip } from "@ole/ui/icons";
import {
  AgentMessage, AgentThread, AiStateChip, PromptSuggestions, Trace,
  type AgentActionView, type AgentMessageAction, type AgentMessagePart,
} from "@ole/ui/ai";
import { useEffect, useId, useRef, useState, type ReactNode, type FormEvent } from "react";
import { GallerySelect } from "./gallery-select";
import { SandboxControls } from "./gallery-sandbox";
import "./agent-experience-demos.css";

const projectPrompt = "梳理这份项目材料的重点，列出待确认事项。";
const projectFile = "项目材料.pdf";
const findings = [
  { id: "scope", title: "项目范围", text: "聚焦桌面端核心链路，先收口通用交互再叠加业务上下文。" },
  { id: "risk", title: "关键风险", text: "弱网下附件上传失败不能丢失已编辑草稿，需支持就地重试。" },
  { id: "decision", title: "待确认事项", text: "请确认是否采用 ⌘/Ctrl + Enter 作为默认发送快捷键。" },
];

const replyParts: readonly AgentMessagePart[] = findings.map(({ id, text }) => ({
  key: id, type: "text", format: "plain", visibility: "readable", text,
}));

function ProjectFile({ withSize = false }: { withSize?: boolean }) {
  return <span className="agent-experience-file text-xs">
    <Paperclip className="size-3.5 shrink-0" />
    <span>{projectFile}</span>
    {withSize && <span className="text-muted-foreground tabular-nums">2.4 MB · 14 页</span>}
  </span>;
}

function ProjectQuestion({ text, attachment = false }: { text: string; attachment?: boolean }) {
  return <AgentMessage variant="conversation" align="end" aria-label="我的消息" author={<AgentMessage.Header>你</AgentMessage.Header>}>
    <AgentMessage.Body>
      <p className="whitespace-pre-wrap">{text}</p>
      {attachment && <ProjectFile withSize />}
    </AgentMessage.Body>
  </AgentMessage>;
}

function ProjectSource() {
  return <Collapsible className="agent-experience-citation">
    <CollapsibleTrigger className="group" render={<Button size="xs" variant="outline" />}>
      <Paperclip />{projectFile}
      <ChevronDown className="transition-transform ease-(--ole-motion-easing-standard) group-aria-expanded:rotate-180 motion-reduce:transition-none" />
    </CollapsibleTrigger>
    <CollapsiblePanel className="ease-(--ole-motion-easing-standard) motion-reduce:transition-none">
      <p className="agent-experience-source-note text-xs text-muted-foreground">
        资料摘要 · 桌面端先完成通用对话、编辑与发送，再接入业务上下文。
      </p>
    </CollapsiblePanel>
  </Collapsible>;
}

type ReplyPhase = "generating" | "stopped" | "completed";

const replyStatus = {
  generating: { label: "生成中", tone: "ai" },
  stopped: { label: "已停止", tone: "neutral" },
  completed: { label: "已完成", tone: "success" },
} as const;

function ProjectReply({ phase = "completed", partCount = findings.length, text, traceOpen, onTraceOpenChange, statusActions,
  messageActions }: {
  phase?: ReplyPhase;
  partCount?: number;
  text?: string;
  traceOpen?: boolean;
  onTraceOpenChange?: (open: boolean) => void;
  statusActions?: ReactNode;
  messageActions?: ReactNode;
}) {
  const status = replyStatus[phase];
  return <AgentMessage variant="conversation" className="agent-experience-reply" data-project-reply={phase}
    author={<AgentMessage.Header><span>OLE Agent</span><span className="text-xs font-normal text-muted-foreground">通用对话</span></AgentMessage.Header>}
    status={<div className="agent-experience-status">
      <AiStateChip tone={status.tone}>{status.label}</AiStateChip>
      {statusActions}
    </div>}
    messageActions={messageActions}>
    <AgentMessage.Body className="agent-experience-response">
      {!text && <>
        <Trace title="思考与规则校验轨迹" open={traceOpen} onOpenChange={onTraceOpenChange}>
          <ol className="agent-experience-trace">
            <li>明确桌面端交付范围</li>
            <li>核对弱网下的草稿与附件恢复</li>
            <li>{phase === "generating" ? "正在整理" : "确认待复核的"}发送快捷键</li>
          </ol>
        </Trace>
        <h2 className="text-base font-semibold">核心要点梳理</h2>
      </>}
      {text ? <p>{text}</p> : <AgentMessage.Parts parts={replyParts.slice(0, partCount)}
        isStreaming={phase === "generating"} renderPart={({ part }) => {
          if (part.type !== "text") return null;
          const finding = findings.find(({ id }) => id === part.key);
          return <div className="agent-experience-finding" data-project-finding={part.key}>
            <p><strong>{finding?.title}。</strong>{part.text}</p>
            {part.key === "scope" && <ProjectSource />}
          </div>;
        }} />}
    </AgentMessage.Body>
  </AgentMessage>;
}

type ThreadRow =
  | { id: string; role: "user"; text: string; attachment?: boolean }
  | { id: string; role: "assistant"; text?: string };

const firstTurns: readonly ThreadRow[] = [
  { id: "project-request", role: "user", text: projectPrompt, attachment: true },
  { id: "project-summary", role: "assistant" },
  { id: "recovery-question", role: "user", text: "附件上传失败时，用户还能做什么？" },
  { id: "recovery-answer", role: "assistant", text: "先保留正文与就绪附件。用户可对失败项就地重试，也可以移除失败项后再发送。" },
];
const moreTurns: readonly ThreadRow[] = [
  { id: "shortcut-question", role: "user", text: "快捷键这项先列为待确认。请把发送和换行分开写。" },
  { id: "shortcut-answer", role: "assistant", text: "普通 Enter 换行，⌘/Ctrl + Enter 发送。默认是否启用这个组合仍待确认。" },
];

const threadScenes = { history: "有会话记录", empty: "空线程" } as const;

export function AgentThreadExperience() {
  const [scene, setScene] = useState<keyof typeof threadScenes>("history");
  const [received, setReceived] = useState(0);
  const title = useId();
  const rows = scene === "empty" ? [] : [...firstTurns, ...moreTurns.slice(0, received)];
  const receivedAll = received === moreTurns.length;

  return <section data-agent-experience="thread" aria-labelledby={title} className="agent-experience agent-experience-thread">
    <SandboxControls><GallerySelect label="会话记录" options={threadScenes} value={scene}
      onValueChange={(next) => { setScene(next); setReceived(0); }} /></SandboxControls>
    <header className="agent-experience-thread-heading">
      <h2 id={title} className="text-base font-semibold">项目材料梳理</h2>
      <ProjectFile withSize />
    </header>
    <div className="agent-experience-history">
      <AgentThread>
        <AgentThread.Viewport variant="conversation" conversationKey={scene} ariaLabel="项目材料对话"
          rows={rows} announcement="off"
          empty={<AgentThread.Empty className="text-sm text-muted-foreground">还没有对话记录</AgentThread.Empty>}
          renderRow={(row) => row.role === "user"
            ? <ProjectQuestion text={row.text} attachment={row.attachment} />
            : <ProjectReply text={row.text} />}
          renderScrollButton={(props) => <AgentThread.ScrollButton {...props} />} />
      </AgentThread>
    </div>
    <footer className="agent-experience-thread-footer">
      <p role="status" className="text-xs text-muted-foreground">
        {scene === "empty" ? "" : receivedAll ? "已载入此前记录和两条后续消息" : received ? "已载入一条后续消息" : "对话记录"}
      </p>
      <Button size="sm" variant="outline" disabled={scene === "history" && receivedAll} onClick={() => {
        if (scene === "empty") setScene("history");
        else setReceived((count) => Math.min(count + 1, moreTurns.length));
      }}>{scene === "empty" ? "载入对话记录" : "载入后续消息"}</Button>
    </footer>
  </section>;
}

const messageSource = { conversationId: "project-material", branchId: "review", messageId: "project-summary" };
const copyAction = { label: "复制回复", intent: { kind: "copy", source: messageSource } } as const;
const regenerateAction = {
  availability: "enabled", label: "重新生成",
  intent: { kind: "regenerate-message", source: messageSource, sourceVersion: "v1" },
} as const;
const actionScenes = { ready: "可用动作", reading: "无动作", copying: "动作处理中", unavailable: "动作不可用" } as const;

export function AgentMessageExperience() {
  const [scene, setScene] = useState<keyof typeof actionScenes>("ready");
  const [traceOpen, setTraceOpen] = useState(false);
  const [reply, setReply] = useState<{ phase: ReplyPhase; partCount: number }>({ phase: "completed", partCount: findings.length });
  const [status, setStatus] = useState("");
  const [copying, setCopying] = useState(false);
  const [nextDraft, setNextDraft] = useState("");
  const [editedDraft, setEditedDraft] = useState("");
  const [editing, setEditing] = useState(false);
  const [original, setOriginal] = useState({ text: projectPrompt, attachment: true });
  const [latestQuestion, setLatestQuestion] = useState<{ text: string; attachment: boolean }>();
  const draftField = useRef<HTMLTextAreaElement>(null);
  const draftId = useId();
  const draft = editing ? editedDraft : nextDraft;
  const generating = reply.phase === "generating";

  useEffect(() => {
    if (reply.phase !== "generating") return;
    const timer = window.setTimeout(() => {
      setReply((current) => {
        if (current !== reply) return current;
        const partCount = Math.min(current.partCount + 1, findings.length);
        return { phase: partCount === findings.length ? "completed" : "generating", partCount };
      });
    }, 1200);
    return () => window.clearTimeout(timer);
  }, [reply]);

  const copyView: AgentActionView<AgentMessageAction> = scene === "unavailable"
    ? { ...copyAction, availability: "disabled", reason: "此会话未授予复制权限" }
    : scene === "copying" || copying
      ? { ...copyAction, availability: "in-progress", busyLabel: "正在复制" }
      : { ...copyAction, availability: "enabled" };

  function startReply() {
    setStatus("");
    setReply({ phase: "generating", partCount: 1 });
  }

  async function handleMessageAction(intent: AgentMessageAction) {
    if (intent.kind === "regenerate-message") {
      startReply();
      return;
    }
    setCopying(true);
    try {
      const text = findings.slice(0, reply.partCount).map(({ title, text }) => title + "：" + text).join("\n");
      await navigator.clipboard.writeText(text);
      setStatus("已复制回复");
    } catch {
      setStatus("剪贴板不可用，可选中正文复制");
    } finally {
      setCopying(false);
    }
  }

  function editOriginal() {
    setEditing(true);
    setEditedDraft(original.text);
    setStatus(nextDraft.trim() ? "下一稿已保留，可随时返回。" : "正在编辑原消息。");
    draftField.current?.focus({ preventScroll: true });
  }

  function submitDraft(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (generating || !draft.trim()) return;
    const text = draft.trim();
    const question = { text, attachment: editing && original.attachment };
    setLatestQuestion(question);
    setOriginal(question);
    if (editing) {
      setEditing(false);
      setEditedDraft("");
    } else setNextDraft("");
    startReply();
    draftField.current?.focus({ preventScroll: true });
  }

  return <section data-agent-experience="message" aria-label="项目材料回复" className="agent-experience agent-experience-message">
    <SandboxControls><GallerySelect label="消息操作状态" options={actionScenes} value={scene}
      onValueChange={(next) => { setScene(next); setStatus(""); }} /></SandboxControls>
    {latestQuestion && <ProjectQuestion text={latestQuestion.text} attachment={latestQuestion.attachment} />}
    <ProjectReply phase={reply.phase} partCount={reply.partCount} traceOpen={traceOpen} onTraceOpenChange={setTraceOpen}
      statusActions={generating
        ? <Button size="xs" variant="outline" onClick={() => {
            setReply((current) => ({ ...current, phase: "stopped" }));
            setStatus("已停止生成，保留当前回复。");
          }}>停止生成</Button>
        : reply.phase === "stopped"
          ? <Button size="xs" variant="outline" onClick={() => {
              setReply((current) => ({ ...current, phase: "generating" }));
              setStatus("");
            }}>继续生成</Button>
          : undefined}
      messageActions={scene === "reading" || generating ? undefined : <AgentMessage.Actions
        actions={scene === "ready" && reply.phase === "completed" ? [copyView, regenerateAction] : [copyView]}
        onAction={handleMessageAction}
        domainActions={scene === "ready" && <Button size="sm" variant="ghost" disabled={editing}
          onClick={editOriginal}>编辑原消息</Button>} />} />

    <form className="agent-experience-draft" onSubmit={submitDraft}>
      <label htmlFor={draftId} className="text-sm font-medium">{editing ? "编辑原消息草稿" : "下一条消息"}</label>
      <Textarea ref={draftField} id={draftId} rows={2} value={draft} placeholder={editing ? undefined : "继续追问这份材料…"}
        onChange={(event) => (editing ? setEditedDraft : setNextDraft)(event.target.value)} />
      <div className="agent-experience-draft-footer">
        <p role="status" className="text-xs text-muted-foreground">{status}</p>
        {editing && <Button size="sm" variant="ghost" onClick={() => {
          setEditing(false);
          setStatus(nextDraft.trim() ? "已返回下一稿。" : "");
          draftField.current?.focus({ preventScroll: true });
        }}>返回下一稿</Button>}
        <Button type="submit" size="sm" disabled={generating || !draft.trim()}>{editing ? "发送修改" : "发送"}</Button>
      </div>
    </form>
  </section>;
}

const prompts = [
  { id: "scope", label: "梳理项目范围", draft: projectPrompt },
  { id: "risk", label: "提炼附件失败风险", draft: "请提炼项目材料中有关弱网、附件上传失败与草稿恢复的风险。" },
  { id: "decision", label: "列出发送键待确认项", draft: "请列出默认发送快捷键的待确认事项，并区分发送和换行。" },
];

export function PromptSuggestionsExperience() {
  const [draft, setDraft] = useState("");
  const [selected, setSelected] = useState("");
  const [sent, setSent] = useState("");
  const draftField = useRef<HTMLTextAreaElement>(null);
  const draftId = useId();

  return <section data-agent-experience="suggestions" aria-label="项目材料的提问建议" className="agent-experience agent-experience-suggestions">
    {sent && <div aria-label="已加入对话的消息" role="region"><ProjectQuestion text={sent} attachment /></div>}
    <PromptSuggestions ariaLabel="提问建议" items={prompts} onSelect={(item) => {
      const prompt = prompts.find(({ id }) => id === item.id);
      if (!prompt) return;
      setDraft(prompt.draft);
      setSelected(prompt.label);
      draftField.current?.focus({ preventScroll: true });
    }} />
    <form className="agent-experience-draft" onSubmit={(event) => {
      event.preventDefault();
      if (!draft.trim()) return;
      setSent(draft.trim());
      setDraft("");
      setSelected("");
      draftField.current?.focus({ preventScroll: true });
    }}>
      <label htmlFor={draftId} className="text-sm font-medium">消息草稿</label>
      <Textarea id={draftId} ref={draftField} rows={3} value={draft} placeholder="围绕项目材料提问…"
        onChange={(event) => { setDraft(event.target.value); setSelected(""); }} />
      <div className="agent-experience-draft-footer">
        <ProjectFile withSize />
        <Button type="submit" size="sm" disabled={!draft.trim()}>发送</Button>
      </div>
      <p role="status" className="agent-experience-feedback text-xs text-muted-foreground">
        {selected ? "已填入「" + selected + "」" : sent && !draft ? "问题已加入当前对话" : ""}
      </p>
    </form>
  </section>;
}
