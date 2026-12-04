import { Button } from "@ole/ui";
import { useState } from "react";
import {
  Confirmation, Tool, type AgentActionView, type AgentConfirmation, type AgentConfirmationAction,
  type AgentConfirmationIdentity, type AgentRunIdentity, type AgentToolCall, type ConfirmationDecision, type ConfirmationState,
} from "@ole/ui/ai";
import { enabled, type FixtureAnnouncement } from "./agent-contract-model";
import { FixtureChoice } from "./fixture-controls";

const approvalLabels = {
  pending: "等待决定", "not-accepted": "决定未受理", submitting: "正在提交决定",
  uncertain: "决定回执待核对", checking: "正在核对决定", approved: "已批准",
  denied: "已拒绝", failed: "执行失败", unavailable: "审批不可用", stopped: "已撤回",
  withdrawing: "正在撤回", "pending-withdrawal-receipt": "撤回回执待核对", "checking-withdrawal": "正在核对撤回",
} as const;
type ApprovalScenario = keyof typeof approvalLabels;
const legacyStates = {
  pending: "pending", "not-accepted": "unavailable", submitting: "submitting", uncertain: "unavailable",
  checking: "unavailable", approved: "approved", denied: "denied", failed: "unavailable", unavailable: "unavailable",
  stopped: "unavailable", withdrawing: "unavailable", "pending-withdrawal-receipt": "unavailable",
  "checking-withdrawal": "unavailable",
} satisfies Record<ApprovalScenario, ConfirmationState>;
const accessLabels = { enabled: "可办理", none: "无控制槽", revoked: "权限已撤销", disabled: "目标不可用", busy: "操作进行中" } as const;
type Access = keyof typeof accessLabels;

function approvalModel(identity: AgentConfirmationIdentity, scenario: ApprovalScenario): AgentConfirmation {
  switch (scenario) {
    case "uncertain":
    case "checking": return { identity, state: scenario, operation: "decision" };
    case "pending-withdrawal-receipt": return { identity, state: "uncertain", operation: "withdrawal" };
    case "checking-withdrawal": return { identity, state: "checking", operation: "withdrawal" };
    default: return { identity, state: scenario };
  }
}

function approvalActions(model: AgentConfirmation): readonly AgentActionView<AgentConfirmationAction>[] {
  const target = model.identity;
  if (model.state === "pending" || model.state === "not-accepted") return [
    enabled({ kind: "decide", target, decision: "approve" }, "批准资料"),
    enabled({ kind: "decide", target, decision: "deny" }, "拒绝资料"),
    ...(model.state === "pending" ? [enabled({ kind: "withdraw", target } as const, "撤回申请")] : []),
  ];
  if (model.state === "uncertain" || model.state === "checking") {
    const operationId = model.operation === "decision" ? "lesson-decision-08" : "lesson-withdrawal-09";
    const intent = { kind: "check-approval-receipt", target, operation: model.operation, operationId } as const;
    return [model.state === "checking"
      ? { intent, label: "核对审批回执", availability: "in-progress", busyLabel: "正在核对审批回执" }
      : enabled(intent, "核对审批回执")];
  }
  return [];
}

