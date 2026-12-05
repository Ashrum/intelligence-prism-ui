import type { ReactNode } from "react";

export type AgentPartRenderer<T = unknown> = (context: {
  part: T;
  isStreaming: boolean;
  onHighlightStage?: (anchorId: string | null) => void;
  onOpenStage?: (objectId: string) => void;
}) => ReactNode;
