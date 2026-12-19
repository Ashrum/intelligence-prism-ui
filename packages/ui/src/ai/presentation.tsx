"use client";

import { Check, ChevronDown, CircleAlert, RotateCw } from "lucide-react";
import { isValidElement, useId, useLayoutEffect, useRef, useState, type ComponentProps, type ReactElement, type ReactNode, type Ref } from "react";
import { cn } from "../cn.js";
import { Badge, type BadgeProps } from "../coss/badge.js";
import { Button } from "../coss/button.js";
import { Collapsible, CollapsiblePanel, CollapsibleTrigger } from "../coss/collapsible.js";
import { Popover, PopoverPopup, PopoverTrigger } from "../coss/popover.js";
import { sourcePill, type SourceSelection } from "./primitives/source-selection.js";
import { messageSecondary } from "./message-chrome.js";
import { actionKey, AgentActionButton, MessageMetadata } from "./agent-actions.js";
import type { AgentActionView, AgentConfirmation, AgentConfirmationAction, AgentToolCall } from "./agent-contract.js";

import { TraceScrollport } from "./primitives/trace-scrollport.js";
import { ToolDisclosure, type ToolPhase } from "./primitives/tool-disclosure.js";
import { ToolPayload, type ToolPayloadField } from "./primitives/tool-payload.js";
import { AiMotionMatrix } from "./primitives/ai-motion-matrix.js";

export type AiStateTone = "neutral" | "ai" | "info" | "success" | "warning" | "error";

const toneVariants: Record<AiStateTone, BadgeProps["variant"]> = {
  neutral: "secondary", ai: "ai-suggested", info: "info", success: "success",
  warning: "warning", error: "error",
};

export type AiStatusAppearance = "badge" | "plain";

const plainStatusTones: Record<AiStateTone, string> = {
  neutral: "text-muted-foreground", ai: "text-primary", info: "text-info-text",
  success: "text-success-text", warning: "text-warning-text", error: "text-destructive-foreground",
};

function PresentationStatus({ appearance, tone = "neutral", children, role }: {
  appearance: AiStatusAppearance; tone?: AiStateTone; children: ReactNode; role?: "status";
}) {
  return appearance === "badge" ? <AiStateChip role={role} tone={tone}>{children}</AiStateChip>
    : <span role={role} className={cn("shrink-0 text-ui-hint font-normal", plainStatusTones[tone])}>{children}</span>;
}

const disclosureFocus = "active:border-transparent focus-visible:ring-0 focus-visible:outline-solid focus-visible:outline-2 focus-visible:outline-ring";

export interface AiStateChipProps extends Omit<BadgeProps, "variant"> {
  tone?: AiStateTone;
}

export function AiStateChip({ tone = "neutral", ...props }: AiStateChipProps) {
  return <Badge data-slot="ai-state-chip" variant={toneVariants[tone]} {...props} />;
}

export type MessageUserBubbleTone = "magenta" | "blue" | "lime" | "neutral";

const userBubbleToneClasses: Record<MessageUserBubbleTone, string> = {
  magenta: "bg-[var(--agent-user-bubble-bg,var(--ole-accent-magenta-solid-bg))] text-[var(--agent-user-bubble-fg,var(--ole-accent-magenta-solid-fg))]",
  blue: "bg-[var(--agent-user-bubble-bg,var(--ole-action-ai-bg))] text-[var(--agent-user-bubble-fg,var(--ole-action-ai-fg))]",
  lime: "bg-[var(--agent-user-bubble-bg,var(--ole-accent-lime-badge-bg))] text-[var(--agent-user-bubble-fg,var(--ole-accent-lime-badge-fg))]",
  neutral: "bg-[var(--agent-user-bubble-bg,var(--ole-surface-layer-2))] text-[var(--agent-user-bubble-fg,var(--ole-text-primary))]",
};

