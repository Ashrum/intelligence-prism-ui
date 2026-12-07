import { Button, Card, ToggleGroup, ToggleGroupItem, cn } from "@ole/ui";
import {
  AgentMessage, AiMotionMatrix, ApprovalGate, ExecutionTrace, ToolCallCard, motionMatrixSizes, motionMatrixStates,
  type AiMotionMatrixProps, type AiMotionMatrixSize, type AiMotionMatrixState, type ApprovalDecision,
} from "@ole/ui/ai";
import { Play, RotateCcw, Square } from "lucide-react";
import { useEffect, useState } from "react";

const states = {
  thinking: { title: "思考中", pattern: "核心呼吸 · 双星环绕" },
  retrieving: { title: "检索中", pattern: "斜向扫描 · 余辉消退" },
  analyzing: { title: "分析中", pattern: "涟漪向内汇聚" },
  generating: { title: "生成中", pattern: "多峰波形流动" },
  awaiting_human: { title: "待你确认", pattern: "空心环 · 轻柔双脉冲" },
  completed: { title: "已完成", pattern: "收束成勾 · 静止" },
} satisfies Record<AiMotionMatrixState, { title: string; pattern: string }>;

const shapes = { square: "方形", rounded: "圆角", circle: "圆形" };
const sizes = { sm: "16 px", md: "20 px", lg: "32 px", xl: "56 px" } satisfies Record<AiMotionMatrixSize, string>;
const motions = { auto: "动态", static: "静态降级" };

function MatrixToggle<Value extends string>({ label, options, value, onChange }: {
  label: string;
  options: Record<Value, string>;
  value: Value;
  onChange: (next: Value) => void;
}) {
  const values = Object.keys(options) as Value[];
  return <ToggleGroup aria-label={label} size="sm" variant="segmented" value={[value]} className="shrink-0"
    onValueChange={([next]) => {
      const selected = values.find((entry) => entry === next);
      if (selected) onChange(selected);
    }}>
    {values.map((item) => <ToggleGroupItem key={item} value={item} className="px-2.5 tabular-nums">{options[item]}</ToggleGroupItem>)}
  </ToggleGroup>;
}

function Overview() {
  const [shape, setShape] = useState<NonNullable<AiMotionMatrixProps["shape"]>>("rounded");
  const [size, setSize] = useState<AiMotionMatrixSize>("xl");
  const [motion, setMotion] = useState<NonNullable<AiMotionMatrixProps["motion"]>>("auto");
  const [selected, setSelected] = useState<AiMotionMatrixState>("thinking");

  return <section aria-label="六态总览" className="grid gap-4">
    <div className="flex flex-wrap items-center justify-between gap-3 border-b border-border pb-4">
      <div className="flex flex-wrap items-center gap-x-3 gap-y-2">
        <MatrixToggle label="点阵形状" options={shapes} value={shape} onChange={setShape} />
        <MatrixToggle label="点阵尺寸（像素）" options={sizes} value={size} onChange={setSize} />
        <MatrixToggle label="动效模式" options={motions} value={motion} onChange={setMotion} />
      </div>
      <div className="flex min-h-8 items-center gap-2 text-ui-hint text-muted-foreground">
        <AiMotionMatrix state={selected} size="lg" shape={shape} motion={motion}
          label={`过渡预览 · ${states[selected].title}`} announcement="polite" />
        <span aria-hidden="true">过渡预览 · {states[selected].title}</span>
      </div>
    </div>
    <div className="grid gap-x-4 gap-y-4 @min-[310px]:grid-cols-2 @min-[620px]:grid-cols-3">
      {motionMatrixStates.map((state) => {
        const active = state === selected;
        return <Card key={state} render={<button type="button" />} aria-pressed={active} onClick={() => setSelected(state)}
          className={cn(
            "min-w-0 cursor-pointer gap-0 overflow-hidden p-0 text-start shadow-none transition-[border-color,box-shadow] hover:border-input hover:shadow-xs focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ring",
            active && "border-[color:var(--ole-accent-blue-ui)] bg-card shadow-tooltip aria-pressed:hover:border-[color:var(--ole-accent-blue-ui)] aria-pressed:hover:shadow-tooltip",
          )}>
          <div className="grid h-24 place-items-center @min-[620px]:h-28">
            <AiMotionMatrix state={state} shape={shape} size={size} motion={motion} />
          </div>
          <div className="grid gap-0.5 border-t border-border/60 px-3.5 py-2.5">
            <span className="flex flex-wrap items-baseline gap-x-2 gap-y-0.5">
              <span className="text-ui-body leading-[22px] font-medium text-foreground">{states[state].title}</span>
              <code className="text-ui-meta font-normal wrap-anywhere text-muted-foreground">{state}</code>
            </span>
            <span className="text-ui-hint font-normal text-muted-foreground">{states[state].pattern}</span>
          </div>
        </Card>;
      })}
    </div>
  </section>;
}

