"use client";

import { Component, Fragment, type ReactNode } from "react";
import { MessageActions, type MessageActionsProps } from "../agent-actions.js";
import type {
  AgentMessage as AgentMessageModel, AgentMessageContentSlots, AgentMessagePart,
} from "../agent-contract.js";
import { agentSlotRenderFallback, type AgentMarkdownSlotPart } from "../markdown-slots.js";
import type { AgentValidatedSlot } from "../base-slot-catalog.js";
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

export interface AgentMessageSlotProps {
  /** Include the source message, slot and authorized revision in this key. */
  resetKey: string;
  part: Extract<AgentMarkdownSlotPart, { type: "slot"; state: "ready" }>;
  renderSlot: (slot: AgentValidatedSlot) => ReactNode;
}

function SlotContent({ part, renderSlot }: Omit<AgentMessageSlotProps, "resetKey">) {
  return renderSlot(part.slot);
}

class SlotBoundary extends Component<Omit<AgentMessageSlotProps, "resetKey">, { failed: boolean }> {
  state = { failed: false };

  static getDerivedStateFromError() {
    return { failed: true };
  }

  render() {
    if (!this.state.failed) return <SlotContent {...this.props} />;
    const { fallback } = agentSlotRenderFallback(this.props.part);
    return <div data-slot="ai-message-slot-fallback"
      className="flex min-h-12 min-w-0 items-center rounded-lg bg-muted px-3 py-2 text-ui-body text-muted-foreground">
      {fallback.kind === "summary" && typeof fallback.text === "string" ? fallback.text : "内容不可用"}
    </div>;
  }
}

function Slot({ resetKey, ...props }: AgentMessageSlotProps) {
  return <SlotBoundary key={resetKey} {...props} />;
}

export const AgentMessage = Object.assign(AgentMessageView, {
  Slot,
  Parts: AgentParts,
  Actions: AgentActions,
});
