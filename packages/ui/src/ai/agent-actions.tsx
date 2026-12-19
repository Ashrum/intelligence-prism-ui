"use client";

import { Check, Copy, RotateCcw } from "lucide-react";
import { useId, type ReactElement, type ReactNode } from "react";
import { messageIconAction, messageSecondary } from "./message-chrome.js";
import { cn } from "../cn.js";
import { Button, type ButtonProps } from "../coss/button.js";
import { Tooltip, TooltipPopup, TooltipTrigger } from "../coss/tooltip.js";
import type {
  AgentActionView, AgentConfirmationAction, AgentGenerationAction, AgentMessageAction, AgentRunIdentity,
} from "./agent-contract.js";

function runKey({ conversationId, branchId, runId }: AgentRunIdentity) {
  return [conversationId, branchId, runId];
}

// Keep focus on the same operation through label changes and action reordering.
export function actionKey(intent: AgentGenerationAction | AgentMessageAction | AgentConfirmationAction): string {
  const { kind } = intent;
  switch (kind) {
    case "stop-generation":
    case "retry-attempt":
      return JSON.stringify([kind, runKey(intent.attempt.run), intent.attempt.attemptId]);
    case "check-stop-receipt":
      return JSON.stringify([kind, runKey(intent.attempt.run), intent.attempt.attemptId, intent.operationId]);
    case "pause-receiving":
    case "recover-observation":
      return JSON.stringify([kind, runKey(intent.run), intent.observationId]);
    case "check-run-receipt":
      return JSON.stringify([kind, runKey(intent.run)]);
    case "check-submission-receipt":
    case "resume-original-submission": {
      const { address, revision, submissionId } = intent.submission;
      return JSON.stringify([kind, address.scopeKey, address.sessionId, address.branchId, address.draftId, revision, submissionId]);
    }
    case "copy":
    case "regenerate-message": {
      const { conversationId, branchId, messageId } = intent.source;
      return JSON.stringify([kind, conversationId, branchId, messageId,
        kind === "regenerate-message" ? intent.sourceVersion : null]);
    }
    case "decide":
    case "withdraw":
    case "check-approval-receipt": {
      const { run, confirmationId, version } = intent.target;
      return JSON.stringify([kind, runKey(run), confirmationId, version,
        kind === "decide" ? intent.decision : null,
        kind === "check-approval-receipt" ? [intent.operation, intent.operationId] : null]);
    }
  }
}

export function AgentActionButton<Intent>({ action, onAction, variant = "outline", icon, labelOverride }: {
  action: AgentActionView<Intent>;
  onAction: (intent: Intent) => void;
  variant?: ButtonProps["variant"];
  icon?: ReactNode;
  labelOverride?: string;
}) {
  const reasonId = useId();
  const disabled = action.availability === "disabled";
  const busy = action.availability === "in-progress";
  const label = busy ? action.busyLabel ?? action.label : labelOverride ?? action.label;
  const button = (
    <Button type="button" variant={variant} size={icon ? "icon-sm" : "sm"}
      className={icon
        ? messageIconAction
        : "h-auto max-w-full text-start whitespace-normal wrap-anywhere"}
      aria-label={icon ? label : undefined}
      aria-disabled={disabled || busy || undefined}
      aria-busy={busy || undefined}
      aria-describedby={disabled ? reasonId : undefined}
      onClick={(event) => {
        if (action.availability === "enabled") onAction(action.intent);
        else {
          event.preventDefault();
          event.stopPropagation();
        }
      }}>
      {icon ?? label}
    </Button>
  );
  return (
    <span className="inline-flex min-w-0 max-w-full flex-col items-start gap-(--ole-spacing-4)">
      {icon ? <Tooltip>
        <TooltipTrigger render={button} closeOnClick={false} />
        <TooltipPopup role="tooltip" className="max-w-64 wrap-anywhere">{disabled ? action.reason : label}</TooltipPopup>
      </Tooltip> : button}
      {disabled && <span id={reasonId} className={icon ? "sr-only" : "text-ui-body wrap-anywhere text-muted-foreground"}>{action.reason}</span>}
    </span>
  );
}

