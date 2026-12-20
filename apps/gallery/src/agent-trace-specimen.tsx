import { Button } from "@ole/ui";
import { AgentMessage, ExecutionTrace, ToolCallCard, type ExecutionTraceState } from "@ole/ui/ai";
import { useEffect, useState } from "react";

// Synthetic task checkpoints; no student records are used.
const review = [
  ["核对题意", "第 12 题要求计算三分之一与四分之一的和，并说明通分的依据。"],
  ["对齐评分点", "把“找到公分母”“等值改写”“相加并检查”拆成三处可观察的证据。"],
  ["核查作答样本", "先看草稿中的改写过程；只有最终答案的作答单列，不推断学生的想法。"],
  ["辨认直接相加", "把写成七分之二的样例放在一起，标出分母直接相加的位置。"],
  ["辨认等值改写", "另一份作答找到了公分母 12，却只改分母；保留这一步作为讲评反例。"],
  ["准备同量单位图", "把同样长的两条纸带都均分成 12 格，分别圈出 4 格与 3 格。"],
  ["设计第一道追问", "先问“每一小格表示多少”，再请学生用纸带解释为什么能把格数相加。"],
  ["设计迁移练习", "把第二个加数换成六分之一，让学生自己选择公分母，并说明两种选择是否等价。"],
  ["复核答案依据", "用估算排除过小或超过 1 的结果，把七分之二和十二分之七放回图中比较。"],
  ["整理讲评顺序", "先展示匿名反例，再做图示和迁移题；未写过程的样本留给教师当面追问。"],
] as const;

const compact = [review[0], review[3], review[6]];
const planSteps = ["核对第 12 题的题意与评分点", "按作答证据归类错因", "设计图示追问和一道迁移题"];

function TraceTurn({ preset }: { preset: string }) {
  const [attempt, setAttempt] = useState(1);
  const scopeKey = `review:${attempt}`;
  const contained = preset === "contained";
  const plan = preset === "plan";
  const rows = contained ? review : compact;
  const [state, setState] = useState<ExecutionTraceState>(
    preset === "completed" ? "completed" : preset === "interrupted" ? "stopped" : "running",
  );
  const [count, setCount] = useState(state === "completed" ? rows.length : state === "stopped" || plan ? 2 : contained ? 7 : 1);
  const [open, setOpen] = useState(state !== "completed");
  const completed = state === "completed";
  const running = state === "running";

  // Replay actual appends in the silent preset; manual actions restart this interval.
  useEffect(() => {
    if (!contained || !running) return;
    const timer = window.setTimeout(() => {
      if (count === rows.length) setState("completed");
      else setCount(n => Math.min(n + 1, rows.length));
    }, 5000);
    return () => window.clearTimeout(timer);
  }, [contained, running, count, rows.length]);


  return <section data-stage-specimen="" data-trace-preset={preset} aria-label="第 12 题讲评轨迹标本"
    className="mx-auto grid w-full max-w-[48rem] min-w-0 gap-6 px-2 py-3">
    <AgentMessage align="end" userBubbleTone="neutral" aria-label="教师消息">看一下七年级二班第 12 题。帮我找出常见错因，准备两道讲评追问。</AgentMessage>
    <AgentMessage aria-label="Agent 回复">
      <div className="grid w-full min-w-0 gap-3">
        <ExecutionTrace title={contained ? "逐项核对第 12 题与作答依据，准备讲评追问" : "梳理第 12 题错因"} state={state}
          className={state === "stopped" ? "[&>[data-slot=ai-trace-header]>span:first-child]:ms-2" : undefined}
          access="sensitive" scopeKey={scopeKey} projectionKey={scopeKey} revision={count * 2 + (running ? 0 : 1)}
          motionState={count === 1 ? "retrieving" : count === 2 ? "analyzing" : "generating"}
          announcement={contained ? "off" : "polite"} containDetails={contained} streaming={contained && running} open={open} onOpenChange={setOpen}
          variant="subtle" summary={state === "stopped" ? `停在第 ${count} 步` : `${count} 步`} duration={completed ? "8 秒" : undefined}>
          <ExecutionTrace.Reasoning label="执行摘要">
            <ol aria-label="分析步骤" className="grid gap-2.5 text-[13px] leading-5">
              {rows.slice(0, count).map(([title, detail], index) => {
                const active = running && index === count - 1;
                return <li key={title} aria-current={active ? "step" : undefined} className={active ? "text-foreground" : "text-muted-foreground"}>
                  <span className="font-medium">{title}</span>
                  <p>{detail}</p>
                </li>;
              })}
            </ol>
            {plan && <ToolCallCard title="核对评分点" state="output-available" access="sensitive"
              scopeKey={scopeKey} projectionKey={scopeKey} outputFields={[{ label: "评分点", value: "3 项" }]} />}
          </ExecutionTrace.Reasoning>
          {plan && <ExecutionTrace.Plan>
            <ol aria-label="讲评准备计划" className="text-[13px]">{planSteps.map((step, i) =>
              <ExecutionTrace.PlanStep key={step} state={completed || i < count - 1 ? "completed" : i === count - 1 && running ? "active" : "pending"}>{step}</ExecutionTrace.PlanStep>)}</ol>
          </ExecutionTrace.Plan>}
        </ExecutionTrace>
        <p>{completed ? "先让学生用纸带解释为什么要通分，再用一道新题检查迁移。只有答案、没有步骤的作答，留待讲评时追问。"
          : running ? "我会把作答证据与评分点对照，再整理讲评追问。"
          : "分析已中断。已记录的步骤仍可展开回看。"}</p>
      </div>
    </AgentMessage>
    <footer aria-label="标本调试" className="flex flex-wrap items-center gap-1 border-t border-border pt-2 text-xs text-muted-foreground">
      <span className="me-2">标本调试</span>
      {running ? <>
        {count < rows.length && <Button size="xs" variant="ghost" onClick={() => setCount(n => Math.min(n + 1, rows.length))}>推进一步</Button>}
        <Button size="xs" variant="ghost" onClick={() => { setCount(rows.length); setState("completed"); }}>完成分析</Button>
        <Button size="xs" variant="ghost" onClick={() => setState("stopped")}>停止分析</Button>
      </> : <>
        {!open && <Button size="xs" variant="ghost" onClick={() => setOpen(true)}>重新展开</Button>}
        <Button size="xs" variant="ghost" onClick={() => { setAttempt(n => n + 1); setCount(1); setState("running"); setOpen(true); }}>重新运行</Button>
      </>}
    </footer>
  </section>;
}

export default function AgentTraceSpecimen({ state }: { state: string }) {
  return <TraceTurn key={state} preset={state} />;
}
