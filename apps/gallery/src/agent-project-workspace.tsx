import {
  Badge, Button, Collapsible, CollapsiblePanel, CollapsibleTrigger, FocusTopBar, Menu, MenuItem, MenuPopup,
  MenuTrigger, PortalScope, ToastPrimitive, ToastProvider, Tooltip, TooltipPopup, TooltipTrigger, type OleDensity,
} from "@ole/ui";
import { ArrowLeft, Ellipsis, FileText, X } from "@ole/ui/icons";
import { Pencil } from "lucide-react";
import {
  AgentMessage, AgentThread, ApprovalGate, Attachment, ConfidenceBadge, ExecutionTrace, PromptComposer, ToolCallCard,
  type AgentActionView, type AgentAttemptIdentity, type AgentConfirmationIdentity, type AgentMessageAction,
  type ApprovalDecision, type ApprovalGateIntent, type BlastRadiusItem, type MessageScrollerHandle,
} from "@ole/ui/ai";
import { useEffect, useLayoutEffect, useRef, useState, type ReactNode } from "react";
import {
  advanceRun, attemptFor, decisionText, isActivePhase, makeSnapshot, makeSubmission,
  materialName, phaseFacts, projectFindings, resumeRun, samplePhases, stepDelay, stopRun,
  type ProjectAttachment, type ProjectPhase, type ProjectRun, type SamplePhase,
} from "./agent-project-flow";
import { ProjectEvidence } from "./agent-evidence-demo";
import { AgentPlanDemo, projectPlanSteps } from "./agent-plan-demo";
import "./agent-project-workspace.css";

// Layout reference: shadcn/ui Base AI Elements, apps/v4/examples/base/chat-demo.tsx
// and prompt-input-demo.tsx at 28ec0d7ad085fac9a03605318684cc8faa29917b (MIT).
const mentions = [{ id: "project-material", label: materialName, insertText: "@" + materialName }];
const commands = [
  { id: "summary", label: "总结", insertText: "请总结项目材料中的关键范围并列出待确认事项：" },
  { id: "compare", label: "对比", insertText: "请对比 Enter 与 ⌘/Ctrl + Enter 两种发送方式：" },
];
const sampleAttachment = { id: "project-material", name: materialName };
const replyTitle = "桌面端首期交付";
const replyIntro = "这份材料建议先聚焦桌面端核心链路，收口通用交互，再接入业务上下文。";

const traceTitles = {
  thinking: "梳理待回答事项",
  retrieving: "正在检索项目材料",
  analyzing: "正在核对交付范围与风险",
  generating: "正在整理核心要点",
  awaiting_human: "等待确认发送规则",
  completed: "已整理项目材料",
  stopped: "已停止，保留当前进度",
} satisfies Record<ProjectPhase, string>;

const approvalDecisions = [
  { id: "adopt-shortcut", label: "采用组合键", intent: "primary" },
  { id: "keep-current", label: "保持现状", intent: "secondary" },
] as const satisfies readonly ApprovalDecision[];

const approvalImpact = [
  { id: "draft-editor", target: "当前演示会话", effect: "仅改变发送热键，历史和草稿保留。", severity: "info" },
] as const satisfies readonly BlastRadiusItem[];

interface ProjectDraft {
  text: string;
  attachments: readonly ProjectAttachment[];
}

type ConversationRow = { id: string; speaker: "person" | "agent"; run: ProjectRun };

function shortcutConfirmation(attempt: AgentAttemptIdentity): AgentConfirmationIdentity {
  return { run: attempt.run, confirmationId: "project-send-shortcut", version: "v1" };
}

function DraftAttachment({ file, remove }: { file: ProjectAttachment; remove: () => void }) {
  return <Badge variant="outline" className="h-auto min-w-0 max-w-full justify-start whitespace-normal px-1.5 sm:h-auto">
    <FileText className="size-3.5 shrink-0" /><span className="min-w-0 wrap-anywhere text-ui-meta">{file.name}</span>
    <Button type="button" size="icon-xs" variant="ghost" aria-label={"移除 " + file.name} onClick={remove}><X /></Button>
  </Badge>;
}

