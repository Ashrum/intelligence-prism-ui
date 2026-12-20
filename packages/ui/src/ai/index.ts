export { ThreadOutline, type ThreadOutlineItem, type ThreadOutlineProps } from "./primitives/thread-outline.js";
export { AgentComposerInfoPopup } from "./composer-info-popup.js";
export { Attachment, LocalAttachmentPreview, type AttachmentProps, type AttachmentIdentity, type LocalAttachmentPreviewProps } from "./attachment.js";
export { Composer, type ComposerChangeReason, type ComposerCommand, type ComposerContextItem, type ComposerProps, type ComposerQueuedMessage } from "./composer.js";
export {
  AdminComposer, AgentComposer, ResearchComposer, TeachingComposer,
  type AgentComposerPreset, type AgentComposerProps, type AgentComposerReceiptHandle,
} from "./agent-composer.js";
export type {
  AgentComposerControls, AgentComposerModel, AgentComposerModelSelection,
  AgentComposerOption, AgentComposerSource, AgentComposerTool, AgentComposerVoiceControl,
} from "./agent-composer-controls.js";
export type { AgentComposerContextUsage, AgentComposerUsage, AgentComposerUsageLimit } from "./agent-composer-usage.js";
export type { ComposerMentionSources } from "./composer-mentions.js";
export type { ComposerSubmitKey } from "./coss/use-composer-editor.js";
export {
  captureComposerSubmission, clearAcceptedComposerDraft,
  type ComposerAttachment, type ComposerDraft, type ComposerDraftAddress, type ComposerPart,
  type ComposerReceipt, type ComposerReference, type ComposerReferenceKey, type ComposerReferenceResolver, type ComposerRequestOptions,
  type ComposerSubmissionIdentity, type ComposerSubmissionOptions, type ComposerSubmitIntent,
} from "./draft.js";
export {
  MessageScroller, MessageScrollerEndButton, MessageScrollerWithSlots,
  type MessageScrollerEndButtonProps, type MessageScrollerHandle, type MessageScrollerPosition,
  type MessageScrollerProps, type MessageScrollerReadingState, type MessageScrollerRow, type MessageScrollerSlots,
} from "./message-scroller.js";
export {
  AiStateChip, CodeBlock, Confirmation, ConfirmationFrame, InlineCitation, Reasoning, Tool,
  type AiStateChipProps, type AiStateTone, type AiStatusAppearance, type CodeBlockProps, type ConfirmationDecision,
  type ConfirmationFrameProps, type ConfirmationProps, type ConfirmationState, type InlineCitationProps,
  type ReasoningProps, type ToolProps,
} from "./presentation.js";
export { Message, MessageFrame, type MessageFrameProps, type MessageProps, type MessageUserBubbleTone } from "./message-frame.js";
export { Trace } from "./primitives/trace.js";
export type { TraceProps } from "./primitives/trace-frame.js";
export { AiTaskStateChip, type AiTaskStateChipState, type AiTaskStateChipProps } from "./task-state-chip.js";
export { AiMotionMatrix, type AiMotionMatrixProps } from "./primitives/ai-motion-matrix.js";
export {
  computeMotionMatrixFrame, motionMatrixIsAnimating, motionMatrixRestingAlpha, motionMatrixSizes,
  motionMatrixStates, motionMatrixTransitionMs,
  type AiMotionMatrixShape, type AiMotionMatrixSize, type AiMotionMatrixState, type MotionMatrixDot, type MotionMatrixFrameOptions,
} from "./primitives/ai-motion-matrix-frame.js";
export { GenerationControls, MessageActions, MessageActionIcon, MessageMetadata, type GenerationControlsProps, type MessageActionsProps } from "./agent-actions.js";
export type {
  AgentActionView, AgentAnnouncement, AgentAttemptIdentity, AgentConfirmation, AgentConfirmationAction,
  AgentConfirmationIdentity, AgentDomainAction, AgentDomainContext, AgentDomainSlots, AgentGenerationAction,
  AgentMessageAction, AgentMessageContentSlots, AgentMessageIdentity, AgentMessagePart,
  AgentRunIdentity, AgentRunLifecycle, AgentRunProjection, AgentStatusLabel, AgentToolCall,
  AgentToolCallIdentity, AgentVisibilityFallback,
} from "./agent-contract.js";
export {
  AgentThread, type AgentThreadEmptyProps, type AgentThreadProps, type AgentThreadScrollButtonProps,
  type AgentThreadViewportProps,
} from "./primitives/agent-thread.js";
export {
  AgentMessage, type AgentMessageActionsProps, type AgentMessagePartsProps, type AgentMessageProps, type AgentPartRenderer,
} from "./primitives/agent-message.js";
export { ConfidenceBadge, type ConfidenceBadgeProps, type ConfidenceLevel } from "./primitives/confidence-badge.js";
export {
  PromptSuggestions, type PromptSuggestion, type PromptSuggestionsItemProps, type PromptSuggestionsProps,
} from "./primitives/prompt-suggestions.js";
export {
  EvidencePopover, type EvidencePopoverProps, type EvidencePopoverTriggerProps, type EvidencePopoverContentProps,
} from "./primitives/evidence-popover.js";
export {
  ExecutionTrace, type ExecutionTraceProps, type ExecutionTraceSectionProps, type ExecutionTraceState,
} from "./primitives/execution-trace.js";
export type { ToolPayloadField } from "./primitives/tool-payload.js";
export { ToolChain, type ToolChainProps } from "./primitives/tool-chain.js";
export {
  ToolCallCard, type ToolCallCardProps, type ToolCallCardSectionProps, type ToolCallState,
} from "./primitives/tool-call-card.js";
export {
  ApprovalGate, type ApprovalDecision, type ApprovalGateBlastRadiusProps, type ApprovalGateDiffProps,
  type ApprovalGateIntent, type ApprovalGateProps, type ApprovalGateState, type BlastRadiusItem,
} from "./primitives/approval-gate.js";

export { SourcesBar, type SourcesBarProps, type SourcesBarGroupProps, type SourcesBarPillProps, type CitationSource, type SourceSelection } from "./primitives/sources-bar.js";

export { Queue, type QueueItem, type QueueProps } from "./primitives/queue.js";
export {
  Questionnaire, type QuestionnaireAnswer, type QuestionnaireAnswers, type QuestionnaireItem,
  type QuestionnaireProps, type QuestionnaireValue,
} from "./primitives/questionnaire.js";
export { Artifact, type ArtifactProps } from "./primitives/artifact.js";
export { Branch, type BranchProps, type BranchVersion } from "./primitives/branch.js";
export { Plan, Task, type PlanProps, type PlanStep, type TaskProps } from "./primitives/plan.js";
export {
  ModelSelector, type ModelSelectorGroup, type ModelSelectorModels, type ModelSelectorOption, type ModelSelectorProps, type ModelSelectorSetting,
} from "./primitives/model-selector.js";

export { Marker, Checkpoint, type MarkerProps, type CheckpointProps } from "./primitives/checkpoint.js";
export { ChainOfThought, Subagent, type ChainOfThoughtProps, type SubagentProps, type RunStep } from "./primitives/run-summary.js";
export { Terminal, StackTrace, TestResults, type TerminalProps, type StackTraceProps, type StackFrame,
  type TestResultsProps, type TestSuite } from "./primitives/diagnostics.js";
export { TodoQueue, type TodoQueueProps } from "./primitives/todo-queue.js";
