import type {
  AgentActionView, AgentAnnouncement, AgentAttemptIdentity, AgentConfirmation, AgentGenerationAction,
  AgentMessageIdentity, AgentRunLifecycle, AgentRunProjection, AgentStatusLabel, AgentToolCall,
  AiTaskStateChipState, ComposerDraftAddress, ComposerSubmissionIdentity, ReasoningProps,
} from "@ole/ui/ai";

export const draftAddress: ComposerDraftAddress = {
  scopeKey: "teaching-gallery", sessionId: "functions-lesson", branchId: "lesson-branch", draftId: "teacher-draft",
};
export const messageVersion = "message-v4";
export const stopOperation = "stop-request-03";
export const observationId = "lesson-observation-04";

type ActionKind = AgentGenerationAction["kind"];
type Phase = AgentRunLifecycle["phase"]["state"];
type Observation = NonNullable<AgentRunLifecycle["observation"]>;
type Output = NonNullable<AgentRunLifecycle["output"]>;
type Stop = NonNullable<AgentRunLifecycle["serverStop"]>;
type ActionRequest = ActionKind | readonly [ActionKind, "in-progress" | "disabled", string];

interface Scenario {
  title: string;
  phase?: Phase;
  attempt?: "current" | "ended";
  observation?: Observation["state"];
  recovering?: boolean;
  output?: Output["state"];
  serverStop?: Stop;
  limits?: AgentRunLifecycle["limits"];
  tool?: AgentToolCall["status"];
  approval?: "pending" | "not-accepted";
  placement?: "history";
  reasonPhase?: ReasoningProps["phase"];
  labels?: readonly AgentStatusLabel[];
  actions?: readonly ActionRequest[];
}

const label = (key: string, text: string, tone: AgentStatusLabel["tone"]): AgentStatusLabel => ({ key, text, tone });
const partialReply = label("output", "未完成回复", "neutral");
const localPause = label("observation", "本机接收已暂停", "neutral");
const stopUnknown = label("stop-receipt", "服务端停止结果待核对", "warning");
const replyInterrupted = label("reply", "回复已中断", "warning");
const connectedStream = { phase: "generating", attempt: "current", observation: "receiving", output: "streaming", reasonPhase: "streaming" } as const;

