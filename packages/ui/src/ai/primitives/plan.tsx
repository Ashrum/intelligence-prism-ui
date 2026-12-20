"use client";

import { ListChecks, Route } from "lucide-react";
import { useContext, type ReactNode } from "react";
import { cn } from "../../cn.js";
import { readable, type ProjectionAccess } from "./access.js";
import { StepRow, stepStatus } from "./step-row.js";
import { TraceDetail } from "./trace-context.js";
import { TraceSection } from "./trace-section.js";

export interface PlanStep {
  id: string;
  title: string;
  status: "pending" | "running" | "done" | "error";
  description?: ReactNode;
}

export interface PlanProps extends ProjectionAccess {
  keepMounted?: boolean;
  title: string;
  steps: readonly PlanStep[];
  open?: boolean;
  defaultOpen?: boolean;
  onOpenChange?: (open: boolean) => void;
  className?: string;
}

export type TaskProps = PlanProps;

function StepList({ kind, steps: source, className, ...props }: PlanProps & { kind: "plan" | "task" }) {
  const nested = useContext(TraceDetail);
  if (!readable(props)) return <div>步骤不可用</div>;
  // An update for a known step replaces its projection without changing its position.
  const steps = [...new Map(source.map(step => [step.id, step])).values()];
  const running = steps.findIndex(step => step.status === "running");
  const done = steps.filter(step => step.status === "done").length;
  const state = steps.some(step => step.status === "error") ? "error"
    : running >= 0 ? "running" : done && done === steps.length ? "done" : "pending";
  const { Icon, tone, label } = stepStatus[state];
  const task = kind === "task";
  const summary = <span role={nested ? undefined : "status"} className={task || state === "error" ? tone : undefined}>
    {task ? label : (state === "error" ? label + " · " : "") + done + " / " + steps.length}
  </span>;
  const rows = steps.length ? <ol className="grid gap-2">
    {steps.map((step, index) => <StepRow key={step.id} status={step.status} current={index === running}>
      {step.title}
      {step.description != null && <div className="text-ui-hint text-muted-foreground">{step.description}</div>}
    </StepRow>)}
  </ol> : <p className="text-muted-foreground">暂无步骤</p>;
  return <div key={props.scopeKey} data-slot={task ? "ai-task" : "ai-plan"} data-status={state}
    className={cn("min-w-0 text-sm text-foreground", className)}>
    {nested ? <><div className="mb-2 flex flex-wrap gap-2">{props.title}{summary}</div>{rows}</>
      : <TraceSection {...props} keepMounted={props.keepMounted ?? task}
          icon={task ? <Icon className={tone} /> : state === "done" ? <ListChecks /> : <Route />}
          summary={summary}>{rows}</TraceSection>}
  </div>;
}

export function Plan(props: PlanProps) {
  return <StepList {...props} kind="plan" />;
}

export function Task(props: TaskProps) {
  return <StepList {...props} kind="task" />;
}
