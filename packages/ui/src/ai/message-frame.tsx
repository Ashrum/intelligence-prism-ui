"use client";

import { isValidElement, useLayoutEffect, useRef, useState, type ComponentProps, type ReactNode } from "react";
import { cn } from "../cn.js";
import { MessageMetadata } from "./agent-actions.js";
import { messageSecondary } from "./message-chrome.js";
import { BranchSelector, resolveVersion, VersionBoundary, type BranchProps } from "./primitives/branch.js";

export type MessageUserBubbleTone = "magenta" | "blue" | "lime" | "neutral";

const userBubbleToneClasses: Record<MessageUserBubbleTone, string> = {
  magenta: "bg-[var(--agent-user-bubble-bg,var(--ole-accent-magenta-solid-bg))] text-[var(--agent-user-bubble-fg,var(--ole-accent-magenta-solid-fg))]",
  blue: "bg-[var(--agent-user-bubble-bg,var(--ole-action-ai-bg))] text-[var(--agent-user-bubble-fg,var(--ole-action-ai-fg))]",
  lime: "bg-[var(--agent-user-bubble-bg,var(--ole-accent-lime-badge-bg))] text-[var(--agent-user-bubble-fg,var(--ole-accent-lime-badge-fg))]",
  neutral: "bg-[var(--agent-user-bubble-bg,var(--ole-surface-layer-2))] text-[var(--agent-user-bubble-fg,var(--ole-text-primary))]",
};

// Message row and slots adapted from shadcn Base Message (MIT).
export interface MessageProps extends ComponentProps<"article"> {
  /** Opt-in atomic projection. No legacy content slot is reused while a version is selected. */
  branch?: BranchProps;
  align?: "start" | "end";
  author?: ReactNode;
  avatar?: ReactNode;
  variant?: "default" | "conversation";
  /** Customizable user bubble tone for conversation messages (defaults to OLE Smart Prism magenta). */
  userBubbleTone?: MessageUserBubbleTone;
  /** Conversation messages hide author and avatar by default. */
  showHeader?: boolean;
  status?: ReactNode;
  /** Materials belonging to this message, rendered before the text bubble. */
  attachments?: ReactNode;
  footer?: ReactNode;
  /** Appears after the existing footer content in the message's focus order. */
  messageActions?: ReactNode;
  /** Grouped with the actions in reading order. Can contain an independently guarded MessageMetadata. */
  metadata?: ReactNode;
}

export type MessageFrameProps = MessageProps;

function MessageFooter({ align, footer, actions, metadata }: {
  align: "start" | "end"; footer?: ReactNode; actions?: ReactNode; metadata?: ReactNode;
}) {
  const end = align === "end";
  const paired = !end && !!actions && !!metadata;
  const infoRef = useRef<HTMLDivElement>(null);
  // During SSR only trust literal text. A permission boundary may return null or an empty lookup anchor.
  const [inline, setInline] = useState(() => {
    const content = isValidElement<{ children?: ReactNode }>(metadata) && metadata.type === MessageMetadata
      ? metadata.props.children : metadata;
    return typeof content === "string" && !!content.trim();
  });
  useLayoutEffect(() => {
    const info = infoRef.current;
    const bar = info?.parentElement;
    if (!paired || !info || !bar) return;
    // The rule is out of flow. Showing it can never change the wrap decision.
    const measure = () => {
      const box = info.getBoundingClientRect();
      const bounds = bar.getBoundingClientRect();
      setInline(box.width > 0 && box.height > 0 && bounds.width > box.width &&
        (getComputedStyle(bar).direction === "rtl" ? box.right < bounds.right : box.left > bounds.left));
    };
    measure();
    const size = new ResizeObserver(measure);
    size.observe(info);
    size.observe(bar);
    return () => size.disconnect();
  }, [paired]);
  if (!footer && !actions && !metadata) return null;
  const info = metadata && <div ref={infoRef} data-slot="ai-message-metadata"
    className="relative flex w-max min-w-0 max-w-full items-center empty:hidden">
    {paired && inline && <span aria-hidden="true" data-slot="ai-message-divider"
      className="absolute -start-2 h-2.5 w-px bg-[var(--ole-border-subtle)]" />}
    {metadata}
  </div>;
  return <footer data-slot="ai-message-footer" data-align={align}
    className={cn("flex w-full min-w-0 flex-col gap-1", end ? "items-end" : "items-start")}>
    {footer}
    {(actions || metadata) && <div data-slot="ai-message-bar"
      className={cn("flex min-w-0 max-w-full flex-wrap items-center gap-y-1 text-xs tabular-nums", messageSecondary,
        end ? "justify-end gap-x-2" : "justify-start gap-x-4")}>
      {end && info}
      {actions}
      {!end && info}
    </div>}
  </footer>;
}

export function Message(props: MessageProps) {
  return <MessageFrame {...props} />;
}

