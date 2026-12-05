import type { ReactNode } from "react";

export type AgentPartRenderer<T = unknown> = (context: {
  part: T;
  isStreaming: boolean;
  onHighlightStage?: (anchorId: string | null) => void;
  onOpenStage?: (objectId: string) => void;
}) => ReactNode;

export type ToolCallState =
  | "input-streaming" | "running" | "approval-required" | "output-available" | "error";

export type ExecutionTraceState = "idle" | "running" | "completed" | "stopped" | "error";
