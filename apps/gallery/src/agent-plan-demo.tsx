import { Trace } from "@ole/ui/ai";
import { Circle, CircleCheck, CircleDot, ListChecks, ListTodo, Route } from "lucide-react";
import { projectFindings, type ProjectPhase, type ProjectRun } from "./agent-project-flow";

export type AgentPlanStep = {
  id: string;
  title: string;
  detail?: string;
  status: "done" | "running" | "pending";
};

const statusIcons = { done: CircleCheck, running: CircleDot, pending: Circle };
const statusText = { done: "已完成", running: "进行中", pending: "待处理" };

function PlanSteps({ steps, label, showDetails }: {
  steps: readonly AgentPlanStep[];
  label: string;
  showDetails?: boolean;
}) {
  return <ol aria-label={label} className="grid min-w-0 gap-1 border-s border-border ps-2">
    {steps.map(({ id, title, detail, status }) => {
      const Icon = statusIcons[status];
      return <li key={id} data-plan-step-id={id} data-plan-step-status={status}
        className={`grid min-w-0 grid-cols-[auto_minmax(0,1fr)] items-start gap-2 py-1 ${status === "pending" ? "text-muted-foreground" : "text-foreground"}`}>
        <Icon aria-hidden="true" className="mt-0.5 size-3.5 shrink-0" />
        <div className="min-w-0">
          <span className="sr-only">{statusText[status]}：</span>
          <span>{title}</span>
          {showDetails && detail && <p className="text-ui-meta text-muted-foreground">{detail}</p>}
        </div>
      </li>;
    })}
  </ol>;
}

// Adapt the two MIT-licensed shadcn Base examples at 28ec0d7, using OLE's
// public Trace disclosure for the counted plan and independent queue groups.
export function AgentPlanDemo({ steps }: { steps?: readonly AgentPlanStep[] }) {
  if (!steps) return <p className="text-ui-meta text-muted-foreground">这个运行快照的计划进度待确认。</p>;

  const pending = steps.filter(({ status }) => status !== "done");
  const completed = steps.filter(({ status }) => status === "done");

  return <section aria-label="执行计划和任务队列" className="grid min-w-0 gap-2">
    <Trace title="执行计划" icon={<Route />} defaultOpen
      status={<span className="text-ui-meta tabular-nums text-muted-foreground">已完成 {completed.length}/{steps.length}</span>}>
      <PlanSteps label="计划步骤" steps={steps} />
    </Trace>
    <div role="group" aria-label="任务队列" className="grid min-w-0 gap-1">
      {pending.length > 0 && <Trace title={`待办 ${pending.length} 项`} icon={<ListTodo />}>
        <PlanSteps label="待办任务" steps={pending} showDetails />
      </Trace>}
      {completed.length > 0 && <Trace title={`已完成 ${completed.length} 项`} icon={<ListChecks />}>
        <PlanSteps label="已完成任务" steps={completed} showDetails />
      </Trace>}
    </div>
  </section>;
}

type ProjectPlanPhase = ProjectPhase | "running" | "history";
type ActivePhase = NonNullable<ProjectRun["resumePhase"]>;

const projectSteps = [
  { id: "scope", title: "提取首期项目范围", detail: "读取第 3 页的交付要求。" },
  { id: "risk", title: "核对附件恢复风险", detail: "检查第 4 页的弱网与重试约束。" },
  { id: "decision", title: "整理发送键待确认项", detail: "标记默认发送快捷键，请负责人确认。" },
];

const progress: Record<Exclude<ProjectPlanPhase, "running" | "stopped">, { done: number; active?: boolean }> = {
  thinking: { done: 0 },
  retrieving: { done: 0, active: true },
  analyzing: { done: 1, active: true },
  generating: { done: 2, active: true },
  awaiting_human: { done: 2 },
  completed: { done: projectSteps.length },
  history: { done: projectSteps.length },
};

export function projectPlanSteps(phase: ProjectPlanPhase, resumePhase?: ActivePhase): AgentPlanStep[] | undefined {
  const checkpoint = phase === "stopped" ? resumePhase : phase;
  if (!checkpoint || checkpoint === "running") return undefined;

  const { done, active } = progress[checkpoint];
  return projectSteps.map((step, index) => ({
    ...step,
    detail: index < done ? projectFindings.find(({ id }) => id === step.id)?.text : step.detail,
    status: index < done ? "done" : index === done && active && phase !== "stopped" ? "running" : "pending",
  }));
}
