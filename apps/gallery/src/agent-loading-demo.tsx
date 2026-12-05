import { Button } from "@ole/ui";
import { AiStateChip, AiTaskStateChip, Confirmation, Message, type ConfirmationDecision } from "@ole/ui/ai";
import { useEffect, useLayoutEffect, useRef, useState } from "react";
import { galleryHref } from "./gallery-routes";

type Phase = "idle" | "waiting" | "streaming" | "approval" | "approved" | "denied";
type Run = { phase: Phase; received: number };

const draft = [
  "课堂练习草案：",
  "先根据图像读出一次函数的截距。",
  "再比较两条直线的斜率，并解释哪一条变化更快。",
];

const status: Record<Phase, string> = {
  idle: "示例使用模拟响应。",
  waiting: "正在等待 Agent 响应",
  streaming: "Agent 正在输出",
  approval: "练习草案已生成。",
  approved: "教师已批准练习草案。",
  denied: "教师已拒绝练习草案。",
};

export function AgentLoadingDemo() {
  const [run, setRun] = useState<Run>({ phase: "idle", received: 0 });
  const receipt = useRef<HTMLParagraphElement>(null);
  const { phase, received } = run;
  const approved = phase === "approved";
  const decided = approved || phase === "denied";
  const canStart = phase === "idle" || decided;
  const showConfirmation = phase === "approval" || decided;

  useEffect(() => {
    if (phase !== "waiting" && phase !== "streaming") return;
    const timer = window.setTimeout(() => {
      setRun((current) => {
        if (current !== run) return current;
        if (received === draft.length) return { phase: "approval", received };
        return { phase: "streaming", received: received + 1 };
      });
    }, phase === "waiting" ? 1400 : 650);
    return () => window.clearTimeout(timer);
  }, [phase, received, run]);

  useLayoutEffect(() => {
    if (decided) receipt.current?.focus({ preventScroll: true });
  }, [decided]);

  function decide(decision: ConfirmationDecision) {
    const phase = decision === "approve" ? "approved" : "denied";
    setRun((current) => current.phase === "approval" ? { ...current, phase } : current);
  }

  return <div className="grid min-w-0 max-w-xl gap-3">
    <div className="flex flex-wrap items-center gap-2">
      <Button variant="ai" size="sm" aria-disabled={canStart ? undefined : true} onClick={() => {
        if (canStart) setRun({ phase: "waiting", received: 0 });
      }}>运行 Agent 示例</Button>
      <Button size="sm" variant="ghost" render={<a href={galleryHref("?view=specimen&demo=agent#ai-trace")} />}>
        查看 Agent 执行轨迹
      </Button>
    </div>
    <p ref={receipt} tabIndex={-1} data-agent-phase={phase} role={showConfirmation ? undefined : "status"}
      aria-atomic={showConfirmation ? undefined : true} className="flex items-center gap-2 text-ui-body">
      {phase === "waiting" ? <AiStateChip>{status.waiting}</AiStateChip>
        : phase === "streaming" ? <AiTaskStateChip state="generating" label={status.streaming} />
        : <span>{status[phase]}</span>}
    </p>
    {received > 0 && <Message author="Agent">
      <p>{draft.slice(0, received).join("")}</p>
    </Message>}
    {showConfirmation && <Confirmation title={phase === "approval" ? "确认课堂练习草案" : "课堂练习草案确认结果"}
      state={phase === "approval" ? "pending" : phase}
      statusLabel={phase === "approval" ? "等待教师确认" : approved ? "已批准" : "已拒绝"}
      approveLabel="批准草案" denyLabel="拒绝草案" onDecision={decide}>
      {phase === "approval" ? "请确认是否采用这份草案。" : approved ? "教师已批准这份草案。" : "教师已拒绝这份草案。"}
    </Confirmation>}
  </div>;
}
