import type { ReactNode } from "react";
import type { AttachmentProps } from "./attachment.js";
import type {
  ComposerDraftAddress, ComposerReference, ComposerReferenceKey, ComposerSubmissionIdentity, ComposerSubmitIntent,
} from "./draft.js";
import type { AiStateTone, ConfirmationDecision, ConfirmationState, InlineCitationProps, ReasoningProps } from "./presentation.js";
import type { AiTaskStateChipProps } from "./task-state-chip.js";

export interface AgentMessageIdentity {
  readonly conversationId: string;
  readonly branchId: string;
  readonly messageId: string;
}

export interface AgentVisibilityFallback {
  readonly visibility: "unreadable" | "redacted" | "unavailable";
  readonly fallbackLabel?: string;
}

type ReadableAgentPart =
  | { type: "text"; format: "plain" | "markdown"; text: string }
  | { type: "reasoning"; phase: ReasoningProps["phase"]; text: string }
  | { type: "tool-call"; toolCall: AgentToolCall }
  | { type: "confirmation"; confirmation: AgentConfirmation }
  | { type: "citation"; citation: InlineCitationProps }
  | { type: "attachment"; attachment: AttachmentProps }
  | { type: "domain-slot"; context: AgentDomainContext };

export type AgentMessagePart = Readonly<{ key: string }> & (
  | (Readonly<{ visibility: "readable"; id?: string }> & Readonly<ReadableAgentPart>)
  | (AgentVisibilityFallback & Readonly<{ type: ReadableAgentPart["type"]; id?: never }>)
);

export type AgentMessage = Readonly<{ schemaVersion: 1; key: string }> & (
  | Readonly<{
      visibility: "readable";
      identity: AgentMessageIdentity;
      role: "user" | "assistant" | "system";
      sourceAttempt?: AgentAttemptIdentity;
      parts: readonly AgentMessagePart[];
    }>
  | AgentVisibilityFallback
);

export interface AgentMessageContentSlots {
  renderText?: (
    part: Extract<AgentMessagePart, { type: "text"; visibility: "readable" }>,
    message: AgentMessageIdentity,
  ) => ReactNode;
  renderFallback?: (fallback: AgentVisibilityFallback) => ReactNode;
}

export interface AgentRunIdentity {
  readonly conversationId: string;
  readonly branchId: string;
  readonly runId: string;
}

export interface AgentAttemptIdentity {
  readonly run: AgentRunIdentity;
  readonly attemptId: string;
}

export type AgentActionView<Intent> = Readonly<{ intent: Intent; label: string }> & (
  | Readonly<{ availability: "enabled" }>
  | Readonly<{ availability: "disabled"; reason: string }>
  | Readonly<{ availability: "in-progress"; busyLabel?: string }>
);

export type AgentGenerationAction =
  | Readonly<{ kind: "stop-generation"; attempt: AgentAttemptIdentity }>
  | Readonly<{ kind: "retry-attempt"; attempt: AgentAttemptIdentity }>
  | Readonly<{
      kind: "pause-receiving";
      run: AgentRunIdentity;
      observationId: string;
    }>
  | Readonly<{
      kind: "recover-observation";
      run: AgentRunIdentity;
      observationId: string;
    }>
  | Readonly<{ kind: "check-stop-receipt"; attempt: AgentAttemptIdentity; operationId: string }>
  | Readonly<{ kind: "check-run-receipt"; run: AgentRunIdentity }>
  | Readonly<{
      kind: "check-submission-receipt";
      submission: ComposerSubmissionIdentity;
    }>
  | Readonly<{
      kind: "resume-original-submission";
      submission: ComposerSubmissionIdentity;
    }>
  | Readonly<{ kind: "regenerate-message"; source: AgentMessageIdentity; sourceVersion: string }>;

