import { Button } from "@ole/ui";
import {
  AgentMessage, AgentThread, PromptSuggestions, Trace,
  type AgentActionView, type AgentMessageAction, type AgentMessagePart,
} from "@ole/ui/ai";
import { Pencil } from "lucide-react";
import { useEffect, useId, useRef, useState, type ReactNode, type RefObject } from "react";
import { createPortal } from "react-dom";
import { GalleryComposer, ProjectAttachmentLabel, projectAttachment, type GalleryAttachment } from "./agent-gallery-composer";
import { ProjectEvidence } from "./agent-evidence-demo";
import {
  advanceRun, attemptFor, makeConversationSubmission, makeSnapshot, projectOutput, projectOutputText, projectReplyTitle,
  projectRequest, resumeRun, stepDelay, stopRun, type ProjectRun,
} from "./agent-project-flow";
import { agentMessageScenes as actionScenes, useAgentSpecimenState } from "./gallery-agent-presets";
import { GallerySelect } from "./gallery-select";
import { SandboxControls } from "./gallery-sandbox";
import "./agent-experience-demos.css";

const initialReply = makeSnapshot(0, "completed");
const replyHeading = "核心要点梳理";

function ProjectContext({ titleId, titleRef }: { titleId?: string; titleRef?: RefObject<HTMLHeadingElement | null> }) {
  return <header className="agent-experience-context">
    <h2 id={titleId} ref={titleRef} tabIndex={titleRef ? -1 : undefined} className="text-ui-action">项目材料梳理</h2>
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

function ProjectReply({ run = initialReply, text, conversation, messageActions, portalReady }: {
  run?: ProjectRun;
  text?: string;
  conversation?: boolean;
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
      {!text && <Trace title={!conversation ? "思考与规则校验轨迹"
        : phase === "generating" ? "正在整理回复" : phase === "stopped" ? "已停止，保留当前进度" : "查看过程"}>
        {run.replyTopics ? <p>按这条问题核对示例材料中的相关内容。</p> : <ol className="agent-experience-trace">
          <li>明确桌面端交付范围</li>
          <li>核对弱网下的草稿与附件恢复</li>
          <li>{phase === "generating" ? "正在整理" : "确认待复核的"}发送快捷键</li>
        </ol>}
      </Trace>}
      {text ? <p className="text-read-body">{text}</p> : <div className="agent-experience-written" data-project-written="">
        {!run.replyTopics && <h2 className="text-ui-title">{conversation ? projectReplyTitle : replyHeading}</h2>}
        <AgentMessage.Parts parts={parts} isStreaming={phase === "generating"} renderPart={({ part }) => {
          if (part.type !== "text") return null;
          const finding = completed.find(({ id }) => id === part.key);
          return <p className="agent-experience-finding text-read-body" data-project-finding={part.key}>
            <strong>{finding?.label}：</strong>{part.text}
            {finding?.sourceId && portalReady && <> <ProjectEvidence sourceId={finding.sourceId} showPage={part.key !== "scope"} /></>}
          </p>;
        }} />
      </div>}
      {!text && partial && <div className="agent-experience-partial" data-writing={phase === "stopped" ? "paused" : "active"}>
        <p className="agent-experience-writing-label text-ui-meta text-muted-foreground">
          {phase === "generating" && <Pencil aria-hidden="true" focusable="false" strokeWidth={1.75} className="size-3" />}
          {phase === "stopped" ? "已暂停" : "正在写"}{" · "}{partial.label}
        </p>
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
  const titleRef = useRef<HTMLHeadingElement>(null);
  const latestActions = useRef<HTMLDivElement>(null);
  const rows = scene === "empty" ? [] : [...firstTurns, ...moreTurns.slice(0, received)];
  const receivedAll = received === moreTurns.length;

  return <section data-agent-experience="thread" aria-labelledby={title} className="agent-experience agent-experience-project">
    <SandboxControls>
      <GallerySelect label="会话记录" options={threadScenes} value={scene}
        onValueChange={(next) => { setScene(next); setReceived(0); }} />
      {scene === "history" && <Button size="sm" variant="outline" disabled={receivedAll}
        onClick={() => setReceived((count) => Math.min(count + 1, moreTurns.length))}>载入后续消息</Button>}
    </SandboxControls>
    <ProjectContext titleId={title} titleRef={titleRef} />
    <div className="agent-experience-history">
      <AgentThread>
        <AgentThread.Viewport variant="conversation" conversationKey={scene} ariaLabel="项目材料对话"
          rows={rows} announcement="off"
          empty={<AgentThread.Empty className="gap-2 py-3 md:py-3">
            <p className="text-ui-meta text-muted-foreground">还没有对话记录</p>
            <Button type="button" size="sm" variant="outline" onClick={() => {
              setScene("history");
              titleRef.current?.focus({ preventScroll: true });
            }}>载入对话记录</Button>
          </AgentThread.Empty>}
          renderRow={(row) => row.role === "user"
            ? <ProjectQuestion text={row.text} attachment={row.attachment} />
            : <ProjectReply text={row.text} portalReady={portalReady} />}
          renderScrollButton={(props) => latestActions.current && createPortal(
            <AgentThread.ScrollButton {...props} className="static translate-x-0 shadow-none" />,
            latestActions.current,
          )} />
      </AgentThread>
      {rows.length > 0 && <div className="agent-experience-thread-footer" data-project-thread-footer="">
        <ProjectAttachmentLabel attachment={projectAttachment} />
        <div ref={latestActions} />
      </div>}
    </div>
    <p role="status" className="sr-only">
      {scene === "history" && (receivedAll ? "已载入此前记录和两条后续消息" : received ? "已载入一条后续消息" : "")}
    </p>
  </section>;
}

const firstMessageRun = { ...initialReply, attachments: [{ ...projectAttachment, id: "project-material" }] };

type MessageRow = { id: string; side: "user" | "assistant"; run: ProjectRun };

export function AgentMessageExperience({ portalReady }: { portalReady: boolean }) {
  const [scene, setScene] = useAgentSpecimenState("ai-message", "ready");
  const [turns, setTurns] = useState<readonly ProjectRun[]>([firstMessageRun]);
  const [status, setStatus] = useState("");
  const [copying, setCopying] = useState<number>();
  const [nextDraft, setNextDraft] = useState("");
  const [editedDraft, setEditedDraft] = useState("");
  const [editingId, setEditingId] = useState<number>();
  const [nextAttachment, setNextAttachment] = useState<GalleryAttachment>();
  const [editedAttachment, setEditedAttachment] = useState<GalleryAttachment>();
  const nextReply = useRef(0);
  const draftField = useRef<HTMLTextAreaElement>(null);
  const reply = turns.at(-1)!;
  const editing = editingId === reply.id;
  const draft = editing ? editedDraft : nextDraft;
  const generating = reply.phase === "generating";

  useEffect(() => { setStatus(""); }, [scene]);

  function updateCurrent(id: number, update: (turn: ProjectRun) => ProjectRun) {
    setTurns((current) => {
      const active = current.at(-1);
      return active?.id === id ? [...current.slice(0, -1), update(active)] : current;
    });
  }

  useEffect(() => {
    const delay = stepDelay(reply);
    if (delay == null) return;
    const timer = window.setTimeout(() => updateCurrent(reply.id, (current) => {
      if (current !== reply) return current;
      const next = advanceRun(current);
      return next.phase === "awaiting_human" ? { ...next, phase: "completed" } : next;
    }), delay);
    return () => window.clearTimeout(timer);
  }, [reply]);

  function startReply(text: string, attachment?: GalleryAttachment) {
    const id = ++nextReply.current;
    const next = makeConversationSubmission(id, text, attachment ? [{ ...attachment, id: attachment.id ?? ("file-" + id) }] : []);
    setStatus("");
    return { ...next, phase: "generating", partCount: next.replyTopics ? 0 : 1 } satisfies ProjectRun;
  }

  const attempt = attemptFor(reply);
  const generation = generating ? {
    attempt,
    onStop: (target: typeof attempt) => {
      if (target.attemptId !== attempt.attemptId || target.run.runId !== attempt.run.runId ||
        target.run.conversationId !== attempt.run.conversationId || target.run.branchId !== attempt.run.branchId) return;
      updateCurrent(reply.id, stopRun);
      setStatus("已停止生成，保留当前回复。");
      draftField.current?.focus({ preventScroll: true });
    },
  } : undefined;

  function editOriginal(entry: ProjectRun) {
    if (entry.id !== reply.id || generating) return;
    setEditingId(entry.id);
    setEditedDraft(entry.request);
    setEditedAttachment(entry.attachments[0]);
    setStatus(nextDraft.trim() ? "下一稿已保留，可随时返回。" : "正在编辑原消息。");
    draftField.current?.focus({ preventScroll: true });
  }

  function submitDraft(text: string) {
    if (generating || !text.trim()) return;
    if (editingId !== undefined && !editing) return;
    const next = startReply(text.trim(), editing ? editedAttachment : nextAttachment);
    if (editing) {
      updateCurrent(editingId, () => next);
      setEditingId(undefined);
      setEditedDraft("");
      setEditedAttachment(undefined);
    } else {
      setTurns((current) => [...current, next]);
      setNextDraft("");
      setNextAttachment(undefined);
    }
    draftField.current?.focus({ preventScroll: true });
  }

  function actionsFor(entry: ProjectRun) {
    if (scene === "reading" || entry.phase === "generating" || !projectOutputText(entry)) return null;
    const latest = entry.id === reply.id;
    const { conversationId, branchId } = attemptFor(entry).run;
    const source = { conversationId, branchId, messageId: "project-summary-" + entry.id };
    const copyAvailability = scene === "unavailable"
      ? { availability: "disabled", reason: "此会话未授予复制权限" } as const
      : (scene === "copying" && latest) || copying === entry.id
        ? { availability: "in-progress", busyLabel: "正在复制" } as const
        : { availability: "enabled" } as const;
    const actions: AgentActionView<AgentMessageAction>[] = [
      { ...copyAvailability, label: "复制回复", intent: { kind: "copy", source } },
    ];
    const canRevise = latest && !editing && scene === "ready";
    if (canRevise && entry.phase === "completed") actions.push({
      availability: "enabled", label: "重新生成",
      intent: { kind: "regenerate-message", source, sourceVersion: String(entry.id) },
    });

    return <AgentMessage.Actions actions={actions} onAction={async (intent) => {
      if (intent.source.messageId !== source.messageId || intent.source.conversationId !== source.conversationId ||
        intent.source.branchId !== source.branchId) return;
      if (intent.kind === "regenerate-message") {
        if (!canRevise || intent.sourceVersion !== String(entry.id)) return;
        const replacement = startReply(entry.request, entry.attachments[0]);
        updateCurrent(entry.id, () => replacement);
        return;
      }
      if (copyAvailability.availability !== "enabled") return;
      setCopying(entry.id);
      try {
        await navigator.clipboard.writeText(projectOutputText(entry));
        setStatus("已复制回复");
      } catch {
        setStatus("剪贴板不可用，可选中正文复制");
      } finally {
        setCopying((id) => id === entry.id ? undefined : id);
      }
    }} iconOnly domainActions={canRevise && <Button size="icon-sm" variant="ghost"
      aria-label="编辑原消息" title="编辑原消息" onClick={() => editOriginal(entry)}><Pencil aria-hidden="true" /></Button>} />;
  }

  const rows = turns.flatMap<MessageRow>((run) => [
    { id: "person-" + run.id, side: "user", run },
    { id: "assistant-" + run.id, side: "assistant", run },
  ]);

  return <section data-agent-experience="message" aria-label="项目材料回复" className="agent-experience agent-experience-live">
    <SandboxControls><GallerySelect label="消息操作状态" options={actionScenes} value={scene}
      onValueChange={setScene} /></SandboxControls>
    <AgentThread>
      <AgentThread.Viewport variant="conversation" conversationKey="project-material-message" ariaLabel="项目材料对话"
        rows={rows} announcement="off" renderRow={({ side, run }) => side === "user"
          ? <ProjectQuestion text={run.request} attachment={run.attachments[0]} />
          : <ProjectReply conversation portalReady={portalReady} run={run} messageActions={actionsFor(run)} />} />
    </AgentThread>
    <div className="agent-experience-dock">
      <GalleryComposer fieldRef={draftField} value={draft} onValueChange={editing ? setEditedDraft : setNextDraft}
        onSubmit={submitDraft} generation={generation} portalReady={portalReady} showRunContext
        attachment={editing ? editedAttachment : nextAttachment} onAttachmentChange={editing ? setEditedAttachment : setNextAttachment}
        label={editing ? "编辑原消息草稿" : "下一条消息"} sendLabel={editing && !generating ? "发送修改" : undefined}
        onResume={!editing && reply.phase === "stopped" ? () => {
          updateCurrent(reply.id, resumeRun);
          setStatus("");
          draftField.current?.focus({ preventScroll: true });
        } : undefined}
        onCancelEdit={editing ? () => {
          setEditingId(undefined);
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
  const [selectedId, setSelectedId] = useState<string>();
  const [sent, setSent] = useState<{ text: string; attachment?: GalleryAttachment }>();
  const [attachment, setAttachment] = useState<GalleryAttachment | undefined>(projectAttachment);
  const draftField = useRef<HTMLTextAreaElement>(null);
  const applied = prompts.find((prompt) => prompt.id === selectedId && prompt.draft === draft);

  return <section data-agent-experience="suggestions" aria-label="项目材料的提问建议" className="agent-experience agent-experience-project">
    <ProjectContext />
    {sent && <div className="agent-experience-conversation" aria-label="已加入对话的消息" role="region">
      <ProjectQuestion text={sent.text} attachment={sent.attachment} />
    </div>}
    <div className="agent-experience-dock">
      <PromptSuggestions ariaLabel="提问建议" items={prompts} selectedId={applied?.id} onSelect={(item) => {
        const prompt = prompts.find(({ id }) => id === item.id);
        if (!prompt) return;
        setDraft(prompt.draft);
        setSelectedId(prompt.id);
        draftField.current?.focus({ preventScroll: true });
      }} />
      <GalleryComposer fieldRef={draftField} value={draft}
        onValueChange={(value) => { setDraft(value); setSelectedId(undefined); }}
        onSubmit={(value) => {
          setSent({ text: value.trim(), attachment });
          setDraft("");
          setSelectedId(undefined);
          setAttachment(undefined);
          draftField.current?.focus({ preventScroll: true });
        }}
        attachment={attachment} onAttachmentChange={(value) => {
          setAttachment(value);
          if (!value) draftField.current?.focus({ preventScroll: true });
        }} portalReady={portalReady} />
      <p role="status" className="agent-experience-feedback text-ui-meta text-muted-foreground">
        {applied ? "已填入「" + applied.label + "」" : sent && !draft ? "问题已加入当前对话" : ""}
      </p>
    </div>
  </section>;
}
