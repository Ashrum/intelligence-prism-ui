"use client";

import { ArrowUp, CircleAlert, ChevronDown, ChevronUp, FileIcon, ListPlus, Maximize2, Minimize2, Pencil, Square, SquareTerminal, Trash2, X } from "lucide-react";
import { useCallback, useId, useRef, useState, type ComponentProps, type CSSProperties, type MouseEvent, type ReactElement, type ReactNode, type Ref } from "react";
import { cn } from "../cn.js";
import { Badge } from "../coss/badge.js";
import { Button } from "../coss/button.js";
import { Collapsible, CollapsiblePanel, CollapsibleTrigger } from "../coss/collapsible.js";
import { Kbd } from "../coss/kbd.js";
import { Popover, PopoverClose, PopoverDescription, PopoverTrigger } from "../coss/popover.js";
import { Tooltip, TooltipPopup, TooltipTrigger } from "../coss/tooltip.js";
import { FileUpload, filterSelectedFiles, type FileRejection, type FileUploadPicker } from "../particles/file-upload.js";
import {
  attachmentMediaKind, AttachmentTileContents, attachmentTileClassName, attachmentTileTriggerClassName,
  AudioAttachmentTile, audioTileClassName, ComposerAttachmentPreview, ImageAttachmentTile, imageTileClassName,
} from "./composer-attachment-preview.js";
import { captureFilePaste, queueActions } from "./composer-interactions.js";
import { AiStateChip } from "./presentation.js";
import { AgentComposerInfoPopup } from "./composer-info-popup.js";
import {
  Composer as CossComposer, ComposerActions, ComposerInput, ComposerItem,
  ComposerList, ComposerPopup, ComposerStatus, ComposerSubmit, ComposerToken,
  type ComposerChangeDetails, type ComposerTrigger,
} from "./coss/composer.js";
import { referenceToken, tokenReferenceKey, type ComposerClipboardPolicy } from "./coss/composer-clipboard.js";
import { getPastedText, pastedTextToken, type ComposerItemValue, type ComposerValue } from "./coss/composer-document.js";
import { useComposerEditorContext } from "./coss/composer-editor.js";
import type { ComposerSubmitKey } from "./coss/use-composer-editor.js";
import { useComposerMentions, type ComposerMentionSources } from "./composer-mentions.js";
import {
  captureComposerSubmission, composerRevisionKey, hasAvailableComposerReferences, resolveFixedReference,
  type ComposerAttachment, type ComposerDraft, type ComposerPart, type ComposerReference, type ComposerReferenceKey,
  type ComposerReferenceResolver, type ComposerRequestOptions, type ComposerSubmissionOptions, type ComposerSubmitIntent,
} from "./draft.js";

export interface ComposerCommand {
  id: string;
  label: string;
  disabled?: boolean;
  description?: string;
  searchTerms?: readonly string[];
}

export type ComposerChangeReason = ComposerChangeDetails["reason"];

export interface ComposerQueuedMessage {
  id: string;
  text: string;
  status?: "queued" | "sending" | "paused" | "locked";
  statusReason?: string;
  scopeLabel?: string;
  scopeUnavailable?: boolean;
  disabled?: boolean;
  onResume?: (id: string) => void;
  onSteer?: (id: string) => void;
  steerDisabled?: boolean;
  onEdit?: (id: string) => void;
  onWithdraw?: (id: string) => void;
}

const recoveryButtonStyle = "text-ui-hint font-medium pointer-coarse:min-h-11";
const defaultLabels = {
  input: "消息",
  placeholder: "输入消息，使用 @ 引用或 / 选择命令",
  send: "发送",
  addFiles: "添加附件",
  attachments: "待发送附件",
  checking: "待核对",
  uploading: "上传中",
  ready: "已就绪",
  failed: "上传失败",
  unavailableReference: "引用不可用",
  unavailableReferenceHint: "",
  submitFailed: "发送失败，草稿已保留",
  suggestions: "建议",
  context: "本次范围",
  contextOverflow: (count: number) => `查看其余 ${count} 项范围`,
  referenceSuggestions: "引用材料",
  commandSuggestions: "快捷命令",
  commandEmpty: "没有找到匹配的命令",
  previewAttachment: (name: string) => `预览 ${name}`,
  removeAttachment: (name: string) => `移除 ${name}`,
  retryAttachment: (name: string) => `重试 ${name}`,
  replaceAttachment: (name: string) => `替换 ${name}`,
  attachmentFailureDetails: (name: string) => `查看上传失败详情 ${name}`,
  retryAttachments: "重试失败附件",
  textOnly: "忽略失败附件，仅发文本",
  keepAttachments: "附件留在草稿",
  keepReferencesAndAttachments: "引用及附件留在草稿",
  mentionLoading: "正在搜索引用",
  mentionEmpty: "没有找到可用引用",
  mentionFailed: "引用搜索失败",
  mentionRetry: "重试引用搜索",
  expandPaste: (count: number) => `展开粘贴文本（${count} 字符）`,
  collapsePaste: (count: number) => `收起粘贴文本（${count} 字符）`,
  expandDraft: "展开草稿",
  collapseDraft: "收起草稿",
  suggestionCount: (count: number) => `${count} 条建议，按方向键选择`,
};

export interface ComposerContextItem {
  id: string;
  label: string;
}

export interface ComposerProps {
  draft: ComposerDraft;
  onPartsChange: (parts: readonly ComposerPart[], reason: ComposerChangeReason) => void;
  onSubmit: (intent: ComposerSubmitIntent) => void | Promise<void>;
  createSubmissionId?: (draft: ComposerDraft) => string;
  references?: readonly ComposerReference[];
  mentionSources?: ComposerMentionSources;
  /** Let Shift+Enter and Shift+click insert an @ mention and keep its search open. */
  keepMentionsOpenOnShift?: boolean;
  commands?: readonly ComposerCommand[];
  resolveReference: ComposerReferenceResolver;
  canCopyReference?: (key: ComposerReferenceKey) => boolean;
  onCommand?: (command: ComposerCommand) => void;
  onAddFiles?: (files: readonly File[]) => void;
  onRejectFiles?: (files: readonly FileRejection[]) => void;
  onRemoveAttachment?: (id: string) => void;
  onRetryAttachment?: (id: string) => void;
  onReplaceAttachment?: (id: string, file: File) => void;
  /** Retrieve a locally retained file for an attachment in the built-in list. */
  getAttachmentPreviewFile?: (attachment: ComposerAttachment) => File | undefined;
  renderAttachments?: (attachments: readonly ComposerAttachment[]) => ReactNode;
  accept?: string;
  maxFileSize?: number;
  disabled?: boolean;
  readOnly?: boolean;
  submitDisabled?: boolean;
  submitVariant?: "ai" | "default";
  submitOnEnter?: ComposerSubmitKey;
  renderSubmit?: ComponentProps<typeof ComposerSubmit>["render"];
  submitContent?: ReactNode;
  /** queueAsSend adds a plain-text submit arrow next to Stop. Click and Enter share the guarded onSubmit. */
  activeGeneration?: { onStop: () => void; stopping?: boolean; queueLabel?: string; queueAsSend?: boolean };
  /** Read-only queue for the active draft's conversation. The host owns delivery and removal. */
  queuedMessages?: readonly ComposerQueuedMessage[];
  /** Non-submit actions for the next draft. Rendered outside the current submission form. */
  draftActions?: ReactNode;
  onSendQueuedMessage?: (message: ComposerQueuedMessage) => void;
  onEditQueuedMessage?: (message: ComposerQueuedMessage) => void;
  onRemoveQueuedMessage?: (message: ComposerQueuedMessage) => void;
  pasteAsFileThreshold?: number;
  /** The dock follows its container width and retains the single Composer submit path. */
  appearance?: "conversation" | "dock";
  contextItems?: readonly ComposerContextItem[];
  maxInputHeight?: string | number;
  onEscape?: () => void;
  portalReady?: boolean;
  labels?: Partial<typeof defaultLabels>;
  inputRef?: Ref<HTMLDivElement>;
  className?: string;
  /** Optional non-submit controls for the host's generation actions. */
  generationControls?: ReactNode;
  /** Defaults to `internal`. Use `host` when the host handles and announces submission results. */
  submissionFeedback?: "internal" | "host";
}

