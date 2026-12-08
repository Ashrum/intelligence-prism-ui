"use client";

import { Children, isValidElement, useEffect, useRef, useState, type ComponentProps, type ReactNode } from "react";
import { Tabs, TabsList, TabsPanel, TabsTab } from "../../coss/tabs.js";
import { Trace, type TraceProps } from "../presentation.js";
import { AiMotionMatrix } from "./ai-motion-matrix.js";
import type { AiMotionMatrixState } from "./ai-motion-matrix-frame.js";

export type ExecutionTraceState = "idle" | "running" | "completed" | "stopped" | "error";

export interface ExecutionTraceProps extends Omit<TraceProps, "icon"> {
  state: ExecutionTraceState;
  duration?: ReactNode;
  presentation?: "rollup";
  announcement?: "off" | "polite";
  visibility?: "readable" | "unavailable";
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

function ExecutionTraceView({
  state, status, summary, duration, children, presentation, announcement = "polite",
  open: controlledOpen, defaultOpen, onOpenChange, ...props
}: Omit<ExecutionTraceProps, "visibility">) {
  const rollup = presentation === "rollup";
  const [localOpen, setLocalOpen] = useState(() => defaultOpen ?? (!rollup && state === "running"));
  const open = controlledOpen ?? localOpen;
  const previousState = useRef(state);
  const root = useRef<HTMLDivElement>(null);

  useEffect(() => {
    const collapse = shouldCollapseExecutionTrace(previousState.current, state, open);
    previousState.current = state;
    if (rollup || !collapse) return;

    const panel = root.current?.querySelector('[data-slot="collapsible-panel"]');
    if (panel?.contains(panel.ownerDocument.activeElement)) {
      root.current?.querySelector<HTMLButtonElement>('[data-slot="ai-trace-trigger"]')?.focus({ preventScroll: true });
    }
    if (controlledOpen === undefined) setLocalOpen(false);
    onOpenChange?.(false);
  }, [state, open, rollup, controlledOpen, onOpenChange]);

  const sections = Children.toArray(children);
  const reasoning = sections.find((node) => isValidElement<ExecutionTraceSectionProps>(node) && node.type === Reasoning);
  const plan = sections.find((node) => isValidElement<ExecutionTraceSectionProps>(node) && node.type === Plan);
  const tabbed = isValidElement<ExecutionTraceSectionProps>(reasoning) && isValidElement<ExecutionTraceSectionProps>(plan);

  const matrixState: AiMotionMatrixState = state === "completed" ? "completed"
    : state === "stopped" || state === "error" ? "awaiting_human" : "thinking";
  const matrixMotion = state === "running" || state === "completed" ? "auto" : "static";

  return <div ref={root} data-slot="ai-execution-trace" data-state={state} className="w-full min-w-0">
    <Trace detailAppearance="rail" containDetails={rollup} streaming={rollup && state === "running"} {...props} open={open} onOpenChange={(next) => {
      if (controlledOpen === undefined) setLocalOpen(next);
      onOpenChange?.(next);
    }}
      icon={<AiMotionMatrix state={matrixState} size="sm" shape="rounded" motion={matrixMotion} />}
      summary={summary}
      status={<span className={`flex items-baseline gap-x-2 text-ui-hint font-normal text-muted-foreground ${rollup ? "shrink-0 whitespace-nowrap" : "flex-wrap"}`}>
        <span aria-live={announcement === "polite" ? "polite" : undefined}>{status ?? stateLabels[state]}</span>
        {duration != null && <span className="tabular-nums">{duration}</span>}
      </span>}>
      {tabbed ? <>
        <Tabs defaultValue="reasoning">
          <TabsList variant="underline" size="sm" aria-label="执行详情">
            <TabsTab value="reasoning">{reasoning.props.label ?? "思考过程"}</TabsTab>
            <TabsTab value="plan">{plan.props.label ?? "执行计划"}</TabsTab>
          </TabsList>
          <TabsPanel value="reasoning" className="pt-2">{reasoning}</TabsPanel>
          <TabsPanel value="plan" className="pt-2">{plan}</TabsPanel>
        </Tabs>
        {sections.filter((node) => node !== reasoning && node !== plan)}
      </> : sections.length ? sections : null}
    </Trace>
  </div>;
}

function ExecutionTraceRoot({ visibility = "readable", ...props }: ExecutionTraceProps) {
  if (visibility === "unavailable") return <p data-slot="ai-execution-trace-fallback" className="text-ui-hint text-muted-foreground">运行说明不可用</p>;
  return <ExecutionTraceView {...props} />;
}

export const ExecutionTrace = Object.assign(ExecutionTraceRoot, { Reasoning, Plan });
