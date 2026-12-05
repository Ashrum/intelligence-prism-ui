import { Button } from "@ole/ui";
import { FileText, Paperclip, X } from "@ole/ui/icons";
import {
  AgentMessage, AiStateChip, AiTaskStateChip, ExecutionTrace, PromptComposer, ToolCallCard,
  type AgentAttemptIdentity, type AgentRunProjection, type AiTaskStateChipState, type ToolCallState,
} from "@ole/ui/ai";
import { useRef, useState } from "react";
import { GallerySelect } from "./gallery-select";
import { SandboxControls } from "./gallery-sandbox";
import { galleryHref } from "./gallery-routes";
import "./agent-execution-demos.css";

const projectFile = "项目材料.pdf";
const projectPrompt = "梳理这份项目材料的重点，列出待确认事项。";
const projectSummary = "聚焦桌面端核心链路，先收口通用交互再叠加业务上下文。";
const projectRisk = "弱网下附件上传失败不能丢失已编辑草稿，需支持就地重试。";
const projectDecision = "请确认是否采用 ⌘/Ctrl + Enter 作为默认发送快捷键。";
const projectRun = { conversationId: "project-material", branchId: "main", runId: "review-project-material" };
const mentionItems = [{ id: "project-material-v1", label: projectFile, insertText: `@${projectFile} ` }];
const commandItems = [
  { id: "summary", label: "梳理项目范围", insertText: "请梳理项目范围，" },
  { id: "risks", label: "提炼附件失败风险", insertText: "请提炼附件失败风险，" },
];

function ProjectAttachment() {
  return <span className="agent-execution-attachment">
    <Paperclip className="size-3.5 shrink-0" aria-hidden="true" />
    <span>{projectFile}</span><span className="text-muted-foreground tabular-nums">2.4 MB · 14 页</span>
  </span>;
}

type ProjectTurn = { id: number; text: string; kind: "question" | "steer"; attachment: boolean };