/** Compact conversation surface shared by AgentMessage and the generic Message adapter. */
export interface ConversationFrameProps extends Omit<MessageProps, "author" | "avatar" | "variant" | "showHeader"> {
  /** Controlled editor replaces the bubble entirely; surrounding message metadata stays in place. */
  editor?: ReactNode;
}

function VersionedMessage({ branch, ...props }: MessageProps & { branch: BranchProps }) {
  const focus = useRef<string>(undefined);
  const snapshot = resolveVersion(branch);
  const version = snapshot?.version;
  const selector = snapshot && branch.versions.length > 1 &&
    <BranchSelector {...branch} compact controlsOnly snapshot={snapshot} />;
  return <VersionBoundary key={snapshot?.key} focus={focus} version={version}>
    <MessageFrame {...props}
      showHeader={version?.status != null} status={version?.status} attachments={version?.attachments}
      metadata={version?.metadata} footer={version?.footer}
      messageActions={selector || version?.actions ? <div className="flex min-w-0 flex-wrap items-center gap-1">
        {selector}{version?.actions}
      </div> : undefined}>
      {version ? version.content : "版本内容不可用"}
    </MessageFrame>
    {version?.suggestions}
  </VersionBoundary>;
}

export function ConversationFrame({
  align = "start", userBubbleTone = "magenta", status, attachments, footer, messageActions, metadata, editor,
  children, className, branch, ...props
}: ConversationFrameProps) {
  if (branch) return <VersionedMessage {...props} branch={branch} align={align} className={className} userBubbleTone={userBubbleTone} variant="conversation" />;
  return <article data-slot="ai-message" data-align={align} data-variant="conversation"
    data-user-bubble-tone={align === "end" && editor == null ? userBubbleTone : undefined} className={cn(
      "group/message flex w-full min-w-0 items-end gap-2.5 tabular-nums data-[align=end]:flex-row-reverse", className,
    )} {...props}>
    <div className="flex min-w-0 flex-1 flex-col gap-2 group-data-[align=end]/message:items-end group-data-[align=end]/message:gap-1">
      {status}
      {attachments}
      {editor ?? ((attachments == null || children != null && children !== false) && <div data-slot="ai-message-body" className={cn(
        "min-w-0 wrap-anywhere",
        align === "end" ? cn("group-data-[outline-target]/anchor:ring-2 group-data-[outline-target]/anchor:ring-ring transition-shadow motion-reduce:transition-none max-w-[82%] rounded-[14px] px-4 py-2.5 text-[14px] leading-[22px] whitespace-pre-wrap", userBubbleToneClasses[userBubbleTone])
          : "max-w-full text-[14px] leading-[22px] text-foreground",
      )}>{children}</div>)}
      <MessageFooter align={align} footer={footer} actions={messageActions} metadata={metadata} />
    </div>
  </article>;
}

// The independent low-level Message API retains its existing header slots; AgentMessage never enters this path.
export function MessageFrame({
  align = "start", author, avatar, status, attachments, footer, messageActions, metadata, children, className,
  variant = "default", userBubbleTone, showHeader = variant === "default", branch, ...props
}: MessageFrameProps) {
  if (branch) return <VersionedMessage {...props} branch={branch} align={align} className={className} userBubbleTone={userBubbleTone} variant={variant} />;
  if (variant === "conversation") return <ConversationFrame {...props} align={align} userBubbleTone={userBubbleTone}
    className={className} attachments={attachments} footer={footer} metadata={metadata} messageActions={messageActions}
    status={showHeader ? <header>{avatar}{author}{status}</header> : undefined}>{children}</ConversationFrame>;
  return <article data-slot="ai-message" data-align={align} className={cn(
    "group/message flex min-w-0 items-end gap-2.5 data-[align=end]:flex-row-reverse", className,
  )} {...props}>
    {showHeader && avatar && <div className="shrink-0" data-slot="ai-message-avatar">{avatar}</div>}
    <div className="flex min-w-0 flex-1 flex-col gap-1.5 group-data-[align=end]/message:items-end group-data-[align=end]/message:gap-1">
      {showHeader && (author || status != null && typeof status !== "boolean") &&
        <header className={cn("min-w-0 wrap-anywhere text-sm font-medium text-muted-foreground", status != null && "flex flex-wrap items-center gap-2")}>{author}{status}</header>}
      {attachments}
      {(attachments == null || children != null && children !== false) && <div data-slot="ai-message-body"
        className="min-w-0 max-w-full wrap-anywhere group-data-[align=start]/message:text-read-body group-data-[align=start]/message:text-foreground group-data-[align=end]/message:rounded-lg group-data-[align=end]/message:bg-muted group-data-[align=end]/message:px-3 group-data-[align=end]/message:py-2">{children}</div>}
      <MessageFooter align={align} footer={footer} actions={messageActions} metadata={metadata} />
    </div>
  </article>;
}
