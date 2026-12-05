import { Button } from "@ole/ui";
import { FileText } from "@ole/ui/icons";
import {
  AgentMessage, CodeBlock, EvidencePopover, ExecutionTrace, SourcesBar, ToolCallCard, Trace,
  type AgentAttemptIdentity, type AgentRunProjection, type ToolCallState,
} from "@ole/ui/ai";
import { useRef, useState } from "react";
import { GalleryComposer, ProjectAttachmentLabel, projectAttachment, type GalleryAttachment } from "./agent-gallery-composer";
import { projectRecoveryRule } from "./agent-stage-demos";
import { AgentPlanDemo, projectPlanSteps } from "./agent-plan-demo";
import { GallerySelect } from "./gallery-select";
import { SandboxControls } from "./gallery-sandbox";
import { galleryHref } from "./gallery-routes";
import "./agent-execution-demos.css";

const projectPrompt = "梳理这份项目材料的重点，列出待确认事项。";
const projectSummary = "聚焦桌面端核心链路，先收口通用交互再叠加业务上下文。";
const projectRisk = "弱网下附件上传失败不能丢失已编辑草稿，需支持就地重试。";
const projectDecision = "请确认是否采用 ⌘/Ctrl + Enter 作为默认发送快捷键。";
const projectRun = { conversationId: "project-material", branchId: "main", runId: "review-project-material" };
const findings = [
  { title: "首期交付范围", page: 3, excerpt: projectSummary },
  { title: "弱网与附件恢复", page: 4, excerpt: projectRisk },
] as const;

type ProjectTurn = { id: number; text: string; kind: "question" | "steer"; attachment?: GalleryAttachment };

function ProjectRequest({ text = projectPrompt, file, label = "我的消息" }: {
  text?: string; file?: GalleryAttachment; label?: string;
}) {
  return <AgentMessage variant="conversation" align="end" aria-label={label}>
    <AgentMessage.Body><p className="whitespace-pre-wrap">{text}</p>{file && <ProjectAttachmentLabel attachment={file} />}</AgentMessage.Body>
  </AgentMessage>;
}

function ExecutionSources({ portalReady }: { portalReady: boolean }) {
  return <SourcesBar ariaLabel="项目材料来源">
    <SourcesBar.Group label="资料摘录">
      {findings.map(({ title, page, excerpt }) => {
        const label = `${projectAttachment.name} · 第 ${page} 页`;
        return portalReady ? <EvidencePopover key={title}>
          <EvidencePopover.Trigger render={<SourcesBar.Pill />}>{label}</EvidencePopover.Trigger>
          <EvidencePopover.Content title={title} description={label} align="start"><p>{excerpt}</p></EvidencePopover.Content>
        </EvidencePopover> : <span key={title} className="text-ui-meta text-muted-foreground">{label}</span>;
      })}
    </SourcesBar.Group>
  </SourcesBar>;
}