// Message row and slots adapted from shadcn Base Message (MIT).
export interface MessageProps extends ComponentProps<"article"> {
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

export function ConversationFrame({
  align = "start", userBubbleTone = "magenta", status, attachments, footer, messageActions, metadata, editor,
  children, className, ...props
}: ConversationFrameProps) {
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
  variant = "default", userBubbleTone, showHeader = variant === "default", ...props
}: MessageFrameProps) {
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

export interface TraceProps {
  title: ReactNode;
  children?: ReactNode;
  icon?: ReactNode;
  status?: ReactNode;
  summary?: ReactNode;
  actions?: ReactNode;
  variant?: "subtle" | "card";
  detailAppearance?: "divider" | "rail";
  /** Bound the disclosure body independently of the surrounding message viewport. */
  containDetails?: boolean;
  /** Avoid height easing from changing output while preserving the disclosure transition. */
  streaming?: boolean;
  open?: boolean;
  defaultOpen?: boolean;
  onOpenChange?: (open: boolean) => void;
  className?: string;
}

// Retain the single focusable disclosure row from the shadcn Base Trace recipe.
export function Trace({ title, icon, status, summary, actions, children, variant = "subtle",
  detailAppearance = "divider", containDetails, streaming, open, defaultOpen, onOpenChange, className }: TraceProps) {
  const card = variant === "card";
  const rail = detailAppearance === "rail" && !card;
  const heading = <>
    {icon && <span aria-hidden="true" data-slot="ai-trace-icon"
      className="grid size-4 shrink-0 place-items-center [&_svg]:size-4">{icon}</span>}
    <span className={cn("flex min-w-0 flex-1 items-baseline gap-x-2 gap-y-0.5", !containDetails && !rail && "flex-wrap")}>
      <span className={cn("min-w-0", rail && "font-medium text-foreground", containDetails || rail ? "truncate" : "wrap-anywhere")}>{title}</span>
      {summary != null && <span className={cn("min-w-0 text-ui-hint font-normal text-muted-foreground", containDetails || rail ? "truncate" : "wrap-anywhere")}>{summary}</span>}
      {status}
    </span>
  </>;
  const row = cn("flex min-h-8 min-w-0 flex-1 items-center gap-2 text-start", rail
    ? "rounded-md bg-transparent py-1 ps-2 pe-1 text-[13px] text-foreground hover:bg-[var(--ole-surface-hover)]"
    : cn("px-2 py-1 text-ui-hint", card ? "text-card-foreground" : "text-muted-foreground"));
  return (
    <Collapsible data-slot="ai-trace" data-variant={variant}
      className={cn("w-full min-w-0", card && "rounded-[14px] border border-border bg-card", className)}
      open={open} defaultOpen={defaultOpen} onOpenChange={onOpenChange}>
      <div className={cn("flex min-w-0 items-center gap-1.5", card && "px-2 py-1.5")}>
        {children == null
          ? <div className={row}>{heading}</div>
          : <CollapsibleTrigger render={rail ? <button type="button" /> : <Button variant="ghost" size="sm" />} data-slot="ai-trace-trigger"
              className={cn("group/trace h-auto shrink justify-start whitespace-normal", row, disclosureFocus)}>
              {heading}
              <ChevronDown aria-hidden="true" className="size-3.5 shrink-0 text-muted-foreground transition-transform group-aria-expanded/trace:rotate-180 motion-reduce:transition-none" />
            </CollapsibleTrigger>}
        {actions && <div className="flex shrink-0 items-center gap-1">{actions}</div>}
      </div>
      {children != null && <CollapsiblePanel className={cn("motion-reduce:transition-none",
        containDetails && "duration-150", streaming && "not-data-starting-style:not-data-ending-style:transition-none")}>
        <div data-slot="ai-trace-details" className={cn(
          "min-w-0 text-ui-body text-muted-foreground",
          card && "border-t border-border px-4 py-3",
          !card && (rail
            ? "ms-[calc(var(--ole-spacing-16)-0.5px)] border-l border-border/70 ps-3.5"
            : "mx-2 border-t border-border py-2"),
          rail && !containDetails && "py-1.5",
          containDetails && "has-[[data-slot=ai-trace-scrollport]:focus-visible]:outline-2 has-[[data-slot=ai-trace-scrollport]:focus-visible]:-outline-offset-2 has-[[data-slot=ai-trace-scrollport]:focus-visible]:outline-ring",
        )}>{containDetails ? <TraceScrollport streaming={!!streaming}>{children}</TraceScrollport> : children}</div>
      </CollapsiblePanel>}
    </Collapsible>
  );
}

export interface ReasoningProps extends Pick<
  TraceProps, "title" | "children" | "icon" | "variant" | "open" | "defaultOpen" | "onOpenChange" | "className"
> {
  phase: "streaming" | "complete" | "interrupted";
  statusLabel?: ReactNode;
  statusAppearance?: AiStatusAppearance;
}

const reasoningStatus: Record<ReasoningProps["phase"], { label: string; tone: AiStateTone }> = {
  streaming: { label: "推理中", tone: "info" },
  complete: { label: "推理已完成", tone: "neutral" },
  interrupted: { label: "推理已中断", tone: "warning" },
};

/** Uses the initial phase for the default disclosure state. Later phases leave that choice in place. */
export function Reasoning({ phase, statusLabel, statusAppearance = "badge", defaultOpen, ...props }: ReasoningProps): ReactElement {
  const [initialOpen] = useState(() => defaultOpen ?? phase === "streaming");
  const { label, tone } = reasoningStatus[phase];
  return <Trace {...props} defaultOpen={initialOpen} status={<PresentationStatus appearance={statusAppearance} tone={tone}>{statusLabel ?? label}</PresentationStatus>} />;
}

export interface ToolProps extends Omit<TraceProps, "status"> {
  state?: { label: ReactNode; tone?: AiStateTone };
  statusAppearance?: AiStatusAppearance;
  /** Structured status and readable content replace the legacy state. Children can add details. */
  toolCall?: AgentToolCall;
  /** Readable, host-approved names and units for the corresponding wire payload. */
  inputFields?: readonly ToolPayloadField[];
  outputFields?: readonly ToolPayloadField[];
  onRetry?: () => void;
  retryLabel?: ReactNode;
}

const toolStatus: Record<AgentToolCall["status"], { label: string; tone: AiStateTone }> = {
  "input-streaming": { label: "正在接收工具输入", tone: "info" },
  running: { label: "工具运行中", tone: "info" },
  "output-available": { label: "工具输出可用", tone: "success" },
  failed: { label: "工具执行失败", tone: "error" },
  cancelled: { label: "工具执行已取消", tone: "neutral" },
  unknown: { label: "工具结果未确认", tone: "warning" },
};

export function ToolDetailBlock({ label, children, className, ...props }: ComponentProps<"div"> & { label?: ReactNode }) {
  return <div className={cn("grid min-w-0 gap-1", className)} {...props}>
    {label != null && <span className="text-ui-hint font-medium text-muted-foreground">{label}</span>}
    <div className="min-w-0 rounded-md bg-muted px-3 py-2 text-ui-hint whitespace-pre-wrap wrap-anywhere">{children}</div>
  </div>;
}

export function Tool(props: ToolProps) {
  return <ToolPresentation {...props} />;
}

export function ToolPresentation({
  state, toolCall, children, statusAppearance = "badge", statusOverride,
  currentState = toolCall?.status, error, inputFields, outputFields, actions, onRetry, retryLabel = "重试", ...props
}: ToolProps & { statusOverride?: ToolProps["state"]; currentState?: AgentToolCall["status"] | "error" | "approval-required"; error?: ReactNode }) {
  const root = useRef<HTMLDivElement>(null);
  const status = statusOverride ?? (toolCall ? toolStatus[toolCall.status] : state);
  const phase: ToolPhase = currentState === "output-available" ? "complete"
    : currentState === "failed" || currentState === "error" ? "failed"
    : currentState === "input-streaming" || currentState === "running" ? "active" : "other";
  const marker = phase === "active" ? <AiMotionMatrix state="retrieving" size="sm" shape="rounded" />
    : phase === "complete" ? <Check aria-hidden="true" className="size-3.5" />
    : phase === "failed" ? <CircleAlert aria-hidden="true" className="size-3.5" /> : null;
  const retry = phase === "failed" && onRetry ? <Button type="button" size="xs" variant="outline"
    onClick={() => {
      (root.current?.querySelector<HTMLButtonElement>('[data-slot="ai-trace-trigger"]') ?? root.current)?.focus({ preventScroll: true });
      onRetry();
    }}><RotateCw aria-hidden="true" className="size-3" />{retryLabel}</Button> : null;
  const failure = error || (phase === "failed" ? toolCall?.detail : null);
  const details = toolCall?.input || toolCall?.output || toolCall?.detail || failure || (children != null && typeof children !== "boolean");
  return <div ref={root} tabIndex={-1} data-slot="ai-tool" className="w-full min-w-0">
    <ToolDisclosure {...props} phase={phase}
      status={status && <span className={cn("inline-flex items-center gap-1", plainStatusTones[status.tone ?? "neutral"])}>{marker}
        <PresentationStatus appearance={statusAppearance} tone={status.tone}>{status.label}</PresentationStatus></span>}
      actions={actions || retry ? <>{actions}{retry}</> : undefined}>
      {details ? <div className="grid min-w-0 gap-2">
        {failure && <div data-slot="ai-tool-failure" className="flex flex-wrap items-center justify-between gap-2 rounded-md border-s-2 border-error-border bg-error-surface px-3 py-2 text-ui-hint text-error-foreground">
          <div className="min-w-0 flex-1 wrap-anywhere">{failure}</div>{retry}
        </div>}
        {toolCall?.input && <ToolPayload label="输入" value={toolCall.input} fields={inputFields} />}
        {toolCall?.output && <ToolPayload label="输出" value={toolCall.output} fields={outputFields} />}
        {toolCall?.detail != null && phase !== "failed" && <ToolDetailBlock>{toolCall.detail}</ToolDetailBlock>}
        {children}
      </div> : null}
    </ToolDisclosure>
  </div>;
}

export type ConfirmationDecision = "approve" | "deny";
export type ConfirmationState = "pending" | "submitting" | "approved" | "denied" | "failed" | "unavailable";

export interface ConfirmationProps {
  title: ReactNode;
  children?: ReactNode;
  state: ConfirmationState;
  statusLabel: ReactNode;
  statusAppearance?: AiStatusAppearance;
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

export interface ConfirmationFrameProps extends Omit<ComponentProps<"section">, "title"> {
  title: ReactNode;
  statusLabel: ReactNode;
  statusAppearance?: AiStatusAppearance;
  tone?: AiStateTone;
  busy?: boolean;
  announcement?: ConfirmationProps["announcement"];
  actions?: ReactNode;
}

export function ConfirmationFrame({
  title, statusLabel, statusAppearance = "badge", tone, announcement = "polite", busy = false,
  children, actions, className, ...props
}: ConfirmationFrameProps) {
  const titleId = useId();
  return <section data-slot="ai-confirmation" aria-labelledby={titleId} aria-busy={busy}
    className={cn("grid w-full min-w-0 gap-3 rounded-[14px] border border-border bg-card p-4", className)} {...props}>
    <header className="flex min-w-0 flex-wrap items-start justify-between gap-2">
      <h3 id={titleId} className="min-w-0 wrap-anywhere text-read-body font-semibold text-card-foreground">{title}</h3>
      <PresentationStatus appearance={statusAppearance} tone={tone}
        role={announcement === "polite" ? "status" : undefined}>{statusLabel}</PresentationStatus>
    </header>
    {children && <div className="min-w-0 wrap-anywhere text-ui-body text-muted-foreground">{children}</div>}
    {actions}
  </section>;
}

export function Confirmation({ title, children, state, statusLabel, statusAppearance, onDecision,
  approveLabel = "批准", denyLabel = "拒绝", className, confirmation, announcement,
}: ConfirmationProps) {
  const displayedState = confirmation?.model.state ?? state;
  const busy = displayedState === "submitting" || displayedState === "checking" || displayedState === "withdrawing";
  const legacyActionable = state === "pending" || state === "failed";
  const showLegacyActions = !confirmation && (legacyActionable || state === "submitting");
  const controls = confirmation?.controls;
  const actions = <>
    {showLegacyActions && <div className="flex flex-wrap justify-end gap-2 pt-1">
      <Button type="button" variant="outline" size="sm" disabled={!legacyActionable} onClick={() => onDecision("deny")}>{denyLabel}</Button>
      <Button type="button" variant="default" size="sm" disabled={!legacyActionable} onClick={() => onDecision("approve")}>{approveLabel}</Button>
    </div>}
    {!!controls?.actions.length && <div className="flex min-w-0 flex-wrap items-start justify-end gap-2 pt-1">
      {controls.actions.map((action) => <AgentActionButton key={actionKey(action.intent)} action={action} onAction={controls.onAction}
        variant={action.intent.kind === "decide" && action.intent.decision === "approve" ? "default" : "outline"} />)}
    </div>}
  </>;
  return <ConfirmationFrame title={title} busy={busy} statusLabel={statusLabel} statusAppearance={statusAppearance}
    tone={decisionTones[displayedState]} announcement={announcement} className={className} actions={actions}>
    {children}
  </ConfirmationFrame>;
}

export interface InlineCitationProps {
  ref?: Ref<HTMLButtonElement>;
  label: ReactNode;
  active?: boolean;
  selection?: SourceSelection;
  onSelect?: (selection: SourceSelection) => void;
  preview?: ReactNode;
  onOpen?: () => void;
  disabled?: boolean;
  portalReady?: boolean;
  openLabel?: string;
  className?: string;
}

export function InlineCitation({ ref, label, active, selection, onSelect, preview, onOpen, disabled, portalReady, openLabel = "打开引用", className }: InlineCitationProps) {
  const [open, setOpen] = useState(false);
  const classes = cn(sourcePill, className);
  const select = selection && onSelect ? () => onSelect(selection) : onOpen;
  if (preview == null || !portalReady || disabled) {
    return <Button ref={ref} data-slot="ai-inline-citation" type="button" variant="outline" size="xs" className={classes}
      aria-current={active || undefined} disabled={disabled || !select} onClick={select}>{label}</Button>;
  }
  return (
    <Popover open={open} onOpenChange={setOpen}>
      <PopoverTrigger ref={ref} data-slot="ai-inline-citation" aria-current={active || undefined} render={<Button type="button" variant="outline" size="xs" className={classes} />}>
        {label}
      </PopoverTrigger>
      <PopoverPopup align="start" className="w-72 max-w-(--available-width) gap-2 wrap-anywhere">
        <div className="text-sm">{preview}</div>
        {select && <Button type="button" variant="outline" size="sm" onClick={() => { setOpen(false); select(); }}>{openLabel}</Button>}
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

export function CodeBlock({ code, language, highlighted, onCopy, copyLabel = "复制代码", className }: CodeBlockProps) {
  return (
    <figure data-slot="ai-code-block" className={cn("min-w-0 max-w-full overflow-hidden rounded-lg border border-border bg-muted", className)}>
      {(language || onCopy) && <figcaption className="flex min-w-0 flex-wrap items-center justify-between gap-2 border-b border-border px-3 py-1.5 text-xs text-muted-foreground">
        {language && <span className="min-w-0 wrap-anywhere">{language}</span>}
        {onCopy && <Button type="button" size="xs" variant="ghost" className="ms-auto" onClick={() => onCopy(code)}>{copyLabel}</Button>}
      </figcaption>}
      <pre tabIndex={0} aria-label={language ? `${language} 代码` : "代码"}
        className="min-w-0 overflow-x-auto overscroll-x-contain px-3 py-2.5 font-mono text-sm focus-visible:outline-2 focus-visible:-outline-offset-2 focus-visible:outline-ring">
        <code>{highlighted ?? code}</code>
      </pre>
    </figure>
  );
}
