"use client";

import { ChevronRight, Copy, FileCode, Wrench } from "lucide-react";
import { useId, useState, type ComponentProps, type ReactElement, type ReactNode, type Ref } from "react";
import { cn } from "../cn.js";
import { Badge, type BadgeProps } from "../coss/badge.js";
import { Button } from "../coss/button.js";
import { Collapsible, CollapsiblePanel, CollapsibleTrigger } from "../coss/collapsible.js";
import { Popover, PopoverPopup, PopoverTrigger } from "../coss/popover.js";
import { actionKey, AgentActionButton } from "./agent-actions.js";
import type { AgentActionView, AgentConfirmation, AgentConfirmationAction, AgentToolCall } from "./agent-contract.js";

export type AiStateTone = "neutral" | "ai" | "info" | "success" | "warning" | "error";

const toneVariants: Record<AiStateTone, BadgeProps["variant"]> = {
  neutral: "secondary", ai: "ai-suggested", info: "info", success: "success",
  warning: "warning", error: "error",
};

export interface AiStateChipProps extends Omit<BadgeProps, "variant"> {
  tone?: AiStateTone;
}

export function AiStateChip({ tone = "neutral", ...props }: AiStateChipProps) {
  return <Badge data-slot="ai-state-chip" variant={toneVariants[tone]} {...props} />;
}

// Message row and slots adapted from shadcn Base Message (MIT).
export interface MessageProps extends ComponentProps<"article"> {
  align?: "start" | "end";
  author?: ReactNode;
  avatar?: ReactNode;
  footer?: ReactNode;
  /** Appears after the existing footer content in the message's focus order. */
  messageActions?: ReactNode;
}

type MessageFrameProps = MessageProps & {
  conversation?: boolean;
  status?: ReactNode;
};

export function Message(props: MessageProps) {
  return <MessageFrame {...props} />;
}

export function MessageFrame({
  align = "start", author, avatar, footer, messageActions, children, className, conversation = false, status, ...props
}: MessageFrameProps) {
  const hasActions = messageActions != null && typeof messageActions !== "boolean";
  const hasStatus = status != null && typeof status !== "boolean";
  const isUser = align === "end";
  return (
    <article data-slot="ai-message" data-align={align} data-variant={conversation ? "conversation" : undefined} className={cn(
      "group/message relative flex min-w-0 items-end gap-2.5 data-[align=end]:flex-row-reverse",
      conversation && "w-full",
      className,
    )} {...props}>
      {avatar && <div className="shrink-0" data-slot="ai-message-avatar">{avatar}</div>}
      <div className={cn("flex min-w-0 flex-col",
        conversation
          ? cn("w-full gap-2 wrap-break-word", isUser && "items-end")
          : "flex-1 gap-1.5 group-data-[align=end]/message:items-end",
      )}>
        {(author || hasStatus) && <header className={cn("min-w-0 wrap-anywhere",
          conversation
            ? cn("flex flex-wrap items-center gap-x-2 gap-y-1 text-ui-hint",
                isUser ? "text-muted-foreground" : "font-semibold text-card-foreground")
            : "text-sm font-medium text-muted-foreground",
        )}>
          {author}
          {hasStatus && <div data-slot="ai-message-status" className="ms-auto min-w-0 max-w-full">{status}</div>}
        </header>}
        <div data-slot="ai-message-body" className={cn("min-w-0 max-w-full wrap-anywhere",
          conversation
            ? cn("text-ui-body whitespace-pre-wrap text-foreground",
                isUser && "w-fit max-w-[86%] rounded-(--ole-radius-lg) bg-muted px-4 py-2")
            : "group-data-[align=start]/message:text-read-body group-data-[align=start]/message:text-foreground group-data-[align=end]/message:rounded-lg group-data-[align=end]/message:bg-muted group-data-[align=end]/message:px-3 group-data-[align=end]/message:py-2",
        )}>
          {children}
        </div>
        {footer || hasActions
          ? <footer className={cn("flex max-w-full min-w-0 flex-wrap items-center gap-2",
              conversation && "text-ui-hint group-data-[align=end]/message:justify-end",
            )}>{footer}{messageActions}</footer>
          : footer}
      </div>
    </article>
  );
}

export interface TraceProps {
  title: ReactNode;
  children?: ReactNode;
  icon?: ReactNode;
  status?: ReactNode;
  actions?: ReactNode;
  variant?: "subtle" | "card";
  open?: boolean;
  defaultOpen?: boolean;
  onOpenChange?: (open: boolean) => void;
  className?: string;
}

