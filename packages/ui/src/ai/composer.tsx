"use client";

import { FileIcon, X } from "lucide-react";
import { useId, useRef, useState, type ComponentProps, type CSSProperties, type ReactElement, type ReactNode, type Ref } from "react";
import { cn } from "../cn.js";
import { Button } from "../coss/button.js";
import { FileUpload, filterSelectedFiles, type FileRejection, type FileUploadPicker } from "../particles/file-upload.js";
import { ComposerAttachmentPreview } from "./composer-attachment-preview.js";
import { AiStateChip } from "./presentation.js";
import {
  Composer as CossComposer, ComposerActions, ComposerInput, ComposerItem,
  ComposerList, ComposerPopup, ComposerStatus, ComposerSubmit, ComposerToken,
  type ComposerChangeDetails, type ComposerTrigger,
} from "./coss/composer.js";
import { referenceToken, tokenReferenceKey, type ComposerClipboardPolicy } from "./coss/composer-clipboard.js";
import { getPastedText, pastedTextToken, type ComposerValue } from "./coss/composer-document.js";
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
}

export type ComposerChangeReason = ComposerChangeDetails["reason"];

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
  submitFailed: "发送失败，草稿已保留",
  suggestions: "建议",
  previewAttachment: (name: string) => `预览 ${name}`,
  removeAttachment: (name: string) => `移除 ${name}`,
  retryAttachment: (name: string) => `重试 ${name}`,
  replaceAttachment: (name: string) => `替换 ${name}`,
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
  suggestionCount: (count: number) => `${count} 条建议，按方向键选择`,
};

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
  pasteAsFileThreshold?: number;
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
  renderTools?: ReactNode;
  renderTrailingTools?: ReactNode;
  renderContentSources?: (label: string, disabled: boolean, picker?: FileUploadPicker) => ReactElement;
  requestOptions?: ComposerRequestOptions;
  isSubmissionPending?: (draft: ComposerDraft) => boolean;
  guardSubmission?: (intent: ComposerSubmitIntent) => { allowed: boolean; notice?: string };
}

