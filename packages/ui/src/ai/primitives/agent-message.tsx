"use client";

import { Fragment, type ReactNode } from "react";
import { MessageActions, type MessageActionsProps } from "../agent-actions.js";
import type {
  AgentMessage as AgentMessageModel, AgentMessageContentSlots, AgentMessagePart,
} from "../agent-contract.js";
import { MessageFrame, type MessageFrameProps } from "../presentation.js";

// The public message data contract and the renderer share a name in separate TS namespaces.
export type AgentMessage = AgentMessageModel;
export type AgentMessageProps = MessageFrameProps;
export type AgentMessageActionsProps = MessageActionsProps;
type ReadablePart = Extract<AgentMessagePart, { visibility: "readable" }>;

export type AgentPartRenderer<Part = ReadablePart> = (context: {
  part: Part;
  isStreaming: boolean;
  onHighlightStage?: (anchorId: string | null) => void;
  onOpenStage?: (objectId: string) => void;
}) => ReactNode;

export interface AgentMessagePartsProps {
  parts: readonly AgentMessagePart[];
  renderPart: AgentPartRenderer;
  renderFallback?: AgentMessageContentSlots["renderFallback"];
  isStreaming?: boolean;
  onHighlightStage?: (anchorId: string | null) => void;
  onOpenStage?: (objectId: string) => void;
}

function AgentMessageView({ variant = "conversation", ...props }: AgentMessageProps) {
  return <MessageFrame {...props} variant={variant} />;
}

function AgentParts({
  parts, renderPart, renderFallback, isStreaming = false, onHighlightStage, onOpenStage,
}: AgentMessagePartsProps) {
  return parts.map((part) => <Fragment key={part.key}>
    {part.visibility === "readable"
      ? renderPart({ part, isStreaming, onHighlightStage, onOpenStage })
      : renderFallback
        ? renderFallback({ visibility: part.visibility, fallbackLabel: part.fallbackLabel })
        : part.fallbackLabel ?? "内容不可用"}
  </Fragment>);
}

function AgentActions({ iconOnly = true, ...props }: AgentMessageActionsProps) {
  return <MessageActions {...props} iconOnly={iconOnly} />;
}

export const AgentMessage = Object.assign(AgentMessageView, {
  Parts: AgentParts,
  Actions: AgentActions,
});
