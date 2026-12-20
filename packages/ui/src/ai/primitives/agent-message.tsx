"use client";

import { Fragment, useState, type ReactNode } from "react";
import { MessageActions, type MessageActionsProps } from "../agent-actions.js";
import type {
  AgentMessage as AgentMessageModel, AgentMessageContentSlots, AgentMessagePart,
} from "../agent-contract.js";
import { ConversationFrame, type ConversationFrameProps } from "../message-frame.js";
import { PromptSuggestions, type PromptSuggestionsProps } from "./prompt-suggestions.js";
import { MessageEditor } from "./message-editor.js";

// The public message data contract and the renderer share a name in separate TS namespaces.
export type AgentMessage = AgentMessageModel;
export interface AgentMessageProps extends ConversationFrameProps {
  /** The only supported layout; existing explicit conversation consumers remain valid. */
  variant?: "conversation";
}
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

function AgentMessageView({ variant: _conversation, ...props }: AgentMessageProps) {
  return <ConversationFrame {...props} />;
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

/** latestMessageId is the actual tail, including user and streaming messages, not the last completed assistant. */
function MessageSuggestions({ messageId, latestMessageId, completed, onSelect, ...props }:
  PromptSuggestionsProps & { messageId: string; latestMessageId: string; completed: boolean }) {
  const [consumed, setConsumed] = useState<string>();
  if (!completed || latestMessageId !== messageId || consumed === messageId) return null;
  return <PromptSuggestions {...props} onSelect={item => { setConsumed(messageId); onSelect(item); }} />;
}

export const AgentMessage = Object.assign(AgentMessageView, {
  Parts: AgentParts,
  Editor: MessageEditor,
  Suggestions: MessageSuggestions,
  Actions: AgentActions,
});
