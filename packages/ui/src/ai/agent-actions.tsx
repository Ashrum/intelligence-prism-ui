"use client";

import { Copy, RotateCcw } from "lucide-react";
import { useId, type ReactElement, type ReactNode } from "react";
import { cn } from "../cn.js";
import { Button, type ButtonProps } from "../coss/button.js";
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

export function AgentActionButton<Intent>({ action, onAction, variant = "outline", icon }: {
  action: AgentActionView<Intent>;
  onAction: (intent: Intent) => void;
  variant?: ButtonProps["variant"];
  icon?: ReactNode;
}) {
  const reasonId = useId();
  const disabled = action.availability === "disabled";
  const busy = action.availability === "in-progress";
  const label = busy ? action.busyLabel ?? action.label : action.label;
  return (
    <span className="inline-flex min-w-0 max-w-full flex-col items-start gap-(--ole-spacing-4)">
      <Button
        type="button"
        variant={variant}
        size={icon ? "icon-sm" : "sm"}
        className={icon ? "text-muted-foreground" : "h-auto max-w-full text-start whitespace-normal wrap-anywhere"}
        aria-label={icon ? label : undefined}
        title={icon ? label : undefined}
        aria-disabled={disabled || busy || undefined}
        aria-busy={busy || undefined}
        aria-describedby={disabled ? reasonId : undefined}
        onClick={(event) => {
          if (action.availability === "enabled") onAction(action.intent);
          else {
            event.preventDefault();
            event.stopPropagation();
          }
        }}
      >
        {icon ?? label}
      </Button>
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
  /** Uses accessible icon buttons for compact conversation footers. */
  iconOnly?: boolean;
  className?: string;
}

/** Sends copy and regeneration intents. The host supplies any permitted domain actions. */
export function MessageActions({ actions, onAction, domainActions, iconOnly = false, className }: MessageActionsProps): ReactElement | null {
  if (!actions.length && domainActions == null) return null;
  return (
    <div data-slot="ai-message-actions" className={cn("flex min-w-0 flex-wrap items-start", iconOnly ? "gap-1" : "gap-(--ole-spacing-8)", className)}>
      {actions.map((action) => <AgentActionButton key={actionKey(action.intent)} action={action} onAction={onAction}
        variant="ghost" icon={iconOnly ? (action.intent.kind === "copy" ? <Copy aria-hidden="true" /> : <RotateCcw aria-hidden="true" />) : undefined} />)}
      {domainActions}
    </div>
  );
}