function ProjectResult({ count }: { count: number }) {
  const points = projectFindings.slice(1, count);
  return <div className="project-response text-read-body" data-project-response="">
    <h2 className="text-ui-title">{replyTitle}</h2>
    <p data-project-finding="scope">{replyIntro}{" "}<ProjectEvidence /></p>
    {!!points.length && <ul>
      {points.map(({ id, label, text }) => <li key={id} data-project-finding={id}>
        <strong>{label}。</strong>{text}{" "}
        {id === "risk" && <ConfidenceBadge level="hypothesis" label="待实测"
          detail="样例没有提供弱网重试记录。" />}
      </li>)}
    </ul>}
  </div>;
}

function ProjectTool({ run }: { run: ProjectRun }) {
  const materialPhase = run.phase === "stopped" ? run.resumePhase : run.phase;
  if (!materialPhase || materialPhase === "thinking") return null;
  if (materialPhase === "retrieving") {
    if (run.phase === "stopped") return null;
    return <ToolCallCard className="project-tool" state="running" title="读取项目材料"
      stateLabel="读取中" variant="subtle" input={<ToolCallCard.Input>{materialName}</ToolCallCard.Input>} />;
  }
  return <ToolCallCard className="project-tool" state="output-available" title="读取项目材料"
    stateLabel="资料摘要" tone="neutral" variant="subtle"
    output={<ToolCallCard.Output label={materialName}>
      <p>交付范围：{projectFindings[0]!.text}</p>
      <p>附件恢复：{projectFindings[1]!.text}</p>
    </ToolCallCard.Output>} />;
}

function Question({ run }: { run: ProjectRun }) {
  const { conversationId } = attemptFor(run).run;
  return <AgentMessage variant="conversation" align="end" aria-label="提问">
    <AgentMessage.Body>
      <p className="whitespace-pre-wrap">{run.request}</p>
      {!!run.attachments.length && <div className="project-question-files">
        {run.attachments.map((file) => <Attachment key={file.id} state="preview-unavailable" name={file.name}
          identity={{ conversationId, messageId: "person-" + run.id,
            fileId: file.id, version: file.id }} versionLabel="本地附件" />)}
      </div>}
      {run.steer && <p className="text-read-caption whitespace-pre-wrap">{run.steer}</p>}
    </AgentMessage.Body>
  </AgentMessage>;
}

function ProjectResponse({ run, actions, onResume, children }: {
  run: ProjectRun;
  actions?: ReactNode;
  onResume?: () => void;
  children?: ReactNode;
}) {
  const display = run.phase === "completed" || run.phase === "stopped" ? run.phase : "running";
  const traceTitle = traceTitles[run.phase];
  const plan = projectPlanSteps(run.phase, run.resumePhase);
  return <AgentMessage variant="conversation" align="start" aria-label="回复" messageActions={actions}>
    <AgentMessage.Body className="project-agent-body">
      <div className="project-trace-strip">
        <ExecutionTrace state={display} title={traceTitle} variant="subtle" showState={false}
          primary={isActivePhase(run.phase) ? { key: String(run.id), props: {
            state: run.phase, label: traceTitle, motion: "static", announcement: "off",
          } } : undefined}>
          <ExecutionTrace.Reasoning>{phaseFacts[run.phase].detail}</ExecutionTrace.Reasoning>
          <ExecutionTrace.Plan><AgentPlanDemo steps={plan} /></ExecutionTrace.Plan>
        </ExecutionTrace>
        {run.phase === "stopped" && onResume && <Button type="button" size="xs" variant="outline"
          onClick={onResume}>继续生成</Button>}
        <ProjectTool run={run} />
      </div>
      {run.partCount > 0 && <ProjectResult count={run.partCount} />}
      {children}
    </AgentMessage.Body>
  </AgentMessage>;
}