export function PromptComposerExperience({ portalReady }: { portalReady: boolean }) {
  const [draft, setDraft] = useState("");
  const [attached, setAttached] = useState<GalleryAttachment | undefined>(projectAttachment);
  const [turns, setTurns] = useState<ProjectTurn[]>([]);
  const [attempt, setAttempt] = useState<AgentAttemptIdentity>();
  const [receipt, setReceipt] = useState("");
  const [stopped, setStopped] = useState(false);
  const ids = useRef(0);

  function receive(text: string, kind: ProjectTurn["kind"], attachment?: GalleryAttachment) {
    const id = ++ids.current;
    setTurns((history) => [...history, { id, text, kind, attachment }]);
    setDraft((current) => current.trim() === text.trim() ? "" : current);
    return id;
  }

  function submit(text: string) {
    if (attempt) return;
    const id = receive(text, "question", attached);
    setAttached(undefined);
    setAttempt({ run: projectRun, attemptId: `project-${id}` });
    setStopped(false);
    setReceipt("已发送问题，正在整理项目材料。");
  }

  function stop(target: AgentAttemptIdentity) {
    if (!attempt || target.attemptId !== attempt.attemptId || target.run.runId !== attempt.run.runId) return;
    setAttempt(undefined);
    setStopped(true);
    setReceipt("已停止，保留当前回复和下一条草稿。");
  }

  function steer(text: string, target: AgentAttemptIdentity) {
    if (!attempt || target.attemptId !== attempt.attemptId || target.run.runId !== attempt.run.runId) return;
    receive(text, "steer", attached);
    setAttached(undefined);
    setReceipt("已发送追问，本次整理继续。");
  }

  return <section className="agent-execution" data-agent-execution="composer" aria-label="项目材料输入器">
    {turns.length > 0 && <div className="agent-execution-conversation" aria-label="项目材料对话" role="region">
      {turns.map(({ id, text, kind, attachment }) => <ProjectRequest key={id} text={text} file={attachment}
        label={kind === "steer" ? "我的追问" : "我的消息"} />)}
      <AgentMessage variant="conversation" aria-label="回复">
        <AgentMessage.Body><p>{projectSummary}</p></AgentMessage.Body>
        {stopped && <span className="text-ui-meta text-muted-foreground">回复已停止</span>}
      </AgentMessage>
    </div>}
    <GalleryComposer value={draft} onValueChange={setDraft} onSubmit={submit} portalReady={portalReady}
      attachment={attached} onAttachmentChange={setAttached}
      generation={attempt ? { attempt, onStop: stop, onSteer: steer } : undefined} />
    <p role="status" aria-atomic="true" className="agent-execution-receipt text-ui-meta text-muted-foreground" data-agent-execution-receipt>{receipt}</p>
  </section>;
}

const traceLabels = {
  thinking: "正在思考",
  retrieving: "正在检索",
  analyzing: "正在分析",
  generating: "正在生成",
  awaiting_human: "等待人工处理",
  completed: "已确认完成",
  running: "运行中，阶段待确认",
  history: "历史回复已完成",
  stopped: "已停止",
} as const;
type TraceScenario = keyof typeof traceLabels;
const traceDetails: Record<TraceScenario, string> = {
  thinking: "明确项目要点与待确认事项的交付范围。",
  retrieving: "查找项目材料里有关桌面交互和附件恢复的段落。",
  analyzing: "区分已知的交付要求和待决定的发送规则。",
  generating: "把已找到的项目范围与风险写入当前回复。",
  awaiting_human: "默认发送键需要负责人确认，已整理内容可读。",
  completed: "已梳理项目范围、附件失败风险及发送键待确认项。",
  running: "已确认运行，当前阶段还没有信息。",
  history: "此前的项目梳理结果。",
  stopped: "已停止推进，保留当前回复。",
};
export function ExecutionTraceExperience({ portalReady }: { portalReady: boolean }) {
  const [scene, setScene] = useState<TraceScenario>("retrieving");
  const [open, setOpen] = useState(false);
  const completed = scene === "completed" || scene === "history";
  const displayState = completed ? "completed" : scene === "stopped" ? "stopped" : "running";
  const taskState = scene === "history" ? "completed" : scene === "running" || scene === "stopped" ? null : scene;
  const primary: AgentRunProjection["primary"] = taskState ? {
    key: "read-project-material",
    props: { state: taskState, label: traceLabels[scene], motion: completed ? "static" : "auto", announcement: "off" },
  } : null;

  return <section className="agent-execution" data-agent-execution="trace" aria-label="项目材料执行轨迹">
    <SandboxControls><GallerySelect label="运行快照" options={traceLabels} value={scene} onValueChange={(next) => {
      setScene(next);
      if (next === "completed" || next === "history") setOpen(false);
    }} /></SandboxControls>
    <ProjectRequest file={projectAttachment} />
    <div className="agent-execution-assistant">
      <ExecutionTrace state={displayState} variant="subtle" showState={false} history={scene === "history"}
        open={open} onOpenChange={setOpen} title={traceLabels[scene]} primary={primary} summary={completed ? "项目材料梳理" : undefined}>
        <ExecutionTrace.Reasoning label="过程">
          <p className="mb-2">{traceDetails[scene]}</p>
          <Trace title="查阅项目材料" icon={<FileText />}>
            <ExecutionSources portalReady={portalReady} />
          </Trace>
        </ExecutionTrace.Reasoning>
        <ExecutionTrace.Plan label="计划"><AgentPlanDemo steps={projectPlanSteps(scene)} /></ExecutionTrace.Plan>
      </ExecutionTrace>
      <AgentMessage variant="conversation" aria-label="回复">
        <AgentMessage.Body>
          <h2 className="font-semibold">核心要点梳理</h2>
          <p>{projectSummary}</p>
          {completed && <><p>{projectRisk}</p><p>{projectDecision}</p></>}
        </AgentMessage.Body>
        {completed && <ExecutionSources portalReady={portalReady} />}
      </AgentMessage>
    </div>
    <p className="sr-only" role="status" aria-atomic="true">{traceLabels[scene]}</p>
    <Button size="sm" variant="ghost" className="justify-self-start" render={<a href={galleryHref("?view=specimen#agent-loading")} />}>
      查看等待、输出与审批示例
    </Button>
  </section>;
}