export type AgentRunLifecycle = Readonly<{
  run: AgentRunIdentity;
  phase:
    | Readonly<{
        state: "unknown" | "queued" | "thinking" | "retrieving" | "analyzing" | "generating"
          | "completed" | "failed" | "cancelled" | "stopped" | "interrupted";
      }>
    | Readonly<{ state: "awaiting_human"; confirmation: AgentConfirmationIdentity }>;
  observation?: Readonly<{
    id: string;
    state: "receiving" | "paused-local" | "disconnected" | "paused-update-limit" | "ended" | "unknown";
    recovering?: boolean;
  }>;
  output?: Readonly<{
    message: AgentMessageIdentity;
    state: "none" | "streaming" | "partial" | "complete" | "unknown";
  }>;
  limits?: readonly ("length" | "budget")[];
}> & (
  | Readonly<{ attempt?: never; attemptDisposition?: never; serverStop?: never }>
  | Readonly<{
      attempt: AgentAttemptIdentity;
      attemptDisposition?: "current" | "ended";
      serverStop?: Readonly<{
        state: "requesting" | "dispatched" | "accepted" | "uncertain" | "stopped";
        checking?: boolean;
      }>;
    }>
);

export interface AgentStatusLabel {
  readonly key: string;
  readonly text: string;
  readonly tone: AiStateTone;
}

export interface AgentAnnouncement {
  readonly eventKey: string;
  readonly text: string;
}

export interface AgentRunProjection {
  readonly primary: Readonly<{
    key: string;
    props: Readonly<Pick<AiTaskStateChipProps, "state" | "label" | "motion"> & { announcement: "off" }>;
  }> | null;
  readonly labels: readonly AgentStatusLabel[];
  readonly actions: readonly AgentActionView<AgentGenerationAction>[];
  readonly announcements: readonly AgentAnnouncement[];
}

export interface AgentToolCallIdentity {
  readonly attempt: AgentAttemptIdentity;
  readonly toolCallId: string;
}

export interface AgentToolCall {
  readonly identity: AgentToolCallIdentity;
  readonly status: "input-streaming" | "running" | "output-available" | "failed" | "cancelled" | "unknown";
  readonly input?: Readonly<{ state: "partial" | "complete"; text: string }>;
  readonly output?: Readonly<{ state: "partial" | "complete"; text: string }>;
  readonly detail?: string;
}

export interface AgentConfirmationIdentity {
  readonly run: AgentRunIdentity;
  readonly confirmationId: string;
  readonly version: string;
}

export type AgentConfirmation = Readonly<{
  identity: AgentConfirmationIdentity;
  toolCall?: AgentToolCallIdentity;
}> & (
  | Readonly<{ state: ConfirmationState | "not-accepted" | "withdrawing" | "stopped" }>
  | Readonly<{ state: "uncertain" | "checking"; operation: "decision" | "withdrawal" }>
);

export type AgentConfirmationAction =
  | Readonly<{ kind: "decide"; target: AgentConfirmationIdentity; decision: ConfirmationDecision }>
  | Readonly<{ kind: "withdraw"; target: AgentConfirmationIdentity }>
  | Readonly<{
      kind: "check-approval-receipt";
      target: AgentConfirmationIdentity;
      operation: "decision" | "withdrawal";
      operationId: string;
    }>;

export type AgentMessageAction =
  | Readonly<{ kind: "copy"; source: AgentMessageIdentity }>
  | Extract<AgentGenerationAction, { kind: "regenerate-message" }>;

export interface AgentDomainContext {
  readonly id: string;
  readonly version: string;
  readonly permission: "allowed" | "denied" | "unavailable" | "stale-version";
  readonly source:
    | Readonly<{ kind: "message"; message: AgentMessageIdentity }>
    | Readonly<{ kind: "composer"; address: ComposerDraftAddress }>
    | Readonly<{ kind: "panel"; scopeId: string }>;
}

export interface AgentDomainAction {
  readonly actionId: string;
  readonly context: AgentDomainContext;
}

export interface AgentDomainSlots {
  renderer?: (context: AgentDomainContext) => ReactNode;
  actions?: (context: AgentDomainContext) => readonly AgentActionView<AgentDomainAction>[];
  onAction?: (intent: AgentDomainAction) => void;
  panel?: (context: AgentDomainContext, request: Readonly<{ panelId: string }>) => ReactNode;
  resolveReference?: (
    context: AgentDomainContext,
    key: ComposerReferenceKey,
  ) => Readonly<{ state: "available"; reference: ComposerReference }> |
       Readonly<{ state: "denied" | "unavailable" | "stale-version" }>;
  guardSubmission?: (
    context: AgentDomainContext,
    intent: ComposerSubmitIntent,
  ) => Readonly<{ state: "allowed" | "denied" | "unavailable" | "stale-version"; notice?: string }>;
}