const scenarios = {
  queued: { title: "已排队，尚无可停止尝试", phase: "queued", labels: [label("queue", "已排队", "neutral")] },
  queuedWithAttempt: { title: "已排队，可停止原尝试", phase: "queued", attempt: "current", labels: [label("queue", "已排队", "neutral")], actions: ["stop-generation"] },
  processing: { title: "已处理，阶段未细分", phase: "unknown", attempt: "current", labels: [label("processing", "处理中", "ai")] },
  thinking: { title: "已确认思考阶段", phase: "thinking", attempt: "current", reasonPhase: "streaming", actions: ["stop-generation"] },
  retrieving: { title: "已确认检索阶段", phase: "retrieving", attempt: "current", tool: "running", actions: ["stop-generation"] },
  analyzing: { title: "已确认分析阶段", phase: "analyzing", attempt: "current", actions: ["stop-generation"] },
  streaming: { title: "接收部分回答", ...connectedStream, tool: "running", actions: ["stop-generation", "pause-receiving"] },
  awaitingApproval: { title: "审批阻塞当前尝试", phase: "awaiting_human", attempt: "current", approval: "pending" },
  approvalNotAccepted: { title: "审批决定未受理，仍需处理", phase: "awaiting_human", attempt: "current", approval: "not-accepted" },
  approvalUnavailable: { title: "审批归属未确认", phase: "unknown", attempt: "current", actions: ["check-run-receipt"] },
  stopRequesting: {
    title: "正在请求停止，仍接收正文", ...connectedStream, serverStop: { state: "requesting" },
    labels: [label("stop-receipt", "正在请求停止生成", "info")],
    actions: [["stop-generation", "in-progress", "正在请求停止生成"]],
  },
  stopDispatched: {
    title: "停止请求已发出，尚无受理", phase: "unknown", attempt: "current", serverStop: { state: "dispatched" },
    labels: [label("stop-receipt", "停止请求已发出", "info")],
  },
  stopAccepted: {
    title: "服务端受理停止，等待原回执", phase: "unknown", attempt: "current", serverStop: { state: "accepted" },
    labels: [label("stop-receipt", "服务端已受理停止请求", "info")], actions: ["check-stop-receipt"],
  },
  stopUncertain: {
    title: "停止结果未知，仍接收正文", ...connectedStream, serverStop: { state: "uncertain" },
    labels: [stopUnknown], actions: ["check-stop-receipt", "pause-receiving"],
  },
  stopChecking: {
    title: "正在核对原停止请求", phase: "unknown", attempt: "current", serverStop: { state: "uncertain", checking: true },
    labels: [stopUnknown, label("receipt-check", "核对原停止请求", "info")],
    actions: [["check-stop-receipt", "in-progress", "正在核对停止回执"]],
  },
  stopped: {
    title: "服务端已确认停机", phase: "stopped", attempt: "ended", observation: "ended", output: "partial",
    reasonPhase: "interrupted", serverStop: { state: "stopped" }, labels: [label("stopped", "生成已停止", "neutral"), partialReply],
  },
  stale: {
    title: "原操作目标已失效", phase: "unknown", attempt: "ended", observation: "ended", output: "partial",
    labels: [label("stale", "原生成尝试已结束", "neutral"), partialReply],
    actions: [["stop-generation", "disabled", "原执行已失效"], "check-run-receipt"],
  },
  cancelled: {
    title: "本轮已取消", phase: "cancelled", attempt: "ended", observation: "ended", output: "partial",
    reasonPhase: "interrupted", labels: [label("cancelled", "本轮已取消", "neutral"), partialReply],
  },
  localPause: {
    title: "仅本机暂停接收", phase: "unknown", attempt: "current", observation: "paused-local", output: "partial",
    reasonPhase: "interrupted", labels: [localPause, partialReply], actions: ["recover-observation"],
  },
  disconnected: {
    title: "本机连接断开", phase: "unknown", attempt: "current", observation: "disconnected", output: "partial",
    reasonPhase: "interrupted", labels: [label("observation", "本机连接断开", "warning"), partialReply], actions: ["recover-observation"],
  },
  updateLimit: {
    title: "自动更新已暂停", phase: "unknown", attempt: "current", observation: "paused-update-limit", output: "partial",
    reasonPhase: "interrupted", labels: [label("observation", "自动更新已暂停", "neutral"), partialReply], actions: ["recover-observation"],
  },
  recovering: {
    title: "正在读取本轮进度", phase: "unknown", attempt: "current", observation: "disconnected", recovering: true,
    labels: [label("observation", "正在读取本轮进度", "info")], actions: [["recover-observation", "in-progress", "正在恢复接收"]],
  },
  completed: {
    title: "已确证完成", phase: "completed", attempt: "ended", observation: "ended", output: "complete",
    reasonPhase: "complete", tool: "output-available", actions: ["regenerate-message"],
  },
  interrupted: {
    title: "回复已中断", phase: "interrupted", attempt: "ended", observation: "ended", output: "partial",
    reasonPhase: "interrupted", labels: [replyInterrupted, partialReply], actions: ["check-run-receipt"],
  },
  replyUnknown: {
    title: "答复结果待核对", phase: "unknown", attempt: "current", output: "unknown",
    labels: [label("reply", "答复结果待核对", "warning")], actions: ["check-run-receipt"],
  },
  partial: { title: "仅确认有未完成回复", phase: "unknown", attempt: "current", output: "partial", labels: [partialReply] },
  lengthLimited: {
    title: "回复达到长度上限", phase: "interrupted", attempt: "ended", output: "partial", limits: ["length"],
    reasonPhase: "interrupted", labels: [label("length", "回复达到长度上限", "warning"), partialReply], actions: ["regenerate-message"],
  },
  budgetLimited: {
    title: "本轮预算已用尽", phase: "interrupted", attempt: "ended", output: "partial", limits: ["budget"],
    reasonPhase: "interrupted", labels: [label("budget", "本轮预算已用尽", "warning"), partialReply],
  },
  toolRunning: { title: "仅确认工具执行中", phase: "unknown", attempt: "current", tool: "running" },
  toolInputStreaming: { title: "正在接收部分工具输入", phase: "unknown", attempt: "current", tool: "input-streaming" },
  toolCancelled: { title: "仅确认工具取消", phase: "unknown", attempt: "current", tool: "cancelled" },
  toolUnknown: {
    title: "工具结果待核对", phase: "unknown", attempt: "current", tool: "unknown", actions: ["check-run-receipt"],
  },
  retryable: {
    title: "执行失败，可重试", phase: "failed", attempt: "ended", observation: "ended", output: "partial",
    reasonPhase: "interrupted", labels: [label("failed", "处理失败", "error"), partialReply],
    actions: ["retry-attempt", "regenerate-message"],
  },
  submitting: { title: "正在提交，尚未取得运行", labels: [label("submission", "正在提交", "info")] },
  submissionUncertain: {
    title: "原提交结果待核对", labels: [label("submission", "原提交结果待核对", "warning")], actions: ["check-submission-receipt"],
  },
  submissionUnreceived: {
    title: "尚未查到原提交回执", labels: [label("submission", "尚未查到原提交回执", "warning")],
    actions: ["check-submission-receipt", "resume-original-submission"],
  },
  paused: {
    title: "本机暂停，待核对停止", phase: "unknown", attempt: "current", observation: "paused-local", output: "partial",
    reasonPhase: "interrupted", serverStop: { state: "uncertain" },
    labels: [localPause, partialReply, stopUnknown], actions: ["recover-observation", "check-stop-receipt"],
  },
  toolFailed: {
    title: "工具失败，仍在生成", ...connectedStream, tool: "failed", labels: [label("tool", "绘图工具失败", "error")],
    actions: ["stop-generation", "pause-receiving"],
  },
  historyConflict: {
    title: "历史理解完成，答复中断", placement: "history", phase: "completed", attempt: "ended", output: "partial",
    reasonPhase: "interrupted", labels: [replyInterrupted, partialReply],
  },
} as const satisfies Record<string, Scenario>;

