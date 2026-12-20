"use client";

import { useContext, type ComponentProps, type ReactNode } from "react";
import { readable } from "./access.js";
import { TraceDetail } from "./trace-context.js";
import { cn } from "../../cn.js";
import type { AgentToolCall } from "../agent-contract.js";
import { ToolDetailBlock, ToolPresentation, type AiStateTone, type ToolProps } from "../presentation.js";
export type ToolCallState = AgentToolCall["status"] | "approval-required" | "error";

export interface ToolCallCardProps extends Omit<ToolProps, "state"> {
  /** Defaults to the structured tool call's status, when provided. */
  state?: ToolCallState;
  stateLabel?: ReactNode;
  tone?: AiStateTone;
  input?: ReactNode;
  output?: ReactNode;
  error?: ReactNode;
}

export type ToolCallCardSectionProps = ComponentProps<typeof ToolDetailBlock>;

const toolStates: Record<ToolCallState, { label: string; tone: AiStateTone }> = {
  "input-streaming": { label: "正在接收输入", tone: "info" },
  running: { label: "运行中", tone: "info" },
  "approval-required": { label: "待审批", tone: "warning" },
  "output-available": { label: "已完成", tone: "success" },
  failed: { label: "失败", tone: "error" },
  error: { label: "失败", tone: "error" },
  cancelled: { label: "已取消", tone: "neutral" },
  unknown: { label: "结果待核对", tone: "warning" },
};

function Input({ label = "输入", ...props }: ToolCallCardSectionProps) {
  return <ToolDetailBlock data-slot="ai-tool-call-input" label={label} {...props} />;
}

function Output({ label = "输出", ...props }: ToolCallCardSectionProps) {
  return <ToolDetailBlock data-slot="ai-tool-call-output" label={label} {...props} />;
}

function ErrorDetails({ label = "错误", children, ...props }: ToolCallCardSectionProps) {
  return <div data-slot="ai-tool-call-error" {...props}><span className="font-medium">{label}：</span>{children}</div>;
}

function ToolCallCardView({
  state, toolCall, stateLabel, tone, input, output, error, children, className, statusAppearance = "plain", ...props
}: ToolCallCardProps) {
  const nested = useContext(TraceDetail);
  if (!readable(props)) return <div data-slot="ai-tool-call-card">工具不可用</div>;
  const current = toolCall?.status ?? state;
  const status = current ? toolStates[current] : undefined;
  const details = [input, output, children].some(value => value != null && typeof value !== "boolean");
  return <div data-slot="ai-tool-call-card" data-state={current} className={cn("w-full min-w-0", className)}>
    <ToolPresentation {...props} toolCall={toolCall} currentState={current} error={error} statusAppearance={statusAppearance}
      statusOverride={status && { label: <span aria-live={nested ? undefined : "polite"}>{stateLabel ?? status.label}</span>, tone: tone ?? status.tone }}>
      {details ? <>{input}{output}{children}</> : null}
    </ToolPresentation>
  </div>;
}

export const ToolCallCard = Object.assign(ToolCallCardView, { Input, Output, Error: ErrorDetails });
