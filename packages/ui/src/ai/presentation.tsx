"use client";

import { Check, CircleAlert, RotateCw } from "lucide-react";
import { reasoningOpen, type ReasoningPhase } from "./primitives/reasoning-state.js";
import { useLayoutEffect, useContext, useId, useRef, useState, type ComponentProps, type ReactElement, type ReactNode, type Ref } from "react";
import { cn } from "../cn.js";
import { Badge, type BadgeProps } from "../coss/badge.js";
import { Button } from "../coss/button.js";
import { Trace } from "./primitives/trace.js";
import { TraceDetail, TraceVisible } from "./primitives/trace-context.js";
import type { TraceProps } from "./primitives/trace-frame.js";
import { Popover, PopoverPopup, PopoverTrigger } from "../coss/popover.js";
import { SourceBoundary, SourcePopup } from "./primitives/source-boundary.js";
import { outsideCitation, sourcePill, sourceReadable, type SourceAccess, type SourceSelection } from "./primitives/source-selection.js";
import { actionKey, AgentActionButton } from "./agent-actions.js";
import type { AgentActionView, AgentConfirmation, AgentConfirmationAction, AgentConfirmationIdentity, AgentToolCall, AgentToolCallIdentity } from "./agent-contract.js";

import { readable, type ProjectionAccess } from "./primitives/access.js";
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

export interface AiStateChipProps extends Omit<BadgeProps, "variant"> {
  tone?: AiStateTone;
}

export function AiStateChip({ tone = "neutral", ...props }: AiStateChipProps) {
  return <Badge data-slot="ai-state-chip" variant={toneVariants[tone]} {...props} />;
}

export interface ReasoningProps extends Pick<
  TraceProps, "title" | "children" | "icon" | "variant" | "open" | "defaultOpen" | "onOpenChange" | "className"
    | "access" | "scopeKey" | "projectionKey" | "keepMounted"
> {
  phase: ReasoningPhase;
  durationMs?: number;
  statusLabel?: ReactNode;
  statusAppearance?: AiStatusAppearance;
}

const reasoningStatus: Record<ReasoningProps["phase"], { label: string; tone: AiStateTone }> = {
  streaming: { label: "推理中", tone: "info" },
  complete: { label: "推理已完成", tone: "neutral" },
  interrupted: { label: "推理已中断", tone: "warning" },
};

export function Reasoning(props: ReasoningProps): ReactElement {
  if (!readable(props)) return <div data-slot="ai-trace">详情不可用</div>;
  return <ReasoningView key={props.scopeKey} {...props} />;
}

function ReasoningView({ phase, statusLabel, statusAppearance = "badge", defaultOpen, durationMs,
  open, onOpenChange, ...props }: ReasoningProps) {
  const [local, setLocal] = useState(defaultOpen ?? phase === "streaming");
  const previous = useRef(phase);
  const root = useRef<HTMLDivElement>(null);
  const expanded = open ?? local;
  useLayoutEffect(() => {
    const next = reasoningOpen(previous.current, phase, local, open);
    previous.current = phase;
    if (open !== undefined || next === local) return;
    const panel = root.current?.querySelector('[data-slot="collapsible-panel"]');
    if (!next && panel?.contains(panel.ownerDocument.activeElement)) {
      root.current?.querySelector<HTMLButtonElement>('[data-slot="ai-trace-trigger"]')?.focus({ preventScroll: true });
    }
    setLocal(next);
    onOpenChange?.(next);
  }, [phase, local, open, onOpenChange]);
  const { label, tone } = reasoningStatus[phase];
  const elapsed = durationMs != null && Number.isFinite(durationMs) && durationMs >= 0
    ? (durationMs / 1000).toLocaleString("zh-CN", { maximumFractionDigits: 1 }) + " 秒" : undefined;
  return <div className="contents" ref={root}>
    <Trace {...props} streaming={phase === "streaming"} open={expanded} summary={elapsed}
      onOpenChange={next => { if (open === undefined) setLocal(next); onOpenChange?.(next); }}
      status={<PresentationStatus appearance={statusAppearance} tone={tone}>{statusLabel ?? label}</PresentationStatus>} />
  </div>;
}