export function Composer(props: ComposerProps) {
  return <ComposerSurface {...props} />;
}

interface ComposerSurfaceProps extends ComposerProps {
  allowTextOnlySubmit?: boolean;
  expandableEditor?: boolean;
  detailedSuggestions?: boolean;
  renderTools?: ReactNode;
  renderSelectedTools?: ReactNode;
  renderTrailingTools?: ReactNode;
  renderSubmissionTools?: ReactNode;
  renderContentSources?: (label: string, disabled: boolean, picker?: FileUploadPicker) => ReactElement;
  requestOptions?: ComposerRequestOptions;
  isSubmissionPending?: (draft: ComposerDraft) => boolean;
  guardSubmission?: (intent: ComposerSubmitIntent) => { allowed: boolean; notice?: string };
}

export function ComposerSurface({
  draft, onPartsChange, onSubmit, createSubmissionId, references = [], mentionSources, keepMentionsOpenOnShift, commands = [],
  resolveReference, canCopyReference, onCommand, onAddFiles, onRejectFiles, onRemoveAttachment, onRetryAttachment,
  onReplaceAttachment, getAttachmentPreviewFile, renderAttachments,
  accept = "image/*,audio/*,application/pdf,.pdf", maxFileSize, disabled, readOnly, submitDisabled,
  submitVariant = "default", submitOnEnter = "desktop", portalReady = false, labels, inputRef, className,
  generationControls, submissionFeedback = "internal", allowTextOnlySubmit, expandableEditor, detailedSuggestions, renderTools,
  renderSelectedTools, renderTrailingTools, renderSubmissionTools, renderContentSources, requestOptions, isSubmissionPending, guardSubmission,
  pasteAsFileThreshold, appearance, contextItems, maxInputHeight, onEscape, renderSubmit, submitContent, activeGeneration,
  queuedMessages, draftActions, onSendQueuedMessage, onEditQueuedMessage, onRemoveQueuedMessage,
}: ComposerSurfaceProps) {
  const copy = { ...defaultLabels, ...labels };
  const showInternalFeedback = submissionFeedback === "internal";
  const statusId = useId();
  const editorId = useId();
  const form = useRef<HTMLFormElement>(null);
  const textOnlyDescription = useId();
  const replacementInput = useRef<HTMLInputElement>(null);
  const replacementId = useRef<string | null>(null);
  const replacementFocus = useRef<HTMLElement | null>(null);
  const pending = useRef(new Set<string>());
  const [submitting, setSubmitting] = useState<ReadonlySet<string>>(new Set());
  const [failedRevisions, setFailedRevisions] = useState<ReadonlyMap<string, number>>(() => new Map());
  const [guardNotice, setGuardNotice] = useState<{ key: string; address: string; text: string }>();
  const [pasteView, setPasteView] = useState<PasteView>();
  const [overflowingAddress, setOverflowingAddress] = useState<string>();
  const [expandedEditor, setExpandedEditor] = useState<{ address: string; compactHeight: number }>();
  const dragDepth = useRef(0);
  const [isDraggingFiles, setIsDraggingFiles] = useState(false);
  const { scopeKey, sessionId, branchId, draftId } = draft.address;
  const addressKey = JSON.stringify([scopeKey, sessionId, branchId, draftId]);
  const revisionKey = composerRevisionKey(draft);
  const draftExpanded = expandableEditor && expandedEditor?.address === addressKey;
  const compactHeight = draftExpanded ? expandedEditor?.compactHeight : undefined;
  const showDraftExpansion = expandableEditor && overflowingAddress === addressKey;
  const measureDraftScroll = useCallback((viewportHeight: number, contentHeight: number) => {
    const hasOverflow = contentHeight > (compactHeight ?? viewportHeight) + 1;
    setOverflowingAddress(hasOverflow ? addressKey : undefined);
    if (!hasOverflow && compactHeight !== undefined) setExpandedEditor(undefined);
  }, [addressKey, compactHeight]);
  const clipboard: ComposerClipboardPolicy = { resolveReference, canCopyReference, unavailableReferenceLabel: copy.unavailableReference };
  let visiblePastes = pasteView?.address === addressKey ? pasteView.parts : undefined;
  if (pasteView && (pasteView.address !== addressKey || pasteView.revision < draft.revision)) {
    // An attachment or another host update can advance the draft without editing a paste.
    const retained = new Map(Array.from(visiblePastes ?? []).filter(([index, paste]) => {
      const part = draft.parts[index];
      return part?.type === "text" && part.text === paste.text;
    }));
    visiblePastes = retained.size ? retained : undefined;
    setPasteView(visiblePastes ? { address: addressKey, revision: draft.revision, parts: visiblePastes } : undefined);
  } else if (pasteView && pasteView.revision > draft.revision) {
    visiblePastes = undefined;
  }
  const editorValue = draft.parts.map((part, index) => {
    if (part.type !== "text") return referenceToken(part, clipboard);
    const paste = visiblePastes?.get(index);
    return paste?.collapsed && part.text === paste.text ? pastedTextToken(paste.id, part.text) : part;
  });
  const missingReference = !hasAvailableComposerReferences(draft.parts, resolveReference);
  const hasUnreadyAttachments = draft.attachments.some(({ status }) => status !== "ready");
  const failedCount = draft.attachments.filter(({ status }) => status === "failed").length;
  const failedAttachments = failedCount > 0;
  const hasText = draft.parts.some((part) => part.type === "text" && Boolean(part.text.trim()));
  const hasReferences = draft.parts.some((part) => part.type === "reference");
  const awaitingReceipt = isSubmissionPending?.(draft);
  const directQueue = activeGeneration?.queueAsSend;
  const queueBlocked = directQueue && (!activeGeneration.queueLabel || !hasText || draft.attachments.length > 0 ||
    draft.parts.some(part => part.type !== "text"));
  const blocked = submitDisabled || queueBlocked || awaitingReceipt || submitting.has(revisionKey);
  const mentions = useComposerMentions(addressKey, portalReady && !disabled && !readOnly ? mentionSources : undefined);
  const mentionStatus = mentions.query && mentionSources ? mentions.result?.status ?? "loading" : undefined;
  function referenceItems(keys: readonly ComposerReference[]) {
    const items = new Map<string, ComposerItemValue>();
    for (const key of keys) {
      const reference = resolveFixedReference(key, resolveReference);
      if (!reference) continue;
      const token = referenceToken(reference, clipboard);
      items.set(token.id, {
        ...token,
        description: reference.sourceLabel,
        badge: reference.typeLabel,
        searchTerms: [reference.id, reference.version, ...(reference.searchTerms ?? [])],
      });
    }
    return [...items.values()];
  }
  const triggers: ComposerTrigger[] = [];
  const suggestedReferences = portalReady ? referenceItems(mentionSources ? mentions.result?.references ?? [] : references) : [];
  if (portalReady && mentionSources) {
    triggers.push({
      character: "@",
      items: mentionStatus === "error" ? [{ id: "retry-reference-search", label: copy.mentionRetry, type: "retry" }] : suggestedReferences,
      status: mentionStatus,
      queryKey: mentions.query?.key,
      filter: null,
      showEmpty: true,
    });
  } else if (portalReady && references.length) {
    triggers.push({ character: "@", items: suggestedReferences, filter: detailedSuggestions ? matchesSuggestion : undefined });
  }
  if (portalReady && onCommand && commands.length) {
    triggers.push({
      character: "/",
      items: commands.map((command) => ({ ...command, type: "action" })),
      filter: matchesSuggestion,
      showEmpty: detailedSuggestions,
    });
  }

  function changeParts(next: ComposerValue, reason: ComposerChangeReason) {
    const parts: ComposerPart[] = [];
    const pasted = new Map<number, PastePart>();
    for (const part of next) {
      if (part.type === "text") {
        const previousPaste = visiblePastes?.get(parts.length);
        if (previousPaste && !previousPaste.collapsed && previousPaste.text === part.text) {
          pasted.set(parts.length, previousPaste);
        }
        parts.push(part);
        continue;
      }
      const text = getPastedText(part);
      if (text !== undefined) {
        pasted.set(parts.length, { id: part.id, text, collapsed: true });
        parts.push({ type: "text", text });
        continue;
      }
      const key = tokenReferenceKey(part);
      if (key) parts.push({ type: "reference", ...key });
    }
    if (pasted.size || visiblePastes?.size) {
      setPasteView({ address: addressKey, revision: draft.revision + 1, parts: pasted });
    }
    onPartsChange(parts, reason);
  }

  function togglePaste(index: number, paste: PastePart, control: HTMLButtonElement) {
    control.closest("form")?.querySelector<HTMLElement>('[data-slot="composer-input"]')?.focus({ preventScroll: true });
    const parts = new Map(visiblePastes).set(index, { ...paste, collapsed: !paste.collapsed });
    setPasteView({ address: addressKey, revision: draft.revision, parts });
  }

  async function submit(options?: ComposerSubmissionOptions) {
    if (disabled || readOnly || submitDisabled || queueBlocked || pending.current.has(revisionKey) || isSubmissionPending?.(draft)) return;
    if (options ? !allowTextOnlySubmit || !failedAttachments || !hasText : hasUnreadyAttachments) return;
    if (!options && !hasAvailableComposerReferences(draft.parts, resolveReference)) return;
    pending.current.add(revisionKey);
    setSubmitting(new Set(pending.current));
    setFailedRevisions((current) => {
      if (current.get(addressKey) !== draft.revision) return current;
      const next = new Map(current);
      next.delete(addressKey);
      return next;
    });
    try {
      const intent = captureComposerSubmission(draft, createSubmissionId?.(draft) ?? crypto.randomUUID(), {
        ...options, selection: requestOptions,
      });
      if (!options && !hasAvailableComposerReferences(intent.parts, resolveReference)) return;
      const approval = guardSubmission?.(intent);
      if (approval && !approval.allowed) {
        setGuardNotice({ key: revisionKey, address: addressKey, text: approval.notice ?? copy.submitFailed });
        return;
      }
      setGuardNotice(undefined);
      await onSubmit(intent);
    } catch {
      if (showInternalFeedback) {
        setFailedRevisions((current) => (current.get(addressKey) ?? -1) > draft.revision
          ? current
          : new Map(current).set(addressKey, draft.revision));
      }
    } finally {
      pending.current.delete(revisionKey);
      setSubmitting(new Set(pending.current));
    }
  }

  function addFiles(files: readonly File[]) {
    const { accepted, rejected } = filterSelectedFiles(files, accept, maxFileSize);
    if (rejected.length) onRejectFiles?.(rejected);
    if (accepted.length) onAddFiles?.(accepted);
  }

  const retryableIds = () => Array.from(new Set(draft.attachments.flatMap(({ id, status, error }) =>
    status === "failed" && error?.retryable === true ? [id] : [])));
  const canChange = !disabled && !readOnly;
  const dock = appearance === "dock";
  const validationNoticeRole = dock && submissionFeedback === "host" ? undefined : "status";
  const footerMessage = missingReference ? copy.unavailableReferenceHint || copy.unavailableReference
    : guardNotice?.key === revisionKey ? guardNotice.text : undefined;
  const tileAttachments = dock || appearance === "conversation";
  const inputHeight = maxInputHeight ?? (tileAttachments ? 384 : undefined);
  const maxHeight = typeof inputHeight === "number" ? `${inputHeight}px` : inputHeight;
  const primaryLabel = activeGeneration ? "停止生成" : tileAttachments || submitContent !== undefined ? copy.send : undefined;
  const primaryContent = submitContent ?? copy.send;
  const stopIcon = <Square aria-hidden="true" className="size-3 fill-current" />;
  const slotLayer = "col-start-1 row-start-1 grid place-items-center transition-[transform,opacity] duration-150 ease-out motion-reduce:transition-none";
  const send = <ComposerSubmit aria-label={primaryLabel} title={primaryLabel} aria-busy={activeGeneration?.stopping || undefined}
    data-composer-stop={activeGeneration ? "" : undefined}
    disabled={activeGeneration ? Boolean(disabled || activeGeneration.stopping) : undefined}
    onActivate={activeGeneration?.onStop}
    className={cn(
      tileAttachments && "transition-[background-color,color,box-shadow,transform,opacity] duration-150 ease-out enabled:active:scale-95 motion-reduce:transition-none",
      activeGeneration && "data-composer-stop:enabled:border-transparent data-composer-stop:enabled:bg-magenta-solid data-composer-stop:enabled:text-magenta-solid-foreground data-composer-stop:enabled:hover:bg-magenta-solid-hover data-composer-stop:enabled:active:bg-magenta-solid-hover",
    )}
    render={renderSubmit ?? <Button variant={submitVariant} size="sm" className="ms-auto" />}>
    {tileAttachments ? <span data-slot="composer-primary-content" aria-hidden="true" className="grid place-items-center">
      <span className={cn(slotLayer, activeGeneration ? "scale-75 opacity-0" : "scale-100 opacity-100")}>{primaryContent}</span>
      <span className={cn(slotLayer, activeGeneration ? "scale-100 opacity-100" : "scale-75 opacity-0")}>{stopIcon}</span>
    </span> : activeGeneration ? stopIcon : primaryContent}
  </ComposerSubmit>;
  const submitArea = <div data-slot={footerMessage ? "composer-status-submit-row" : undefined}
    className={footerMessage ? "flex w-full min-w-0 basis-full items-center gap-(--ole-spacing-8)" : "contents"}>
    {footerMessage && <div data-slot="composer-footer-status" className="flex min-w-0 flex-1 items-center gap-(--ole-spacing-4)">
      <p id={missingReference ? statusId : undefined} role={validationNoticeRole} title={footerMessage}
        className="min-w-0 truncate text-ui-hint text-warning-text">{footerMessage}</p>
      {missingReference && canChange && <RemoveInvalidReference resolve={resolveReference} />}
    </div>}
    {send}
    {directQueue && !blocked && canChange && <ComposerSubmit data-slot="composer-queue"
      aria-label={activeGeneration.queueLabel} title={activeGeneration.queueLabel}
      render={<Button type="button" variant="default" size="icon-sm" className="shrink-0" />}>
      <ArrowUp aria-hidden="true" />
    </ComposerSubmit>}
  </div>;
  const queueAction = !directQueue && activeGeneration?.queueLabel && canChange && !blocked && !missingReference && !hasUnreadyAttachments &&
    (hasText || hasReferences || draft.attachments.length > 0) && <ComposerSubmit data-slot="composer-queue"
      aria-label={activeGeneration.queueLabel} title={activeGeneration.queueLabel}
      render={<Button type="button" variant="ghost" size="icon-sm" />}><ListPlus aria-hidden="true" /></ComposerSubmit>;
  const hasTrailingActions = renderTrailingTools != null || renderSubmissionTools != null;
  const textOnlySend = allowTextOnlySubmit && failedAttachments && <TextOnlySubmit disabled={Boolean(!canChange || blocked || !hasText)}
    description={textOnlyDescription} label={copy.textOnly} compact={tileAttachments}
    onClick={() => void submit({ mode: "text-only" })} />;
  const retainAttachmentsNote = allowTextOnlySubmit && failedAttachments && <p id={textOnlyDescription} data-slot="composer-text-only-description"
    className={cn("min-w-0 wrap-anywhere text-xs text-muted-foreground", tileAttachments && "sr-only")}>
    {hasReferences ? copy.keepReferencesAndAttachments : copy.keepAttachments}
  </p>;
  const retryFailed = onRetryAttachment && retryableIds().length > 0 && <Button type="button" variant="outline"
    size={tileAttachments ? "xs" : "sm"} data-slot="composer-retry-attachments"
    className={tileAttachments ? recoveryButtonStyle : undefined} disabled={!canChange} onClick={() => {
      for (const id of retryableIds()) onRetryAttachment(id);
    }}>{copy.retryAttachments}</Button>;

  function removeFile(id: string, button: HTMLButtonElement) {
    const row = button.closest("li");
    const neighbor = row?.nextElementSibling ?? row?.previousElementSibling;
    const nextFocus = neighbor?.querySelector<HTMLButtonElement>("button:not(:disabled)")
      ?? button.form?.querySelector<HTMLElement>('[data-slot="composer-input"]');
    nextFocus?.focus();
    onRemoveAttachment?.(id);
  }

  // Adapted from Open Claude UI ChatComposer (MIT), where pending attachments sit ahead of the editor.
  const attachments = draft.attachments.length > 0 && (renderAttachments ? renderAttachments(draft.attachments) : (
    <ul data-slot="composer-attachments" aria-label={copy.attachments} className={cn(
      "min-h-0 min-w-0",
      tileAttachments ? "flex min-h-16 max-w-full flex-nowrap items-start gap-(--ole-spacing-8) overflow-x-auto overflow-y-hidden overscroll-x-contain scroll-px-1 px-1 py-1"
        : "grid max-h-[min(12rem,22dvh)] grid-cols-1 gap-(--ole-spacing-4) overflow-y-auto overscroll-contain",
    )} role="list">
      {draft.attachments.map((attachment) => {
        const { id, name, status, error, meta } = attachment;
        const file = getAttachmentPreviewFile?.(attachment);
        const failed = status === "failed";
        const retry = failed && error?.retryable === true && onRetryAttachment;
        const replace = failed && onReplaceAttachment;
        const chooseReplacement = (trigger?: HTMLButtonElement | null) => {
          replacementId.current = id;
          replacementFocus.current = trigger ? focusAfterAttachmentAction(trigger) : null;
          replacementInput.current?.click();
        };
        const remove = onRemoveAttachment && <Button type="button" variant="ghost" size="icon-xs"
          className={cn("pointer-coarse:min-h-11 pointer-coarse:min-w-11", tileAttachments &&
            "absolute end-0 top-0 z-10 rounded-full text-muted-foreground pointer-fine:scale-0 group-hover/attachment:scale-100 group-focus-within/attachment:scale-100 any-pointer-coarse:scale-100")}
          data-slot="composer-attachment-remove"
          aria-label={copy.removeAttachment(name)} disabled={!canChange}
          onClick={(event: MouseEvent<HTMLButtonElement>) => removeFile(id, event.currentTarget)}>
          <X aria-hidden="true" />
        </Button>;
        if (tileAttachments) {
          const failureDetails = (compact = false) => <AttachmentFailureDetails
            attachment={attachment} copy={copy} canChange={canChange} compact={compact}
            onRetry={retry ? () => retry(id) : undefined} onReplace={replace ? chooseReplacement : undefined} />;
          const mediaKind = attachmentMediaKind(name, file, attachment.kind);
          if (mediaKind === "image") {
            const imageRemove = onRemoveAttachment && <Button type="button" variant="ghost" size="icon-xs"
              className="pointer-coarse:min-h-11 pointer-coarse:min-w-11 absolute end-0 top-0 z-10 size-5 rounded-full bg-foreground/75 text-background hover:bg-foreground hover:text-background pointer-coarse:static pointer-coarse:self-center pointer-fine:scale-0 group-hover/attachment:scale-100 group-focus-within/attachment:scale-100 any-pointer-coarse:scale-100"
              data-slot="composer-attachment-remove"
              aria-label={copy.removeAttachment(name)} disabled={!canChange}
              onClick={(event: MouseEvent<HTMLButtonElement>) => removeFile(id, event.currentTarget)}>
              <X aria-hidden="true" className="size-3" />
            </Button>;
            return <li key={id} data-slot="attachment" data-attachment-appearance="tile" data-attachment-kind="image"
              data-attachment-status={status} className={cn(imageTileClassName, "size-14", onRemoveAttachment && "pointer-coarse:w-24")}>
              <div className="relative min-w-0 flex-1">
                <ImageAttachmentTile name={name} file={file} previewUrl={attachment.previewUrl}
                  label={copy.previewAttachment(name)} disabled={disabled} status={status} progress={attachment.progress} />
                {failed && <div className="absolute inset-x-0 bottom-0 z-10 flex h-6 items-center justify-center bg-error-surface/95 px-1">
                  {failureDetails()}
                </div>}
              </div>
              {imageRemove}
            </li>;
          }
          if (mediaKind === "audio") {
            return <li key={id} data-slot="attachment" data-attachment-appearance="tile" data-attachment-kind="audio"
              data-attachment-status={status} className={cn(audioTileClassName, "h-14",
                onRemoveAttachment && "pointer-coarse:pe-11")}>
              <AudioAttachmentTile name={name} file={file} detail={file ? undefined : meta}
                label={copy.previewAttachment(name)} disabled={disabled} />
              {remove}
              {status !== "ready" && <div className="flex h-5 shrink-0 items-center px-(--ole-spacing-8)">
                {failed ? failureDetails() : <AiStateChip size="sm" tone="neutral">{copy[status]}</AiStateChip>}
              </div>}
            </li>;
          }
          const tile = <AttachmentTileContents name={name} file={file} detail={file ? undefined : meta} />;
          if (failed) {
            return <li key={id} data-slot="attachment" data-attachment-appearance="tile" data-attachment-kind="file"
              data-attachment-status={status} className={cn(attachmentTileClassName,
                "h-14 w-52 flex-row items-center gap-(--ole-spacing-2) px-(--ole-spacing-4)",
                onRemoveAttachment && "pe-7 pointer-coarse:pe-11")}>
              <div className="min-w-0 flex-1">
                {file ? <ComposerAttachmentPreview file={file} name={name} label={copy.previewAttachment(name)} disabled={disabled}
                  renderTrigger={<Button type="button" variant="ghost" focusMode="inset" size="sm"
                    className={cn(attachmentTileTriggerClassName, "w-full pe-1")} />}>
                  {tile}
                </ComposerAttachmentPreview> : <div className="flex min-w-0 px-(--ole-spacing-4)">{tile}</div>}
                <span className="block px-(--ole-spacing-4) text-xs leading-tight text-error-foreground">{copy.failed}</span>
              </div>
              {failureDetails(true)}
              {remove}
            </li>;
          }
          return <li key={id} data-slot="attachment" data-attachment-appearance="tile" data-attachment-kind="file" data-attachment-status={status} className={attachmentTileClassName}>
            {file ? <ComposerAttachmentPreview file={file} name={name} label={copy.previewAttachment(name)} disabled={disabled}
              renderTrigger={<Button type="button" variant="ghost" focusMode="inset" size="sm" className={attachmentTileTriggerClassName} />}>
              {tile}
            </ComposerAttachmentPreview> : <div className="flex min-h-0 flex-1 px-(--ole-spacing-8) pe-5">{tile}</div>}
            {remove}
            <div className="flex h-7 shrink-0 items-center px-(--ole-spacing-8)">
              <AiStateChip size="sm" tone={status === "ready" ? "success" : "neutral"}>{copy[status]}</AiStateChip>
            </div>
          </li>;
        }
        return <li key={id} data-slot="attachment" className={cn(
          "flex min-w-0 items-center rounded-md border border-border bg-card px-(--ole-spacing-8) py-(--ole-spacing-6)",
          failed ? "flex-wrap gap-(--ole-spacing-8)" : "gap-(--ole-spacing-4)",
        )}>
          <div data-slot="composer-attachment-body" className={cn(
            "flex min-w-0 items-start",
            failed ? "flex-[1_1_10rem] gap-(--ole-spacing-8)" : "flex-1 gap-(--ole-spacing-4)",
          )}>
            <FileIcon className={cn("size-4 shrink-0 text-muted-foreground", !failed && "max-[24rem]:hidden")} aria-hidden="true" />
            <div className="min-w-0 flex-1 wrap-anywhere text-sm">
              <span>{name}</span>
              {meta && <p className="text-xs text-muted-foreground">{meta}</p>}
              {failed && error?.message && <p className="text-xs text-destructive-foreground">{error.message}</p>}
            </div>
          </div>
          <AiStateChip tone={failed ? "error" : status === "ready" ? "success" : "neutral"}>
            {copy[status]}
          </AiStateChip>
          {(retry || replace || file || onRemoveAttachment) &&
            <div data-slot="composer-attachment-actions" className={cn(
              "ms-auto flex max-w-full shrink-0 items-center justify-end",
              failed ? "flex-wrap gap-(--ole-spacing-8)" : "gap-(--ole-spacing-2)",
            )}>
              {retry && <Button type="button" variant="outline" size="xs" aria-label={copy.retryAttachment(name)} disabled={!canChange}
                onClick={() => retry(id)}>重试</Button>}
              {replace && <Button type="button" variant="outline" size="xs" aria-label={copy.replaceAttachment(name)}
                disabled={!canChange} onClick={() => chooseReplacement()}>替换</Button>}
              {file && <ComposerAttachmentPreview file={file} name={name}
                label={copy.previewAttachment(name)} disabled={disabled} />}
              {remove}
            </div>}
        </li>;
      })}
    </ul>
  ));

  const surface = <>
    {(!!queuedMessages?.length || !!draftActions) && <div data-slot="composer-tray"
      className="mx-(--ole-spacing-4) grid min-w-0 gap-(--ole-spacing-4) rounded-(--ole-radius-lg) bg-muted px-(--ole-spacing-8) py-(--ole-spacing-4)">
      {!!queuedMessages?.length && <QueueBand
        key={`queue:${addressKey}`} messages={queuedMessages}
        onSend={onSendQueuedMessage} onEdit={onEditQueuedMessage} onRemove={onRemoveQueuedMessage}
        disabled={Boolean(disabled || readOnly)} stopping={Boolean(activeGeneration?.stopping)}
        focusEditor={() => form.current?.querySelector<HTMLElement>('[data-slot="composer-input"]')?.focus()} />}
      {draftActions && <div role="group" aria-label="草稿操作" data-slot="composer-draft-actions"
        className="flex min-w-0 flex-wrap items-center gap-(--ole-spacing-4) text-ui-hint text-muted-foreground">
        {draftActions}
      </div>}
    </div>}
    <CossComposer
      ref={form}
      key={addressKey}
      className={cn(
        "gap-(--ole-spacing-8) px-[calc(var(--composer-padding)-1px)] [--composer-padding:var(--ole-spacing-12)]",
        tileAttachments && "border-border bg-card shadow-(--ole-shadow-tooltip) transition-[border-color,box-shadow] duration-200 ease-out not-focus-within:not-data-[dragging-files]:has-[[data-slot=composer-input]:hover]:border-[color:var(--ole-border-control)] has-[[data-slot=composer-input]:focus]:border-ring has-[[data-slot=scroll-area-viewport]:focus]:border-ring forced-colors:has-[[data-slot=composer-input]:focus]:border-[Highlight] forced-colors:has-[[data-slot=scroll-area-viewport]:focus]:border-[Highlight] has-[[data-slot=composer-input]:focus]:shadow-(--ole-shadow-sticky-bar) [&>[data-slot=composer-scroll-area]_[data-slot=scroll-area-viewport]:focus-visible]:[box-shadow:none] data-[dragging-files]:border-[color:var(--ole-accent-blue-ui)] data-[dragging-files]:shadow-(--ole-shadow-sticky-bar) motion-reduce:transition-none",
        dock && "max-h-[min(24rem,55dvh)] px-(--ole-spacing-12) pt-(--ole-spacing-12) pb-(--ole-spacing-12) [--composer-radius:calc(var(--ole-radius-floating)+var(--ole-spacing-2))] in-[[data-ole-density=compact]]:[--composer-radius:var(--ole-radius-floating)] [&>[data-slot=composer-scroll-area]]:[--composer-scroll-padding:var(--ole-spacing-0)] duration-150",
        !dock && expandableEditor && "data-[draft-expanded]:[--composer-editor-height:max(36rem,var(--composer-max-height,0px))] data-[draft-expanded]:[--composer-viewport-height:60dvh]",
        expandableEditor && !showDraftExpansion && "[&_[data-slot=composer-scroll-area]_[data-slot=scroll-area-scrollbar][data-orientation=vertical]]:hidden",
        className,
      )}
      data-composer-appearance={appearance}
      data-draft-expanded={draftExpanded ? "" : undefined}
      data-dragging-files={isDraggingFiles ? "" : undefined}
      style={maxHeight ? { "--composer-max-height": maxHeight } as CSSProperties : undefined}
      value={editorValue}
      onValueChange={(next, { reason }) => changeParts(next, reason)}
      onSubmit={() => void submit()}
      clipboard={clipboard}
      triggers={triggers}
      onQueryChange={mentions.setQuery}
      keepMentionsOpenOnShift={keepMentionsOpenOnShift}
      selectSuggestionOnTab={detailedSuggestions}
      validateItem={(item) => {
        const key = item.kind !== undefined && item.data !== undefined ? { id: item.kind, version: item.data } : null;
        return !key || resolveFixedReference(key, resolveReference) !== null;
      }}
      onAction={(item, query) => {
        if (query.character === "@" && item.type === "retry") {
          mentions.retry();
          return;
        }
        const command = commands.find(({ id }) => id === item.id);
        if (command && !command.disabled) onCommand?.(command);
      }}
      getSuggestionsAnnouncement={copy.suggestionCount}
      disabled={disabled}
      readOnly={readOnly}
      submitDisabled={Boolean(blocked || missingReference || hasUnreadyAttachments)}
      // After a guard denial, leave plain Enter to editing in this draft; explicit submit still rechecks the guard.
      submitOnEnter={guardNotice?.address === addressKey && (submitOnEnter === "always" || submitOnEnter === "desktop")
        ? "never" : submitOnEnter}
      pasteAsFileThreshold={pasteAsFileThreshold}
      onEscape={onEscape}
      allowEmpty={draft.attachments.length > 0}
      onDragEnter={(event) => {
        if (!onAddFiles || !canChange || !event.dataTransfer.types.includes("Files")) return;
        dragDepth.current += 1;
        setIsDraggingFiles(true);
      }}
      onDragOver={(event) => {
        if (onAddFiles && canChange && event.dataTransfer.types.includes("Files")) event.preventDefault();
      }}
      onDragLeave={(event) => {
        if (!onAddFiles || !event.dataTransfer.types.includes("Files")) return;
        dragDepth.current = Math.max(0, dragDepth.current - 1);
        if (dragDepth.current === 0) setIsDraggingFiles(false);
      }}
      onDropCapture={(event) => {
        dragDepth.current = 0;
        setIsDraggingFiles(false);
        const files = Array.from(event.dataTransfer.files);
        if (!onAddFiles || !files.length) return;
        event.preventDefault();
        if (canChange) addFiles(files);
      }}
      onPasteCapture={(event) => captureFilePaste(event, onAddFiles && canChange ? addFiles : undefined)}
    >
      {isDraggingFiles && <div data-slot="composer-drag-hint" aria-live="polite"
        className="pointer-events-none absolute end-3 top-2.5 z-10 rounded-full border border-[color:var(--ole-accent-blue-ui)] bg-card px-2.5 py-0.5 text-xs font-medium text-[color:var(--ole-accent-blue-text)] shadow-(--ole-shadow-tooltip)">
        松开以添加材料
      </div>}
      {contextItems?.length ? <ComposerContext items={contextItems} label={copy.context} overflowLabel={copy.contextOverflow} /> : null}
      {tileAttachments && attachments}
      {tileAttachments && (retryFailed || textOnlySend) && <div data-slot="composer-attachment-recovery"
        className="flex min-w-0 flex-wrap items-center gap-x-(--ole-spacing-8) gap-y-(--ole-spacing-4) rounded-md bg-muted px-(--ole-spacing-8) py-(--ole-spacing-2)">
        <span className="flex min-w-0 flex-[1_1_15rem] items-start gap-(--ole-spacing-4) text-ui-hint text-muted-foreground tabular-nums">
          <CircleAlert aria-hidden="true" className="mt-0.5 size-3 shrink-0 text-warning-text" />
          <span className="min-w-0 wrap-anywhere">{failedCount} 个附件上传失败{retryFailed && textOnlySend ? "，请重试或选择仅发文本" : retryFailed ? "，请重试" : "，可选择仅发文本"}</span>
        </span>
        {retryFailed}{textOnlySend}{retainAttachmentsNote}
      </div>}
      <ComposerInput
        ref={inputRef}
        id={expandableEditor ? editorId : undefined}
        className={cn("px-0", tileAttachments && "min-h-12 md:min-h-12 data-empty:before:inset-x-0 data-empty:before:truncate", dock && "min-h-(--ole-spacing-24) py-(--ole-spacing-2) leading-5 md:min-h-(--ole-spacing-24)")}
        onMeasureScroll={expandableEditor ? measureDraftScroll : undefined}
        aria-label={copy.input}
        aria-describedby={missingReference ? statusId : undefined}
        placeholder={copy.placeholder}
        renderToken={(token) => {
          const pasted = getPastedText(token);
          if (pasted !== undefined && visiblePastes) {
            const record = Array.from(visiblePastes).find(([, part]) => part.id === token.id && part.text === pasted);
            if (record) return <Button type="button" variant="outline" size="sm" disabled={disabled}
              className="max-w-full whitespace-normal" onMouseDown={(event) => event.preventDefault()}
              onClick={(event) => togglePaste(...record, event.currentTarget)}>{copy.expandPaste(pasted.length)}</Button>;
          }
          if (pasted !== undefined) return pasted;
          const key = tokenReferenceKey(token);
          if (!key) return <ComposerToken variant="chip" token={token} />;
          const reference = resolveFixedReference(key, resolveReference);
          if (!reference) {
            return <ComposerToken variant="chip" token={{ ...token, label: copy.unavailableReference }}
              className="inline-flex max-w-full data-[variant=chip]:bg-warning data-[variant=chip]:pe-0 data-[variant=chip]:py-0 data-[variant=chip]:text-warning-foreground">
              <span className="inline-flex max-w-full items-center gap-1 text-ui-hint">
                <CircleAlert aria-hidden="true" className="size-3 shrink-0" />
                <span className="min-w-0 wrap-anywhere">{copy.unavailableReference}</span>
                {canChange && <RemoveInvalidReference resolve={resolveReference} inline />}
              </span>
            </ComposerToken>;
          }
          const chipToken = { ...token, label: reference.label };
          const suffix = " · " + key.version;
          const hasVersion = chipToken.label.length > suffix.length && chipToken.label.endsWith(suffix);
          return <ComposerToken variant="chip" token={chipToken} className="text-ui-hint tabular-nums">
            {hasVersion ? <>{chipToken.label.slice(0, -suffix.length)}<span data-slot="composer-reference-version"
              className="text-muted-foreground">{suffix}</span></> : undefined}
          </ComposerToken>;
        }}
      />
      {!dock && showDraftExpansion && <Button type="button" variant="ghost" size="xs" disabled={disabled}
        aria-controls={editorId} aria-expanded={draftExpanded}
        className="self-end pointer-coarse:min-h-11"
        onMouseDown={(event) => event.preventDefault()}
        onClick={({ currentTarget }) => {
          if (draftExpanded) {
            setExpandedEditor(undefined);
            return;
          }
          const viewport = currentTarget.form?.querySelector('[data-slot="composer-scroll-area"] [data-slot="scroll-area-viewport"]');
          if (viewport) setExpandedEditor({ address: addressKey, compactHeight: viewport.clientHeight });
        }}>
        {draftExpanded ? <Minimize2 aria-hidden="true" /> : <Maximize2 aria-hidden="true" />}
        {draftExpanded ? copy.collapseDraft : copy.expandDraft}
      </Button>}
      {Array.from(visiblePastes ?? []).filter(([index, paste]) => !paste.collapsed &&
        draft.parts[index]?.type === "text" && draft.parts[index]?.text === paste.text).map(([index, paste]) => (
        <Button key={paste.id} type="button" variant="outline" size="sm" className="self-start" disabled={disabled}
          onClick={(event) => togglePaste(index, paste, event.currentTarget)}>{copy.collapsePaste(paste.text.length)}</Button>
      ))}
      {triggers.length > 0 && <ComposerPopup>
        {detailedSuggestions && <ComposerSuggestionHeading
          references={copy.referenceSuggestions} commands={copy.commandSuggestions} noCommands={copy.commandEmpty} />}
        {mentionStatus === "loading" && <ComposerStatus>{copy.mentionLoading}</ComposerStatus>}
        {mentionStatus === "error" && <ComposerStatus>{copy.mentionFailed}</ComposerStatus>}
        {mentionStatus === "ready" && !suggestedReferences.length && <ComposerStatus>{copy.mentionEmpty}</ComposerStatus>}
        <ComposerList aria-label={copy.suggestions} className={detailedSuggestions ? "not-empty:pb-3 not-empty:scroll-pb-3" : undefined}>
          {(item) => detailedSuggestions && item.type !== "retry"
            ? <ComposerSuggestion key={item.id} item={item} />
            : <ComposerItem key={item.id} value={item} className="wrap-anywhere">{item.label}</ComposerItem>}
        </ComposerList>
      </ComposerPopup>}
      {!tileAttachments && attachments}
      {onReplaceAttachment && !renderAttachments && <input ref={replacementInput} type="file" accept={accept} hidden
        onChange={(event) => {
          const id = replacementId.current;
          const nextFocus = replacementFocus.current;
          const files = Array.from(event.currentTarget.files ?? []);
          event.currentTarget.value = "";
          replacementId.current = null;
          replacementFocus.current = null;
          if (!canChange || !id || !draft.attachments.some((attachment) => attachment.id === id && attachment.status === "failed")) return;
          const { accepted, rejected } = filterSelectedFiles(files, accept, maxFileSize);
          if (rejected.length) onRejectFiles?.(rejected);
          if (accepted[0]) {
            nextFocus?.focus();
            onReplaceAttachment(id, accepted[0]);
          }
        }} />}
      {!footerMessage && showInternalFeedback && failedRevisions.get(addressKey) === draft.revision &&
        <p role="status" className="text-sm text-destructive-foreground">{copy.submitFailed}</p>}
      {!tileAttachments && retainAttachmentsNote}
      {renderSelectedTools}
      <ComposerActions className={cn("mx-0 gap-(--ole-spacing-8)", dock && "shrink-0",
        footerMessage && "min-w-0 flex-wrap",
        tileAttachments && "justify-start",
        (generationControls != null || renderTools != null || hasTrailingActions
          || renderContentSources != null || allowTextOnlySubmit) && "min-w-0 flex-wrap",
        hasTrailingActions && "@container/agent-actions")}>
        {(onAddFiles || renderContentSources || renderTools || tileAttachments) && <div className="flex min-w-0 flex-wrap items-center gap-(--ole-spacing-4) empty:hidden">
          {onAddFiles ? <FileUpload accept={accept} maxSize={maxFileSize} value={[]} hint=""
            label={copy.addFiles} disabled={!canChange} onValueChange={onAddFiles} onReject={onRejectFiles}
            renderPicker={renderContentSources ? (picker) => renderContentSources(copy.addFiles, !canChange, picker) : undefined} />
            : renderContentSources?.(copy.addFiles, !canChange)}
          {renderTools}
          {tileAttachments && queueAction}
        </div>}
        {!tileAttachments && retryFailed}
        {hasTrailingActions || tileAttachments ? <>
          {!tileAttachments && textOnlySend}
          <div className={cn("ms-auto flex min-w-0 max-w-full flex-wrap items-center justify-end gap-(--ole-spacing-8) empty:hidden",
            "@max-sm/agent-actions:gap-(--ole-spacing-4) pointer-coarse:gap-(--ole-spacing-12) @max-sm/agent-actions:pointer-coarse:gap-(--ole-spacing-12)",
            footerMessage && "contents")}>
            {renderTrailingTools}{generationControls}
            {renderSubmissionTools ? <div className={cn("ms-auto flex shrink-0 items-center gap-(--ole-spacing-8)",
              "@max-sm/agent-actions:gap-(--ole-spacing-4) pointer-coarse:gap-(--ole-spacing-16) @max-sm/agent-actions:pointer-coarse:gap-(--ole-spacing-16)",
              footerMessage && "contents")}>
              {renderSubmissionTools}{!tileAttachments && queueAction}{submitArea}
            </div> : <>{!tileAttachments && queueAction}{submitArea}</>}
          </div>
        </> : <>{generationControls}{textOnlySend}{queueAction}{submitArea}</>}
      </ComposerActions>
    </CossComposer>
  </>;
  return dock || contextItems != null ? <div className="min-w-0 @container/composer-context">{surface}</div> : surface;
}

