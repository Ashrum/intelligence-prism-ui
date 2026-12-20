import TaskSpecimen from "./ai-task-specimen";
import { Plan } from "@ole/ui/ai";

export default function PlanSpecimen({ state }: { state: string }) {
  if (state.startsWith("task-")) return <TaskSpecimen state={state.slice(5)} />;
  const done = state === "done";
  return <section data-stage-specimen="" className="mx-auto w-full max-w-sm min-w-0 px-2 py-6 text-foreground">
    <p className="mb-3 text-ui-hint text-muted-foreground">讲评计划 · 开始前列出全部四步，按完成数核对进度。</p>
    <Plan defaultOpen access="public" title="准备分数加法讲评" steps={[
      { id: "read", title: "核对题干和评分要点", status: "done" },
      { id: "group", title: "按错因模式整理示例", status: "done" },
      { id: "draw", title: "绘制纸带示意图", status: done ? "done" : "running" },
      { id: "write", title: "设计两道迁移练习", status: done ? "done" : "pending" },
    ]} />
  </section>;
}
