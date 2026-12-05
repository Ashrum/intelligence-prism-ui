import {
  Badge, Button, Collapsible, CollapsiblePanel, CollapsibleTrigger, FocusTopBar, Menu, MenuItem, MenuPopup,
  MenuTrigger, PortalScope, ToastPrimitive, ToastProvider, Tooltip, TooltipPopup, TooltipTrigger, type OleDensity,
} from "@ole/ui";
import { ArrowLeft, Ellipsis, FileText, X } from "@ole/ui/icons";
import { Pencil, Square } from "lucide-react";
import {
  AgentMessage, AgentThread, ApprovalGate, ExecutionTrace, PromptComposer, ToolCallCard,
  type AgentActionView, type AgentAttemptIdentity, type AgentConfirmationIdentity, type AgentMessageAction,
  type ApprovalDecision, type ApprovalGateIntent, type BlastRadiusItem, type MessageScrollerHandle,
} from "@ole/ui/ai";
import { useEffect, useLayoutEffect, useRef, useState, type ReactNode } from "react";
import {
  advanceRun, attemptFor, decisionText, isActivePhase, makeConversationSubmission, makeSnapshot,
  materialName, materialSize, phaseFacts, projectEvidence, projectOutput, projectOutputText,
  resumeRun, samplePhases, stepDelay, stopRun,
  type ProjectAttachment, type ProjectPhase, type ProjectRun, type SamplePhase,
} from "./agent-project-flow";
import { ProjectEvidenceReview, ProjectResult, ProjectRetrieval, ProjectThinking, projectSendRuleQuestion as sendRuleQuestion } from "./agent-project-content";
import { AgentPlanDemo, projectPlanSteps } from "./agent-plan-demo";
import { ProjectAttachmentLabel } from "./agent-gallery-composer";
import "./agent-project-workspace.css";

// Layout reference: shadcn/ui Base AI Elements, apps/v4/examples/base/chat-demo.tsx
// and prompt-input-demo.tsx at 28ec0d7ad085fac9a03605318684cc8faa29917b (MIT).
const mentions = [{ id: "project-material", label: materialName, insertText: "@" + materialName }];
const commands = [
  { id: "summary", label: "总结", insertText: "请总结项目材料中的关键范围并列出待确认事项：" },
  { id: "compare", label: "对比", insertText: "请对比 Enter 与 ⌘/Ctrl + Enter 两种发送方式：" },
];
const sampleAttachment = { id: "project-material", name: materialName };

function workspaceSnapshot(id: number, phase: SamplePhase): ProjectRun {
  return { ...makeSnapshot(id, phase), attachments: [sampleAttachment] };
}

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

function ProjectTool() {
  return <ToolCallCard className="project-tool" state="output-available" title="读取项目材料"
    stateLabel="资料摘要" tone="neutral" variant="subtle"
    output={<ToolCallCard.Output label={materialName}>
      <p>交付范围：{projectEvidence.scope.excerpt}</p>
      <p>附件恢复：{projectEvidence.risk.excerpt}</p>
    </ToolCallCard.Output>} />;
}

function Question({ run }: { run: ProjectRun }) {
  return <AgentMessage variant="conversation" align="end" aria-label="提问">
    <AgentMessage.Body>
      <p className="whitespace-pre-wrap">{run.request}</p>
      {!!run.attachments.length && <div className="project-question-files">
        {run.attachments.map((file) => <ProjectAttachmentLabel key={file.id}
          attachment={file.id === sampleAttachment.id ? { ...file, detail: materialSize } : file} />)}
      </div>}
      {run.steer && <p className="text-read-caption whitespace-pre-wrap">{run.steer}</p>}
    </AgentMessage.Body>
  </AgentMessage>;
}