function RemoveInvalidReference({ resolve, inline = false }: { resolve: ComposerReferenceResolver; inline?: boolean }) {
  const editor = useComposerEditorContext();
  return <Button type="button" variant="ghost" focusMode="inset" size={inline ? "icon-xs" : "xs"}
    aria-label={inline ? "移除此失效引用" : "移除无效引用"}
    className={cn("min-h-(--ole-spacing-24) min-w-(--ole-spacing-24) text-warning-foreground hover:bg-warning hover:text-warning-foreground",
      !inline && "shrink-0 px-1 text-ui-hint font-medium text-warning-text underline underline-offset-2 hover:bg-transparent")}
    disabled={editor?.isComposing}
    onMouseDown={(event) => event.preventDefault()}
    onClick={(event) => {
      const host = inline ? event.currentTarget.closest("[data-composer-token]") : null;
      if (inline && !host) return;
      editor?.removeTokens((token, node) => {
        if (host && host !== node) return false;
        const key = tokenReferenceKey(token);
        return key !== null && resolveFixedReference(key, resolve) === null;
      });
    }}>
    {inline ? <X aria-hidden="true" className="size-3" /> : "移除"}
  </Button>;
}

function ComposerContext({ items, label, overflowLabel }: {
  items: readonly ComposerContextItem[];
  label: string;
  overflowLabel: (count: number) => string;
}) {
  const chip = "min-h-6 min-w-0 max-w-full rounded-full border-border bg-muted text-ui-hint font-medium text-muted-foreground tabular-nums before:rounded-full";
  const visibleItems = items.length > 3 ? items.slice(0, 2) : items;
  const remaining = items.slice(visibleItems.length);

  function disclosure(list: readonly ComposerContextItem[], trigger: string, accessibleLabel?: string, className?: string) {
    return <Popover>
      <PopoverTrigger aria-label={accessibleLabel} render={<Button size="xs" variant="outline" type="button"
        className={cn(chip, className)} />}><span className="truncate">{trigger}</span></PopoverTrigger>
      <AgentComposerInfoPopup title={label}>
        <ul className="grid min-w-0 gap-(--ole-spacing-2)">
          {list.map(item => <li key={item.id} className="wrap-anywhere">{item.label}</li>)}
        </ul>
      </AgentComposerInfoPopup>
    </Popover>;
  }

  return <div role="group" aria-label={label} data-slot="composer-context" className="min-w-0 shrink-0">
    <div className="hidden min-w-0 items-center gap-1 @min-[400px]/composer-context:flex">
      {visibleItems.map((item) => <div key={item.id} className="min-w-0">{disclosure([item], item.label)}</div>)}
      {remaining.length > 0 && disclosure(remaining, `+${remaining.length}`, overflowLabel(remaining.length), "shrink-0")}
    </div>
    <div className="@min-[400px]/composer-context:hidden">{disclosure(items, label)}</div>
  </div>;
}

