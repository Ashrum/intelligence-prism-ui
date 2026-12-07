import { Button } from "@ole/ui";
import { AgentMessage, ToolCallCard, type AgentToolCall } from "@ole/ui/ai";
import { FileText, ListChecks } from "lucide-react";
import { useEffect, useState } from "react";

const target = "七年级二班 · 第 12 题";
const input = '{ "class": "七年级二班", "question": 12, "fields": ["score", "work"] }';
const readResult = '{ "received": 28, "scored": 28, "scorePoints": 3 }';
const attempt = {
  run: { conversationId: "lesson-review", branchId: "main", runId: "read-results" }, attemptId: "initial",
};

function ToolTurn({ preset }: { preset: string }) {
  const chain = preset === "chain";
  const [status, setStatus] = useState<AgentToolCall["status"]>(
    chain || preset === "complete" ? "output-available" : preset === "failed" ? "failed" : "input-streaming",
  );
  const [variant, setVariant] = useState<"subtle" | "card">("subtle");
  const [retrying, setRetrying] = useState(false);
  const [retried, setRetried] = useState(false);
  const [categorized, setCategorized] = useState(false);

  useEffect(() => {
    if (!retrying) return;
    const timeout = window.setTimeout(() => {
      setStatus("output-available");
      setRetrying(false);
    }, 1300);
    return () => window.clearTimeout(timeout);
  }, [retrying]);

  const complete = status === "output-available";
  const failed = status === "failed";
  const streamingInput = status === "input-streaming";
  const call: AgentToolCall = {
    identity: { attempt: retried ? { ...attempt, attemptId: "retry" } : attempt, toolCallId: "read-student-work" },
    status,
    input: { state: streamingInput ? "partial" : "complete", text: streamingInput ? input.slice(0, 36) : input },
    ...(status === "running" && { output: { state: "partial", text: '{ "received": 28,' } }),
    ...(complete && { output: { state: "complete", text: readResult } }),
  };

  return <div data-stage-specimen="" className="mx-auto grid w-full max-w-[48rem] min-w-0 gap-6 px-2 py-3">
    <AgentMessage align="end" aria-label="教师消息">读取第 12 题的作答和得分，再按错误类型整理。</AgentMessage>
    <AgentMessage aria-label="Agent 回复">
      <div className="grid w-full min-w-0 gap-3">
        <ToolCallCard title="读取作答记录" icon={<FileText />} summary={target} variant={variant} toolCall={call}
          defaultOpen={preset === "running"}
          error={failed && <ToolCallCard.Error>读取超时，未取得作答数据。</ToolCallCard.Error>}
          onRetry={() => {
            setRetried(true);
            setRetrying(true);
            setStatus("running");
          }} />
        {chain && <ToolCallCard title="归纳错误类型" icon={<ListChecks />} summary="按评分点归类"
          variant={variant} state={categorized ? "output-available" : "running"}>
          <ToolCallCard.Input>{'{ "submissions": 28, "groupBy": "scorePoint" }'}</ToolCallCard.Input>
          <ToolCallCard.Output label={categorized ? "输出（完整）" : "输出（部分）"}>
            {categorized ? "分母直接相加：8 份；通分时漏乘：5 份。" : "分母直接相加：8 份。"}
          </ToolCallCard.Output>
        </ToolCallCard>}
        <p>{failed ? "此次读取超时，可以从原调用重试。"
          : complete ? categorized ? "已按评分点归纳两类错误，可用于安排讲评。" : "已读取 28 份作答。"
          : "我正在读取作答记录和评分点。"}</p>
        <div className="flex flex-wrap gap-2">
          <Button type="button" size="sm" variant="ghost" aria-pressed={variant === "card"}
            onClick={() => setVariant(variant === "subtle" ? "card" : "subtle")}>卡片显示</Button>
          {streamingInput && <Button type="button" size="sm" variant="outline" onClick={() => setStatus("running")}>接收剩余输入</Button>}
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