function Transitions() {
  const [current, setCurrent] = useState<AiMotionMatrixState>("thinking");
  const [playing, setPlaying] = useState(false);
  useEffect(() => {
    if (!playing || current === "completed") return;
    const next = motionMatrixStates[motionMatrixStates.indexOf(current) + 1]!;
    const timer = window.setTimeout(() => {
      setCurrent(next);
      if (next === "completed") setPlaying(false);
    }, 1150);
    return () => window.clearTimeout(timer);
  }, [current, playing]);

  return <section aria-label="平滑过渡" className="grid gap-4">
    <Card className="grid min-h-56 place-items-center gap-5 px-4 py-7 shadow-none">
      <div className="flex items-end justify-center gap-6 sm:gap-10">
        {(["xl", "lg", "md"] as const).map((size) => <div key={size} className="grid justify-items-center gap-2">
          <span className="grid h-14 place-items-center"><AiMotionMatrix state={current} size={size} /></span>
          <span className="text-ui-meta text-muted-foreground tabular-nums">{motionMatrixSizes[size].pixels} px</span>
        </div>)}
      </div>
      <div role="status" aria-live="polite" className="grid gap-1 text-center">
        <p className="text-ui-body leading-[22px] font-medium">{states[current].title}</p>
        <p className="text-ui-hint text-muted-foreground">{states[current].pattern}</p>
      </div>
    </Card>
    <div className="flex flex-wrap items-center justify-between gap-x-4 gap-y-3">
      <ToggleGroup aria-label="任务状态" size="sm" variant="segmented" value={[current]} className="min-w-0 flex-wrap"
        onValueChange={([next]) => {
          const selected = motionMatrixStates.find((state) => state === next);
          if (selected) {
            setPlaying(false);
            setCurrent(selected);
          }
        }}>
        {motionMatrixStates.map((state) => <ToggleGroupItem key={state} value={state} className="px-2.5">{states[state].title}</ToggleGroupItem>)}
      </ToggleGroup>
      <Button variant="outline" size="sm" onClick={() => {
        if (!playing) setCurrent("thinking");
        setPlaying(!playing);
      }}>
        {playing ? <Square aria-hidden="true" /> : <Play aria-hidden="true" />}
        {playing ? "停止演练" : "自动演练全流程"}
      </Button>
    </div>
  </section>;
}

const draftLead = "先对照两条平行直线，辨认起始值。";
const draftTail = "再取相同的横向步长，用纵坐标的增量说明两条直线为何有相同的变化率。";
const approval = [{ id: "append", label: "确认追加", intent: "primary" }] satisfies ApprovalDecision[];

function Conversation() {
  const [state, setState] = useState<AiMotionMatrixState>("thinking");
  const [draftReady, setDraftReady] = useState(false);
  const step = motionMatrixStates.indexOf(state);
  const awaiting = state === "awaiting_human";
  const completed = state === "completed";

  useEffect(() => {
    if (awaiting || completed) return;
    const progress = state === "generating" ? window.setTimeout(() => setDraftReady(true), 620) : undefined;
    const timer = window.setTimeout(() => setState(motionMatrixStates[step + 1]!), state === "generating" ? 1550 : 1050);
    return () => {
      window.clearTimeout(progress);
      window.clearTimeout(timer);
    };
  }, [awaiting, completed, state, step]);

  return <section aria-label="对话嵌入" className="grid gap-4">
    <div className="flex justify-end border-b border-border pb-3">
      <Button type="button" variant="ghost" size="sm" onClick={() => {
        setDraftReady(false);
        setState("thinking");
      }}><RotateCcw aria-hidden="true" />重播对话</Button>
    </div>
    <AgentMessage align="end" aria-label="教师消息">根据八年级（2）班的随堂练习，帮我拟一段函数讲评，核对后补进讲评清单。</AgentMessage>
    <AgentMessage aria-label="Agent 回复">
      <div className="grid gap-3">
        <ExecutionTrace state={state === "thinking" ? "running" : "completed"} title="确定讲评目标">
          <ExecutionTrace.Reasoning>从已提交作答中区分截距和变化率两类误解。</ExecutionTrace.Reasoning>
        </ExecutionTrace>
        {step >= 1 && <ToolCallCard title="读取随堂练习记录" state={state === "retrieving" ? "running" : "output-available"}
          icon={<AiMotionMatrix state={state === "retrieving" ? "retrieving" : "completed"} size="sm" motion="static" />}
          stateLabel={state === "retrieving" ? "检索中" : "已读取"}>
          <ToolCallCard.Input>八年级（2）班 · 一次函数随堂练习</ToolCallCard.Input>
          {step >= 2 && <ToolCallCard.Output>8 份作答把纵轴截距当作变化率。</ToolCallCard.Output>}
        </ToolCallCard>}
        <div role="status" aria-live="polite" className="flex items-center gap-2 text-ui-hint text-muted-foreground">
          <AiMotionMatrix state={state} size="md" />
          <span>{states[state].title}{completed && " · 已加入讲评清单"}</span>
        </div>
        {step >= 3 && <div aria-busy={state === "generating"} className="grid gap-1">
          <p>{draftLead}</p>
          {draftReady && <p>{draftTail}</p>}
        </div>}
        {(awaiting || completed) && <ApprovalGate title="追加到一次函数讲评清单" state={awaiting ? "pending" : "approved"}
          announcement="off" decisions={approval} onDecision={() => setState("completed")}>
          本次追加 1 段讲评建议，保留原有条目。
        </ApprovalGate>}
      </div>
    </AgentMessage>
  </section>;
}

export default function AgentMotionSpecimen({ state }: { state: string }) {
  return <div data-stage-specimen="" className="@container mx-auto grid w-full max-w-[48rem] min-w-0 px-3 py-5">
    {state === "inline" ? <Conversation /> : state === "interactive" ? <Transitions /> : <Overview />}
  </div>;
}