export interface GenerationControlsProps {
  actions: readonly AgentActionView<AgentGenerationAction>[];
  onAction: (intent: AgentGenerationAction) => void;
  className?: string;
}

/** Displays the host's available controls and sends an intent for the supplied target. */
export function GenerationControls({ actions, onAction, className }: GenerationControlsProps): ReactElement | null {
  if (!actions.length) return null;
  return (
    <div data-slot="ai-generation-controls" className={cn("flex min-w-0 flex-wrap items-start gap-(--ole-spacing-8)", className)}>
      {actions.map((action) => <AgentActionButton key={actionKey(action.intent)} action={action} onAction={onAction} />)}
    </div>
  );
}

export interface MessageActionsProps {
  actions: readonly AgentActionView<AgentMessageAction>[];
  onAction: (intent: AgentMessageAction) => void;
  domainActions?: ReactNode;
  iconOnly?: boolean;
  persistent?: boolean;
  /** Controlled by the host after the clipboard write succeeds. */
  copied?: boolean;
  copiedLabel?: string;
  className?: string;
}

/** Sends copy and regeneration intents. The host supplies any permitted domain actions. */
export function MessageActions({
  actions, onAction, domainActions, className, iconOnly = false, persistent = false, copied = false, copiedLabel = "已复制",
}: MessageActionsProps): ReactElement | null {
  if (!actions.length && domainActions == null) return null;
  return (
    <div data-slot="ai-message-actions" className={cn("flex min-w-0 flex-wrap items-start",
      iconOnly && persistent ? "items-center gap-1" : iconOnly
        ? "gap-1 transition-opacity duration-[var(--ole-motion-duration-fast)] motion-reduce:transition-none pointer-fine:in-data-[slot=ai-message]:opacity-0 group-hover/message:opacity-100 group-focus-within/message:opacity-100"
        : "gap-(--ole-spacing-8)",
      className)}>
      {actions.map((action) => {
        const copy = action.intent.kind === "copy";
        const didCopy = copy && copied && action.availability === "enabled";
        const Icon = copy ? (didCopy ? Check : Copy) : RotateCcw;
        return <AgentActionButton key={actionKey(action.intent)} action={action} onAction={onAction} variant="ghost"
          labelOverride={didCopy ? copiedLabel : undefined} icon={iconOnly ? <Icon aria-hidden="true" className="size-4" /> : undefined} />;
      })}
      {domainActions}
    </div>
  );
}

/** Slot for a host-owned operation, including a Menu trigger. */
export function MessageActionIcon({ label, children, render, ...props }: Omit<ButtonProps, "size" | "variant"> & { label: string }) {
  return <Tooltip>
    <TooltipTrigger render={<Button type="button" size="icon-sm" variant="ghost" className={messageIconAction}
      aria-label={label} render={render} {...props} />}>{children}</TooltipTrigger>
    <TooltipPopup>{label}</TooltipPopup>
  </Tooltip>;
}

export function MessageMetadata({ children, details }: { children: ReactNode; details?: ReactNode }) {
  const style = cn("inline-flex min-w-0 max-w-full flex-wrap items-center gap-x-1 gap-y-1 text-xs font-normal tabular-nums text-pretty [&>span]:whitespace-nowrap [&>time]:whitespace-nowrap", messageSecondary);
  return details ? <Tooltip>
    <TooltipTrigger render={<span tabIndex={0} role="group" className={cn(style, "rounded-sm focus-visible:outline-2 focus-visible:outline-ring")} />}>
      {children}
    </TooltipTrigger>
    <TooltipPopup className="max-w-xs whitespace-pre-line tabular-nums">{details}</TooltipPopup>
  </Tooltip> : <span className={style}>{children}</span>;
}
