import {
  Button, Collapsible, CollapsiblePanel, CollapsibleTrigger, Menu, MenuItem, MenuPopup, MenuTrigger, PortalScope,
  type OleDensity,
} from "@ole/ui";
import { ArrowLeft, ChevronDown, Paperclip } from "@ole/ui/icons";
import {
  AgentMessage, AiTaskStateChip, ApprovalGate, ConfidenceBadge, ExecutionTrace, PromptComposer, PromptSuggestions, ToolCallCard,
  type AgentAttemptIdentity, type AgentConfirmationIdentity, type ApprovalDecision, type ApprovalGateIntent, type BlastRadiusItem,
} from "@ole/ui/ai";
import { useEffect, useRef, useState, type ReactNode } from "react";
import {
  advanceRun, attemptFor, decisionText, isActivePhase, makeSnapshot, makeSubmission,
  materialName, materialSize, phaseFacts, projectFindings, projectRunView, resumeRun, samplePhases, stepDelay, stopRun,
  type ProjectRun, type SamplePhase,
} from "./agent-project-flow";
import { ProjectEvidence } from "./agent-evidence-demo";
import "./agent-project-workspace.css";

const mentions = [{ id: "project-material", label: materialName, insertText: "@" + materialName + " " }];
const commands = [
  { id: "summary", label: "总结", insertText: "请总结项目材料中的关键范围并列出待确认事项：" },
  { id: "compare", label: "对比", insertText: "请对比 Enter 与 ⌘/Ctrl + Enter 两种发送方式：" },
];
const starter = [{ id: "shortcut", label: "复核发送与换行规则" }];
const approvalDecisions = [
  { id: "adopt-shortcut", label: "采用组合键", intent: "primary" },
  { id: "keep-current", label: "保持现状", intent: "secondary" },
] as const satisfies readonly ApprovalDecision[];

const approvalImpact = [
  { id: "draft-editor", target: "当前演示会话的使用者", effect: "输入框改用组合键发送；普通 Enter 换行。", severity: "info" },
  { id: "editing-content", target: "草稿与历史消息", effect: "内容保留，其他会话仍按自己的发送设置运行。", severity: "info" },
] as const satisfies readonly BlastRadiusItem[];

function shortcutConfirmation(attempt: AgentAttemptIdentity): AgentConfirmationIdentity {
  return { run: attempt.run, confirmationId: "project-send-shortcut", version: "v1" };
}

function MaterialLabel({ metadata = false }: { metadata?: boolean }) {
  return <span className="project-material-label">
    <Paperclip className="size-3.5 shrink-0" /><span>{materialName}</span>
    {metadata && <span className="text-muted-foreground tabular-nums">{materialSize}</span>}
  </span>;
}

function ProjectResult({ count, references = false }: { count: number; references?: boolean }) {
  return <div className="project-workspace-findings">
    {projectFindings.slice(0, count).map(({ id, label, text }) => <div key={id} data-project-finding={id}>
      <p className="project-workspace-result-line">
        <strong>{label}。</strong>{text}{" "}
        {references && id === "scope" && <ProjectEvidence />}
        {references && id === "risk" && <ConfidenceBadge level="hypothesis" label="待实测"
          detail="材料明确要求支持重试，但样例未提供实际弱网重试记录。" />}
      </p>
    </div>)}
  </div>;
}

function ProjectTool({ phase }: Pick<ProjectRun, "phase">) {
  const source = <ToolCallCard.Input>{materialName}</ToolCallCard.Input>;
  if (phase === "retrieving") {
    return <ToolCallCard state="running" title="查阅项目资料" stateLabel="读取样例摘要"
      input={source} />;
  }
  if (phase === "analyzing") {
    return <ToolCallCard state="output-available" title="项目资料" stateLabel="两项线索可读"
      input={source}
      output={<ToolCallCard.Output>已定位桌面首期范围与弱网附件恢复要求。</ToolCallCard.Output>} />;
  }
  if (phase === "generating") {
    return <ToolCallCard state="error" title="附件重试记录" stateLabel="缺少记录"
      input={<ToolCallCard.Input>用于核对弱网下实际的就地重试结果。</ToolCallCard.Input>}
      error={<ToolCallCard.Error>例中没有重试记录，回复仅引用项目材料的恢复要求。</ToolCallCard.Error>} />;
  }
  return null;
}

function Question({ request, steer }: Pick<ProjectRun, "request" | "steer">) {
  return <AgentMessage variant="conversation" align="end" aria-label="你的问题"
    author={<AgentMessage.Header>你</AgentMessage.Header>}>
    <AgentMessage.Body className="project-workspace-question">
      <p className="whitespace-pre-wrap">{request}</p>
      <MaterialLabel metadata />
      {steer && <p className="text-xs text-muted-foreground">补充方向　{steer}</p>}
    </AgentMessage.Body>
  </AgentMessage>;
}

