import { Button } from "@ole/ui";
import { FileText } from "@ole/ui/icons";
import {
  AgentMessage, ApprovalGate, CodeBlock, EvidencePopover, ExecutionTrace, SourcesBar, ToolCallCard, Trace,
  type AgentAttemptIdentity, type AgentRunProjection, type ApprovalDecision, type ApprovalGateIntent,
  type ConfirmationDecision, type ToolCallState,
} from "@ole/ui/ai";
import { useEffect, useLayoutEffect, useRef, useState } from "react";
import { GalleryComposer, ProjectAttachmentLabel, projectAttachment, type GalleryAttachment } from "./agent-gallery-composer";
import { ProjectEvidenceReview, ProjectResult, ProjectRetrieval, ProjectThinking, projectSendRuleQuestion } from "./agent-project-content";
import {
  advanceRun, attemptFor, decisionText, isActivePhase, makeSnapshot, makeSubmission, phaseFacts, projectEvidence, projectOutput,
  projectRequest, projectRetrievalTarget, resumeRun, stepDelay, stopRun, type ProjectRun,
} from "./agent-project-flow";
import { projectRecoveryRule } from "./agent-stage-demos";
import { AgentPlanDemo, projectPlanSteps } from "./agent-plan-demo";
import { agentComposerScenes, agentToolScenes, agentTraceScenes, useAgentSpecimenState } from "./gallery-agent-presets";
import { hasEmbeddedSpecimenToolbar } from "./gallery-embedded";
import { GallerySelect } from "./gallery-select";
import { SandboxControls } from "./gallery-sandbox";
import { galleryHref } from "./gallery-routes";
import "./agent-execution-demos.css";

const material = { ...projectAttachment, id: "project-material" };
const supplement = { id: "project-supplement", name: "项目补充说明.pdf" };

function ProjectRequest({ text = projectRequest, files = [material], label = "我的消息" }: {
  text?: string; files?: readonly GalleryAttachment[]; label?: string;
}) {
  return <AgentMessage variant="conversation" align="end" aria-label={label}>
    <AgentMessage.Body>
      <p className="whitespace-pre-wrap">{text}</p>
      {files.map((file) => <ProjectAttachmentLabel key={file.id ?? file.name} attachment={file} />)}
    </AgentMessage.Body>
  </AgentMessage>;
}

function ExecutionSources({ portalReady }: { portalReady: boolean }) {
  return <SourcesBar ariaLabel="项目材料来源">
    <SourcesBar.Group label="资料摘录">
      {Object.values(projectEvidence).map(({ id, fileName, title, page, excerpt }) => {
        const label = fileName + " · 第 " + page + " 页";
        return portalReady ? <EvidencePopover key={id}>
          <EvidencePopover.Trigger render={<SourcesBar.Pill />}>{label}</EvidencePopover.Trigger>
          <EvidencePopover.Content title={title} description={label + " · 示例资料"} align="start"><p>{excerpt}</p></EvidencePopover.Content>
        </EvidencePopover> : <span key={id} className="text-ui-meta text-muted-foreground">{label}</span>;
      })}
    </SourcesBar.Group>
  </SourcesBar>;
}

function ProjectPhaseContent({ run, showScopePage, decisionInGate }: {
  run: ProjectRun; showScopePage?: boolean; decisionInGate?: boolean;
}) {
  const phase = run.phase === "stopped" ? run.resumePhase : run.phase;
  const output = projectOutput(run);
  const completed = decisionInGate ? output.completed.filter(({ id }) => id !== "decision") : output.completed;
  if (phase === "thinking") return <ProjectThinking />;
  if (run.phase === "retrieving") return <ProjectRetrieval />;
  if (phase === "analyzing") return <ProjectEvidenceReview />;
  return completed.length || output.partial
    ? <ProjectResult output={{ completed, partial: output.partial }} paused={run.phase === "stopped"} showScopePage={showScopePage} />
    : null;
}