function QueueBand({ messages, onSend, onEdit, onRemove, disabled, stopping, focusEditor }: {
  messages: readonly ComposerQueuedMessage[];
  onSend?: (message: ComposerQueuedMessage) => void;
  onEdit?: (message: ComposerQueuedMessage) => void;
  onRemove?: (message: ComposerQueuedMessage) => void;
  disabled: boolean;
  stopping: boolean;
  focusEditor: () => void;
}) {
  const [first, ...rest] = messages;
  if (!first) return null;

  function row(message: ComposerQueuedMessage, preview = false) {
    const { id, status, scopeUnavailable, scopeLabel } = message;
    const actions = queueActions(message, disabled, stopping);
    const reason = scopeUnavailable ? "原范围暂不可用" : message.statusReason;
    const text = scopeUnavailable ? "原范围暂不可用" : message.text;
    const removeLabel = message.onWithdraw ? "撤回待发消息" : "删除待发消息";
    return <li key={id} data-queue-status={status} className="flex min-h-7 min-w-0 flex-1 items-center gap-(--ole-spacing-4)">
      {status && <Badge size="sm" variant={status === "paused" || scopeUnavailable ? "warning" : "secondary"} title={reason}>
        {{ queued: "待发送", sending: "发送中", paused: "已暂停", locked: "已锁定" }[status]}
        {reason && <span className="sr-only">{reason}</span>}
      </Badge>}
      {scopeLabel && !scopeUnavailable && <Badge size="sm" variant="outline" className="max-w-1/4" title={scopeLabel}>
        <span className="truncate">{scopeLabel}</span>
      </Badge>}
      <span className="min-w-0 flex-1 truncate text-sm" title={text}>{text}</span>
      <div className="flex shrink-0 items-center gap-0.5">
        {status === "paused" && message.onResume && !scopeUnavailable && <Button type="button" size="xs"
          variant="outline" title={reason} disabled={!actions.resume} onClick={() => message.onResume?.(id)}>继续发送</Button>}
        {status === "queued" && message.onSteer && !scopeUnavailable && <Button type="button" size="xs"
          variant="outline" disabled={!actions.send || message.steerDisabled}
          onClick={() => message.onSteer?.(id)}>调整本轮</Button>}
        {onSend && !scopeUnavailable && (!status || status === "queued") && <Tooltip>
          <TooltipTrigger render={<Button type="button" size="icon-xs" variant="ghost" aria-label="立即发送"
            className="text-muted-foreground hover:text-foreground" disabled={!actions.send}
            onClick={() => { focusEditor(); onSend(message); }} />}>
            <ArrowUp aria-hidden="true" className="size-3.5" />
          </TooltipTrigger>
          <TooltipPopup side="top">立即发送</TooltipPopup>
        </Tooltip>}
        {!scopeUnavailable && (message.onEdit || onEdit) && <Tooltip>
          <TooltipTrigger render={<Button type="button" size="icon-xs" variant="ghost" aria-label="编辑待发消息"
            className="text-muted-foreground hover:text-foreground" disabled={!actions.edit}
            onClick={() => {
              if (message.onEdit) message.onEdit(id);
              else { onEdit?.(message); focusEditor(); }
            }} />}>
            <Pencil aria-hidden="true" className="size-3.5" />
          </TooltipTrigger>
          <TooltipPopup side="top">编辑</TooltipPopup>
        </Tooltip>}
        {(message.onWithdraw || onRemove) && <Tooltip>
          <TooltipTrigger render={<Button type="button" size="icon-xs" variant="ghost" aria-label={removeLabel}
            className="text-muted-foreground hover:text-destructive-foreground" disabled={!actions.withdraw}
            onClick={() => {
              focusEditor();
              if (message.onWithdraw) message.onWithdraw(id);
              else onRemove?.(message);
            }} />}>
            <Trash2 aria-hidden="true" className="size-3.5" />
          </TooltipTrigger>
          <TooltipPopup side="top">{removeLabel}</TooltipPopup>
        </Tooltip>}
        {preview && rest.length > 0 && <CollapsibleTrigger aria-label={`其余 ${rest.length} 条待发消息`}
          render={<Button type="button" size="icon-xs" variant="ghost" />}>
          <ChevronDown aria-hidden="true" className="in-data-panel-open:rotate-180" />
        </CollapsibleTrigger>}
      </div>
    </li>;
  }

  return <Collapsible data-slot="composer-queue-band" aria-label="待发队列" className="min-w-0">
    <div className="flex min-w-0 items-start gap-(--ole-spacing-8)">
      {!first.status && <span className="flex min-h-7 shrink-0 items-center text-xs font-medium text-muted-foreground tabular-nums" role="status">
        排队中 ({messages.length})
      </span>}
      <ul role="list" aria-label="待发消息" className="min-w-0 flex-1">
        {row(first, true)}
      </ul>
    </div>
    {rest.length > 0 && <CollapsiblePanel className="motion-reduce:transition-none">
      <ul role="list" aria-label="其余待发消息" className="max-h-40 overflow-y-auto overscroll-contain">
        {rest.map((message) => row(message))}
      </ul>
    </CollapsiblePanel>}
  </Collapsible>;
}

