import type { ReactNode } from "react";
import { PortalScope } from "@ole/ui";
import { DialogPopup } from "@ole/ui/scoped-overlays";
import {
  AiStateChip, AiTaskStateChip, Attachment, CodeBlock, Composer, Confirmation, GenerationControls,
  InlineCitation, Message, MessageActions, MessageScroller, Reasoning, Tool, Trace,
  captureComposerSubmission, clearAcceptedComposerDraft,
  type AgentActionView, type AgentAnnouncement, type AgentAttemptIdentity, type AgentConfirmation,
  type AgentConfirmationAction, type AgentConfirmationIdentity, type AgentDomainAction, type AgentDomainContext,
  type AgentDomainSlots, type AgentGenerationAction, type AgentMessage, type AgentMessageAction,
  type AgentMessageContentSlots, type AgentMessageIdentity, type AgentMessagePart, type AgentRunIdentity,
  type AgentRunLifecycle, type AgentRunProjection, type AgentStatusLabel, type AgentToolCall,
  type AgentToolCallIdentity, type AgentVisibilityFallback, type AiStateChipProps, type AiStateTone,
  type AiTaskStateChipProps, type AiTaskStateChipState, type AttachmentIdentity, type AttachmentProps,
  type CodeBlockProps, type ComposerAttachment, type ComposerChangeReason, type ComposerCommand,
  type ComposerDraft, type ComposerDraftAddress, type ComposerPart, type ComposerProps, type ComposerReceipt,
  type ComposerReference, type ComposerReferenceKey, type ComposerReferenceResolver, type ComposerSubmissionIdentity,
  type ComposerSubmitIntent, type ConfirmationDecision, type ConfirmationProps, type ConfirmationState,
  type GenerationControlsProps, type InlineCitationProps, type MessageActionsProps, type MessageProps,
  type MessageScrollerHandle, type MessageScrollerPosition, type MessageScrollerProps, type MessageScrollerRow,
  type ReasoningProps, type ToolProps, type TraceProps,
} from "@ole/ui/ai";

export type PublicAgentTypes = [
  AgentActionView<AgentGenerationAction>, AgentAnnouncement, AgentAttemptIdentity, AgentConfirmation,
  AgentConfirmationAction, AgentConfirmationIdentity, AgentDomainAction, AgentDomainContext, AgentDomainSlots,
  AgentGenerationAction, AgentMessage, AgentMessageAction, AgentMessageContentSlots, AgentMessageIdentity,
  AgentMessagePart, AgentRunIdentity, AgentRunLifecycle, AgentRunProjection, AgentStatusLabel, AgentToolCall,
  AgentToolCallIdentity, AgentVisibilityFallback, AiStateChipProps, AiStateTone, AiTaskStateChipProps,
  AiTaskStateChipState, AttachmentIdentity, AttachmentProps, CodeBlockProps, ComposerAttachment,
  ComposerChangeReason, ComposerCommand, ComposerDraft, ComposerDraftAddress, ComposerPart, ComposerProps,
  ComposerReceipt, ComposerReference, ComposerReferenceKey, ComposerReferenceResolver, ComposerSubmissionIdentity,
  ComposerSubmitIntent, ConfirmationDecision, ConfirmationProps, ConfirmationState, GenerationControlsProps,
  InlineCitationProps, MessageActionsProps, MessageProps, MessageScrollerHandle, MessageScrollerPosition,
  MessageScrollerProps<MessageScrollerRow>, ReasoningProps, ToolProps, TraceProps,
];

export {
  AiStateChip, AiTaskStateChip, Attachment, CodeBlock, Composer, Confirmation, DialogPopup, GenerationControls,
  InlineCitation, Message, MessageActions, MessageScroller, PortalScope, Reasoning, Tool, Trace,
  captureComposerSubmission, clearAcceptedComposerDraft,
};
export type { AgentAnnouncement, AgentRunProjection, AgentStatusLabel, ConfirmationProps, ConfirmationState };

declare module "@ole/ui/ai" {
  interface ConfirmationProps { oldConsumerNote?: string }
  interface ComposerProps { oldConsumerMode?: "teacher" }
  interface MessageProps { oldConsumerMetadata?: string }
  interface MessageScrollerProps<Row extends MessageScrollerRow> { oldConsumerRows?: readonly Row[] }
}

