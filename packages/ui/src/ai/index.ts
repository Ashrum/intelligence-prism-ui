export { Attachment, type AttachmentProps, type AttachmentIdentity } from "./attachment.js";
export { Composer, type ComposerChangeReason, type ComposerCommand, type ComposerProps } from "./composer.js";
export {
  AdminComposer, AgentComposer, ResearchComposer, TeachingComposer,
  type AgentComposerPreset, type AgentComposerProps, type AgentComposerReceiptHandle,
} from "./agent-composer.js";
export type { ComposerMentionSources } from "./composer-mentions.js";
export type { ComposerSubmitKey } from "./coss/use-composer-editor.js";
export {
  captureComposerSubmission, clearAcceptedComposerDraft,
  type ComposerAttachment, type ComposerDraft, type ComposerDraftAddress, type ComposerPart,
  type ComposerReceipt, type ComposerReference, type ComposerReferenceKey, type ComposerReferenceResolver,
  type ComposerSubmissionIdentity, type ComposerSubmissionOptions, type ComposerSubmitIntent,
} from "./draft.js";
export {
  MessageScroller, type MessageScrollerHandle, type MessageScrollerPosition, type MessageScrollerProps,
  type MessageScrollerRow,
} from "./message-scroller.js";
export {
  AiStateChip, CodeBlock, Confirmation, InlineCitation, Message, Reasoning, Tool, Trace,
  type AiStateChipProps, type AiStateTone, type CodeBlockProps, type ConfirmationDecision,
  type ConfirmationProps, type ConfirmationState, type InlineCitationProps, type MessageProps,
  type ReasoningProps, type ToolProps, type TraceProps,
} from "./presentation.js";
export { AiTaskStateChip, type AiTaskStateChipState, type AiTaskStateChipProps } from "./task-state-chip.js";
export { GenerationControls, MessageActions, type GenerationControlsProps, type MessageActionsProps } from "./agent-actions.js";
export type {
  AgentActionView, AgentAnnouncement, AgentAttemptIdentity, AgentConfirmation, AgentConfirmationAction,
  AgentConfirmationIdentity, AgentDomainAction, AgentDomainContext, AgentDomainSlots, AgentGenerationAction,
  AgentMessageAction, AgentMessageContentSlots, AgentMessageIdentity, AgentMessagePart,
  AgentRunIdentity, AgentRunLifecycle, AgentRunProjection, AgentStatusLabel, AgentToolCall,
  AgentToolCallIdentity, AgentVisibilityFallback,
} from "./agent-contract.js";

export type {
  AgentPartRenderer, ApprovalDecision, BlastRadiusItem, ConfidenceLevel, ExecutionTraceState, StageStateDelta, ToolCallState,
} from "./contracts.js";
export {
  AgentThread, type AgentThreadProps, type AgentThreadEmptyProps, type AgentThreadScrollButtonProps,
  type AgentThreadViewportProps,
} from "./primitives/agent-thread.js";
export {
  AgentMessage, type AgentMessageProps, type AgentMessageHeaderProps, type AgentMessageBodyProps,
  type AgentMessagePartsProps, type AgentMessageActionsProps,
} from "./primitives/agent-message.js";
export {
  PromptSuggestions, type PromptSuggestion, type PromptSuggestionsProps, type PromptSuggestionsItemProps,
} from "./primitives/prompt-suggestions.js";

export {
  PromptComposer, type PromptComposerProps, type PromptComposerOption, type PromptComposerOptionKind,
  type PromptComposerGeneration, type PromptComposerInputProps, type PromptComposerSlotProps,
  type PromptComposerButtonProps, type PromptComposerCommandTriggerProps,
} from "./primitives/prompt-composer.js";
export {
  ExecutionTrace, type ExecutionTraceProps, type ExecutionTraceStripProps, type ExecutionTraceSectionProps,
} from "./primitives/execution-trace.js";
export {
  ToolCallCard, type ToolCallCardProps, type ToolCallCardHeaderProps, type ToolCallCardSectionProps,
} from "./primitives/tool-call-card.js";

export {
  ApprovalGate, type ApprovalGateProps, type ApprovalGateState, type ApprovalGateIntent,
  type ApprovalGateDiffProps, type ApprovalGateBlastRadiusProps,
} from "./primitives/approval-gate.js";
export { ConfidenceBadge, type ConfidenceBadgeProps } from "./primitives/confidence-badge.js";
export {
  EvidencePopover, type EvidencePopoverProps, type EvidencePopoverTriggerProps, type EvidencePopoverContentProps,
} from "./primitives/evidence-popover.js";

export { SourcesBar, type SourcesBarProps, type SourcesBarGroupProps, type SourcesBarPillProps } from "./primitives/sources-bar.js";
export {
  AgentStageLayout, type AgentStageLayoutProps, type AgentStageLayoutPaneProps, type AgentStageLayoutHandleProps,
  type AgentStageLayoutToggleState,
} from "./primitives/agent-stage-layout.js";
export {
  StageArtifactShell, type StageArtifactShellProps, type StageArtifactStatus, type StageArtifactHeaderProps,
  type StageArtifactSlotProps, type StageArtifactFooterProps,
} from "./primitives/stage-artifact-shell.js";