export function AgentProjectWorkspace({ checkHref, theme, density, themeSelector }: {
  checkHref: string;
  theme: "light" | "dark";
  density: OleDensity;
  themeSelector: ReactNode;
}) {
  const [run, setRun] = useState(() => {
    const state = new URLSearchParams(window.location.search).get("state");
    return makeSnapshot(0, samplePhases.find((phase) => phase === state) ?? "completed");
  });
  const [history, setHistory] = useState<readonly ProjectRun[]>([]);
  const [draft, setDraft] = useState<ProjectDraft>({ text: "", attachments: [sampleAttachment] });
  const [edit, setEdit] = useState<ProjectDraft>();
  const [toast] = useState(ToastPrimitive.createToastManager);
  const [sendKey, setSendKey] = useState<"desktop" | "mod-enter">("desktop");
  const [portalHost, setPortalHost] = useState<HTMLDivElement | null>(null);
  const nextRun = useRef(0);
  const nextFile = useRef(0);
  const input = useRef<HTMLTextAreaElement>(null);
  const thread = useRef<MessageScrollerHandle>(null);
  const upload = useRef<HTMLInputElement>(null);

  const active = isActivePhase(run.phase);
  const waiting = run.phase === "awaiting_human";
  const attempt = attemptFor(run);
  const confirmation = shortcutConfirmation(attempt);
  const composing = edit ?? draft;
  const rows = [...history, run].flatMap<ConversationRow>((entry) => [
    { id: "person-" + entry.id, speaker: "person", run: entry },
    { id: "reply-" + entry.id, speaker: "agent", run: entry },
  ]);

  useEffect(() => {
    const delay = stepDelay(run);
    if (delay == null) return;
    const clock = window.setTimeout(() => setRun((current) => current === run ? advanceRun(current) : current), delay);
    return () => window.clearTimeout(clock);
  }, [run]);

  useEffect(() => {
    function landOnSection() {
      const id = window.location.hash.slice(1);
      if (id !== "contract-flow" && id !== "contract-composer") return;
      const section = document.getElementById(id);
      section?.scrollIntoView({ block: "nearest" });
      (id === "contract-composer" ? input.current : section)?.focus({ preventScroll: true });
    }
    const frame = window.requestAnimationFrame(landOnSection);
    window.addEventListener("hashchange", landOnSection);
    return () => {
      window.cancelAnimationFrame(frame);
      window.removeEventListener("hashchange", landOnSection);
    };
  }, []);

  useLayoutEffect(() => { thread.current?.scrollToEnd(); }, [run.id]);

  function changeDraft(update: (current: ProjectDraft) => ProjectDraft) {
    if (edit) setEdit((current) => current && update(current));
    else setDraft(update);
  }

  function chooseSample(phase: SamplePhase) {
    setRun({ ...makeSnapshot(++nextRun.current, phase), playing: isActivePhase(phase) });
  }

  function addFiles(list: FileList | null) {
    if (!list?.length) return;
    const attachments = Array.from(list, (file) => ({ id: "file-" + ++nextFile.current, name: file.name }));
    changeDraft((current) => ({ ...current, attachments: [...current.attachments, ...attachments] }));
  }

  function submit(text: string) {
    const request = text.trim();
    if (!request || active || waiting) return;
    if (!edit) setHistory((entries) => [...entries, run]);
    setRun(makeSubmission(++nextRun.current, request, composing.attachments));
    if (edit) setEdit(undefined);
    else setDraft((current) => current.text === text ? { text: "", attachments: [] } : current);
    input.current?.focus({ preventScroll: true });
  }

  function targetMatches(current: ProjectRun, target: AgentAttemptIdentity) {
    const expected = attemptFor(current);
    return expected.attemptId === target.attemptId && expected.run.runId === target.run.runId
      && expected.run.conversationId === target.run.conversationId && expected.run.branchId === target.run.branchId;
  }

  function stop(target: AgentAttemptIdentity) {
    setRun((current) => targetMatches(current, target) ? stopRun(current) : current);
  }

  function steer(text: string, target: AgentAttemptIdentity) {
    if (!text.trim() || !active || !targetMatches(run, target)) return;
    setRun((current) => targetMatches(current, target) && isActivePhase(current.phase)
      ? { ...current, steer: text.trim() } : current);
    setDraft((current) => current.text === text ? { ...current, text: "" } : current);
  }

  function decide({ id, target }: ApprovalGateIntent) {
    if (!waiting || !target || target.run.runId !== confirmation.run.runId
      || target.run.conversationId !== confirmation.run.conversationId || target.run.branchId !== confirmation.run.branchId
      || target.confirmationId !== confirmation.confirmationId || target.version !== confirmation.version) return;
    if (id !== "adopt-shortcut" && id !== "keep-current") return;
    const adopt = id === "adopt-shortcut";
    setRun((current) => current.id === run.id && current.phase === "awaiting_human"
      ? { ...current, decision: adopt ? "approve" : "deny", phase: "completed" } : current);
    if (adopt) setSendKey("mod-enter");
    input.current?.focus({ preventScroll: true });
  }

  function messageActions(entry: ProjectRun) {
    if (isActivePhase(entry.phase) || !entry.partCount) return undefined;
    const current = entry.id === run.id;
    const source = { conversationId: attempt.run.conversationId, branchId: attempt.run.branchId, messageId: "reply-" + entry.id };
    const actions: AgentActionView<AgentMessageAction>[] = [
      { intent: { kind: "copy", source }, label: "复制回复", availability: "enabled" },
    ];
    if (current && !waiting) actions.push({
      intent: { kind: "regenerate-message", source, sourceVersion: "1" }, label: "重新生成", availability: "enabled",
    });
    return <AgentMessage.Actions actions={actions} onAction={async (intent) => {
      if (intent.source.messageId !== source.messageId) return;
      if (intent.kind === "copy") {
        try {
          const points = projectFindings.slice(1, entry.partCount).map(({ label, text }) => label + "：" + text);
          await navigator.clipboard.writeText([replyTitle, replyIntro, ...points].join("\n"));
          toast.add({ title: "已复制回复", type: "success" });
        } catch {
          toast.add({ title: "复制失败", description: "可选择回复文字手动复制。", type: "error" });
        }
      } else if (current && !waiting) {
        setRun(makeSubmission(++nextRun.current, entry.request, entry.attachments));
      }
    }} domainActions={current && !waiting && <Tooltip>
      <TooltipTrigger render={<Button type="button" variant="ghost" size="icon-xs" aria-label="编辑原消息"
        onClick={() => {
          setEdit({ text: entry.request, attachments: entry.attachments });
          input.current?.focus({ preventScroll: true });
        }} />}>
        <Pencil aria-hidden="true" focusable="false" strokeWidth={1.75} className="size-4" />
      </TooltipTrigger>
      <TooltipPopup>编辑原消息</TooltipPopup>
    </Tooltip>} />;
  }

  const approval = (waiting || run.decision) && <ApprovalGate title={waiting ? "采用 ⌘/Ctrl + Enter 发送？" : "发送规则"}
    state={waiting ? "pending" : run.decision === "approve" ? "accepted" : "rejected"}
    target={confirmation} blastRadius={waiting ? approvalImpact : undefined}
    decisions={approvalDecisions} onDecision={decide} announcement="off">
    {waiting ? <Collapsible>
      <CollapsibleTrigger render={<Button size="xs" variant="ghost" />}>查看前后差异</CollapsibleTrigger>
      <CollapsiblePanel className="motion-reduce:transition-none">
        <ApprovalGate.Diff>
          <p>当前：{sendKey === "desktop" ? "桌面 Enter 发送，Shift + Enter 换行。" : "⌘/Ctrl + Enter 发送，Enter 换行。"}</p>
          <p>拟采用：⌘/Ctrl + Enter 发送，Enter 换行。</p>
        </ApprovalGate.Diff>
      </CollapsiblePanel>
    </Collapsible> : run.decision && <p data-project-decision={run.decision}>{decisionText(run.decision)}</p>}
  </ApprovalGate>;

  return <div data-agent-project-workspace="" data-project-phase={run.phase} data-ole-context={theme}
    data-ole-density={density} className="project-chat">
    <PortalScope container={portalHost} oleContext={theme} oleDensity={density}>
      <ToastProvider toastManager={toast}>
        <div className="project-chat-header">
          <div className="project-chat-column project-chat-bar">
            <FocusTopBar back={<Button className="project-chat-back" size="icon-sm" variant="ghost"
              aria-label="返回画廊" render={<a href="/?group=agent" />}><ArrowLeft /></Button>}
              identity={<h1 className="text-read-title">项目材料</h1>}
              actions={<div className="project-chat-menu">
                {themeSelector}
                <Menu>
                  <MenuTrigger render={<Button size="icon-sm" variant="ghost" aria-label="阶段样例" />}>
                    <Ellipsis />
                  </MenuTrigger>
                  <MenuPopup align="end" aria-label="选择任务样例">
                    {samplePhases.map((phase) => <MenuItem key={phase} onClick={() => chooseSample(phase)}>
                      {phaseFacts[phase].label}
                    </MenuItem>)}
                  </MenuPopup>
                </Menu>
                <Button size="xs" variant="ghost" render={<a href={checkHref} />}>契约检查</Button>
              </div>} />
          </div>
        </div>
        <main id="contract-flow" className="project-chat-thread" tabIndex={-1}>
          <AgentThread className="h-full">
            <AgentThread.Viewport ref={thread} variant="fill" conversationKey="project-material" ariaLabel="项目材料对话"
              announcement="off" rows={rows} renderRow={(row) => <div className="project-chat-column" data-project-turn={row.speaker}>
                {row.speaker === "person" ? <Question run={row.run} /> :
                  <ProjectResponse run={row.run} actions={messageActions(row.run)}
                    onResume={row.run.id === run.id ? () => setRun(resumeRun) : undefined}>
                    {row.run.id === run.id ? approval : row.run.decision && <p className="text-ui-meta text-muted-foreground">{decisionText(row.run.decision)}</p>}
                  </ProjectResponse>}
              </div>} />
          </AgentThread>
        </main>
        <p className="sr-only" role="status" aria-live="polite" aria-atomic="true">
          {run.decision ? decisionText(run.decision) : phaseFacts[run.phase].label}
        </p>
        <section id="contract-composer" tabIndex={-1} aria-label="消息输入" className="project-chat-composer">
          <div className="project-chat-column">
            <PromptComposer value={composing.text}
              onValueChange={(text) => changeDraft((current) => ({ ...current, text }))} onSubmit={submit}
              mentions={mentions} commands={commands} submitOnEnter={waiting ? "never" : sendKey}
              generation={active ? { attempt, onStop: stop, onSteer: steer } : undefined}>
              {!!composing.attachments.length && <PromptComposer.Attachments className="project-draft-files">
                {composing.attachments.map((file) => <DraftAttachment key={file.id} file={file} remove={() => {
                  changeDraft((current) => ({ ...current, attachments: current.attachments.filter(({ id }) => id !== file.id) }));
                  input.current?.focus({ preventScroll: true });
                }} />)}
              </PromptComposer.Attachments>}
              <PromptComposer.Input ref={input} aria-label="消息草稿" rows={2} placeholder="继续追问…" />
              <PromptComposer.CommandMenu />
              <PromptComposer.Toolbar className="project-input-tools">
                <input type="file" multiple hidden ref={upload} aria-label="选择附件"
                  onChange={(event) => { addFiles(event.currentTarget.files); event.currentTarget.value = ""; }} />
                <PromptComposer.AttachmentTrigger aria-label="添加附件" onClick={() => upload.current?.click()} />
                <PromptComposer.CommandTrigger kind="mention" aria-label="引用资料" title="引用资料" />
                <PromptComposer.CommandTrigger kind="command" aria-label="打开指令" title="打开指令" />
                <div className="project-input-send">
                  {edit ? <Button size="xs" type="button" variant="ghost" onClick={() => setEdit(undefined)}>取消编辑</Button>
                    : active && draft.text.trim() && <PromptComposer.Steer>补充方向</PromptComposer.Steer>}
                  <PromptComposer.Submit variant={active ? "default" : "ai"} disabled={waiting} />
                </div>
              </PromptComposer.Toolbar>
            </PromptComposer>
          </div>
        </section>
        <div ref={setPortalHost} />
      </ToastProvider>
    </PortalScope>
  </div>;
}