type ComposerScene = keyof typeof agentComposerScenes;
type FollowUp = { id: number; text: string; files: readonly GalleryAttachment[] };
type ProjectRound = { run: ProjectRun; followUps: readonly FollowUp[]; shortReply?: string };

function ComposerScenario({ scene, portalReady }: { scene: ComposerScene; portalReady: boolean }) {
  const startsWithDraft = scene === "draft" || scene === "error";
  const [draft, setDraft] = useState(startsWithDraft ? projectRequest : "");
  const [attachments, setAttachments] = useState<readonly GalleryAttachment[]>(startsWithDraft ? [material] : []);
  const [failed, setFailed] = useState(scene === "error");
  const [rounds, setRounds] = useState<readonly ProjectRound[]>(() => {
    if (startsWithDraft) return [];
    const initial = makeSnapshot(1, scene === "sent" ? "completed" : "generating");
    const first = { run: { ...initial, attachments: [material] }, followUps: [] };
    if (scene !== "sent") return [first];

    return [first, {
      run: { ...makeSnapshot(2, "completed"), request: "发送快捷键还有什么需要确认？" },
      followUps: [],
      shortReply: "仍需确认是否采用 ⌘/Ctrl + Enter 发送。确认前沿用现有发送规则，草稿照常保留。",
    }];
  });
  const [receipt, setReceipt] = useState("");
  const nextId = useRef(scene === "sent" ? 2 : 1);
  const input = useRef<HTMLTextAreaElement>(null);
  const run = rounds.at(-1)?.run;
  const delay = run ? stepDelay(run) : null;
  const attempt = run && isActivePhase(run.phase) ? attemptFor(run) : undefined;

  function updateRound(current: readonly ProjectRound[], previous: ProjectRun, next: ProjectRun) {
    const last = current.at(-1);
    return last?.run === previous ? [...current.slice(0, -1), { ...last, run: next }] : current;
  }

  useEffect(() => {
    if (!run || delay === null) return;
    const timer = window.setTimeout(() => {
      const next = advanceRun(run);
      setRounds((current) => updateRound(current, run,
        next.phase === "awaiting_human" ? { ...next, phase: "completed" } : next));
    }, delay);
    return () => window.clearTimeout(timer);
  }, [run, delay]);

  function accepted(text: string) {
    setDraft((current) => current === text ? "" : current);
    setAttachments([]);
  }

  function submit(text: string) {
    if (attempt || failed) return;
    const id = ++nextId.current;
    const files = attachments.map((file, index) => ({ ...file, id: file.id ?? ("file-" + id + "-" + index) }));
    setRounds((current) => [...current, { run: makeSubmission(id, text, files), followUps: [] }]);
    accepted(text);
    setReceipt("");
  }

  function matches(target: AgentAttemptIdentity) {
    return attempt?.attemptId === target.attemptId && attempt.run.runId === target.run.runId;
  }

  function stop(target: AgentAttemptIdentity) {
    if (!run || !matches(target)) return;
    setRounds((current) => updateRound(current, run, stopRun(run)));
    setReceipt("已停止，保留当前回复和下一条草稿。");
    input.current?.focus({ preventScroll: true });
  }

  function resume() {
    if (!run) return;
    setRounds((current) => updateRound(current, run, resumeRun(run)));
    setReceipt("已恢复原任务，下一条草稿保留。");
    input.current?.focus({ preventScroll: true });
  }

  function steer(text: string, target: AgentAttemptIdentity) {
    if (!run || failed || !matches(target)) return;
    const followUp = { id: ++nextId.current, text, files: attachments };
    setRounds((current) => {
      const last = current.at(-1);
      return last?.run === run
        ? [...current.slice(0, -1), { ...last, followUps: [...last.followUps, followUp] }]
        : current;
    });
    accepted(text);
    setReceipt("已发送追问，本次整理继续。");
  }

  function resolveFailure(retry: boolean) {
    if (retry) setAttachments((current) => [...current, supplement]);
    setFailed(false);
    setReceipt(retry ? "项目补充说明.pdf 已重试成功，原草稿已保留。" : "已移除失败附件，原草稿已保留。");
    input.current?.focus({ preventScroll: true });
  }

  return <>
    {rounds.length > 0 && <div className="agent-execution-conversation" aria-label="项目材料对话" role="region">
      {rounds.map(({ run: response, followUps, shortReply }) => <div key={response.id} className="agent-execution-assistant">
        <ProjectRequest text={response.request} files={response.attachments} label={shortReply ? "我的追问" : undefined} />
        {followUps.map(({ id, text, files }) => <ProjectRequest key={id} text={text} files={files} label="我的追问" />)}
        <AgentMessage variant="conversation" aria-label="回复">
          <AgentMessage.Body className="agent-execution-assistant">
            <p className="text-ui-meta text-muted-foreground">{phaseFacts[response.phase].label}</p>
            {shortReply ? <p className="text-read-body">{shortReply}</p> : <ProjectPhaseContent run={response} />}
          </AgentMessage.Body>
        </AgentMessage>
      </div>)}
    </div>}
    <GalleryComposer fieldRef={input} value={draft} onValueChange={setDraft} onSubmit={submit} portalReady={portalReady}
      attachments={attachments} onRemoveAttachment={(file) => setAttachments((current) => current.filter((entry) => entry !== file))}
      onAttachmentChange={(file) => {
        if (!file) return;
        const picked = { ...file, id: "local-" + ++nextId.current };
        setAttachments((current) => [...current, picked]);
      }}
      submitPending={failed}
      attachmentFailure={failed ? { attachment: supplement, message: "网络超时 · 草稿已完整保留",
        onRetry: () => resolveFailure(true), onRemove: () => resolveFailure(false) } : undefined}
      showAttachmentStatus showRunContext
      generation={attempt ? { attempt, onStop: stop, onSteer: draft.trim() ? steer : undefined } : undefined}
      onResume={run?.phase === "stopped" ? resume : undefined} />
    <p role="status" aria-atomic="true" className="agent-execution-receipt text-ui-meta text-muted-foreground" data-agent-execution-receipt>
      {receipt || (run ? phaseFacts[run.phase].detail : "")}
    </p>
  </>;
}

