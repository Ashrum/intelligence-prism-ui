"use client";

import { Check, Circle, CirclePause, CircleAlert } from "lucide-react";
import { cn } from "../../cn.js";
import { Children, isValidElement, useEffect, useRef, useState, type ComponentProps, type ReactNode } from "react";
import { Tabs, TabsList, TabsPanel, TabsTab } from "../../coss/tabs.js";
import { Trace, type TraceProps } from "../presentation.js";
import { AiMotionMatrix } from "./ai-motion-matrix.js";

export type ExecutionTraceState = "idle" | "running" | "completed" | "stopped" | "error";

export interface ExecutionTraceProps extends Omit<TraceProps, "icon"> {
  state: ExecutionTraceState;
  duration?: ReactNode;
  announcement?: "off" | "polite";
}

export type ExecutionTraceSectionProps = ComponentProps<"div"> & { label?: ReactNode };

const stateLabels: Record<ExecutionTraceState, string> = {
  idle: "待执行", running: "思考中", completed: "已完成", stopped: "已中断", error: "执行失败",
};

export function shouldCollapseExecutionTrace(previous: ExecutionTraceState, current: ExecutionTraceState, open: boolean) {
  return previous === "running" && current === "completed" && open;
}

function Reasoning({ label: _label, ...props }: ExecutionTraceSectionProps) {
  return <div data-slot="ai-execution-reasoning" {...props} />;
}

function Plan({ label: _label, ...props }: ExecutionTraceSectionProps) {
  return <div data-slot="ai-execution-plan" {...props} />;
}

type PlanStepProps = ComponentProps<"li"> & { state: "completed" | "active" | "pending" };
const planStateLabels = { completed: "已完成", active: "进行中", pending: "待执行" };

function PlanStep({ state, children, className, ...props }: PlanStepProps) {
  return <li {...props} data-slot="ai-trace-plan-step" data-state={state} aria-current={state === "active" ? "step" : undefined}
    className={cn("relative grid min-w-0 grid-cols-[1rem_minmax(0,1fr)] items-start gap-2.5 pb-3 leading-5 last:pb-0",
      "before:absolute before:start-[calc(0.5rem-0.5px)] before:top-2.5 before:h-full before:w-px before:bg-border last:before:hidden",
      state === "active" ? "text-foreground" : "text-muted-foreground", className)}>
    <span aria-hidden="true" className="relative mt-0.5 grid size-4 place-items-center">
      {state === "completed" ? <span className="grid size-3.5 place-items-center rounded-full bg-[var(--ole-feedback-info-ui)] text-[color:var(--ole-text-inverse)] dark:text-foreground"><Check className="size-2.5" strokeWidth={3} /></span>
        : state === "active" ? <span className="grid size-3.5 place-items-center rounded-full border border-[color:var(--ole-accent-blue-ui)] bg-background">
          <span className="size-1.5 rounded-full bg-[var(--ole-accent-blue-ui)] motion-safe:animate-pulse" /></span>
        : <span className="size-2.5 rounded-full border border-[color:var(--ole-text-secondary)] bg-background" />}
    </span>
    <span className="min-w-0"><span className="sr-only">{planStateLabels[state]}：</span>{children}</span>
  </li>;
}

function ExecutionTraceView({
  state, status, summary, duration, children, announcement = "polite", open: controlledOpen, defaultOpen, onOpenChange, ...props
}: ExecutionTraceProps) {
  const [localOpen, setLocalOpen] = useState(() => defaultOpen ?? state === "running");
  const open = controlledOpen ?? localOpen;
  const previousState = useRef(state);
  const root = useRef<HTMLDivElement>(null);

  useEffect(() => {
    const collapse = shouldCollapseExecutionTrace(previousState.current, state, open);
    previousState.current = state;
    if (!collapse) return;

    const panel = root.current?.querySelector('[data-slot="collapsible-panel"]');
    if (panel?.contains(panel.ownerDocument.activeElement)) {
      root.current?.querySelector<HTMLButtonElement>('[data-slot="ai-trace-trigger"]')?.focus({ preventScroll: true });
    }
    if (controlledOpen === undefined) setLocalOpen(false);
    onOpenChange?.(false);
  }, [state, open, controlledOpen, onOpenChange]);

  const sections = Children.toArray(children);
  const reasoning = sections.find((node) => isValidElement<ExecutionTraceSectionProps>(node) && node.type === Reasoning);
  const plan = sections.find((node) => isValidElement<ExecutionTraceSectionProps>(node) && node.type === Plan);
  const tabbed = isValidElement<ExecutionTraceSectionProps>(reasoning) && isValidElement<ExecutionTraceSectionProps>(plan);

  const marker = state === "stopped" ? <CirclePause className="text-warning-text" />
    : state === "error" ? <CircleAlert className="text-error-foreground" />
    : state === "idle" ? <Circle className="text-muted-foreground" />
    : <AiMotionMatrix state={state === "completed" ? "completed" : "thinking"} size="sm" shape="rounded"
        motion={state === "running" ? "auto" : "static"} />;

  return <div ref={root} data-slot="ai-execution-trace" data-state={state} className="w-full min-w-0">
    <Trace detailAppearance="rail" {...props} open={open} onOpenChange={(next) => {
      if (controlledOpen === undefined) setLocalOpen(next);
      onOpenChange?.(next);
    }}
      icon={marker}
      status={<span className="inline-flex min-w-0 max-w-[65%] items-baseline gap-x-1 whitespace-nowrap text-xs font-normal text-muted-foreground tabular-nums">
        <span aria-live={announcement === "polite" ? "polite" : undefined}>{status ?? stateLabels[state]}</span>
        {[summary, duration].map((part, index) => part != null && <span key={index} className="inline-flex min-w-0 items-baseline gap-1">
          <span aria-hidden="true">·</span><span className="truncate">{part}</span></span>)}
      </span>}>
      {tabbed ? <>
        <Tabs defaultValue="reasoning">
          <TabsList variant="underline" size="sm" aria-label="执行详情"
            className="w-full justify-start data-[orientation=horizontal]:py-0 [&_[data-slot=tab-indicator]]:bg-[var(--ole-accent-blue-ui)]">
            <TabsTab className="grow-0 text-xs sm:text-xs" value="reasoning">{reasoning.props.label ?? "思考过程"}</TabsTab>
            <TabsTab className="grow-0 text-xs sm:text-xs" value="plan">{plan.props.label ?? "执行计划"}</TabsTab>
          </TabsList>
          <TabsPanel value="reasoning" className="pt-2">{reasoning}</TabsPanel>
          <TabsPanel value="plan" className="pt-2">{plan}</TabsPanel>
        </Tabs>
        {sections.filter((node) => node !== reasoning && node !== plan)}
      </> : sections.length ? sections : null}
    </Trace>
  </div>;
}

export const ExecutionTrace = Object.assign(ExecutionTraceView, { Reasoning, Plan, PlanStep });
