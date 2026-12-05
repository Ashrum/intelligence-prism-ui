"use client";

import { Children, Fragment, cloneElement, isValidElement, type ComponentProps, type ReactNode } from "react";
import { cn } from "../../cn.js";
import { MessageActions, type MessageActionsProps } from "../agent-actions.js";
import type {
  AgentMessage as AgentMessageModel, AgentMessageContentSlots, AgentMessagePart,
} from "../agent-contract.js";
import type { AgentPartRenderer } from "../contracts.js";
import { MessageFrame, type MessageProps } from "../presentation.js";

export type AgentMessage = AgentMessageModel;
export interface AgentMessageProps extends MessageProps {
  variant?: "conversation" | "default";
  status?: ReactNode;
  showHeader?: boolean;
}
export type AgentMessageHeaderProps = ComponentProps<"div">;
export type AgentMessageBodyProps = ComponentProps<"div">;
export interface AgentMessageActionsProps extends MessageActionsProps {
  appearance?: "icons" | "label";
}

type ReadablePart = Extract<AgentMessagePart, { visibility: "readable" }>;

export interface AgentMessagePartsProps {
  parts: readonly AgentMessagePart[];
  renderPart: AgentPartRenderer<ReadablePart>;
  renderFallback?: AgentMessageContentSlots["renderFallback"];
  isStreaming?: boolean;
  onHighlightStage?: (anchorId: string | null) => void;
  onOpenStage?: (objectId: string) => void;
}

function normalizeActionSlot(slot: ReactNode): ReactNode {
  const actions = Children.toArray(slot).flatMap<ReactNode>((child) => {
    if (child === 0 || (typeof child === "string" && !child.trim())) return [];
    if (isValidElement<{ children?: ReactNode }>(child) && child.type === Fragment) {
      const children = normalizeActionSlot(child.props.children);
      return children === null ? [] : [cloneElement(child, undefined, children)];
    }
    if (isValidElement<MessageActionsProps>(child) &&
      (child.type === MessageActions || child.type === AgentActions)) {
      const domainActions = normalizeActionSlot(child.props.domainActions);
      return child.props.actions.length || domainActions !== null ? [cloneElement(child, { domainActions })] : [];
    }
    return [child];
  });
  return actions.length ? actions : null;
}

function AgentMessageView({
  variant = "conversation", messageActions, className, author, status, showHeader = variant === "default", ...props
}: AgentMessageProps) {
  return <MessageFrame
    {...props}
    conversation={variant === "conversation"}
    author={showHeader ? author : undefined}
    status={showHeader ? status : undefined}
    className={cn("tabular-nums", className)}
    messageActions={normalizeActionSlot(messageActions)}
  />;
}

function AgentHeader({ className, ...props }: AgentMessageHeaderProps) {
  return <div data-slot="ai-message-header" className={cn("flex min-w-0 flex-wrap items-baseline gap-x-2", className)} {...props} />;
}

function AgentBody({ className, ...props }: AgentMessageBodyProps) {
  return <div data-slot="ai-message-parts-body" className={cn("min-w-0 wrap-anywhere", className)} {...props} />;
}

function AgentParts({
  parts, renderPart, renderFallback, isStreaming = false, onHighlightStage, onOpenStage,
}: AgentMessagePartsProps) {
  return parts.map((part) => {
    const content = part.visibility === "readable"
      ? renderPart({ part, isStreaming, onHighlightStage, onOpenStage })
      : renderFallback
        ? renderFallback({ visibility: part.visibility, fallbackLabel: part.fallbackLabel })
        : part.fallbackLabel ?? "内容不可用";
    return <Fragment key={part.key}>{content}</Fragment>;
  });
}

function AgentActions({ domainActions, appearance = "icons", className, ...props }: AgentMessageActionsProps) {
  const domainContent = normalizeActionSlot(domainActions);
  if (!props.actions.length && domainContent === null) return null;
  return <MessageActions {...props} domainActions={domainContent} iconOnly={appearance === "icons"}
    className={cn(appearance === "icons" && "pointer-fine:opacity-0 group-hover/message:opacity-100 group-focus-within/message:opacity-100 transition-opacity duration-[var(--ole-motion-duration-fast)] motion-reduce:transition-none", className)} />;
}

export const AgentMessage = Object.assign(AgentMessageView, {
  Header: AgentHeader,
  Body: AgentBody,
  Parts: AgentParts,
  Actions: AgentActions,
});