export function PromptComposerExperience({ portalReady }: { portalReady: boolean }) {
  const [scene, setScene] = useAgentSpecimenState("ai-composer", "draft");
  return <section className="agent-execution" data-agent-execution="composer" aria-label="项目材料输入器">
    {!hasEmbeddedSpecimenToolbar() && <SandboxControls>
      <GallerySelect label="输入状态" options={agentComposerScenes} value={scene} onValueChange={setScene} />
    </SandboxControls>}
    <ComposerScenario key={scene} scene={scene} portalReady={portalReady} />
  </section>;
}

const sendRuleDecisions = [
  { id: "adopt-shortcut", label: "采用组合键", intent: "primary" },
  { id: "keep-current", label: "保持现状", intent: "secondary" },
] as const satisfies readonly ApprovalDecision[];

export function ExecutionTraceExperience({ portalReady }: { portalReady: boolean }) {
  const [scene, setScene] = useAgentSpecimenState("ai-trace", "retrieving");
  const [open, setOpen] = useState(false);
  const [chosenRule, setChosenRule] = useState<ConfirmationDecision>();
  const decisionReceipt = useRef<HTMLParagraphElement>(null);
  const decision = scene === "awaiting_human" ? chosenRule : undefined;
  const waiting = scene === "awaiting_human" && !decision;
  const completed = scene === "completed" || scene === "history" || decision !== undefined;
  const displayState = completed ? "completed" : scene === "stopped" ? "stopped" : "running";
  const run = scene === "running" ? undefined : scene === "stopped" ? stopRun(makeSnapshot(0, "generating"))
    : makeSnapshot(0, completed ? "completed" : scene);
  const label = decision ? agentTraceScenes.completed : agentTraceScenes[scene];
  const confirmation = { run: attemptFor(makeSnapshot(0, "awaiting_human")).run, confirmationId: "project-send-shortcut", version: "v1" };
  const primary: AgentRunProjection["primary"] = run && isActivePhase(run.phase)
    ? { key: "read-project-material", props: { state: run.phase, label, motion: "static", announcement: "off" } } : null;
  const detail = scene === "history" ? "此前的项目梳理记录。这里仅回看结果。"
    : scene === "completed" ? "已完成的项目梳理快照。这个快照没有执行发送规则选择。"
    : run ? phaseFacts[run.phase].detail : "已确认运行，当前阶段还没有信息。";
  const allowsEvidence = run?.phase === "analyzing" || run?.phase === "generating" || run?.phase === "awaiting_human" || completed;

  useEffect(() => {
    if (scene !== "awaiting_human") setChosenRule(undefined);
    if (completed) setOpen(false);
  }, [scene, completed]);

  useLayoutEffect(() => {
    if (decision) decisionReceipt.current?.focus({ preventScroll: true });
  }, [decision]);

  function decide({ id, target }: ApprovalGateIntent) {
    if (!waiting || !target || target.confirmationId !== confirmation.confirmationId || target.version !== confirmation.version ||
      target.run.conversationId !== confirmation.run.conversationId || target.run.branchId !== confirmation.run.branchId ||
      target.run.runId !== confirmation.run.runId || (id !== "adopt-shortcut" && id !== "keep-current")) return;
    setChosenRule((current) => current ?? (id === "adopt-shortcut" ? "approve" : "deny"));
    setOpen(false);
  }

  const summary = decision ? (decision === "approve" ? "采用组合键" : "保持现状")
    : completed ? "项目材料梳理" : undefined;

  return <section className="agent-execution" data-agent-execution="trace" aria-label="项目材料执行轨迹">
    {!hasEmbeddedSpecimenToolbar() && <SandboxControls>
      <GallerySelect label="运行快照" options={agentTraceScenes} value={scene} onValueChange={setScene} />
    </SandboxControls>}
    <ProjectRequest />
    <AgentMessage variant="conversation" aria-label="回复">
      <AgentMessage.Body className="agent-execution-assistant">
        <ExecutionTrace state={displayState} variant="subtle" showState={false} history={scene === "history"}
          open={open} onOpenChange={setOpen} title={label} primary={primary} summary={summary}>
          <ExecutionTrace.Reasoning label="过程">
            <p className="mb-2">{detail}</p>
            {allowsEvidence && <Trace title="查阅项目材料" icon={<FileText />}>
              <ExecutionSources portalReady={portalReady} />
            </Trace>}
          </ExecutionTrace.Reasoning>
          <ExecutionTrace.Plan label="计划"><AgentPlanDemo steps={projectPlanSteps(decision ? "completed" : scene, run?.resumePhase)} /></ExecutionTrace.Plan>
        </ExecutionTrace>
        {run ? <ProjectPhaseContent run={run} showScopePage decisionInGate={waiting || !!decision} />
          : <p className="text-ui-body text-muted-foreground">{detail}</p>}
        {(waiting || decision) && <ApprovalGate title={waiting ? projectSendRuleQuestion : "发送规则"}
          state={waiting ? "pending" : decision === "approve" ? "accepted" : "rejected"}
          statusLabel={waiting ? "待确认" : decision === "approve" ? "已采用组合键" : "已保持现状"}
          target={confirmation} decisions={sendRuleDecisions} onDecision={decide} announcement="off">
          {waiting ? <p>采用后使用 ⌘/Ctrl + Enter 发送，普通 Enter 换行。保持现状会沿用当前发送规则。</p>
            : decision && <p ref={decisionReceipt} tabIndex={-1} data-trace-send-rule-decision={decision}>{decisionText(decision)}</p>}
        </ApprovalGate>}
      </AgentMessage.Body>
    </AgentMessage>
    <p className="sr-only" role="status" aria-atomic="true">{label}</p>
    <Button size="sm" variant="ghost" className="justify-self-start" render={<a href={galleryHref("?view=specimen#agent-loading")} />}>
      查看等待、输出与审批示例
    </Button>
  </section>;
}

