"use client";

import { Circle, CircleAlert, CircleCheck, CircleDot, ListChecks, Route } from "lucide-react";
import type { ReactNode } from "react";
import { cn } from "../../cn.js";
import { TraceSection } from "./trace-section.js";

export interface PlanStep {
  id: string;
  title: string;
  status: "pending" | "running" | "done" | "error";
  description?: ReactNode;
}

export interface PlanProps {
  title: string;
  steps: readonly PlanStep[];
  open?: boolean;
  defaultOpen?: boolean;
  onOpenChange?: (open: boolean) => void;
  className?: string;
}

export type TaskProps = PlanProps;

const statusInfo = {
  pending: { Icon: Circle, label: "待执行", tone: "text-muted-foreground" },
  running: { Icon: CircleDot, label: "进行中", tone: "text-primary" },
  done: { Icon: CircleCheck, label: "已完成", tone: "text-success-text" },
  error: { Icon: CircleAlert, label: "失败", tone: "text-destructive-foreground" },
};

function StepList({ kind, steps, className, ...props }: PlanProps & { kind: "plan" | "task" }) {
  const done = steps.filter(step => step.status === "done").length;
  const state = steps.some(step => step.status === "error") ? "error"
    : steps.some(step => step.status === "running") ? "running"
    : done && done === steps.length ? "done" : "pending";
  const { Icon, tone, label } = statusInfo[state];
  const task = kind === "task";
  return <div data-slot={task ? "ai-task" : "ai-plan"} data-status={state} className={cn("min-w-0 text-sm text-foreground", className)}>
    <TraceSection {...props} keepMounted={task}
      icon={task ? <Icon className={tone} /> : state === "done" ? <ListChecks /> : <Route />}
      summary={<span role="status" className={task || state === "error" ? tone : undefined}>
        {task || state === "error" ? label : `${done} / ${steps.length}`}
      </span>}>
      {steps.length ? <ol className="grid gap-2">
        {steps.map(step => {
          const { Icon, tone, label } = statusInfo[step.status];
          return <li key={step.id} data-status={step.status} aria-current={step.status === "running" ? "step" : undefined}
            className="flex min-w-0 items-start gap-2 leading-relaxed">
            <Icon aria-hidden="true" className={cn("mt-1 size-4 shrink-0", tone)} />
            <div className="min-w-0 flex-1 wrap-anywhere">
              <span className={step.status === "running" ? "font-medium text-foreground" : "text-muted-foreground"}>{step.title}</span>
              {step.description != null && <div className="text-ui-hint text-muted-foreground">{step.description}</div>}
            </div>
            <span className={cn("shrink-0 text-ui-hint", tone)}>{label}</span>
          </li>;
        })}
      </ol> : <p className="text-muted-foreground">暂无步骤</p>}
    </TraceSection>
  </div>;
}

export function Plan(props: PlanProps) {
  return <StepList {...props} kind="plan" />;
}

export function Task(props: TaskProps) {
  return <StepList {...props} kind="task" />;
}