function focusAfterAttachmentAction(trigger: HTMLButtonElement | null) {
  const tile = trigger?.closest('[data-slot="attachment"]');
  return tile?.querySelector<HTMLButtonElement>('[data-slot="composer-attachment-remove"]:not(:disabled)')
    ?? trigger?.form?.querySelector<HTMLElement>('[data-slot="composer-input"]')
    ?? null;
}

function AttachmentFailureDetails({ attachment: { name, error }, copy, canChange, onRetry, onReplace, compact }: {
  attachment: ComposerAttachment;
  compact?: boolean;
  copy: typeof defaultLabels;
  canChange: boolean;
  onRetry?: () => void;
  onReplace?: (trigger: HTMLButtonElement | null) => void;
}) {
  const trigger = useRef<HTMLButtonElement>(null);
  const returnFocus = useRef(false);

  function retry() {
    focusAfterAttachmentAction(trigger.current)?.focus();
    onRetry?.();
  }

  return <Popover onOpenChange={(open, { reason }) => {
    returnFocus.current = !open && (reason === "escape-key" || reason === "close-press");
  }}>
    <PopoverTrigger ref={trigger} aria-label={copy.attachmentFailureDetails(name)}
      render={<Button type="button" variant="ghost" size={compact ? "icon-xs" : "xs"} focusMode="inset"
        className={cn("shrink-0 px-0 pointer-coarse:min-h-11", compact && "pointer-coarse:min-w-11")} />}>
      {!compact && <AiStateChip size="sm" tone="error">{copy.failed}</AiStateChip>}
      <ChevronUp className="size-3" aria-hidden="true" />
    </PopoverTrigger>
    <AgentComposerInfoPopup title={name} data-slot="composer-attachment-failure"
      finalFocus={() => returnFocus.current ? trigger.current : false}
      actions={<PopoverClose aria-label="关闭附件详情" render={<Button type="button" variant="ghost" size="icon-xs" />}>
        <X aria-hidden="true" />
      </PopoverClose>}>
      <PopoverDescription className="wrap-anywhere text-ui-hint text-foreground">
        {error?.message || "附件未能成功上传。"}
      </PopoverDescription>
      {(onRetry || onReplace) && <div className="flex flex-wrap justify-end gap-(--ole-spacing-4)">
        {onRetry && <Button variant="outline" size="sm" aria-label={copy.retryAttachment(name)} disabled={!canChange} onClick={retry}>重试</Button>}
        {onReplace && <Button variant="outline" size="sm" aria-label={copy.replaceAttachment(name)} disabled={!canChange}
          onClick={() => onReplace(trigger.current)}>替换</Button>}
      </div>}
    </AgentComposerInfoPopup>
  </Popover>;
}

