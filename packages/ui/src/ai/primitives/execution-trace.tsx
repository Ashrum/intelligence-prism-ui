"use client";

import { Circle, CirclePause, CircleAlert } from "lucide-react";
import { StepRow } from "./step-row.js";
import { Children, cloneElement, Component, Fragment, isValidElement, useContext, useEffect, useRef, useState, type ComponentProps, type ReactNode } from "react";
import { Tabs, TabsList, TabsPanel, TabsTab } from "../../coss/tabs.js";
import { readable } from "./access.js";
import type { AiMotionMatrixState } from "./ai-motion-matrix-frame.js";
import { TraceDetail } from "./trace-context.js";
import { Trace } from "./trace.js";
import type { TraceProps } from "./trace-frame.js";
import { AiMotionMatrix } from "./ai-motion-matrix.js";

export type ExecutionTraceState = "idle" | "running" | "completed" | "stopped" | "error";

export interface ExecutionTraceProps extends Omit<TraceProps, "icon"> {
  state: ExecutionTraceState;
  /** scopeKey identifies one attempt. Increment revision for authoritative updates; use a new key for retries. */
  revision?: number;
  motionState?: AiMotionMatrixState;
  awaitingHuman?: boolean | "input" | "handoff" | "approval";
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

function Plan({ label: _label, children, ...props }: ExecutionTraceSectionProps) {
  // A legacy plan may wrap its steps in a list. Keep their states, but mark only the first active one.
  let current = false;
  function project(node: ReactNode): ReactNode {
    if (!isValidElement<PlanStepProps>(node)) return node;
    if (node.type === PlanStep && node.props.state === "active") {
      if (current) return cloneElement(node, { "aria-current": false });
      current = true;
    }
    if (node.type === Fragment || node.type === "ol" || node.type === "ul") {
      return cloneElement(node, {}, Children.map(node.props.children, project));
    }
    return node;
  }
  return <div data-slot="ai-execution-plan" {...props}>{Children.map(children, project)}</div>;
}

type PlanStepProps = ComponentProps<"li"> & { state: "completed" | "active" | "pending" };
const legacyStatus = { completed: "done", active: "running", pending: "pending" } as const;

function PlanStep({ state, ...props }: PlanStepProps) {
  return <StepRow {...props} data-slot="ai-trace-plan-step" data-state={state}
    rail status={legacyStatus[state]} current={state === "active" && props["aria-current"] !== false} />;
}

const phaseLabels = {
  thinking: "思考中", retrieving: "检索中", analyzing: "分析中", generating: "生成中",
  awaiting_human: "等待确认", completed: "已完成",
};

function terminal(state: ExecutionTraceState) {
  return state === "completed" || state === "stopped" || state === "error";
}

function phaseFor({ state, motionState, awaitingHuman }: ExecutionTraceProps) {
  if (terminal(state)) return state;
  if (awaitingHuman || motionState === "awaiting_human") return "awaiting_human";
  if (state === "idle") return state;
  return motionState && motionState !== "completed" ? motionState : "thinking";
}

function ExecutionTraceView(props: ExecutionTraceProps) {
  return <Attempt key={props.scopeKey} {...props} />;
}

// Keep exactly one current, authorized frame. A denial discards it immediately;
// only the lifecycle watermark can survive an interruption within the same attempt.
interface AttemptState {
  lifecycle?: ExecutionTraceState;
  revision?: number;
  frame?: ExecutionTraceProps;
}

// Derive state once per render. Discarded concurrent renders cannot advance a shared ref.
class Attempt extends Component<ExecutionTraceProps, AttemptState> {
  state: AttemptState = {};

  static getDerivedStateFromProps(input: ExecutionTraceProps, last: AttemptState): AttemptState | null {
    const { revision, scopeKey, state } = input;
    if (!readable(input) || (revision !== undefined && !Number.isFinite(revision))) return { frame: undefined };
    const stale = (last.revision !== undefined && (revision === undefined || revision < last.revision)) ||
      ((scopeKey !== undefined || last.revision !== undefined) && last.lifecycle && terminal(last.lifecycle) &&
        (!terminal(state) || (last.lifecycle !== state && revision === last.revision)));
    if (stale) return last.frame?.access === input.access ? null : { frame: undefined };
    return { lifecycle: state, revision, frame: input };
  }

  render() {
    const { frame } = this.state;
    if (!frame) return <div data-slot="ai-execution-trace">详情不可用</div>;
    // Payload revisions never lock the host's disclosure controls or live-region ownership.
    const { open, defaultOpen, onOpenChange, announcement, className, keepMounted } = this.props;
    return <CurrentFrame frame={{ ...frame, open: "open" in this.props ? open : frame.open,
      defaultOpen, onOpenChange, announcement: announcement ?? frame.announcement, className, keepMounted }} />;
  }
}

function CurrentFrame({ frame }: { frame: ExecutionTraceProps }) {
  const nested = useContext(TraceDetail);
  const { state, status, motionState, awaitingHuman, revision: _revision, summary, duration, children,
    announcement = "polite", open: controlledOpen, defaultOpen, onOpenChange, ...props } = frame;
  const phase = phaseFor(frame);
  const label = phase === "awaiting_human"
    ? awaitingHuman === "input" ? "等待补充" : awaitingHuman === "handoff" ? "等待交接" : phaseLabels.awaiting_human
    : state !== "running" ? stateLabels[state] : motionState ? phaseLabels[phase as AiMotionMatrixState] : status ?? stateLabels.running;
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

  const marker = phase === "stopped" ? <CirclePause className="text-warning-text" />
    : phase === "error" ? <CircleAlert className="text-error-foreground" />
    : phase === "idle" ? <Circle className="text-muted-foreground" />
    : <AiMotionMatrix state={phase as AiMotionMatrixState} size="sm" shape="rounded"
        motion={phase === "completed" ? "static" : "auto"} announcement="off" />;

  return <div ref={root} data-slot="ai-execution-trace" data-state={state} className="w-full min-w-0">
    <Trace detailAppearance="rail" {...props} streaming={state === "running" && phase !== "awaiting_human" && props.streaming} open={open} onOpenChange={(next) => {
      if (controlledOpen === undefined) setLocalOpen(next);
      onOpenChange?.(next);
    }}
      icon={nested ? undefined : marker}
      status={<span className="inline-flex min-w-0 max-w-[65%] items-baseline gap-x-1 whitespace-nowrap text-xs font-normal text-muted-foreground tabular-nums">
        <span aria-live={!nested && announcement === "polite" ? "polite" : undefined}>{label}</span>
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