function ProjectResponse({ run, actions, children }: {
  run: ProjectRun;
  actions?: ReactNode;
  children?: ReactNode;
}) {
  const display = run.phase === "completed" || run.phase === "stopped" ? run.phase : "running";
  const traceTitle = traceTitles[run.phase];
  const contentPhase = run.phase === "stopped" ? run.resumePhase : run.phase;
  const focused = !!run.replyTopics;
  const evidenceAvailable = !focused && (contentPhase === "analyzing" || contentPhase === "generating" ||
    contentPhase === "awaiting_human" || contentPhase === "completed");
  const output = projectOutput(run);
  const plan = focused ? undefined : projectPlanSteps(run.phase, run.resumePhase);
  return <AgentMessage variant="conversation" align="start" aria-label="回复" messageActions={actions}>
    <AgentMessage.Body className="project-agent-body">
      <div className="project-trace-strip">
        <ExecutionTrace state={display} title={traceTitle} variant="subtle" showState={false}
          primary={isActivePhase(run.phase) ? { key: String(run.id), props: {
            state: run.phase, label: traceTitle, motion: "static", announcement: "off",
          } } : undefined}>
          <ExecutionTrace.Reasoning label="处理记录" className="project-processing-record">
            <p>{focused ? "按这条问题核对示例材料中的相关内容。" : phaseFacts[run.phase].detail}</p>
            {evidenceAvailable && <ProjectTool />}
          </ExecutionTrace.Reasoning>
          {!focused && <ExecutionTrace.Plan><AgentPlanDemo steps={plan} /></ExecutionTrace.Plan>}
        </ExecutionTrace>
      </div>
      {!focused && contentPhase === "thinking" && <ProjectThinking />}
      {!focused && run.phase === "retrieving" && <ProjectRetrieval />}
      {!focused && contentPhase === "analyzing" && <ProjectEvidenceReview />}
      {(output.completed.length > 0 || output.partial) && <ProjectResult output={output} paused={run.phase === "stopped"} focused={focused} />}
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
    return workspaceSnapshot(0, samplePhases.find((phase) => phase === state) ?? "completed");
  });
  const [history, setHistory] = useState<readonly ProjectRun[]>([]);
  const [draft, setDraft] = useState<ProjectDraft>({ text: "", attachments: [] });
  const [edit, setEdit] = useState<ProjectDraft & { sourceRun: number }>();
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
    if (edit) setEdit((current) => current && { ...update(current), sourceRun: current.sourceRun });
    else setDraft(update);
  }

  function chooseSample(phase: SamplePhase) {
    setEdit(undefined);
    setRun({ ...workspaceSnapshot(++nextRun.current, phase), playing: isActivePhase(phase) });
  }

  function addFiles(list: FileList | null) {
    if (!list?.length) return;
    const attachments = Array.from(list, (file) => ({ id: "file-" + ++nextFile.current, name: file.name }));
    changeDraft((current) => ({ ...current, attachments: [...current.attachments, ...attachments] }));
  }

  function submit(text: string) {
    const request = text.trim();
    if (!request || active || waiting || (edit && edit.sourceRun !== run.id)) return;
    const next = makeConversationSubmission(++nextRun.current, request, composing.attachments);
    if (edit) {
      setRun((current) => current.id === edit.sourceRun ? next : current);
      setEdit(undefined);
    } else {
      setHistory((entries) => [...entries, run]);
      setRun(next);
      setDraft((current) => current.text === text ? { text: "", attachments: [] } : current);
    }
    input.current?.focus({ preventScroll: true });
  }

  function targetMatches(current: ProjectRun, target: AgentAttemptIdentity) {
    const expected = attemptFor(current);
    return expected.attemptId === target.attemptId && expected.run.runId === target.run.runId
      && expected.run.conversationId === target.run.conversationId && expected.run.branchId === target.run.branchId;
  }

  function stop(target: AgentAttemptIdentity) {
    setRun((current) => targetMatches(current, target) ? stopRun(current) : current);
    input.current?.focus({ preventScroll: true });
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
    if (current && !waiting && !edit) actions.push({
      intent: { kind: "regenerate-message", source, sourceVersion: "1" }, label: "重新生成", availability: "enabled",
    });
    return <AgentMessage.Actions actions={actions} onAction={async (intent) => {
      if (intent.source.messageId !== source.messageId) return;
      if (intent.kind === "copy") {
        try {
          await navigator.clipboard.writeText(projectOutputText(entry));
          toast.add({ title: "已复制回复", type: "success" });
        } catch {
          toast.add({ title: "复制失败", description: "可选择回复文字手动复制。", type: "error" });
        }
      } else if (current && !waiting && !edit && intent.sourceVersion === "1") {
        const next = makeConversationSubmission(++nextRun.current, entry.request, entry.attachments);
        setRun((prior) => prior.id === entry.id && !isActivePhase(prior.phase) && prior.phase !== "awaiting_human" ? next : prior);
      }
    }} domainActions={current && !waiting && !edit && <Tooltip>
      <TooltipTrigger render={<Button type="button" variant="ghost" size="icon-xs" aria-label="编辑原消息"
        onClick={() => {
          setEdit({ text: entry.request, attachments: entry.attachments, sourceRun: entry.id });
          input.current?.focus({ preventScroll: true });
        }} />}>
        <Pencil aria-hidden="true" focusable="false" strokeWidth={1.75} className="size-4" />
      </TooltipTrigger>
      <TooltipPopup>编辑原消息</TooltipPopup>
    </Tooltip>} />;
  }

  const approval = (waiting || run.decision) && <ApprovalGate title={waiting ? sendRuleQuestion : "发送规则"}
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
                  <ProjectResponse run={row.run} actions={messageActions(row.run)}>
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
              {(active || run.phase === "stopped") && !edit && <PromptComposer.ScopeBar className="project-input-context">
                <span className="text-ui-action font-medium text-foreground">下一条草稿</span>
                <span className="text-ui-meta text-muted-foreground">{active ? "停止仅影响当前回复" : "继续生成会接回原回复"}</span>
              </PromptComposer.ScopeBar>}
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
                  {edit ? <Button size="xs" type="button" variant="ghost" onClick={() => {
                    setEdit(undefined);
                    input.current?.focus({ preventScroll: true });
                  }}>取消编辑</Button> : <>
                    {active && draft.text.trim() && <PromptComposer.Steer>补充方向</PromptComposer.Steer>}
                    {run.phase === "stopped" && <Button size="sm" type="button" variant="outline" onClick={() => {
                      setRun((current) => current.id === run.id ? resumeRun(current) : current);
                      input.current?.focus({ preventScroll: true });
                    }}>继续生成</Button>}
                  </>}
                  <PromptComposer.Submit variant={active ? "default" : "ai"} disabled={waiting}>
                    {active ? <><Square aria-hidden="true" className="size-3 fill-current" />停止生成</> : undefined}
                  </PromptComposer.Submit>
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