interface PastePart {
  id: string;
  text: string;
  collapsed: boolean;
}

// Adapted from filtering and suggestion rows in Open Claude UI RichComposerWithMentions (MIT).
function matchesSuggestion(item: ComposerItemValue, query: string) {
  const q = query.toLowerCase();
  return [item.id, item.label, item.description, item.badge, ...(item.searchTerms ?? [])]
    .some((value) => value?.toLowerCase().includes(q));
}

function ComposerSuggestionHeading({ references, commands, noCommands }: {
  references: string;
  commands: string;
  noCommands: string;
}) {
  const editor = useComposerEditorContext();
  const slash = editor?.activeTrigger === "/";
  const hasOptions = Boolean(editor?.suggestions.items.length);
  return <>
    <div className="flex shrink-0 flex-wrap items-center justify-between gap-x-(--ole-spacing-16) gap-y-(--ole-spacing-4) border-b border-border px-(--ole-spacing-12) py-(--ole-spacing-8)">
      <p className="text-sm font-medium">{slash ? commands : references}</p>
      {hasOptions && <div className="hidden flex-wrap items-center gap-(--ole-spacing-4) text-xs text-muted-foreground pointer-fine:flex">
        <Kbd>↑</Kbd><Kbd>↓</Kbd><span>导航</span>
        <Kbd>Enter</Kbd><Kbd>Tab</Kbd><span>选择</span>
      </div>}
    </div>
    {slash && !hasOptions && <ComposerStatus>{noCommands}</ComposerStatus>}
  </>;
}