export type RunScenario = keyof typeof scenarios;
export const scenarioLabels = Object.fromEntries(Object.entries(scenarios).map(([key, item]) => [key, item.title])) as Record<RunScenario, string>;

export function enabled<Intent>(intent: Intent, label: string): AgentActionView<Intent> {
  return { intent, label, availability: "enabled" };
}

export function identify(conversationId: string) {
  const run = { conversationId, branchId: draftAddress.branchId, runId: "lesson-run-42" };
  const attempt: AgentAttemptIdentity = { run, attemptId: "lesson-attempt-02" };
  const message: AgentMessageIdentity = { conversationId, branchId: run.branchId, messageId: "lesson-reply-07" };
  return { run, attempt, message };
}

const primaryLabels: Record<AiTaskStateChipState, string> = {
  thinking: "正在思考", retrieving: "正在检索", analyzing: "正在分析", generating: "正在生成",
  awaiting_human: "等待人工处理", completed: "生成已完成",
};

function getPrimary(lifecycle: AgentRunLifecycle | null, placement: "active" | "history"): AgentRunProjection["primary"] {
  if (!lifecycle?.attempt || placement === "history") return null;
  const { attempt, phase, output, observation } = lifecycle;
  const { conversationId, branchId, runId } = attempt.run;
  let state: AiTaskStateChipState;
  switch (phase.state) {
    case "thinking":
    case "retrieving":
    case "analyzing":
    case "awaiting_human":
      if (lifecycle.attemptDisposition === "ended") return null;
      state = phase.state;
      break;
    case "generating":
      if (lifecycle.attemptDisposition === "ended" || observation?.state !== "receiving" || output?.state !== "streaming") return null;
      state = phase.state;
      break;
    case "completed":
      if (output?.state !== "complete" || lifecycle.limits?.length || lifecycle.serverStop?.state === "stopped") return null;
      state = phase.state;
      break;
    default:
      return null;
  }
  return {
    key: JSON.stringify([conversationId, branchId, runId, attempt.attemptId]),
    props: { state, label: primaryLabels[state], motion: "auto", announcement: "off" },
  };
}