// Retain the single focusable disclosure row from the shadcn Base Trace recipe.
export function Trace({ title, icon, status, actions, children, variant = "subtle", open, defaultOpen, onOpenChange, className }: TraceProps) {
  const compact = variant === "subtle";
  const summary = <>
    {icon && <span aria-hidden="true" className="flex shrink-0 items-center justify-center [&_svg]:size-4">{icon}</span>}
    <span className="min-w-0 truncate">{title}</span>
    {status}
  </>;
  return (
    <Collapsible data-slot="ai-trace" className={cn("flex w-full min-w-0 flex-col", !compact && "rounded-lg border border-border bg-card", className)}
      open={open} defaultOpen={defaultOpen} onOpenChange={onOpenChange}>
      <div className={cn("flex min-w-0 items-center gap-1.5", variant === "card" && "p-1.5")}>
        {children == null
          ? <div className={cn("flex max-w-full min-w-0 items-center gap-2 text-ui-hint text-muted-foreground",
              compact ? "w-fit" : "flex-1 px-2 py-1")}>{summary}</div>
          : <CollapsibleTrigger render={<Button variant="ghost" size="sm" />} data-slot="ai-trace-trigger"
              className={cn("group/trace h-auto max-w-full min-w-0 justify-start gap-2 text-start whitespace-normal",
                compact ? "w-fit px-1 text-ui-hint font-normal text-muted-foreground hover:text-foreground" : "min-h-8 flex-1 px-2 py-1")}>
              {summary}
              <ChevronRight aria-hidden="true" className="shrink-0 text-muted-foreground transition-transform group-aria-expanded/trace:rotate-90 motion-reduce:transition-none" />
            </CollapsibleTrigger>}
        {actions && <div className="flex shrink-0 items-center gap-1">{actions}</div>}
      </div>
      {children != null && <CollapsiblePanel className="motion-reduce:transition-none">
        <div className={cn(
          "min-w-0 wrap-anywhere",
          compact ? "ps-2 py-1 text-ui-hint text-muted-foreground" : "border-t border-border px-3 py-2.5 text-sm",
        )}>{children}</div>
      </CollapsiblePanel>}
    </Collapsible>
  );
}

export interface ReasoningProps extends Pick<
  TraceProps, "title" | "children" | "icon" | "variant" | "open" | "defaultOpen" | "onOpenChange" | "className"
> {
  phase: "streaming" | "complete" | "interrupted";
  statusLabel?: ReactNode;
}

const reasoningStatus: Record<ReasoningProps["phase"], { label: string; tone: AiStateTone }> = {
  streaming: { label: "推理中", tone: "info" },
  complete: { label: "推理已完成", tone: "neutral" },
  interrupted: { label: "推理已中断", tone: "warning" },
};

/** Uses the initial phase for the default disclosure state. Later phases leave that choice in place. */
export function Reasoning({ phase, statusLabel, defaultOpen, ...props }: ReasoningProps): ReactElement {
  const [initialOpen] = useState(() => defaultOpen ?? phase === "streaming");
  const { label, tone } = reasoningStatus[phase];
  return <Trace {...props} defaultOpen={initialOpen} status={<AiStateChip tone={tone}>{statusLabel ?? label}</AiStateChip>} />;
}

export interface ToolProps extends Omit<TraceProps, "status"> {
  state?: { label: ReactNode; tone?: AiStateTone };
  /** Structured status and readable content replace the legacy state. Children can add details. */
  toolCall?: AgentToolCall;
}

const toolStatus: Record<AgentToolCall["status"], { label: string; tone: AiStateTone }> = {
  "input-streaming": { label: "正在接收工具输入", tone: "info" },
  running: { label: "工具运行中", tone: "info" },
  "output-available": { label: "工具输出可用", tone: "success" },
  failed: { label: "工具执行失败", tone: "error" },
  cancelled: { label: "工具执行已取消", tone: "neutral" },
  unknown: { label: "工具结果未确认", tone: "warning" },
};

function ToolCallContent({ label, value }: { label: string; value: NonNullable<AgentToolCall["input"]> }) {
  return <div className="grid min-w-0 gap-(--ole-spacing-4)">
    <p className="font-medium text-foreground">{label}（{value.state === "partial" ? "部分" : "完整"}）</p>
    <pre className="min-w-0 whitespace-pre-wrap wrap-anywhere font-mono">{value.text}</pre>
  </div>;
}

const toolStatusForeground: Record<AiStateTone, string> = {
  neutral: "text-muted-foreground",
  ai: "text-[color:var(--ole-accent-blue-text)]",
  info: "text-info-text",
  success: "text-success-text",
  warning: "text-warning-text",
  error: "text-destructive-foreground",
};

export function Tool(props: ToolProps) {
  return <ToolPresentation {...props} />;
}