function ComposerSuggestion({ item }: { item: ComposerItemValue }) {
  const slug = item.type === "action" ? `/${item.id}` : undefined;
  const Icon = slug ? SquareTerminal : FileIcon;
  const description = [slug, item.description, item.badge].filter(Boolean).join("，");
  return <ComposerItem value={item} aria-label={item.label} aria-description={description || undefined}
    className="min-w-0 flex-wrap gap-x-(--ole-spacing-8) gap-y-(--ole-spacing-4) px-(--ole-spacing-8) py-(--ole-spacing-6) pointer-coarse:min-h-11">
    <Icon className="size-4 shrink-0" aria-hidden="true" />
    <span className="flex min-w-0 flex-1 flex-col">
      <span className="flex min-w-0 flex-wrap items-baseline gap-x-(--ole-spacing-8)">
        <span className="min-w-0 wrap-anywhere font-medium">{item.label}</span>
      </span>
      {item.description && <span className="wrap-anywhere text-xs text-muted-foreground">{item.description}</span>}
    </span>
    {slug && <kbd aria-hidden="true" className="ms-auto shrink-0 font-mono text-xs text-muted-foreground tabular-nums">{slug}</kbd>}
    {item.badge && <Badge size="sm" variant="secondary" className="ms-auto h-auto max-w-full wrap-anywhere whitespace-normal">{item.badge}</Badge>}
  </ComposerItem>;
}

interface PasteView {
  address: string;
  revision: number;
  parts: ReadonlyMap<number, PastePart>;
}

function TextOnlySubmit({ disabled, description, label, compact, onClick }: {
  disabled: boolean;
  description: string;
  label: string;
  compact: boolean;
  onClick: () => void;
}) {
  const editor = useComposerEditorContext();
  return <Button type="button" variant="outline" size={compact ? "xs" : "sm"}
    aria-label={compact ? label : undefined} aria-describedby={description} data-slot="composer-text-only-submit"
    className={compact ? recoveryButtonStyle : undefined}
    disabled={disabled || editor?.isComposing} onClick={() => {
      if (!editor?.suggestions.isComposing()) onClick();
    }}>{compact && label === defaultLabels.textOnly ? "仅发文本" : label}</Button>;
}