const toolStates = {
  "input-streaming": "正在接收输入",
  running: "运行中",
  "approval-required": "等待确认",
  "output-available": "结果可用",
  error: "调用失败",
} as const satisfies Record<ToolCallState, string>;
const toolInput = JSON.stringify({ file: projectAttachment.name, pages: [3, 4], fields: ["scope", "risks"] }, null, 2);

export function ToolCallExperience({ portalReady }: { portalReady: boolean }) {
  const [state, setState] = useState<ToolCallState>("output-available");
  const [open, setOpen] = useState(false);
  const [evidence, setEvidence] = useState(false);

  return <section className="agent-execution" data-agent-execution="tool" aria-label="项目材料工具调用">
    <SandboxControls><GallerySelect label="工具状态" options={toolStates} value={state} onValueChange={(next) => {
      setState(next);
      setOpen(false);
      setEvidence(false);
    }} /></SandboxControls>
    <ProjectRequest file={projectAttachment} />
    <div className="agent-execution-assistant">
      <ToolCallCard state={state} tone={state === "output-available" ? "neutral" : undefined} title="读取项目材料"
        icon={<FileText />} variant="subtle" stateLabel={toolStates[state]} open={open} onOpenChange={setOpen}
        input={<ToolCallCard.Input label="读取参数">
          <CodeBlock code={state === "input-streaming" ? `{\n  "file": "${projectAttachment.name}",\n  "pages":` : toolInput} language="json" />
        </ToolCallCard.Input>}
        output={state === "output-available" && <ToolCallCard.Output label="资料摘录">
          <p>{projectSummary}</p>
          <Button size="sm" variant="ghost" className="mt-1" aria-expanded={evidence} onClick={() => setEvidence(!evidence)}>
            <FileText />{evidence ? "收起原文摘录" : "查看原文摘录"}
          </Button>
          {evidence && <blockquote className="agent-execution-excerpt"><p>{projectRisk}</p>
            <cite className="text-ui-meta not-italic text-muted-foreground">{projectAttachment.name} · 第 4 页</cite>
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
          <Button size="sm" variant="outline" onClick={() => setState("running")}>重试读取</Button>
        </ToolCallCard.Error>}>
        {state === "approval-required" && <div className="agent-execution-tool-actions">
          <p>读取第 3–4 页需要确认。</p>
          <Button size="sm" variant="outline" onClick={() => setState("running")}>确认读取</Button>
        </div>}
        {state === "running" && <div className="agent-execution-tool-actions">
          <Button size="sm" variant="outline" onClick={() => setState("output-available")}>接收读取结果</Button>
        </div>}
      </ToolCallCard>
      <p className="sr-only" role="status" aria-atomic="true">{toolStates[state]}</p>
    </div>
  </section>;
}
