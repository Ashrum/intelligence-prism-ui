import { Button } from "@ole/ui";
import {
  AgentMessage, ApprovalGate, type AgentConfirmationIdentity, type ApprovalDecision, type ApprovalGateIntent, type BlastRadiusItem,
} from "@ole/ui/ai";
import { useEffect, useRef, useState } from "react";

const target: AgentConfirmationIdentity = {
  run: { conversationId: "lesson-review", branchId: "main", runId: "revise-checklist" },
  confirmationId: "checklist-review", version: "v4",
};

const decisions: readonly ApprovalDecision[] = [
  { id: "return", label: "退回", intent: "secondary", requiresReason: true },
  { id: "replace", label: "替换现有清单", intent: "destructive", requiresReason: true },
  { id: "approve", label: "批准追加", intent: "primary" },
];

const impact: readonly BlastRadiusItem[] = [
  { id: "checklist", target: "七年级二班讲评清单", effect: "追加保留现有 2 项；替换后仅保留拟加入的 3 项。", severity: "caution" },
  { id: "source", target: "作答与评分点", effect: "来源记录保持原样。", severity: "info" },
];

const approve: ApprovalGateIntent = { id: "approve", target };

type Snapshot =
  | { state: "pending" | "unavailable" }
  | { state: "submitting" | "failed" | "uncertain" | "checking" | "approved" | "denied" | "withdrawing"; intent: ApprovalGateIntent };

function completed(intent: ApprovalGateIntent): Snapshot {
  return { state: intent.id === "return" ? "denied" : "approved", intent };
}

function ApprovalTurn({ preset }: { preset: string }) {
  const [snapshot, setSnapshot] = useState<Snapshot>(() => {
    if (preset === "approved") return { state: "approved", intent: approve };
    if (preset === "recovery") return { state: "failed", intent: approve };
    return { state: preset === "revoked" ? "unavailable" : "pending" };
  });
  const revokeFallback = useRef<HTMLParagraphElement>(null);
  const { state } = snapshot;

  useEffect(() => {
    if (snapshot.state !== "submitting" && snapshot.state !== "checking" && snapshot.state !== "withdrawing") return;
    const timer = window.setTimeout(() => {
      setSnapshot((current) => {
        if (current !== snapshot) return current;
        if (snapshot.state === "withdrawing") return { state: "pending" };
        if (snapshot.state === "submitting" && preset === "recovery") return { state: "uncertain", intent: snapshot.intent };
        return completed(snapshot.intent);
      });
    }, 650);
    return () => window.clearTimeout(timer);
  }, [snapshot, preset]);

  function decide(intent: ApprovalGateIntent) {
    setSnapshot((current) => current.state === "pending" ? { state: "submitting", intent } : current);
  }

  const summary = {
    pending: "第 12 题归纳出 3 个讲评要点。请选择追加、退回或替换现有清单。",
    submitting: "正在提交本次决定。",
    approved: "讲评清单已更新，回执已确认。",
    denied: "已退回待补充材料，现有清单保留。",
    failed: "提交明确失败，讲评清单未变更。可以重试原决定。",
    uncertain: "请求已送出，请先核对原审批回执。",
    checking: "正在查询原审批回执。",
    withdrawing: "正在撤回原决定，等候回执。",
    unavailable: "当前仅可回看这条审批记录。",
  }[state];

  return <div data-stage-specimen="" className="mx-auto grid w-full max-w-[48rem] min-w-0 gap-6 px-2 py-3">
    <AgentMessage align="end" aria-label="教师消息">把第 12 题的错因整理进讲评清单，更新前让我核对一下。</AgentMessage>
    <AgentMessage aria-label="Agent 回复">
      <div className="grid w-full min-w-0 gap-3">
        <ApprovalGate access={state === "unavailable" ? "revoked" : "sensitive"}
          scopeKey="lesson:approval" projectionKey="lesson:approval" title="更新讲评清单" state={state} statusLabel={state === "denied" ? "已退回" : undefined}
          target={target} decisions={decisions} onDecision={decide} confirmDestructive
          onRetry={() => setSnapshot((current) => current.state === "failed" ? { ...current, state: "submitting" } : current)}
          onCheckReceipt={() => setSnapshot((current) => current.state === "uncertain" ? { ...current, state: "checking" } : current)}
          onWithdraw={() => setSnapshot((current) => current.state === "approved" || current.state === "denied"
            ? { ...current, state: "withdrawing" } : current)}
          destructiveConfirmation={() => ({
            title: "替换现有讲评清单？", description: "现有 2 项将被覆盖，新清单只保留本次提交的 3 个要点。",
            confirmLabel: "确认替换",
          })}
          details={state !== "unavailable" && <ApprovalGate.Diff title="清单变更">
            <p>当前 2 项包括复习最小公倍数，核对通分步骤。</p>
            <p>拟加入 3 项包括辨认分母直接相加、找出漏乘、补一道迁移练习。</p>
          </ApprovalGate.Diff>}
          blastRadius={state !== "unavailable" ? impact : undefined}>
          <p>{summary}</p>
          {(state === "approved" || state === "denied") && "intent" in snapshot && snapshot.intent.reason &&
            <p className="mt-1">处理理由：{snapshot.intent.reason}</p>}
        </ApprovalGate>
        <p ref={revokeFallback} tabIndex={-1} className="sr-only">审批权限已撤回。</p>
        {state !== "unavailable" && <div>
          <Button type="button" size="sm" variant="ghost" onClick={() => {
            revokeFallback.current?.focus({ preventScroll: true });
            setSnapshot({ state: "unavailable" });
          }}>模拟撤回审批权限</Button>
        </div>}
      </div>
    </AgentMessage>
  </div>;
}

export default function AgentConfirmationSpecimen({ state }: { state: string }) {
  return <ApprovalTurn key={state} preset={state} />;
}
