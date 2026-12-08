"use client";

import { useRef, type ComponentProps, type ReactNode } from "react";
import { cn } from "../../cn.js";
import { Button } from "../../coss/button.js";
import type { AgentToolCall } from "../agent-contract.js";
import { ToolDetailBlock, ToolPresentation, type AiStateTone, type ToolProps } from "../presentation.js";
import { AiMotionMatrix } from "./ai-motion-matrix.js";
import type { AiMotionMatrixState } from "./ai-motion-matrix-frame.js";

export type ToolCallState = AgentToolCall["status"] | "approval-required" | "error";

export interface ToolCallCardProps extends Omit<ToolProps, "state"> {
  /** Defaults to the structured tool call's status, when provided. */
  state?: ToolCallState;
  stateLabel?: ReactNode;
  tone?: AiStateTone;
  input?: ReactNode;
  output?: ReactNode;
  error?: ReactNode;
  onRetry?: () => void;
  retryLabel?: ReactNode;
  announcement?: "off" | "polite";
  visibility?: "readable" | "unavailable";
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

function ErrorDetails({ label = "错误", ...props }: ToolCallCardSectionProps) {
  return <ToolDetailBlock data-slot="ai-tool-call-error" label={label} {...props} />;
}

const toolMatrixStates: Partial<Record<ToolCallState, AiMotionMatrixState>> = {
  "input-streaming": "retrieving",
  running: "retrieving",
  "approval-required": "awaiting_human",
  "output-available": "completed",
};

function ToolCallCardView({
  state, toolCall, stateLabel, tone, input, output, error, children, className, actions, onRetry, retryLabel = "重试",
  statusAppearance = "plain", announcement = "polite", icon, ...props
}: Omit<ToolCallCardProps, "visibility">) {
  const root = useRef<HTMLDivElement>(null);
  const currentState = state ?? toolCall?.status;
  const status = currentState ? toolStates[currentState] : undefined;
  const matrixState = currentState ? toolMatrixStates[currentState] : undefined;
  const matrixIcon = matrixState ? <AiMotionMatrix state={matrixState} size="sm" shape="rounded" /> : undefined;
  const resolvedIcon = icon ?? matrixIcon;
  const inlineMatrix = icon && matrixIcon ? matrixIcon : undefined;
  const live = announcement === "polite" ? "polite" : undefined;
  const canRetry = (currentState === "failed" || currentState === "error") && onRetry;
  const details = [input, output, error, children].some((part) => part != null && typeof part !== "boolean");

  return <div ref={root} tabIndex={-1} data-slot="ai-tool-call-card" data-state={currentState}
    className={cn("w-full min-w-0", className)}>
    <ToolPresentation detailAppearance="rail" {...props} icon={resolvedIcon} toolCall={toolCall} statusAppearance={statusAppearance}
      statusOverride={status && {
        label: inlineMatrix
          ? <span className="inline-flex items-center gap-1.5">{inlineMatrix}<span aria-live={live}>{stateLabel ?? status.label}</span></span>
          : <span aria-live={live}>{stateLabel ?? status.label}</span>,
        tone: tone ?? status.tone,
      }}
      actions={canRetry ? <>{actions}<Button type="button" size="xs" variant="ghost"
        className="active:border-transparent focus-visible:ring-0 focus-visible:outline-solid focus-visible:outline-2 focus-visible:outline-ring"
        onClick={() => {
          const trigger = root.current?.querySelector<HTMLButtonElement>('[data-slot="ai-trace-trigger"]');
          (trigger ?? root.current)?.focus({ preventScroll: true });
          onRetry();
        }}>{retryLabel}</Button></> : actions}>
      {details ? <div className="grid min-w-0 gap-2">{input}{output}{error}{children}</div> : null}
    </ToolPresentation>
  </div>;
}

function ToolCallCardRoot({ visibility = "readable", ...props }: ToolCallCardProps) {
  if (visibility === "unavailable") return <p data-slot="ai-tool-call-fallback" className="text-ui-hint text-muted-foreground">工具详情不可用</p>;
  return <ToolCallCardView {...props} />;
}

export const ToolCallCard = Object.assign(ToolCallCardRoot, { Input, Output, Error: ErrorDetails });
