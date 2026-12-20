import { Task } from "@ole/ui/ai";

export default function TaskSpecimen({ state }: { state: string }) {
  const failed = state === "error";
  return <section data-stage-specimen="" className="mx-auto w-full max-w-sm min-w-0 px-2 py-6 text-foreground">
    <p className="mb-3 text-ui-hint text-muted-foreground">任务记录 · 随执行追加步骤，保留最新结果。</p>
    <Task defaultOpen access="public" title="整理课后练习" steps={[
      { id: "read", title: "读取练习草稿", status: "done" },
      { id: "check", title: "核对答案和解析", status: state === "running" ? "running" : "done" },
      ...state === "running" ? [] : [{ id: "export", title: "导出讲义", status: failed ? "error" as const : "done" as const,
        description: failed ? "第 2 题缺少配图，请补齐后再导出。" : undefined }],
    ]} />
  </section>;
}
