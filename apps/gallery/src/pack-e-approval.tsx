import { useEffect, useRef, useState } from "react";
import { Button } from "@ole/ui";
import {
  Confirmation, type AiStateTone, type ConfirmationDecision, type ConfirmationState,
} from "@ole/ui/ai";
import { GallerySelect } from "./gallery-select";
import { SandboxControls } from "./gallery-sandbox";

const outcomes = {
  normal: "正常回执",
  lost: "模拟回执丢失",
  failed: "模拟提交失败",
  empty: "空摘要",
  forbidden: "无审批权限",
};

type Outcome = keyof typeof outcomes;
type Phase = "pending" | "submitting" | "approved" | "denied" | "failed" | "lookup" | "unavailable";
type Receipt = { phase: Phase; attempts: number; committed: number; last?: ConfirmationDecision };
const initial: Receipt = { phase: "pending", attempts: 0, committed: 0 };
const approvalPresentation: Record<Phase, { state: ConfirmationState; label: string; tone: AiStateTone }> = {
  pending: { state: "pending", label: "待确认", tone: "warning" },
  submitting: { state: "submitting", label: "提交中", tone: "info" },
  approved: { state: "approved", label: "已批准", tone: "success" },
  denied: { state: "denied", label: "已拒绝", tone: "neutral" },
  failed: { state: "failed", label: "提交失败，可重试", tone: "error" },
  lookup: { state: "submitting", label: "等待查询原回执", tone: "info" },
  unavailable: { state: "unavailable", label: "无权审批", tone: "neutral" },
};

const terminal = (decision: ConfirmationDecision) => decision === "approve" ? "approved" : "denied";

export function ToolsApproval() {
  const [outcome, setOutcome] = useState<Outcome>("normal");
  const [receipt, setReceipt] = useState(initial);
  const active = useRef(initial);
  const timer = useRef<number>(undefined);
  const resultRef = useRef<HTMLParagraphElement>(null);
  const nextFocus = useRef(false);
  useEffect(() => () => window.clearTimeout(timer.current), []);
  useEffect(() => {
    if (nextFocus.current) {
      nextFocus.current = false;
      resultRef.current?.focus({ preventScroll: true });
    }
  }, [receipt]);

  function apply(next: Receipt) {
    active.current = next;
    setReceipt(next);
  }

  function reset(next: Outcome) {
    window.clearTimeout(timer.current);
    setOutcome(next);
    apply(next === "forbidden" ? { ...initial, phase: "unavailable" } : initial);
  }

  function decide(decision: ConfirmationDecision) {
    const before = active.current;
    if (before.phase !== "pending" && before.phase !== "failed") return;
    const current = { ...before, phase: "submitting" as const, attempts: before.attempts + 1, last: decision };
    apply(current);
    timer.current = window.setTimeout(() => {
      if (active.current !== current) return;
      const failed = outcome === "failed" && before.phase !== "failed";
      nextFocus.current = true;
      apply({
        ...current,
        phase: failed ? "failed" : outcome === "lost" ? "lookup" : terminal(decision),
        committed: failed ? current.committed : current.committed + 1,
      });
    }, 420);
  }

  function lookUp() {
    const current = active.current;
    if (current.phase !== "lookup" || !current.last) return;
    nextFocus.current = true;
    apply({ ...current, phase: terminal(current.last) });
  }

  const { label, state } = approvalPresentation[receipt.phase];
  return <div className="agent-fixture-stack">
    <SandboxControls>
      <GallerySelect label="审批回执条件" options={outcomes} value={outcome} onValueChange={reset} />
      <Button size="sm" variant="outline" disabled={outcome === "lost"} onClick={() => reset("lost")}>模拟回执丢失</Button>
      <Button size="sm" variant="outline" disabled={outcome === "failed"} onClick={() => reset("failed")}>模拟提交失败</Button>
      <Button size="sm" variant="ghost" onClick={() => reset("normal")}>重置审批</Button>
    </SandboxControls>
    <Confirmation title="批准生成练习草案" state={state} statusLabel={label} onDecision={decide}
      approveLabel={receipt.phase === "failed" ? (receipt.last === "approve" ? "重试批准" : "改为批准") : "批准"}
      denyLabel={receipt.phase === "failed" ? (receipt.last === "deny" ? "重试拒绝" : "改为拒绝") : "拒绝"}>
      {outcome === "empty" ? "工具未提供摘要，请先核对来源。" : outcome === "forbidden" ? "本角色可以查看工具状态。"
        : "根据本单元知识点生成三道课堂练习。"}
    </Confirmation>
    <div className="agent-controls">
      {receipt.phase === "lookup" && <Button size="sm" variant="outline" onClick={lookUp}>查询原回执</Button>}
      <p ref={resultRef} tabIndex={-1} role="status" className="text-sm text-muted-foreground tabular-nums"
        data-decision-count={receipt.committed}>已提交 {receipt.committed} 次决定，尝试 {receipt.attempts} 次。</p>
    </div>
  </div>;
}
