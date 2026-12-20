import { Button, Switch } from "@ole/ui";
import { AgentMessage, ToolCallCard, ToolChain, type AgentToolCall, type ToolCallCardProps } from "@ole/ui/ai";
import { FileText, ListChecks } from "@ole/ui/icons";
import { useEffect, useId, useState } from "react";

const scope = "七年级二班 · 第 12 题";
const attempt = {
  run: { conversationId: "lesson-review", branchId: "main", runId: "read-results" }, attemptId: "initial",
};
const readInput = { class: "七年级二班", question: 12, fields: ["score", "work"] };
const readOutput = { received: 28, scored: 28, scorePoints: 3 };
const inputFields = [{ label: "班级", value: readInput.class }, { label: "题号", value: `第 ${readInput.question} 题` }];
const readFields = [{ label: "已读", value: `${readOutput.received} 份` }, { label: "已评分", value: `${readOutput.scored} 份` },
  { label: "评分点", value: `${readOutput.scorePoints} 项` }];

function ToolTurn({ preset }: { preset: string }) {
  const chain = preset === "chain";
  const switchId = useId();
  const [status, setStatus] = useState<AgentToolCall["status"]>(
    chain || preset === "complete" ? "output-available" : preset === "failed" ? "failed" : "input-streaming",
  );
  const [card, setCard] = useState(false);
  const variant = card ? "card" : "subtle";
  const [retrying, setRetrying] = useState(false);
  const [retried, setRetried] = useState(false);
  const [categorized, setCategorized] = useState(false);
  useEffect(() => {
    if (!retrying) return;
    const timer = window.setTimeout(() => { setStatus("output-available"); setRetrying(false); }, 1300);
    return () => window.clearTimeout(timer);
  }, [retrying]);
  const complete = status === "output-available";
  const partial = status === "input-streaming";
  const scopeKey = retried ? "read:retry" : "read:initial";
  const read = {
    access: "sensitive", scopeKey, projectionKey: scopeKey,
    id: "read", title: "读取作答记录", summary: scope, icon: <FileText />, variant,
    toolCall: {
      identity: { attempt: retried ? { ...attempt, attemptId: "retry" } : attempt, toolCallId: "read-student-work" },
      status,
      input: { state: partial ? "partial" : "complete", text: partial ? '{"class":"七年级二班",' : JSON.stringify(readInput) },
      ...(status === "running" && { output: { state: "partial", text: '{"received":28,' } }),
      ...(complete && { output: { state: "complete", text: JSON.stringify(readOutput) } }),
      ...(status === "failed" && { detail: "读取超时，未取得作答数据。" }),
    },
    inputFields: partial ? inputFields.slice(0, 1) : inputFields, outputFields: complete ? readFields : readFields.slice(0, 1),
    onRetry: () => { setRetried(true); setRetrying(true); setStatus("running"); },
  } satisfies ToolCallCardProps & { id: string; title: string };
  const categorize = {
    access: "sensitive", scopeKey, projectionKey: scopeKey,
    id: "categorize", title: "归纳错误类型", icon: <ListChecks />, summary: "按评分点归类", variant,
    toolCall: {
      identity: { attempt, toolCallId: "categorize-errors" }, status: categorized ? "output-available" : "running",
      input: { state: "complete", text: '{"submissions":28,"groupBy":"scorePoint"}' },
      output: { state: categorized ? "complete" : "partial", text: categorized ? '{"denominator":8,"multiplier":5}' : '{"denominator":8,' },
    },
    inputFields: [{ label: "作答", value: "28 份" }, { label: "归类依据", value: "评分点" }],
    outputFields: [{ label: "分母直接相加", value: "8 份" }, ...(categorized ? [{ label: "通分时漏乘", value: "5 份" }] : [])],
  } satisfies ToolCallCardProps & { id: string; title: string };

  return <div data-stage-specimen="" className="mx-auto grid w-full max-w-[48rem] min-w-0 gap-6 px-2 py-3 tabular-nums">
    <AgentMessage align="end" aria-label="教师消息">读取第 12 题的作答和得分，再按错误类型整理。</AgentMessage>
    <AgentMessage aria-label="Agent 回复">
      <div className="grid w-full min-w-0 gap-3">
        {chain ? <ToolChain steps={[read, categorize]} /> : <ToolCallCard {...read} />}
        {complete && <p>{categorized ? "已按评分点归纳两类错误，可用于安排讲评。" : "已读取 28 份作答。"}</p>}
        <div className="flex flex-wrap items-center gap-2">
          <label htmlFor={switchId} className="inline-flex items-center gap-2 text-ui-hint text-muted-foreground">
            <Switch id={switchId} checked={card} onCheckedChange={setCard} />卡片显示
          </label>
          {partial && <Button type="button" size="sm" variant="outline" onClick={() => setStatus("running")}>接收剩余输入</Button>}
          {status === "running" && !retrying && <Button type="button" size="sm" variant="outline"
            onClick={() => setStatus("output-available")}>接收完整输出</Button>}
          {chain && !categorized && <Button type="button" size="sm" variant="outline" onClick={() => setCategorized(true)}>完成归类</Button>}
        </div>
      </div>
    </AgentMessage>
  </div>;
}

export default function AgentToolSpecimen({ state }: { state: string }) {
  return <ToolTurn key={state} preset={state} />;
}