export function PromptComposerExperience({ portalReady }: { portalReady: boolean }) {
  const [draft, setDraft] = useState("");
  const [attached, setAttached] = useState(true);
  const [turns, setTurns] = useState<ProjectTurn[]>([]);
  const [attempt, setAttempt] = useState<AgentAttemptIdentity>();
  const [receipt, setReceipt] = useState("");
  const [stopped, setStopped] = useState(false);
  const ids = useRef(0);

  function receive(text: string, kind: ProjectTurn["kind"], attachment: boolean) {
    const id = ++ids.current;
    setTurns((history) => [...history, { id, text, kind, attachment }]);
    // This local receipt matches only the submitted draft. An in-progress new draft survives.
    setDraft((current) => current.trim() === text.trim() ? "" : current);
    return id;
  }

  function submit(text: string) {
    if (attempt) return;
    const id = receive(text, "question", attached);
    setAttached(false);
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
    receive(text, "steer", false);
    setReceipt("已发送追问，本次整理继续。");
  }

  return <section className="agent-execution" data-agent-execution="composer" aria-label="项目材料输入器">
    {turns.length > 0 && <div className="agent-execution-conversation" aria-label="项目材料对话" role="region">
      {turns.map(({ id, text, kind, attachment }) => (
        <AgentMessage key={id} variant="conversation" align="end" author={kind === "steer" ? "你 · 追问" : "你"}>
          <AgentMessage.Body><p>{text}</p>{attachment && <ProjectAttachment />}</AgentMessage.Body>
        </AgentMessage>
      ))}
      <AgentMessage variant="conversation" author="OLE Agent">
        <AgentMessage.Body><p>{projectSummary}</p></AgentMessage.Body>
        {stopped && <span className="text-ui-meta text-muted-foreground">回复已停止</span>}
      </AgentMessage>
    </div>}
    <PromptComposer value={draft} onValueChange={setDraft} onSubmit={submit} mentions={mentionItems} commands={commandItems}
      generation={attempt ? { attempt, onStop: stop, onSteer: steer } : undefined}>
      <PromptComposer.ScopeBar><span className="font-medium">通用对话</span></PromptComposer.ScopeBar>
      <PromptComposer.Input aria-label="消息草稿" placeholder="围绕项目材料提问…" />
      {portalReady && <PromptComposer.CommandMenu />}
      {attached && <PromptComposer.Attachments>
        <div className="agent-execution-attachment-row">
          <ProjectAttachment />
          <Button size="icon-xs" variant="ghost" aria-label="移除项目材料.pdf" onClick={() => setAttached(false)}>
            <X aria-hidden="true" />
          </Button>
        </div>
      </PromptComposer.Attachments>}
      <PromptComposer.Toolbar>
        {!attached && !attempt && <Button size="sm" variant="ghost" onClick={() => setAttached(true)}>
          <Paperclip aria-hidden="true" />添加项目材料
        </Button>}
        <PromptComposer.Steer>追问</PromptComposer.Steer>
        <PromptComposer.Submit />
      </PromptComposer.Toolbar>
    </PromptComposer>
    <p role="status" aria-atomic="true" className="text-ui-meta text-muted-foreground" data-agent-execution-receipt>{receipt}</p>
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

function primaryState(scenario: TraceScenario): AiTaskStateChipState | null {
  if (scenario === "history") return "completed";
  if (scenario === "running" || scenario === "stopped") return null;
  return scenario;
}

function projectTrace(scenario: TraceScenario): AgentRunProjection {
  const state = primaryState(scenario);
  return {
    primary: state ? {
      key: scenario === "history" ? "project-history" : "project-current",
      props: { state, label: traceLabels[scenario], motion: scenario === "history" ? "static" : "auto", announcement: "off" },
    } : null,
    labels: [], actions: [], announcements: [],
  };
}

export function ExecutionTraceExperience() {
  const [scene, setScene] = useState<TraceScenario>("retrieving");
  const [open, setOpen] = useState(false);
  const projection = projectTrace(scene);
  const completed = scene === "completed" || scene === "history";
  const displayState = completed ? "completed" : scene === "stopped" ? "stopped" : "running";

  return <section className="agent-execution" data-agent-execution="trace" aria-label="项目材料执行轨迹">
    <SandboxControls>
      <GallerySelect label="运行快照" options={traceLabels} value={scene} onValueChange={(next) => {
        setScene(next);
        if (next === "completed" || next === "history") setOpen(false);
      }} />
    </SandboxControls>
    <AgentMessage variant="conversation" align="end" author="你">
      <AgentMessage.Body><p>{projectPrompt}</p><ProjectAttachment /></AgentMessage.Body>
    </AgentMessage>
    <div className="agent-execution-assistant">
      <div data-agent-trace-activity="">
        {projection.primary ? <AiTaskStateChip key={projection.primary.key} {...projection.primary.props}
          presentation={scene === "history" ? "chip" : "activity"}
          detail={scene === "history" ? undefined : traceDetails[scene]} /> : <div className="grid gap-1">
            <p className="font-medium">{traceLabels[scene]}</p>
            <p className="text-sm text-muted-foreground">{traceDetails[scene]}</p>
          </div>}
      </div>
      <ExecutionTrace state={displayState} variant="subtle" showState={false}
        open={open} onOpenChange={setOpen} title={open ? "收起过程" : "查看过程"}>
        <ExecutionTrace.Reasoning>
          <p>先读取附件中的任务边界，再区分已明确的要求和需要负责人确认的选择。</p>
        </ExecutionTrace.Reasoning>
        <ExecutionTrace.Plan>
          <ol className="list-decimal space-y-1 ps-5">
            <li>从项目材料中提取范围和交付要求。</li>
            <li>核对弱网、附件失败和草稿恢复的风险。</li>
            <li>把默认发送键列为单独待确认事项。</li>
          </ol>
        </ExecutionTrace.Plan>
      </ExecutionTrace>
      <AgentMessage variant="conversation" author="OLE Agent">
        <AgentMessage.Body>
          <h2 className="font-semibold">核心要点梳理</h2>
          <p>{projectSummary}</p>
          {completed && <><p>{projectRisk}</p><p>{projectDecision}</p></>}
        </AgentMessage.Body>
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

export function ToolCallExperience() {
  const [state, setState] = useState<ToolCallState>("output-available");
  const [open, setOpen] = useState(false);
  const [evidence, setEvidence] = useState(false);

  return <section className="agent-execution" data-agent-execution="tool" aria-label="项目材料工具调用">
    <SandboxControls>
      <GallerySelect label="工具状态" options={toolStates} value={state} onValueChange={(next) => {
        setState(next);
        setOpen(false);
        setEvidence(false);
      }} />
    </SandboxControls>
    <AgentMessage variant="conversation" align="end" author="你">
      <AgentMessage.Body><p>{projectPrompt}</p><ProjectAttachment /></AgentMessage.Body>
    </AgentMessage>
    <div className="agent-execution-assistant">
      <div className="agent-execution-tool-heading">
        <span className="font-medium">OLE Agent</span><AiStateChip tone="neutral">对话仍在整理</AiStateChip>
      </div>
      <ToolCallCard state={state} title="读取项目材料" stateLabel={toolStates[state]} open={open} onOpenChange={setOpen}
        input={<ToolCallCard.Input>
          <dl className="agent-execution-tool-detail">
            <dt>文件</dt><dd>{projectFile}</dd>
            <dt>读取范围</dt><dd>{state === "input-streaming" ? "正在接收范围参数" : "第 3–4 页 · 项目范围与风险"}</dd>
          </dl>
        </ToolCallCard.Input>}
        output={state === "output-available" && <ToolCallCard.Output>
          <p>{projectSummary}</p>
          <Button size="sm" variant="ghost" aria-expanded={evidence} onClick={() => setEvidence(!evidence)}>
            <FileText aria-hidden="true" />{evidence ? "收起原文摘录" : "查看原文摘录"}
          </Button>
          {evidence && <blockquote className="agent-execution-excerpt"><p>{projectRisk}</p>
            <cite className="text-ui-meta not-italic text-muted-foreground">{projectFile} · 第 4 页</cite>
          </blockquote>}
        </ToolCallCard.Output>}
        error={state === "error" && <ToolCallCard.Error>
          <p>读取超时。判断项目范围前还需要这部分材料。</p>
          <Button size="sm" variant="outline" onClick={() => setState("running")}>重试读取</Button>
        </ToolCallCard.Error>}>
        {state === "approval-required" && <div className="agent-execution-tool-actions">
          <p>读取第 3–4 页需要确认。仅使用这两页整理回复。</p>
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
