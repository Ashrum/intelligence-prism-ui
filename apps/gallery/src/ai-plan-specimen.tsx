import { Plan } from "@ole/ui/ai";

export default function PlanSpecimen({ state }: { state: string }) {
  const done = state === "done";
  return <section data-stage-specimen="" className="mx-auto w-full max-w-sm min-w-0 px-2 py-6 text-foreground">
    <Plan title="准备分数加法讲评" steps={[
      { id: "read", title: "核对题干和评分要点", status: "done" },
      { id: "group", title: "按错因模式整理示例", status: "done" },
      { id: "draw", title: "绘制纸带示意图", status: done ? "done" : "running" },
      { id: "write", title: "设计两道迁移练习", status: done ? "done" : "pending" },
    ]} />
  </section>;
}
