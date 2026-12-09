import { Button } from "@ole/ui";
import { AgentMessage, ExecutionTrace, type ExecutionTraceState } from "@ole/ui/ai";
import { useState } from "react";

const steps = [
  "定位七年级二班第 12 题与评分点。",
  "按同分母、异分母两类归纳错误。",
  "选取两道随堂追问，核对学生的解题过程。",
];

function TraceTurn({ preset }: { preset: string }) {
  const contained = preset === "contained";
  const plan = preset === "plan";
  const [state, setState] = useState<ExecutionTraceState>(
    preset === "completed" ? "completed" : preset === "interrupted" ? "stopped" : "running",
  );
  const [count, setCount] = useState(state === "completed" ? 3 : state === "stopped" ? 2 : 1);
  const [open, setOpen] = useState(state !== "completed");
  const completed = state === "completed";
  const running = state === "running";

  return <div data-stage-specimen="" className="mx-auto grid w-full max-w-[48rem] min-w-0 gap-6 px-2 py-3">
    <AgentMessage align="end" aria-label="教师消息">看一下七年级二班第 12 题。帮我找出常见错因，准备两道讲评追问。</AgentMessage>
    <AgentMessage aria-label="Agent 回复">
      <div className="grid w-full min-w-0 gap-3">
        <ExecutionTrace title={contained ? "逐项核对题组与作答依据，汇总教师可复核的讲评线索" : "梳理第 12 题错因"} state={state}
          announcement={contained ? "off" : "polite"} containDetails={contained} streaming={contained && running} open={open} onOpenChange={setOpen}
          variant={plan ? "card" : "subtle"} summary={completed ? "已整理 3 个步骤" : undefined}
          duration={completed ? "8 秒" : undefined}>
          <ExecutionTrace.Reasoning>
            <ol className="list-decimal space-y-1 pl-4">{contained
              ? Array.from({ length: 18 + count }, (_, index) => <li key={index}>第 {index + 1} 条：{steps[index % steps.length]}</li>)
              : steps.slice(0, count).map((step) => <li key={step}>{step}</li>)}</ol>
          </ExecutionTrace.Reasoning>
          {plan && <ExecutionTrace.Plan>
            <ol className="list-decimal space-y-1 pl-4">
              <li>对照评分点核查作答样本。</li>
              <li>归纳可用于讲评的错误类型。</li>
              <li>生成讲评追问，交教师核对。</li>
            </ol>
          </ExecutionTrace.Plan>}
        </ExecutionTrace>
        <p>{completed ? "最常见的错误是直接相加两个分母。讲评时可以先让学生解释为什么要通分，再用一题检查迁移。"
          : running ? "我会把错误类型与评分点对照，再整理讲评追问。"
          : "已停止分析。展开轨迹可以回看已记录的步骤。"}</p>
        <div className="flex flex-wrap gap-2">
          {running ? <>
            {count < steps.length && <Button type="button" size="sm" variant="ghost" onClick={() => setCount(count + 1)}>推进一步</Button>}
            <Button type="button" size="sm" variant="outline" onClick={() => {
              setCount(steps.length);
              setState("completed");
            }}>完成分析</Button>
            <Button type="button" size="sm" variant="ghost" onClick={() => setState("stopped")}>停止分析</Button>
          </> : <>
            {!open && <Button type="button" size="sm" variant="ghost" onClick={() => setOpen(true)}>重新展开</Button>}
            <Button type="button" size="sm" variant="ghost" onClick={() => {
              setCount(1);
              setState("running");
              setOpen(true);
            }}>重新运行</Button>
          </>}
        </div>
      </div>
    </AgentMessage>
  </div>;
}

export default function AgentTraceSpecimen({ state }: { state: string }) {
  return <TraceTurn key={state} preset={state} />;
}