export function ComposerSurface({
  draft, onPartsChange, onSubmit, createSubmissionId, references = [], mentionSources, keepMentionsOpenOnShift, commands = [],
  resolveReference, canCopyReference, onCommand, onAddFiles, onRejectFiles, onRemoveAttachment, onRetryAttachment,
  onReplaceAttachment, getAttachmentPreviewFile, renderAttachments,
  accept = "image/*,application/pdf,.pdf", maxFileSize, disabled, readOnly, submitDisabled,
  submitVariant = "default", submitOnEnter = "desktop", portalReady = false, labels, inputRef, className,
  generationControls, submissionFeedback = "internal", allowTextOnlySubmit, renderTools, renderTrailingTools, renderContentSources, requestOptions, isSubmissionPending, guardSubmission,
  pasteAsFileThreshold, maxInputHeight, onEscape, renderSubmit, submitContent,
}: ComposerSurfaceProps) {
  const copy = { ...defaultLabels, ...labels };
  const showInternalFeedback = submissionFeedback === "internal";
  const statusId = useId();
  const textOnlyDescription = useId();
  const replacementInput = useRef<HTMLInputElement>(null);
  const replacementId = useRef<string | null>(null);
  const pending = useRef(new Set<string>());
  const [submitting, setSubmitting] = useState<ReadonlySet<string>>(new Set());
  const [failedRevisions, setFailedRevisions] = useState<ReadonlyMap<string, number>>(() => new Map());
  const [guardNotice, setGuardNotice] = useState<{ key: string; text: string }>();
  const [pasteView, setPasteView] = useState<{ key: string; parts: ReadonlyMap<number, PastePart> }>();
  const { scopeKey, sessionId, branchId, draftId } = draft.address;
  const addressKey = JSON.stringify([scopeKey, sessionId, branchId, draftId]);
  const revisionKey = composerRevisionKey(draft);
  const clipboard: ComposerClipboardPolicy = { resolveReference, canCopyReference, unavailableReferenceLabel: copy.unavailableReference };
  const visiblePastes = pasteView?.key === revisionKey ? pasteView.parts : undefined;
  const editorValue = draft.parts.map((part, index) => {
    if (part.type !== "text") return referenceToken(part, clipboard);
    const paste = visiblePastes?.get(index);
    return paste?.collapsed && part.text === paste.text ? pastedTextToken(paste.id, part.text) : part;
  });
  const missingReference = !hasAvailableComposerReferences(draft.parts, resolveReference);
  const hasUnreadyAttachments = draft.attachments.some(({ status }) => status !== "ready");
  const failedAttachments = draft.attachments.some(({ status }) => status === "failed");
  const hasText = draft.parts.some((part) => part.type === "text" && Boolean(part.text.trim()));
  const hasReferences = draft.parts.some((part) => part.type === "reference");
  const awaitingReceipt = isSubmissionPending?.(draft);
  const blocked = submitDisabled || awaitingReceipt || submitting.has(revisionKey);
  const mentions = useComposerMentions(addressKey, portalReady && !disabled && !readOnly ? mentionSources : undefined);
  const mentionStatus = mentions.query && mentionSources ? mentions.result?.status ?? "loading" : undefined;
  function referenceItems(keys: readonly ComposerReference[]) {
    const items = new Map<string, ReturnType<typeof referenceToken>>();
    for (const key of keys) {
      const reference = resolveFixedReference(key, resolveReference);
      if (!reference) continue;
      const token = referenceToken(reference, clipboard);
      items.set(token.id, token);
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
    triggers.push({ character: "@", items: suggestedReferences });
  }
  if (portalReady && onCommand && commands.length) {
    triggers.push({
      character: "/",
      items: commands.map((command) => ({ ...command, type: "action" })),
      filter: (item, query) => [item.id, item.label].some((value) => value.toLocaleLowerCase().includes(query.toLocaleLowerCase())),
    });
  }

  function changeParts(next: ComposerValue, reason: ComposerChangeReason) {
    const parts: ComposerPart[] = [];
    const pasted = new Map<number, PastePart>();
    for (const part of next) {
      if (part.type === "text") {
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
      setPasteView({ key: composerRevisionKey({ address: draft.address, revision: draft.revision + 1 }), parts: pasted });
    }
    onPartsChange(parts, reason);
  }

  function togglePaste(index: number, paste: PastePart, control: HTMLButtonElement) {
    control.closest("form")?.querySelector<HTMLElement>('[data-slot="composer-input"]')?.focus({ preventScroll: true });
    const parts = new Map(visiblePastes).set(index, { ...paste, collapsed: !paste.collapsed });
    setPasteView({ key: revisionKey, parts });
  }

  async function submit(options?: ComposerSubmissionOptions) {
    if (disabled || readOnly || submitDisabled || pending.current.has(revisionKey) || isSubmissionPending?.(draft)) return;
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
        setGuardNotice({ key: revisionKey, text: approval.notice ?? copy.submitFailed });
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
  const maxHeight = typeof maxInputHeight === "number" ? `${maxInputHeight}px` : maxInputHeight;
  const send = <ComposerSubmit aria-label={submitContent === undefined ? undefined : copy.send}
    render={renderSubmit ?? <Button variant={submitVariant} size="sm" className="ms-auto" />}>{submitContent ?? copy.send}</ComposerSubmit>;
  const textOnlySend = allowTextOnlySubmit && failedAttachments && <TextOnlySubmit disabled={Boolean(!canChange || blocked || !hasText)}
    description={textOnlyDescription} onClick={() => void submit({ mode: "text-only" })}>{copy.textOnly}</TextOnlySubmit>;

  return (
    <CossComposer
      key={addressKey}
      className={cn(
        "gap-(--ole-spacing-8) px-[calc(var(--composer-padding)-1px)] [--composer-padding:var(--ole-spacing-12)]",
        className,
      )}
      style={maxHeight ? { "--composer-max-height": maxHeight } as CSSProperties : undefined}
      value={editorValue}
      onValueChange={(next, { reason }) => changeParts(next, reason)}
      onSubmit={() => void submit()}
      clipboard={clipboard}
      triggers={triggers}
      onQueryChange={mentions.setQuery}
      keepMentionsOpenOnShift={keepMentionsOpenOnShift}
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
      submitOnEnter={submitOnEnter}
      pasteAsFileThreshold={pasteAsFileThreshold}
      onEscape={onEscape}
      allowEmpty={draft.attachments.length > 0}
      onDragOver={(event) => {
        if (onAddFiles && event.dataTransfer.types.includes("Files")) event.preventDefault();
      }}
      onDropCapture={(event) => {
        const files = Array.from(event.dataTransfer.files);
        if (!onAddFiles || !files.length) return;
        event.preventDefault();
        if (canChange) addFiles(files);
      }}
    >
      <ComposerInput
        ref={inputRef}
        className="px-0"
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
          return <ComposerToken variant="chip" token={key ? referenceToken(key, clipboard) : token} />;
        }}
        onPaste={(event) => {
          const files = Array.from(event.clipboardData.files);
          if (!onAddFiles || !files.length) return;
          event.preventDefault();
          if (!disabled && !readOnly) addFiles(files);
        }}
      />
      {Array.from(visiblePastes ?? []).filter(([index, paste]) => !paste.collapsed &&
        draft.parts[index]?.type === "text" && draft.parts[index]?.text === paste.text).map(([index, paste]) => (
        <Button key={paste.id} type="button" variant="outline" size="sm" className="self-start" disabled={disabled}
          onClick={(event) => togglePaste(index, paste, event.currentTarget)}>{copy.collapsePaste(paste.text.length)}</Button>
      ))}
      {triggers.length > 0 && <ComposerPopup>
        {mentionStatus === "loading" && <ComposerStatus>{copy.mentionLoading}</ComposerStatus>}
        {mentionStatus === "error" && <ComposerStatus>{copy.mentionFailed}</ComposerStatus>}
        {mentionStatus === "ready" && !suggestedReferences.length && <ComposerStatus>{copy.mentionEmpty}</ComposerStatus>}
        <ComposerList aria-label={copy.suggestions}>
          {(item) => <ComposerItem key={item.id} value={item} className="wrap-anywhere">{item.label}</ComposerItem>}
        </ComposerList>
      </ComposerPopup>}
      {draft.attachments.length > 0 && (renderAttachments ? renderAttachments(draft.attachments) : (
        <ul aria-label={copy.attachments} className="grid max-h-[min(12rem,22dvh)] min-h-0 min-w-0 grid-cols-1 gap-(--ole-spacing-4) overflow-y-auto overscroll-contain" role="list">
          {draft.attachments.map((attachment) => {
            const { id, name, status, error, meta } = attachment;
            const file = getAttachmentPreviewFile?.(attachment);
            const failed = status === "failed";
            const retry = failed && error?.retryable === true && onRetryAttachment;
            const replace = failed && onReplaceAttachment;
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
                    disabled={!canChange} onClick={() => {
                      replacementId.current = id;
                      replacementInput.current?.click();
                    }}>替换</Button>}
                  {file && <ComposerAttachmentPreview file={file} name={name}
                    label={copy.previewAttachment(name)} disabled={disabled} />}
                  {onRemoveAttachment && <Button type="button" variant="ghost" size="icon-xs" className="pointer-coarse:min-h-11 pointer-coarse:min-w-11"
                    aria-label={copy.removeAttachment(name)} disabled={disabled || readOnly} onClick={(event) => {
                      const row = event.currentTarget.closest("li");
                      const neighbor = row?.nextElementSibling ?? row?.previousElementSibling;
                      const nextFocus = neighbor?.querySelector<HTMLButtonElement>("button")
                        ?? event.currentTarget.form?.querySelector<HTMLElement>('[data-slot="composer-input"]');
                      nextFocus?.focus();
                      onRemoveAttachment(id);
                    }}>
                    <X aria-hidden="true" />
                  </Button>}
                </div>}
            </li>;
          })}
        </ul>
      ))}
      {onReplaceAttachment && !renderAttachments && <input ref={replacementInput} type="file" accept={accept} hidden
        onChange={(event) => {
          const id = replacementId.current;
          const files = Array.from(event.currentTarget.files ?? []);
          event.currentTarget.value = "";
          replacementId.current = null;
          if (!canChange || !id || !draft.attachments.some((attachment) => attachment.id === id && attachment.status === "failed")) return;
          const { accepted, rejected } = filterSelectedFiles(files, accept, maxFileSize);
          if (rejected.length) onRejectFiles?.(rejected);
          if (accepted[0]) onReplaceAttachment(id, accepted[0]);
        }} />}
      {missingReference && <p id={statusId} role="status" className="text-sm text-warning-foreground">{copy.unavailableReference}</p>}
      {showInternalFeedback && failedRevisions.get(addressKey) === draft.revision && <p role="status" className="text-sm text-destructive-foreground">{copy.submitFailed}</p>}
      {guardNotice?.key === revisionKey && <p role="status" className="text-sm text-destructive-foreground">{guardNotice.text}</p>}
      {allowTextOnlySubmit && failedAttachments && <p id={textOnlyDescription} data-slot="composer-text-only-description"
        className="text-xs text-muted-foreground">
        {hasReferences ? copy.keepReferencesAndAttachments : copy.keepAttachments}
      </p>}
      <ComposerActions className={cn("mx-0 gap-(--ole-spacing-8)",
        (generationControls != null || renderTools != null || renderTrailingTools != null || renderContentSources != null || allowTextOnlySubmit) && "min-w-0 flex-wrap")}>
        {onAddFiles ? <FileUpload accept={accept} maxSize={maxFileSize} value={[]} hint=""
          label={copy.addFiles} disabled={!canChange} onValueChange={onAddFiles} onReject={onRejectFiles}
          renderPicker={renderContentSources ? (picker) => renderContentSources(copy.addFiles, !canChange, picker) : undefined} />
          : renderContentSources?.(copy.addFiles, !canChange)}
        {renderTools}
        {onRetryAttachment && retryableIds().length > 0 && <Button type="button" variant="outline" size="sm" data-slot="composer-retry-attachments"
          disabled={!canChange} onClick={() => {
            for (const id of retryableIds()) onRetryAttachment(id);
          }}>{copy.retryAttachments}</Button>}
        {renderTrailingTools ? <>
          {textOnlySend}
          <div className="ms-auto flex min-w-0 max-w-full flex-wrap items-center justify-end gap-(--ole-spacing-8)">
            {renderTrailingTools}{generationControls}{send}
          </div>
        </> : <>{generationControls}{textOnlySend}{send}</>}
      </ComposerActions>
    </CossComposer>
  );
}

interface PastePart {
  id: string;
  text: string;
  collapsed: boolean;
}

function TextOnlySubmit({ disabled, description, onClick, children }: {
  disabled: boolean;
  description: string;
  onClick: () => void;
  children: ReactNode;
}) {
  const editor = useComposerEditorContext();
  return <Button type="button" variant="outline" size="sm" aria-describedby={description} data-slot="composer-text-only-submit"
    disabled={disabled || editor?.isComposing} onClick={() => {
      if (!editor?.suggestions.isComposing()) onClick();
    }}>{children}</Button>;
}