export function ToolsAndApprovals({ tool, run, announce, readable, interactive, blockingApproval, onBlockingResolution }: {
  tool: AgentToolCall | null; run: AgentRunIdentity; readable: boolean; interactive: boolean;
  blockingApproval: AgentConfirmation | null; onBlockingResolution: () => void; announce: (event: FixtureAnnouncement) => void;
}) {
  const [scenario, setScenario] = useState<ApprovalScenario>(blockingApproval?.state === "not-accepted" ? "not-accepted" : "pending");
  const [access, setAccess] = useState<Access>("enabled");
  const [legacyState, setLegacyState] = useState<ConfirmationState>("pending");
  const [legacyDecisions, setLegacyDecisions] = useState<readonly ConfirmationDecision[]>([]);
  const [extendedDecisions, setExtendedDecisions] = useState<readonly ConfirmationDecision[]>([]);
  const [intents, setIntents] = useState<readonly AgentConfirmationAction[]>([]);
  const [pending, setPending] = useState<AgentConfirmationAction | null>(null);
  const identity = blockingApproval?.identity ?? { run, confirmationId: "teaching-material-approval", version: "approval-v3" };
  const allowed = readable && access !== "revoked";
  const model = approvalModel(identity, allowed ? scenario : "unavailable");
  const actions = approvalActions(model).map((item): AgentActionView<AgentConfirmationAction> => {
    if (access === "disabled") return { ...item, availability: "disabled", reason: "原审批版本已失效" };
    if (access === "busy") return { ...item, availability: "in-progress" };
    return item;
  });

  function onAction(intent: AgentConfirmationAction) {
    setIntents((previous) => [...previous, intent]);
    setPending(intent);
    switch (intent.kind) {
      case "decide": setScenario("submitting"); break;
      case "withdraw": setScenario("withdrawing"); break;
      case "check-approval-receipt":
        setScenario(intent.operation === "decision" ? "checking" : "checking-withdrawal");
        break;
    }
  }

  function confirmReceipt(intent: AgentConfirmationAction) {
    const result = intent.kind === "decide" && intent.decision === "deny" ? "denied"
      : intent.kind === "withdraw" || intent.kind === "check-approval-receipt" && intent.operation === "withdrawal" ? "stopped" : "approved";
    setScenario(result);
    setPending(null);
    announce({ eventKey: "approval-receipt:" + result, text: "教学资料审批：" + approvalLabels[result] + "。", priority: 1 });
    if (blockingApproval) onBlockingResolution();
  }

  return <section id="contract-tools" className="agent-contract-section" aria-labelledby="contract-tools-heading">
    <h2 id="contract-tools-heading">工具与审批</h2>
    <div className="agent-contract-columns">
      <Tool title="旧工具 · 读取教学章节" state={{ label: "已完成", tone: "success" }} defaultOpen>
        已读取教学大纲。
      </Tool>
      {tool && <Tool title="结构化工具 · 生成函数表" toolCall={tool}
        state={{ label: "旧状态占位", tone: "error" }} defaultOpen>
        表格会用于课堂示例。
      </Tool>}
    </div>
    {interactive && <div className="agent-contract-controls">
      {!blockingApproval && <FixtureChoice label="审批回执场景" items={approvalLabels} value={scenario} onChange={(next) => {
        setPending(null);
        setScenario(next);
      }} />}
      <FixtureChoice label="审批操作权限" items={accessLabels} value={access} onChange={(next) => {
        if (next === "revoked") {
          setPending(null);
          setIntents([]);
          setExtendedDecisions([]);
          setScenario("pending");
        }
        setAccess(next);
      }} />
    </div>}
    <div data-approval-extended="" className="agent-contract-stack">
      <Confirmation confirmation={{ model, controls: !interactive || !allowed || access === "none" ? undefined : { actions, onAction } }}
        title={allowed ? "教学资料入库" : "审批资料不可用"} state={allowed ? legacyStates[scenario] : "unavailable"}
        statusLabel={approvalLabels[allowed ? scenario : "unavailable"]} announcement="off"
        onDecision={(decision) => setExtendedDecisions((previous) => [...previous, decision])}>
        {allowed && "允许将固定版本的课堂练习加入教学资料库。"}
      </Confirmation>
      {interactive && allowed && access === "enabled" && pending &&
        <Button type="button" size="sm" variant="outline" onClick={() => confirmReceipt(pending)}>返回匹配审批回执</Button>}
      <p className="text-sm text-muted-foreground">提供 <code>confirmation</code> 后，决定、撤回与核对回执经
        {" "}<code className="wrap-anywhere">confirmation.controls.onAction</code> 发送。扩展模式下
        {" "}<code>onDecision</code> 不触发，仍为兼容必填项。</p>
      <p data-approval-counts="" className="text-sm tabular-nums">onAction {allowed ? intents.length : 0} · onDecision {allowed ? extendedDecisions.length : 0}</p>
      <details>
        <summary>扩展操作记录</summary>
        <pre data-approval-intents="" className="whitespace-pre-wrap wrap-anywhere">{allowed && JSON.stringify(intents, null, 2)}</pre>
      </details>
    </div>
    <details data-approval-legacy="">
      <summary>旧审批回调</summary>
      <Confirmation title="旧审批 · 导出课堂提纲" state={legacyState}
        statusLabel={legacyState === "pending" ? "旧审批等待决定" : legacyState === "approved" ? "已批准" : "已拒绝"}
        onDecision={(decision) => {
          setLegacyDecisions((previous) => [...previous, decision]);
          setLegacyState(decision === "approve" ? "approved" : "denied");
        }} />
      <p data-legacy-counts="" className="text-sm tabular-nums">onDecision {legacyDecisions.length}</p>
      <pre data-legacy-intents="" hidden>{JSON.stringify(legacyDecisions)}</pre>
    </details>
  </section>;
}