type Same<Left, Right> = (<T>() => T extends Left ? 1 : 2) extends (<T>() => T extends Right ? 1 : 2) ? true : false;
type Check<Condition extends true> = Condition;
type RequiredKeys<Props> = { [Key in keyof Props]-?: {} extends Pick<Props, Key> ? never : Key }[keyof Props];
type SignatureChecks = [
  Check<Same<RequiredKeys<ConfirmationProps>, "title" | "state" | "statusLabel" | "onDecision">>,
  Check<Same<RequiredKeys<ComposerProps>, "draft" | "onPartsChange" | "onSubmit" | "resolveReference">>,
  Check<Same<RequiredKeys<MessageScrollerProps<MessageScrollerRow>>, "conversationKey" | "rows" | "renderRow">>,
  Check<Same<RequiredKeys<AiTaskStateChipProps>, "state" | "label">>,
  Check<Same<ConfirmationDecision, "approve" | "deny">>,
  Check<Same<ConfirmationProps["onDecision"], (decision: ConfirmationDecision) => void>>,
  Check<Same<ComposerChangeReason, "input" | "selection" | "history" | "reset">>,
  Check<Same<ComposerProps["onPartsChange"], (parts: readonly ComposerPart[], reason: ComposerChangeReason) => void>>,
  Check<Same<ComposerProps["onSubmit"], (intent: ComposerSubmitIntent) => void | Promise<void>>>,
  Check<Same<ComposerReferenceResolver, (key: ComposerReferenceKey) => ComposerReference | null>>,
  Check<Same<MessageScrollerProps<MessageScrollerRow>["renderRow"], (row: MessageScrollerRow, index: number) => ReactNode>>,
  Check<Same<Extract<AttachmentProps, { state: "available" }>["onPreview"], (identity: AttachmentIdentity, trigger: HTMLButtonElement) => void>>,
  Check<Same<typeof captureComposerSubmission, (draft: ComposerDraft, submissionId: string) => ComposerSubmitIntent>>,
  Check<Same<typeof clearAcceptedComposerDraft, (draft: ComposerDraft, pending: ComposerSubmissionIdentity, receipt: ComposerReceipt) => ComposerDraft>>,
  Check<Same<NonNullable<AgentRunProjection["primary"]>["props"]["announcement"], "off">>,
];
export type { SignatureChecks };

export const oldApprovalLabels: Record<ConfirmationState, string> = {
  pending: "Pending", submitting: "Submitting", approved: "Approved", denied: "Denied",
  failed: "Failed", unavailable: "Unavailable",
};

export function oldApprovalState(state: ConfirmationState): string {
  switch (state) {
    case "pending": return "Pending";
    case "submitting": return "Submitting";
    case "approved": return "Approved";
    case "denied": return "Denied";
    case "failed": return "Failed";
    case "unavailable": return "Unavailable";
    default: {
      const handled: never = state;
      return handled;
    }
  }
}

export function oldConsumer(draft: ComposerDraft) {
  return <>
    <Composer draft={draft} resolveReference={() => null} onPartsChange={() => {}} onSubmit={() => {}} oldConsumerMode="teacher" />
    <Confirmation title="Approval" state="pending" statusLabel="Pending" onDecision={() => {}} oldConsumerNote="Approval" />
    <Message id="old-message" oldConsumerMetadata="legacy" footer="Footer">Body</Message>
    <MessageScroller conversationKey="conversation" rows={[{ id: "row", text: "Body" }]} renderRow={(row) => row.text} oldConsumerRows={[]} />
    <Attachment state="unavailable" />
    <Trace title="Trace">Trace body</Trace>
    <Tool title="Tool" state={{ label: "Ready" }} />
    <InlineCitation label="Citation" />
    <CodeBlock code="const x = 1;" />
  </>;
}

export function rejectProjectionMutations(projection: AgentRunProjection, label: AgentStatusLabel, event: AgentAnnouncement) {
  // @ts-expect-error Public projections are readonly.
  projection.primary = null;
  // @ts-expect-error Public projection arrays are readonly.
  projection.labels.push(label);
  // @ts-expect-error Public projection arrays are readonly.
  projection.actions.pop();
  // @ts-expect-error Public projection arrays are readonly.
  projection.announcements.push(event);
  // @ts-expect-error Public label fields are readonly.
  label.text = "Modified";
  // @ts-expect-error Public announcement fields are readonly.
  event.eventKey = "modified";

  if (projection.primary) {
    // @ts-expect-error The primary marker is readonly.
    projection.primary.key = "replacement";
    // @ts-expect-error The primary marker props are readonly.
    projection.primary.props.label = "Modified";
  }
}