function projectActions(requests: readonly ActionRequest[], attempt: AgentAttemptIdentity, message: AgentMessageIdentity, locked: ActionKind | null) {
  const { run } = attempt;
  const submission: ComposerSubmissionIdentity = {
    address: { ...draftAddress, sessionId: run.conversationId, branchId: run.branchId }, revision: 7, submissionId: "lesson-original-submit",
  };
  const actionViews: Record<ActionKind, AgentActionView<AgentGenerationAction>> = {
    "stop-generation": enabled({ kind: "stop-generation", attempt }, "停止生成"),
    "retry-attempt": enabled({ kind: "retry-attempt", attempt }, "重试原执行"),
    "pause-receiving": enabled({ kind: "pause-receiving", run, observationId }, "暂停接收"),
    "recover-observation": enabled({ kind: "recover-observation", run, observationId }, "恢复接收"),
    "check-stop-receipt": enabled({ kind: "check-stop-receipt", attempt, operationId: stopOperation }, "核对停止回执"),
    "check-run-receipt": enabled({ kind: "check-run-receipt", run }, "核对原运行"),
    "check-submission-receipt": enabled({ kind: "check-submission-receipt", submission }, "核对原提交"),
    "resume-original-submission": enabled({ kind: "resume-original-submission", submission }, "按原稿续发"),
    "regenerate-message": enabled({ kind: "regenerate-message", source: message, sourceVersion: messageVersion }, "重新生成原消息"),
  };
  return requests.map((request): AgentActionView<AgentGenerationAction> => {
    if (typeof request === "string") {
      const action = actionViews[request];
      return locked === request ? { ...action, availability: "in-progress", busyLabel: "正在处理原操作" } : action;
    }
    const [kind, availability, text] = request;
    return availability === "disabled" ? { ...actionViews[kind], availability, reason: text }
      : { ...actionViews[kind], availability, busyLabel: text };
  });
}

// These are synthetic facts for the Gallery. The workbench owns production projection and receipts.
export function projectFixtureRun(
  attempt: AgentAttemptIdentity, message: AgentMessageIdentity, scenario: RunScenario, locked: ActionKind | null,
): {
  lifecycle: AgentRunLifecycle | null; projection: AgentRunProjection; tool: AgentToolCall | null;
  approval: AgentConfirmation | null; placement: "active" | "history"; reasonPhase: ReasoningProps["phase"] | null;
} {
  const { run } = attempt;
  const facts: Scenario = scenarios[scenario];
  const placement = facts.placement ?? "active";
  const approval: AgentConfirmation | null = facts.approval ? {
    identity: { run, confirmationId: "teaching-material-approval", version: "approval-v3" }, state: facts.approval,
  } : null;
  const phase: AgentRunLifecycle["phase"] | null = facts.phase === "awaiting_human"
    ? approval ? { state: "awaiting_human", confirmation: approval.identity } : { state: "unknown" }
    : facts.phase ? { state: facts.phase } : null;
  const observations = {
    ...(facts.observation && { observation: { id: observationId, state: facts.observation, recovering: facts.recovering } }),
    ...(facts.output && { output: { message, state: facts.output } }),
    ...(facts.limits && { limits: facts.limits }),
  };
  const lifecycle: AgentRunLifecycle | null = !phase ? null : facts.attempt
    ? { run, phase, ...observations, attempt, attemptDisposition: facts.attempt, serverStop: facts.serverStop }
    : { run, phase, ...observations };
  const tool: AgentToolCall | null = facts.tool ? {
    identity: { attempt, toolCallId: "plot-table-04" }, status: facts.tool,
    ...(facts.tool === "input-streaming"
      ? { input: { state: "partial", text: "横坐标：0、1" } }
      : {
          input: { state: "complete", text: "横坐标：0、1、2" },
          output: { state: facts.tool === "output-available" ? "complete" : "partial", text: "函数表：1、3、5" },
        }),
    ...(facts.tool === "failed" && { detail: "绘图服务暂不可用，已计算的函数表仍可读。" }),
  } : null;
  return {
    lifecycle, tool, approval, placement, reasonPhase: facts.reasonPhase ?? null,
    projection: {
      primary: getPrimary(lifecycle, placement), labels: facts.labels ?? [],
      actions: placement === "history" ? [] : projectActions(facts.actions ?? [], attempt, message, locked),
      announcements: [],
    },
  };
}

export type FixtureAnnouncement = AgentAnnouncement & { priority: number };

export const batch: readonly FixtureAnnouncement[] = [
  { eventKey: "reasoning:finished", text: "推理已完成。", priority: 3 },
  { eventKey: "tool:failed", text: "绘图工具未完成。", priority: 2 },
  { eventKey: "approval:pending", text: "教学资料等待批准。", priority: 1 },
];

export const history = [
  { id: "completed-history", title: "已完成 · 课前导入", tone: "success", text: "用三个坐标介绍单位变化率。" },
  { id: "failed-history", title: "失败 · 绘图工具", tone: "error", text: "绘图服务失败，已收到的函数表仍可阅读。" },
  { id: "interrupted-history", title: "已中断 · 课堂练习", tone: "warning", text: "已记录两道练习，余下步骤尚未生成。" },
] as const;