export function ToolPresentation({
  icon = <Wrench />, state, toolCall, children, statusOverride, statusAppearance = "badge", ...props
}: ToolProps & { statusOverride?: ToolProps["state"]; statusAppearance?: "plain" | "badge" }) {
  const status = statusOverride ?? (toolCall ? toolStatus[toolCall.status] : state);
  const details = toolCall && (toolCall.input || toolCall.output || toolCall.detail != null)
    ? <div className="grid min-w-0 gap-(--ole-spacing-8)">
        {toolCall.input && <ToolCallContent label="输入" value={toolCall.input} />}
        {toolCall.output && <ToolCallContent label="输出" value={toolCall.output} />}
        {toolCall.detail != null && <p className="whitespace-pre-wrap wrap-anywhere">{toolCall.detail}</p>}
        {children}
      </div>
    : children;
  return <div data-slot="ai-tool" className="min-w-0">
    <Trace icon={icon} status={status && (statusAppearance === "badge"
      ? <AiStateChip tone={status.tone}>{status.label}</AiStateChip>
      : <span className={cn("text-ui-hint", toolStatusForeground[status.tone ?? "neutral"])}>{status.label}</span>)} {...props}>{details}</Trace>
  </div>;
}

export type ConfirmationDecision = "approve" | "deny";
export type ConfirmationState = "pending" | "submitting" | "approved" | "denied" | "failed" | "unavailable";

export interface ConfirmationProps {
  title: ReactNode;
  children?: ReactNode;
  state: ConfirmationState;
  statusLabel: ReactNode;
  /** Required for legacy callers. When `confirmation` is supplied, this callback is never called. */
  onDecision: (decision: ConfirmationDecision) => void;
  approveLabel?: string;
  denyLabel?: string;
  className?: string;
  /** Enables structured mode. All decisions, withdrawals and receipt checks go through `confirmation.controls.onAction`. Omitting `controls` makes the card read-only. */
  confirmation?: Readonly<{
    model: AgentConfirmation;
    controls?: Readonly<{
      actions: readonly AgentActionView<AgentConfirmationAction>[];
      onAction: (intent: AgentConfirmationAction) => void;
    }>;
  }>;
  /** Defaults to `polite`. Use `off` when the host announces changes in its own status region. */
  announcement?: "off" | "polite";
}

const decisionTones: Record<AgentConfirmation["state"], AiStateTone> = {
  pending: "warning", submitting: "info", approved: "success", denied: "neutral",
  failed: "error", unavailable: "neutral",
  "not-accepted": "warning", uncertain: "warning", checking: "info", withdrawing: "info", stopped: "neutral",
};

type ConfirmationFrameProps = Pick<ConfirmationProps, "title" | "statusLabel" | "children" | "className" | "announcement"> & {
  tone: AiStateTone;
  busy: boolean;
  slot?: string;
  actions?: ReactNode;
};

export function ConfirmationFrame({
  title, children, statusLabel, tone, busy, className, announcement = "polite", slot = "ai-confirmation", actions,
}: ConfirmationFrameProps) {
  const titleId = useId();
  return (
    <section data-slot={slot} aria-labelledby={titleId} aria-busy={busy}
      className={cn("grid min-w-0 gap-(--ole-spacing-8) rounded-lg border border-border bg-card p-(--ole-spacing-16)", className)}>
      <header className="flex min-w-0 flex-wrap items-start justify-between gap-(--ole-spacing-8)">
        <h3 id={titleId} className="min-w-0 wrap-anywhere text-read-body font-semibold text-card-foreground">{title}</h3>
        <AiStateChip role={announcement === "polite" ? "status" : undefined} tone={tone}>{statusLabel}</AiStateChip>
      </header>
      {children && <div className="min-w-0 wrap-anywhere text-ui-body text-muted-foreground">{children}</div>}
      {actions}
    </section>
  );
}

export function Confirmation({ title, children, state, statusLabel, onDecision,
  approveLabel = "批准", denyLabel = "拒绝", className, confirmation, announcement = "polite",
}: ConfirmationProps) {
  const displayedState = confirmation?.model.state ?? state;
  const busy = displayedState === "submitting" || displayedState === "checking" || displayedState === "withdrawing";
  const legacyActionable = state === "pending" || state === "failed";
  const showLegacyActions = !confirmation && (legacyActionable || state === "submitting");
  const controls = confirmation?.controls;
  return <ConfirmationFrame title={title} statusLabel={statusLabel} tone={decisionTones[displayedState]} busy={busy}
    announcement={announcement} className={className} actions={<>
      {showLegacyActions && <div className="flex flex-wrap justify-end gap-(--ole-spacing-8) pt-(--ole-spacing-4)">
        <Button type="button" variant="outline" size="sm" disabled={!legacyActionable} onClick={() => onDecision("deny")}>{denyLabel}</Button>
        <Button type="button" variant="default" size="sm" disabled={!legacyActionable} onClick={() => onDecision("approve")}>{approveLabel}</Button>
      </div>}
      {!!controls?.actions.length && <div className="flex min-w-0 flex-wrap items-start justify-end gap-(--ole-spacing-8) pt-(--ole-spacing-4)">
        {controls.actions.map((action) => <AgentActionButton key={actionKey(action.intent)} action={action} onAction={controls.onAction}
          variant={action.intent.kind === "decide" && action.intent.decision === "approve" ? "default" : "outline"} />)}
      </div>}
    </>}>{children}</ConfirmationFrame>;
}

