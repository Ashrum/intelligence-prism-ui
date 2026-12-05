import { Button } from "@ole/ui";
import {
  AgentMessage, AgentThread, PromptSuggestions, Trace,
  type AgentActionView, type AgentMessageAction, type AgentMessagePart,
} from "@ole/ui/ai";
import { Pencil } from "lucide-react";
import { useEffect, useId, useRef, useState, type ReactNode } from "react";
import { GalleryComposer, ProjectAttachmentLabel, projectAttachment, type GalleryAttachment } from "./agent-gallery-composer";
import { ProjectEvidence } from "./agent-evidence-demo";
import {
  advanceRun, attemptFor, makeSnapshot, projectOutput, projectRequest, resumeRun, stepDelay, stopRun, type ProjectRun,
} from "./agent-project-flow";
import { agentMessageScenes as actionScenes, useAgentSpecimenState } from "./gallery-agent-presets";
import { GallerySelect } from "./gallery-select";
import { SandboxControls } from "./gallery-sandbox";
import "./agent-experience-demos.css";

const initialReply = makeSnapshot(0, "completed");
const replyHeading = "核心要点梳理";

function ProjectContext({ titleId }: { titleId?: string }) {
  return <header className="agent-experience-context">
    <h2 id={titleId} className="text-ui-action">项目材料梳理</h2>
    <span className="text-ui-meta text-muted-foreground">通用对话</span>
  </header>;
}

function ProjectQuestion({ text, attachment }: { text: string; attachment?: GalleryAttachment }) {
  return <AgentMessage variant="conversation" align="end" aria-label="我的消息">
    <AgentMessage.Body>
      <p className="whitespace-pre-wrap">{text}</p>
      {attachment && <ProjectAttachmentLabel attachment={attachment} />}
    </AgentMessage.Body>
  </AgentMessage>;
}

function ProjectReply({ run = initialReply, text, traceOpen, onTraceOpenChange, messageActions, portalReady }: {
  run?: ProjectRun;
  text?: string;
  traceOpen?: boolean;
  onTraceOpenChange?: (open: boolean) => void;
  messageActions?: ReactNode;
  portalReady: boolean;
}) {
  const { phase } = run;
  const { completed, partial } = projectOutput(run);
  const parts: readonly AgentMessagePart[] = completed.map(({ id, text }) => ({
    key: id, type: "text", format: "plain", visibility: "readable", text,
  }));

  return <AgentMessage variant="conversation" aria-label="回复" className="agent-experience-reply" data-project-reply={phase}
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
        <h2 className="text-ui-title">{replyHeading}</h2>
      </>}
      {text ? <p className="text-read-body">{text}</p> : <AgentMessage.Parts parts={parts} isStreaming={phase === "generating"}
        renderPart={({ part }) => {
          if (part.type !== "text") return null;
          const finding = completed.find(({ id }) => id === part.key);
          return <p className="agent-experience-finding text-read-body" data-project-finding={part.key}>
            <strong>{finding?.label}：</strong>{part.text}
            {finding?.sourceId && portalReady && <> <ProjectEvidence sourceId={finding.sourceId} showPage={part.key !== "scope"} /></>}
          </p>;
        }} />}
      {!text && partial && <div className="agent-experience-partial" data-writing={phase === "stopped" ? "paused" : "active"}>
        <p className="text-ui-meta text-muted-foreground">{phase === "stopped" ? "已暂停" : "正在写"} · {partial.label}</p>
        <p className="text-read-body" data-project-fragment="">{partial.text}</p>
      </div>}
    </AgentMessage.Body>
  </AgentMessage>;
}

type ThreadRow =
  | { id: string; role: "user"; text: string; attachment?: GalleryAttachment }
  | { id: string; role: "assistant"; text?: string };

const firstTurns: readonly ThreadRow[] = [
  { id: "project-request", role: "user", text: projectRequest, attachment: projectAttachment },
  { id: "project-summary", role: "assistant" },
  { id: "recovery-question", role: "user", text: "附件上传失败时，用户还能做什么？" },
  { id: "recovery-answer", role: "assistant", text: "先保留正文与就绪附件。用户可对失败项就地重试，也可以移除失败项后再发送。" },
];
const moreTurns: readonly ThreadRow[] = [
  { id: "shortcut-question", role: "user", text: "快捷键这项先列为待确认。请把发送和换行分开写。" },
  { id: "shortcut-answer", role: "assistant", text: "普通 Enter 换行，⌘/Ctrl + Enter 发送。默认是否启用这个组合仍待确认。" },
];

const threadScenes = { history: "有会话记录", empty: "空线程" } as const;