const { fileName, pages } = projectRetrievalTarget;
const toolTarget = fileName + " · 第 " + pages.join("–") + " 页";
const toolInput = JSON.stringify({ file: fileName, pages, fields: ["scope", "risks"] }, null, 2);
const toolSummaries: Record<ToolCallState, string> = {
  "input-streaming": "已收到文件名 " + fileName + "，页码待接收",
  running: "正在读取 " + toolTarget,
  "approval-required": "等待读取授权 · " + toolTarget,
  "output-available": toolTarget + " · 已取得 " + pages.length + " 页摘录",
  error: "读取超时 · " + toolTarget + " · 可重试",
};

function ToolScenario({ state, onStateChange, portalReady }: {
  state: ToolCallState; onStateChange: (state: ToolCallState) => void; portalReady: boolean;
}) {
  const [open, setOpen] = useState(false);
  const [evidence, setEvidence] = useState(false);
  const { scope, risk } = projectEvidence;
  return <div className="agent-execution-assistant">
    <ToolCallCard state={state} tone={state === "output-available" ? "neutral" : undefined} title="读取项目材料"
      icon={<FileText />} variant="subtle" stateLabel={toolSummaries[state]} open={open} onOpenChange={setOpen}
      input={<ToolCallCard.Input label="读取参数">
        <CodeBlock code={state === "input-streaming" ? "{\n  \"file\": \"" + scope.fileName + "\",\n  \"pages\":" : toolInput} language="json" />
      </ToolCallCard.Input>}
      output={state === "output-available" && <ToolCallCard.Output label="资料摘录">
        <p>{scope.excerpt}</p>
        <Button size="sm" variant="ghost" className="mt-1" aria-expanded={evidence} onClick={() => setEvidence(!evidence)}>
          <FileText aria-hidden="true" />{evidence ? "收起第 4 页摘录" : "查看第 4 页原文摘录"}
        </Button>
        {evidence && <blockquote className="agent-execution-excerpt"><p>{risk.excerpt}</p>
          <cite className="text-ui-meta not-italic text-muted-foreground">{risk.fileName} · 第 {risk.page} 页 · 示例资料</cite>
        </blockquote>}
        <ExecutionSources portalReady={portalReady} />
        <Trace title="对照核对清单版本">
          <dl className="agent-execution-diff">
            <div><dt>V1 草稿</dt><dd>{projectRecoveryRule.draft}</dd></div>
            <div><dt>V2 已确认</dt><dd>{projectRecoveryRule.reviewed}</dd></div>
          </dl>
        </Trace>
      </ToolCallCard.Output>}
      error={state === "error" && <ToolCallCard.Error>
        <p>读取超时。判断项目范围前还需要这部分材料。</p>
        <Button size="sm" variant="outline" onClick={() => onStateChange("running")}>重试读取</Button>
      </ToolCallCard.Error>}>
      {state === "approval-required" && <div className="agent-execution-tool-actions">
        <p>读取第 3–4 页需要确认。</p>
        <Button size="sm" variant="outline" onClick={() => onStateChange("running")}>确认读取</Button>
      </div>}
      {state === "running" && <div className="agent-execution-tool-actions">
        <Button size="sm" variant="outline" onClick={() => onStateChange("output-available")}>接收读取结果</Button>
      </div>}
    </ToolCallCard>
    <p className="sr-only" role="status" aria-atomic="true">{toolSummaries[state]}</p>
  </div>;
}

export function ToolCallExperience({ portalReady }: { portalReady: boolean }) {
  const [state, setState] = useAgentSpecimenState("ai-tool", "output-available");
  return <section className="agent-execution" data-agent-execution="tool" aria-label="项目材料工具调用">
    {!hasEmbeddedSpecimenToolbar() && <SandboxControls>
      <GallerySelect label="工具状态" options={agentToolScenes} value={state} onValueChange={setState} />
    </SandboxControls>}
    <ProjectRequest />
    <ToolScenario key={state} state={state} onStateChange={setState} portalReady={portalReady} />
  </section>;
}