function PreviousReplies({ history }: { history: readonly ProjectRun[] }) {
  if (!history.length) return null;
  return <Collapsible className="project-workspace-history">
    <CollapsibleTrigger render={<Button size="sm" variant="ghost" />}>历史回复（{history.length}）</CollapsibleTrigger>
    <CollapsiblePanel className="ease-(--ole-motion-easing-standard) motion-reduce:transition-none">
      {history.map((entry) => <article key={entry.id} className="project-workspace-previous">
        <p className="text-sm font-medium">{entry.request}</p>
        <ExecutionTrace.Strip title="核心要点梳理" primary={projectRunView(entry, true).primary}
          status={entry.phase === "stopped" ? "已停止" : undefined} history />
        <ProjectResult count={entry.partCount} />
      </article>)}
    </CollapsiblePanel>
  </Collapsible>;
}

function phaseDescription(run: ProjectRun) {
  if (run.phase === "completed" && run.decision) return decisionText(run.decision);
  if (run.phase === "stopped" && run.partCount) return "已保留部分回复，可从原进度继续。";
  return phaseFacts[run.phase].detail;
}

export function AgentProjectWorkspace({ checkHref, theme, density, themeSelector }: {
  checkHref: string;
  theme: "light" | "dark";
  density: OleDensity;
  themeSelector: ReactNode;
}) {
  const [run, setRun] = useState(() => {
    const state = new URLSearchParams(window.location.search).get("state");
    return makeSnapshot(0, samplePhases.find((phase) => phase === state) ?? "retrieving");
  });
  const [previous, setPrevious] = useState<readonly ProjectRun[]>([]);
  const [draft, setDraft] = useState("");
  const [sendKey, setSendKey] = useState<"desktop" | "mod-enter">("desktop");
  const [traceOpen, setTraceOpen] = useState(false);
  const [portalHost, setPortalHost] = useState<HTMLDivElement | null>(null);
  const nextRun = useRef(0);
  const inputRegion = useRef<HTMLElement>(null);

  const active = isActivePhase(run.phase);
  const waiting = run.phase === "awaiting_human";
  const attempt = attemptFor(run);
  const confirmation = shortcutConfirmation(attempt);
  const projection = projectRunView(run);
  const description = phaseDescription(run);
  const traceState = run.phase === "stopped" || run.phase === "completed" ? run.phase : "running";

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
      const target = id === "contract-composer" ? section?.querySelector("textarea") ?? section : section;
      section?.scrollIntoView({ block: "start" });
      target?.focus({ preventScroll: true });
    }
    const frame = window.requestAnimationFrame(landOnSection);
    window.addEventListener("hashchange", landOnSection);
    return () => {
      window.cancelAnimationFrame(frame);
      window.removeEventListener("hashchange", landOnSection);
    };
  }, []);

  function chooseSample(phase: SamplePhase) {
    setRun(makeSnapshot(++nextRun.current, phase));
    setTraceOpen(false);
  }

  function submit(text: string) {
    const question = text.trim();
    if (!question || active || waiting) return;
    if (run.partCount) setPrevious((entries) => [...entries, run]);
    setRun(makeSubmission(++nextRun.current, question));
    setDraft((current) => current === text || current.trim() === text ? "" : current);
    setTraceOpen(false);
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
    setDraft((current) => current === text || current.trim() === text ? "" : current);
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
  }

  return <div data-agent-project-workspace="" data-project-phase={run.phase} data-ole-context={theme}
    data-ole-density={density} className="project-workspace">
    <PortalScope container={portalHost} oleContext={theme} oleDensity={density}>
      <header className="project-workspace-bar">
        <div className="project-workspace-bar-inner">
          <Button size="sm" variant="ghost" render={<a href="/?group=agent" />}>
            <ArrowLeft />返回画廊
          </Button>
          <div className="project-workspace-tools">
            <Menu>
              <MenuTrigger render={<Button size="sm" variant="ghost" />}>阶段样例<ChevronDown /></MenuTrigger>
              <MenuPopup align="end" aria-label="选择任务样例">
                {samplePhases.map((phase) => <MenuItem key={phase} onClick={() => chooseSample(phase)}>
                  {phaseFacts[phase].label}
                </MenuItem>)}
              </MenuPopup>
            </Menu>
            {themeSelector}
            <Button size="sm" variant="ghost" render={<a href={checkHref} />}>契约检查</Button>
          </div>
        </div>
      </header>

      <main className="project-workspace-reading">
        <header className="project-workspace-heading">
          <div>
            <h1>项目材料梳理</h1>
            <p>提炼首期范围、附件失败风险和待决的发送快捷键。</p>
          </div>
        </header>

        <PreviousReplies history={previous} />
        <section id="contract-flow" tabIndex={-1} aria-label="项目材料对话" className="project-workspace-flow">
          <Question request={run.request} steer={run.steer} />
          <div className="project-workspace-answer">
            <AgentMessage variant="default" author={<AgentMessage.Header>OLE Agent</AgentMessage.Header>}>
              <AgentMessage.Body className="project-workspace-answer-body">
                <div data-project-activity="" className="project-workspace-activity">
                  {projection.primary
                    ? <AiTaskStateChip key={projection.primary.key} {...projection.primary.props} presentation="activity"
                        detail={run.decision ? undefined : description} />
                    : <div className="grid gap-1">
                        <p className="font-medium">{phaseFacts[run.phase].label}</p>
                        <p className="text-sm text-muted-foreground">{description}</p>
                      </div>}
                </div>
                <ExecutionTrace state={traceState} variant="subtle" title={traceOpen ? "收起过程" : "查看过程"}
                  showState={false} open={traceOpen} onOpenChange={setTraceOpen}>
                  <ExecutionTrace.Reasoning>
                    项目材料将桌面端通用交互列为首期。附件恢复是实施风险，默认快捷键属于需要人工确认的偏好。
                  </ExecutionTrace.Reasoning>
                  <ExecutionTrace.Plan>
                    读取固定项目材料，整理交付范围和失败恢复约束，提交发送规则供确认。
                  </ExecutionTrace.Plan>
                </ExecutionTrace>
                {run.phase === "stopped" && <div className="project-workspace-next">
                  <Button size="sm" variant="outline" onClick={() => setRun(resumeRun)}>继续原任务</Button>
                </div>}
                {active && !run.playing && <Button size="sm" variant="outline" className="justify-self-start"
                  onClick={() => setRun((current) => ({ ...current, playing: true }))}>继续演示</Button>}
                {run.partCount > 0 && <>
                  <h2>核心要点梳理</h2>
                  <ProjectResult count={run.partCount} references />
                </>}
                <ProjectTool phase={run.phase} />
                {(waiting || run.decision) && <ApprovalGate title="采用 ⌘/Ctrl + Enter 作为默认发送键？"
                  state={waiting ? "pending" : run.decision === "approve" ? "accepted" : "rejected"}
                  statusLabel={waiting ? "待你决定" : "决定已记录"}
                  target={confirmation} blastRadius={waiting ? approvalImpact : undefined}
                  decisions={approvalDecisions} onDecision={decide} announcement="off">
                  {waiting ? <>
                    <p>发送改用组合键，减少编辑多行消息时误发。</p>
                    <Collapsible>
                      <CollapsibleTrigger render={<Button size="xs" variant="ghost" />} className="group">
                        查看前后差异<ChevronDown className="transition-transform ease-(--ole-motion-easing-standard) group-aria-expanded:rotate-180 motion-reduce:transition-none" />
                      </CollapsibleTrigger>
                      <CollapsiblePanel className="ease-(--ole-motion-easing-standard) motion-reduce:transition-none">
                        <ApprovalGate.Diff>
                          <div className="project-workspace-approval-diff">
                            <div><strong>当前</strong><p>{sendKey === "desktop" ? "桌面按 Enter 发送，Shift + Enter 换行。" : "⌘/Ctrl + Enter 发送，Enter 换行。"}</p></div>
                            <div><strong>拟采用</strong><p>⌘/Ctrl + Enter 发送，Enter 换行。</p></div>
                          </div>
                        </ApprovalGate.Diff>
                      </CollapsiblePanel>
                    </Collapsible>
                  </> : run.decision && <p className="text-sm" data-project-decision={run.decision}>{decisionText(run.decision)}</p>}
                </ApprovalGate>}
              </AgentMessage.Body>
            </AgentMessage>
          </div>
        </section>

        <p className="sr-only" role="status" aria-live="polite" aria-atomic="true">
          {run.decision ? description : projection.announcements[0]?.text}
        </p>

        <section id="contract-composer" ref={inputRegion} tabIndex={-1} aria-label="消息输入" className="project-workspace-composer">
          {!draft && run.phase === "completed" && <PromptSuggestions items={starter} ariaLabel="下一步"
            onSelect={() => {
              setDraft("请复核项目材料中的发送快捷键，并说明普通 Enter 何时换行。");
              inputRegion.current?.querySelector("textarea")?.focus();
            }} />}
          <PromptComposer className="project-workspace-prompt" value={draft} onValueChange={setDraft} onSubmit={submit}
            mentions={mentions} commands={commands} submitOnEnter={sendKey}
            generation={active ? { attempt, onStop: stop, onSteer: steer } : undefined}>
            <PromptComposer.Input aria-label="消息草稿" rows={2} placeholder="继续追问这份材料…"
              className="border-0 bg-transparent ring-0 not-has-disabled:hover:bg-transparent has-focus-visible:ring-0 has-focus-visible:ring-offset-0" />
            <PromptComposer.CommandMenu />
            <PromptComposer.Toolbar>
              <span className="project-workspace-input-state text-xs text-muted-foreground">
                {waiting ? "可先起草，决定后发送" : sendKey === "mod-enter" ? "⌘/Ctrl + Enter 发送" : "本地演示"}
              </span>
              {active && draft.trim() && <PromptComposer.Steer>补充方向</PromptComposer.Steer>}
              {!waiting && <PromptComposer.Submit />}
            </PromptComposer.Toolbar>
          </PromptComposer>
        </section>
      </main>
      <div ref={setPortalHost} />
    </PortalScope>
  </div>;
}