export interface ToolProps extends Omit<TraceProps, "status"> {
  disclosure?: "tool" | "trace";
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
  state, toolCall, disclosure, children, statusAppearance = "badge", statusOverride,
  currentState = toolCall?.status, error, inputFields, outputFields, actions, onRetry, retryLabel = "重试", ...props
}: ToolProps & { statusOverride?: ToolProps["state"]; currentState?: AgentToolCall["status"] | "error" | "approval-required"; error?: ReactNode }) {
  const root = useRef<HTMLDivElement>(null);
  const nested = useContext(TraceDetail);
  if (!readable(props)) return <div data-slot="ai-tool">工具不可用</div>;
  const status = statusOverride ?? (toolCall ? toolStatus[toolCall.status] : state);
  const phase: ToolPhase = currentState === "output-available" ? "complete"
    : currentState === "failed" || currentState === "error" ? "failed"
    : currentState === "input-streaming" || currentState === "running" ? "active" : "other";
  const marker = phase === "active" ? nested ? null : <AiMotionMatrix state="retrieving" size="sm" shape="rounded" />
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
    <ToolDisclosure trace={disclosure === "trace"} key={props.scopeKey} {...props} phase={phase}
      status={status && <span className={cn("inline-flex items-center gap-1", plainStatusTones[status.tone ?? "neutral"])}>{marker}
        <PresentationStatus appearance={nested ? "plain" : statusAppearance} tone={status.tone}>{status.label}</PresentationStatus></span>}
      actions={actions || retry ? <>{actions}{retry}</> : undefined}>
      {details ? <div className="grid min-w-0 gap-2">
        {failure && <div data-slot="ai-tool-failure" className="flex flex-wrap items-center justify-between gap-2 rounded-md border-s-2 border-error-border bg-error-surface px-3 py-2 text-ui-hint text-error-foreground">
          <div className="min-w-0 flex-1 wrap-anywhere">{failure}</div>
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

export interface ConfirmationProps extends ProjectionAccess {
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

/** A decision receipt is never evidence of a tool result. */
export function toolDecisionMatches(target?: AgentConfirmationIdentity, call?: AgentToolCallIdentity) {
  const run = call?.attempt?.run;
  return !!(target?.run && run && target.confirmationId.trim() && target.version.trim() &&
    call?.toolCallId.trim() && call.attempt.attemptId.trim() && run.conversationId.trim() && run.branchId.trim() && run.runId.trim() &&
    target.run.conversationId === run.conversationId && target.run.branchId === run.branchId && target.run.runId === run.runId);
}

export function ToolDecisionRow({ title, approved, actions }: { title: ReactNode; approved: boolean; actions?: ReactNode }) {
  return <div data-slot="ai-tool" className="w-full min-w-0">
    <ToolDisclosure title={title} actions={actions}
      status={<PresentationStatus appearance="plain">{approved ? "已批准，执行结果待回执" : "已拒绝"}</PresentationStatus>} />
  </div>;
}

export function ConfirmationFrame({
  title, statusLabel, statusAppearance = "badge", tone, announcement = "polite", busy = false,
  children, actions, className, ...props
}: ConfirmationFrameProps) {
  const titleId = useId();
  const nested = useContext(TraceDetail);
  return <section data-slot="ai-confirmation" aria-labelledby={titleId} aria-busy={busy}
    className={cn("grid w-full min-w-0 gap-3 rounded-[14px] border border-border bg-card px-3.5 py-3", className)} {...props}>
    <header className="flex min-w-0 flex-wrap items-start justify-between gap-2">
      <h3 id={titleId} className="min-w-0 wrap-anywhere text-read-body font-semibold text-card-foreground">{title}</h3>
      <PresentationStatus appearance={nested ? "plain" : statusAppearance} tone={tone}
        role={!nested && announcement === "polite" ? "status" : undefined}>{statusLabel}</PresentationStatus>
    </header>
    {children && <div className="min-w-0 wrap-anywhere text-ui-body text-muted-foreground">{children}</div>}
    {actions && <div data-slot="ai-confirmation-actions" className="min-w-0">{actions}</div>}
  </section>;
}

export function Confirmation({ title, children, state, statusLabel, statusAppearance, onDecision,
  approveLabel = "批准", denyLabel = "拒绝", className, confirmation, announcement, access, scopeKey, projectionKey,
}: ConfirmationProps) {
  if (!readable({ access, scopeKey, projectionKey })) return <div data-slot="ai-confirmation">审批不可用</div>;
  const displayedState = confirmation?.model.state ?? state;
  const busy = displayedState === "submitting" || displayedState === "checking" || displayedState === "withdrawing";
  const legacyActionable = state === "pending" || state === "failed";
  const showLegacyActions = !confirmation && (legacyActionable || state === "submitting");
  const unavailable = displayedState === "unavailable" || displayedState === "stopped";
  const controls = unavailable || busy ? undefined : confirmation?.controls;
  const identity = confirmation?.model.identity;
  const fields = identity && [identity.confirmationId, identity.version, identity.run.conversationId, identity.run.branchId, identity.run.runId];
  const key = JSON.stringify([scopeKey, fields]);
  const valid = controls?.actions.filter(({ intent: { target } }) => identity && fields?.every(id => id.trim()) &&
    target.confirmationId === identity.confirmationId && target.version === identity.version &&
    target.run.runId === identity.run.runId && target.run.branchId === identity.run.branchId &&
    target.run.conversationId === identity.run.conversationId);
  const actions = (showLegacyActions || !!valid?.length) && <>
    {showLegacyActions && <div className="flex flex-wrap justify-end gap-2 pt-1">
      <Button type="button" variant="outline" size="sm" disabled={!legacyActionable} onClick={() => onDecision("deny")}>{denyLabel}</Button>
      <Button type="button" variant="default" size="sm" disabled={!legacyActionable} onClick={() => onDecision("approve")}>{approveLabel}</Button>
    </div>}
    {controls && !!valid?.length && <div className="flex min-w-0 flex-wrap items-start justify-end gap-2 pt-1">
      {valid.map((action) => <AgentActionButton key={actionKey(action.intent)} action={action} onAction={controls.onAction}
        variant={action.intent.kind === "decide" && action.intent.decision === "approve" ? "default" : "outline"} />)}
    </div>}
  </>;
  if (confirmation && (displayedState === "approved" || displayedState === "denied") &&
    toolDecisionMatches(confirmation.model.identity, confirmation.model.toolCall)) {
    return <ToolDecisionRow key={key} title={title} approved={displayedState === "approved"} actions={controls && actions} />;
  }
  return <ConfirmationFrame key={key} title={title} busy={busy} statusLabel={statusLabel} statusAppearance={statusAppearance}
    tone={decisionTones[displayedState]} announcement={announcement} className={className} actions={actions}>
    {(!unavailable || typeof children === "string") && children}
  </ConfirmationFrame>;
}

export interface InlineCitationProps extends SourceAccess {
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

export function InlineCitation(props: InlineCitationProps) {
  if (!useContext(TraceVisible) || !sourceReadable(props)) return <span data-slot="ai-inline-citation">引用不可用</span>;
  const { scopeKey, selection, restoreFocus } = props;
  const key = JSON.stringify([scopeKey, selection?.sourceId, selection?.anchorId]);
  return <SourceBoundary key={key} restoreFocus={restoreFocus}><CitationButton {...props} /></SourceBoundary>;
}

function CitationButton({ ref, restoreFocus, label, active, selection, onSelect, preview, onOpen, disabled, portalReady, openLabel = "打开引用", className }: InlineCitationProps) {
  const [open, setOpen] = useState(false);
  const trigger = useRef<HTMLButtonElement>(null);
  const popup = useRef<HTMLDivElement>(null);
  const triggerId = useId();
  const restoring = useRef(false);
  const classes = cn(sourcePill, className);
  const select = selection && onSelect ? () => onSelect(selection) : onOpen;
  const available = preview != null && !!portalReady && !disabled;
  useLayoutEffect(() => {
    const button = trigger.current;
    if (!available || !open || !button) return;
    const owner = button.ownerDocument;
    // A focus-opened preview has no pointer dismissal. Track the actual Tab destination,
    // including other citations, without closing on the bridge into this popup.
    const dismissOutside = (event: FocusEvent) => {
      if (event.target instanceof Element && outsideCitation(event.target, button, popup.current)) setOpen(false);
    };
    owner.addEventListener("focusin", dismissOutside, true);
    return () => owner.removeEventListener("focusin", dismissOutside, true);
  }, [available, open]);
  if (!available && open) setOpen(false);
  return (
    <Popover triggerId={triggerId} open={available && open} onOpenChange={(next, details) => {
      restoring.current = !next && details.reason === "escape-key";
      if (available) setOpen(next);
    }}>
      <PopoverTrigger id={triggerId} ref={ref} openOnHover={available} delay={180}
        onFocus={event => {
          if (available && !restoring.current && event.currentTarget.matches(":focus-visible")) setOpen(true);
          restoring.current = false;
        }}
        onBlur={() => { restoring.current = false; }}
        data-slot="ai-inline-citation" aria-current={active || undefined}
        {...(!available && { "aria-haspopup": undefined, "aria-expanded": undefined, disabled: disabled || !select, onClick: select })}
        render={<Button ref={trigger} type="button" variant="outline" size="xs" className={classes} />}>
        {label}
      </PopoverTrigger>
      {available && open && <SourceBoundary triggerRef={trigger} restoreFocus={restoreFocus}>
        <PopoverPopup ref={popup} initialFocus={false} align="start" className="w-72 max-w-(--available-width) gap-2 wrap-anywhere">
          <SourcePopup className="contents">
            <div className="text-sm">{preview}</div>
            {select && <Button type="button" variant="outline" size="sm" onClick={() => { restoring.current = true; setOpen(false); select(); }}>{openLabel}</Button>}
          </SourcePopup>
        </PopoverPopup>
      </SourceBoundary>}
    </Popover>
  );
}

export { CodeBlock, type CodeBlockProps } from "./primitives/code-block.js";