export interface InlineCitationProps {
  ref?: Ref<HTMLButtonElement>;
  label: ReactNode;
  preview?: ReactNode;
  onOpen?: () => void;
  disabled?: boolean;
  portalReady?: boolean;
  openLabel?: string;
  className?: string;
}

export function InlineCitation({ ref, label, preview, onOpen, disabled, portalReady, openLabel = "打开引用", className }: InlineCitationProps) {
  const [open, setOpen] = useState(false);
  const classes = cn("inline-flex h-auto min-h-6 max-w-full min-w-0 align-baseline wrap-anywhere whitespace-normal", className);
  if (preview == null || !portalReady || disabled) {
    return <Button ref={ref} data-slot="ai-inline-citation" type="button" variant="outline" size="xs" className={classes}
      disabled={disabled || !onOpen} onClick={onOpen}>{label}</Button>;
  }
  return (
    <Popover open={open} onOpenChange={setOpen}>
      <PopoverTrigger ref={ref} data-slot="ai-inline-citation" openOnHover delay={180} closeDelay={150}
      render={<Button type="button" variant="secondary" size="xs" className={classes} />}>
        {label}
      </PopoverTrigger>
      <PopoverPopup align="start" className="w-64 max-w-(--available-width) gap-1 wrap-anywhere">
        <div className="text-sm">{preview}</div>
        {onOpen && <Button type="button" variant="outline" size="sm" onClick={() => { setOpen(false); onOpen(); }}>{openLabel}</Button>}
      </PopoverPopup>
    </Popover>
  );
}

export interface CodeBlockProps {
  code: string;
  language?: string;
  highlighted?: ReactNode;
  onCopy?: (code: string) => void;
  copyLabel?: string;
  className?: string;
}

// Header, actions and readable content follow the shadcn Base Code Block recipe.
export function CodeBlock({ code, language, highlighted, onCopy, copyLabel = "复制代码", className }: CodeBlockProps) {
  const actions = onCopy && (
    <span data-slot="ai-code-block-actions" className={cn("ms-auto flex shrink-0 items-center",
      !language && "absolute end-3 top-3 z-10 pointer-fine:opacity-0 group-hover/code-block:opacity-100 group-focus-within/code-block:opacity-100 transition-opacity duration-150 ease-[cubic-bezier(0.2,0,0,1)] motion-reduce:transition-none",
    )}>
      <Button type="button" size="icon-xs" variant="ghost" aria-label={copyLabel} title={copyLabel}
        className={cn(!language && "bg-background ring-1 ring-foreground/10")} onClick={() => onCopy(code)}>
        <Copy aria-hidden="true" />
      </Button>
    </span>
  );

  return (
    <figure data-slot="ai-code-block" className={cn(
      "group/code-block relative flex w-full min-w-0 max-w-full flex-col overflow-hidden rounded-(--ole-radius-floating) bg-muted text-foreground ring-1 ring-foreground/5 dark:ring-foreground/10",
      className,
    )}>
      {language ? <figcaption data-slot="ai-code-block-header" className="flex min-w-0 items-center gap-2 px-4 pt-3">
        <span className="flex min-w-0 items-center gap-1.5 text-ui-hint font-medium">
          <FileCode className="size-3.5 shrink-0" aria-hidden="true" />
          <span className="truncate">{language}</span>
        </span>
        {actions}
      </figcaption> : actions}
      <pre data-slot="ai-code-block-content" dir="ltr" tabIndex={0} aria-label={language ? `${language} 代码` : "代码"}
        className={cn(
          "min-w-0 overflow-x-auto overscroll-x-contain px-4 py-4 font-mono text-sm leading-relaxed [scrollbar-width:thin] focus-visible:outline-2 focus-visible:-outline-offset-2 focus-visible:outline-ring",
          language && "pt-2",
          !language && onCopy && "pe-12",
        )}>
        <code>{highlighted ?? code}</code>
      </pre>
    </figure>
  );
}
