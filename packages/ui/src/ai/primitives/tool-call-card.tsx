"use client";

import type { ComponentProps, ReactNode } from "react";
import { cn } from "../../cn.js";
import type { ToolCallState } from "../contracts.js";
import { ToolPresentation, type AiStateTone, type ToolProps } from "../presentation.js";

export interface ToolCallCardProps extends Omit<ToolProps, "state"> {
  state: ToolCallState;
  stateLabel?: ReactNode;
  tone?: AiStateTone;
  input?: ReactNode;
  output?: ReactNode;
  error?: ReactNode;
}

export type ToolCallCardSectionProps = ComponentProps<"div"> & { label?: ReactNode };
export type ToolCallCardHeaderProps = ComponentProps<"span">;

const toolStates: Record<ToolCallState, { label: string; tone: AiStateTone }> = {
  "input-streaming": { label: "正在接收输入", tone: "info" },
  running: { label: "运行中", tone: "info" },
  "approval-required": { label: "等待审批", tone: "warning" },
  "output-available": { label: "结果可用", tone: "success" },
  error: { label: "执行失败", tone: "error" },
};

function Header({ className, ...props }: ToolCallCardHeaderProps) {
  return <span data-slot="ai-tool-call-header" className={cn("min-w-0 wrap-anywhere", className)} {...props} />;
}

function section(name: string, defaultLabel: string, { label = defaultLabel, children, className, ...props }: ToolCallCardSectionProps) {
  if (children == null || typeof children === "boolean") return null;
  return <div data-slot={name} className={cn("grid min-w-0 gap-1 wrap-anywhere", className)} {...props}>
    {label != null && <span className="text-ui-hint font-medium text-foreground">{label}</span>}
    <div className="min-w-0 whitespace-pre-wrap">{children}</div>
  </div>;
}

function Input(props: ToolCallCardSectionProps) {
  return section("ai-tool-call-input", "输入", props);
}

function Output(props: ToolCallCardSectionProps) {
  return section("ai-tool-call-output", "输出", props);
}

function ErrorDetails(props: ToolCallCardSectionProps) {
  return section("ai-tool-call-error", "错误", props);
}

function ToolCallCardView({
  state, stateLabel, tone, title, input, output, error, children, className, variant = "subtle", ...props
}: ToolCallCardProps) {
  const status = toolStates[state];
  const details = [input, output, error, children].filter((part) => part != null && typeof part !== "boolean");
  return <div data-slot="ai-tool-call-card" data-state={state} className={cn("min-w-0", className)}>
    <ToolPresentation {...props} variant={variant} title={<Header>{title}</Header>}
      statusAppearance={variant === "subtle" ? "plain" : "badge"}
      statusOverride={{ label: stateLabel ?? status.label, tone: tone ?? status.tone }}>
      {details.length ? <div className="grid min-w-0 gap-2">{input}{output}{error}{children}</div> : null}
    </ToolPresentation>
  </div>;
}

export const ToolCallCard = Object.assign(ToolCallCardView, { Header, Input, Output, Error: ErrorDetails });