export function AgentThreadExperience({ portalReady }: { portalReady: boolean }) {
  const [scene, setScene] = useState<keyof typeof threadScenes>("history");
  const [received, setReceived] = useState(0);
  const title = useId();
  const rows = scene === "empty" ? [] : [...firstTurns, ...moreTurns.slice(0, received)];
  const receivedAll = received === moreTurns.length;

  return <section data-agent-experience="thread" aria-labelledby={title} className="agent-experience agent-experience-project">
    <SandboxControls>
      <GallerySelect label="会话记录" options={threadScenes} value={scene}
        onValueChange={(next) => { setScene(next); setReceived(0); }} />
      <Button size="sm" variant="outline" disabled={scene === "history" && receivedAll} onClick={() => {
        if (scene === "empty") setScene("history");
        else setReceived((count) => Math.min(count + 1, moreTurns.length));
      }}>{scene === "empty" ? "载入对话记录" : "载入后续消息"}</Button>
    </SandboxControls>
    <ProjectContext titleId={title} />
    <div className="agent-experience-history">
      <AgentThread>
        <AgentThread.Viewport variant="conversation" conversationKey={scene} ariaLabel="项目材料对话"
          rows={rows} announcement="off"
          empty={<AgentThread.Empty className="text-ui-meta text-muted-foreground">还没有对话记录</AgentThread.Empty>}
          renderRow={(row) => row.role === "user"
            ? <ProjectQuestion text={row.text} attachment={row.attachment} />
            : <ProjectReply text={row.text} portalReady={portalReady} />}
          renderScrollButton={(props) => <AgentThread.ScrollButton {...props} />} />
      </AgentThread>
    </div>
    <p role="status" className="sr-only">
      {scene === "history" && (receivedAll ? "已载入此前记录和两条后续消息" : received ? "已载入一条后续消息" : "")}
    </p>
  </section>;
}

const messageSource = { conversationId: "project-material", branchId: "review", messageId: "project-summary" };
const copyAction = { label: "复制回复", intent: { kind: "copy", source: messageSource } } as const;
const regenerateAction = {
  availability: "enabled", label: "重新生成",
  intent: { kind: "regenerate-message", source: messageSource, sourceVersion: "v1" },
} as const;

