"use client";

import { Children, isValidElement, useEffect, useRef, useState, type ComponentProps, type ReactNode } from "react";
import { cn } from "../../cn.js";
import { Tabs, TabsList, TabsPanel, TabsTab } from "../../coss/tabs.js";
import type { AgentRunProjection } from "../agent-contract.js";
import type { ExecutionTraceState } from "../contracts.js";
import { Trace, type TraceProps } from "../presentation.js";
import { AiTaskStateChip } from "../task-state-chip.js";

export interface ExecutionTraceStripProps {
  title: ReactNode;
  primary?: AgentRunProjection["primary"];
  indicator?: "quiet" | "task-chip";
  status?: ReactNode;
  summary?: ReactNode;
  history?: boolean;
  className?: string;
}

export type ExecutionTraceSectionProps = ComponentProps<"div"> & { label?: ReactNode };

export interface ExecutionTraceProps extends ExecutionTraceStripProps {
  state: ExecutionTraceState;
  variant?: TraceProps["variant"];
  showState?: boolean;
  children?: ReactNode;
  open?: boolean;
  defaultOpen?: boolean;
  onOpenChange?: (open: boolean) => void;
}

const stateLabels: Record<ExecutionTraceState, string> = {
  idle: "待执行",
  running: "运行中",
  completed: "已完成",
  stopped: "已停止",
  error: "执行失败",
};

function Strip({ title, primary, status, summary, history, indicator = "quiet", className }: ExecutionTraceStripProps) {
  const task = primary?.props;
  const inProgress = task && task.state !== "completed" && task.state !== "awaiting_human";
  const inlineStatus = status ?? (indicator === "quiet" && task && task.state !== "completed" && task.label !== title ? task.label : undefined);

  return <span data-slot="ai-execution-trace-strip"
    className={cn("flex min-w-0 flex-wrap items-center gap-x-2 gap-y-1", className)}>
    {primary && indicator === "task-chip" && <AiTaskStateChip key={primary.key} {...primary.props}
      motion={history ? "static" : primary.props.motion} announcement="off" />}
    {indicator === "quiet" && task && <span aria-hidden="true" data-active={inProgress || undefined}
      className="size-1.5 shrink-0 rounded-full bg-transparent transition-colors duration-150 ease-[cubic-bezier(0.2,0,0,1)] data-[active]:bg-muted-foreground motion-reduce:transition-none" />}
    <span className="min-w-0 wrap-anywhere">{title}</span>
    {inlineStatus != null && <span className="text-ui-hint text-muted-foreground">{inlineStatus}</span>}
    {summary != null && <span data-slot="ai-execution-trace-summary"
      className="min-w-0 flex-1 truncate text-ui-hint text-muted-foreground">{summary}</span>}
  </span>;
}

function TraceReasoning({ label: _label, ...props }: ExecutionTraceSectionProps) {
  return <div data-slot="ai-execution-reasoning" {...props} />;
}

function TracePlan({ label: _label, ...props }: ExecutionTraceSectionProps) {
  return <div data-slot="ai-execution-plan" {...props} />;
}

function ExecutionTraceView({
  state, title, primary, status, history, summary, children, variant = "subtle", showState = true, indicator = "quiet",
  open: controlledOpen, defaultOpen, onOpenChange, className,
}: ExecutionTraceProps) {
  const [localOpen, setLocalOpen] = useState(defaultOpen ?? false);
  const open = controlledOpen ?? localOpen;
  const previousState = useRef(state);

  function changeOpen(next: boolean) {
    if (controlledOpen === undefined) setLocalOpen(next);
    onOpenChange?.(next);
  }

  useEffect(() => {
    const completed = previousState.current !== "completed" && state === "completed";
    previousState.current = state;
    if (completed && open) {
      if (controlledOpen === undefined) setLocalOpen(false);
      onOpenChange?.(false);
    }
  }, [state, open, controlledOpen, onOpenChange]);

  const sections = Children.toArray(children);
  const reasoning = sections.find((child) => isValidElement<ExecutionTraceSectionProps>(child) && child.type === TraceReasoning);
  const plan = sections.find((child) => isValidElement<ExecutionTraceSectionProps>(child) && child.type === TracePlan);
  const panels = isValidElement<ExecutionTraceSectionProps>(reasoning) && isValidElement<ExecutionTraceSectionProps>(plan)
    ? <>
        <Tabs defaultValue="reasoning">
          <TabsList size="sm" aria-label="执行详情">
            <TabsTab value="reasoning">{reasoning.props.label ?? "推理"}</TabsTab>
            <TabsTab value="plan">{plan.props.label ?? "计划"}</TabsTab>
          </TabsList>
          <TabsPanel value="reasoning">{reasoning}</TabsPanel>
          <TabsPanel value="plan">{plan}</TabsPanel>
        </Tabs>
        {sections.filter((child) => child !== reasoning && child !== plan)}
      </>
    : sections;

  return <section data-slot="ai-execution-trace" data-state={state} className={cn("min-w-0", className)}>
    <Trace variant={variant} open={open} onOpenChange={changeOpen}
      title={<Strip title={title} primary={primary} history={history} indicator={indicator}
        status={status ?? (primary || !showState || state === "completed" ? undefined : stateLabels[state])}
        summary={state === "completed" ? summary : undefined} />}>
      {sections.length ? panels : null}
    </Trace>
  </section>;
}

export const ExecutionTrace = Object.assign(ExecutionTraceView, { Strip, Reasoning: TraceReasoning, Plan: TracePlan });
