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

export type ConfidenceLevel = "fact" | "hypothesis" | "warning";

export type BlastRadiusItem = {
  id: string;
  target: string;
  effect: string;
  severity: "info" | "caution" | "critical";
};

export type ApprovalDecision = {
  id: string;
  label: string;
  intent: "primary" | "secondary" | "destructive";
  requiresReason?: boolean;
};

export type StageStateDelta = {
  objectId: string;
  objectType: string;
  summary: string;
  patch: Record<string, unknown>;
};