export function AgentMessageExperience({ portalReady }: { portalReady: boolean }) {
  const [scene, setScene] = useAgentSpecimenState("ai-message", "ready");
  const [traceOpen, setTraceOpen] = useState(false);
  const [reply, setReply] = useState(initialReply);
  const [status, setStatus] = useState("");
  const [copying, setCopying] = useState(false);
  const [nextDraft, setNextDraft] = useState("");
  const [editedDraft, setEditedDraft] = useState("");
  const [editing, setEditing] = useState(false);
  const [original, setOriginal] = useState<{ text: string; attachment?: GalleryAttachment }>({
    text: projectRequest, attachment: projectAttachment,
  });
  const [nextAttachment, setNextAttachment] = useState<GalleryAttachment>();
  const [editedAttachment, setEditedAttachment] = useState<GalleryAttachment>();
  const nextReply = useRef(0);
  const draftField = useRef<HTMLTextAreaElement>(null);
  const draft = editing ? editedDraft : nextDraft;
  const generating = reply.phase === "generating";

  useEffect(() => { setStatus(""); }, [scene]);

  useEffect(() => {
    const delay = stepDelay(reply);
    if (delay == null) return;
    const timer = window.setTimeout(() => setReply((current) => {
      if (current !== reply) return current;
      const next = advanceRun(current);
      return next.phase === "awaiting_human" ? { ...next, phase: "completed" } : next;
    }), delay);
    return () => window.clearTimeout(timer);
  }, [reply]);

  const copyView: AgentActionView<AgentMessageAction> = scene === "unavailable"
    ? { ...copyAction, availability: "disabled", reason: "此会话未授予复制权限" }
    : scene === "copying" || copying
      ? { ...copyAction, availability: "in-progress", busyLabel: "正在复制" }
      : { ...copyAction, availability: "enabled" };

  function startReply() {
    setStatus("");
    setReply({ ...makeSnapshot(++nextReply.current, "generating"), playing: true });
  }

  const attempt = attemptFor(reply);
  const generation = generating ? {
    attempt,
    onStop: (target: typeof attempt) => {
      if (target.attemptId !== attempt.attemptId || target.run.runId !== attempt.run.runId) return;
      setReply((current) => current.id === reply.id ? stopRun(current) : current);
      setStatus("已停止生成，保留当前回复。");
      draftField.current?.focus({ preventScroll: true });
    },
  } : undefined;

  async function handleMessageAction(intent: AgentMessageAction) {
    if (intent.kind === "regenerate-message") {
      startReply();
      return;
    }
    setCopying(true);
    try {
      const { completed, partial } = projectOutput(reply);
      const lines = completed.map(({ label, text }) => label + "：" + text);
      if (partial) lines.push(partial.label + "：" + partial.text);
      await navigator.clipboard.writeText(lines.join("\n"));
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
    setEditedAttachment(original.attachment);
    setStatus(nextDraft.trim() ? "下一稿已保留，可随时返回。" : "正在编辑原消息。");
    draftField.current?.focus({ preventScroll: true });
  }

  function submitDraft(text: string) {
    if (generating || !text.trim()) return;
    setOriginal({ text: text.trim(), attachment: editing ? editedAttachment : nextAttachment });
    if (editing) {
      setEditing(false);
      setEditedDraft("");
      setEditedAttachment(undefined);
    } else {
      setNextDraft("");
      setNextAttachment(undefined);
    }
    startReply();
    draftField.current?.focus({ preventScroll: true });
  }

  return <section data-agent-experience="message" aria-label="项目材料回复" className="agent-experience agent-experience-project">
    <SandboxControls><GallerySelect label="消息操作状态" options={actionScenes} value={scene}
      onValueChange={setScene} /></SandboxControls>
    <ProjectContext />
    <div className="agent-experience-conversation">
      <ProjectQuestion text={original.text} attachment={original.attachment} />
      <ProjectReply portalReady={portalReady} run={reply} traceOpen={traceOpen} onTraceOpenChange={setTraceOpen}
        messageActions={scene === "reading" || generating ? undefined : <AgentMessage.Actions
          actions={scene === "ready" && reply.phase === "completed" ? [copyView, regenerateAction] : [copyView]}
          onAction={handleMessageAction} iconOnly
          domainActions={scene === "ready" && <Button size="icon-sm" variant="ghost" disabled={editing}
            aria-label="编辑原消息" title="编辑原消息" onClick={editOriginal}><Pencil aria-hidden="true" /></Button>} />} />
    </div>
    <div className="agent-experience-dock">
      <GalleryComposer fieldRef={draftField} value={draft} onValueChange={editing ? setEditedDraft : setNextDraft}
        onSubmit={submitDraft} generation={generation} portalReady={portalReady}
        attachment={editing ? editedAttachment : nextAttachment} onAttachmentChange={editing ? setEditedAttachment : setNextAttachment}
        label={editing ? "编辑原消息草稿" : "下一条消息"} sendLabel={editing && !generating ? "发送修改" : undefined}
        onResume={reply.phase === "stopped" ? () => {
          setReply(resumeRun);
          setStatus("");
          draftField.current?.focus({ preventScroll: true });
        } : undefined}
        onCancelEdit={editing ? () => {
          setEditing(false);
          setStatus(nextDraft.trim() ? "已返回下一稿。" : "");
          draftField.current?.focus({ preventScroll: true });
        } : undefined} />
      <p role="status" className="agent-experience-feedback text-ui-meta text-muted-foreground">{status}</p>
    </div>
  </section>;
}

const prompts = [
  { id: "scope", label: "梳理项目范围", draft: projectRequest },
  { id: "risk", label: "提炼附件失败风险", draft: "请提炼项目材料中有关弱网、附件上传失败与草稿恢复的风险。" },
  { id: "decision", label: "列出发送键待确认项", draft: "请列出默认发送快捷键的待确认事项，并区分发送和换行。" },
];

export function PromptSuggestionsExperience({ portalReady }: { portalReady: boolean }) {
  const [draft, setDraft] = useState("");
  const [selected, setSelected] = useState("");
  const [sent, setSent] = useState<{ text: string; attachment?: GalleryAttachment }>();
  const [attachment, setAttachment] = useState<GalleryAttachment | undefined>(projectAttachment);
  const draftField = useRef<HTMLTextAreaElement>(null);

  return <section data-agent-experience="suggestions" aria-label="项目材料的提问建议" className="agent-experience agent-experience-project">
    <ProjectContext />
    {sent && <div className="agent-experience-conversation" aria-label="已加入对话的消息" role="region">
      <ProjectQuestion text={sent.text} attachment={sent.attachment} />
    </div>}
    <div className="agent-experience-dock">
      <PromptSuggestions ariaLabel="提问建议" items={prompts} onSelect={(item) => {
        const prompt = prompts.find(({ id }) => id === item.id);
        if (!prompt) return;
        setDraft(prompt.draft);
        setSelected(prompt.label);
        draftField.current?.focus({ preventScroll: true });
      }} />
      <GalleryComposer fieldRef={draftField} value={draft}
        onValueChange={(value) => { setDraft(value); setSelected(""); }}
        onSubmit={(value) => {
          setSent({ text: value.trim(), attachment });
          setDraft("");
          setSelected("");
          setAttachment(undefined);
          draftField.current?.focus({ preventScroll: true });
        }}
        attachment={attachment} onAttachmentChange={setAttachment} portalReady={portalReady} />
      <p role="status" className="agent-experience-feedback text-ui-meta text-muted-foreground">
        {selected ? "已填入「" + selected + "」" : sent && !draft ? "问题已加入当前对话" : ""}
      </p>
    </div>
  </section>;
}
