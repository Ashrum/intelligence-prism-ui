"use client";

import { FileIcon, X } from "lucide-react";
import { useId, useRef, useState, type ReactNode, type Ref } from "react";
import { cn } from "../cn.js";
import { Button } from "../coss/button.js";
import { FileUpload, filterSelectedFiles, type FileRejection } from "../particles/file-upload.js";
import { AiStateChip } from "./presentation.js";
import {
  Composer as CossComposer, ComposerActions, ComposerInput, ComposerItem,
  ComposerList, ComposerPopup, ComposerSubmit, ComposerToken,
  type ComposerChangeDetails, type ComposerTrigger,
} from "./coss/composer.js";
import { referenceToken, tokenReferenceKey, type ComposerClipboardPolicy } from "./coss/composer-clipboard.js";
import {
  captureComposerSubmission, hasAvailableComposerReferences, resolveFixedReference,
  type ComposerDraft, type ComposerPart, type ComposerReference, type ComposerReferenceKey,
  type ComposerReferenceResolver, type ComposerSubmitIntent,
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
  removeAttachment: (name: string) => `移除 ${name}`,
  suggestionCount: (count: number) => `${count} 条建议，按方向键选择`,
};

export interface ComposerProps {
  draft: ComposerDraft;
  onPartsChange: (parts: readonly ComposerPart[], reason: ComposerChangeReason) => void;
  onSubmit: (intent: ComposerSubmitIntent) => void | Promise<void>;
  createSubmissionId?: (draft: ComposerDraft) => string;
  references?: readonly ComposerReference[];
  commands?: readonly ComposerCommand[];
  resolveReference: ComposerReferenceResolver;
  canCopyReference?: (key: ComposerReferenceKey) => boolean;
  onCommand?: (command: ComposerCommand) => void;
  onAddFiles?: (files: readonly File[]) => void;
  onRejectFiles?: (files: readonly FileRejection[]) => void;
  onRemoveAttachment?: (id: string) => void;
  accept?: string;
  maxFileSize?: number;
  disabled?: boolean;
  readOnly?: boolean;
  submitDisabled?: boolean;
  submitVariant?: "ai" | "default";
  submitOnEnter?: "desktop" | "always" | "never";
  portalReady?: boolean;
  labels?: Partial<typeof defaultLabels>;
  inputRef?: Ref<HTMLDivElement>;
  className?: string;
  /** Optional non-submit controls for the host's generation actions. */
  generationControls?: ReactNode;
  /** Defaults to `internal`. Use `host` when the host handles and announces submission results. */
  submissionFeedback?: "internal" | "host";
}

export function Composer({
  draft, onPartsChange, onSubmit, createSubmissionId, references = [], commands = [],
  resolveReference, canCopyReference, onCommand, onAddFiles, onRejectFiles, onRemoveAttachment,
  accept = "image/*,application/pdf,.pdf", maxFileSize, disabled, readOnly, submitDisabled,
  submitVariant = "default", submitOnEnter = "desktop", portalReady = false, labels, inputRef, className,
  generationControls, submissionFeedback = "internal",
}: ComposerProps) {
  const copy = { ...defaultLabels, ...labels };
  const showInternalFeedback = submissionFeedback === "internal";
  const statusId = useId();
  const pending = useRef(new Set<string>());
  const [submitting, setSubmitting] = useState<ReadonlySet<string>>(new Set());
  const [failedRevisions, setFailedRevisions] = useState<ReadonlyMap<string, number>>(() => new Map());
  const { scopeKey, sessionId, branchId, draftId } = draft.address;
  const addressKey = JSON.stringify([scopeKey, sessionId, branchId, draftId]);
  const revisionKey = JSON.stringify([scopeKey, sessionId, branchId, draftId, draft.revision]);
  const clipboard: ComposerClipboardPolicy = { resolveReference, canCopyReference, unavailableReferenceLabel: copy.unavailableReference };
  const editorValue = draft.parts.map((part) => part.type === "text" ? part : referenceToken(part, clipboard));
  const missingReference = !hasAvailableComposerReferences(draft.parts, resolveReference);
  const hasUnreadyAttachments = draft.attachments.some(({ status }) => status !== "ready");
  const blocked = submitDisabled || missingReference || hasUnreadyAttachments;
  const triggers: ComposerTrigger[] = [];
  if (portalReady && references.length) {
    triggers.push({
      character: "@",
      items: references.flatMap((key) => {
        const reference = resolveFixedReference(key, resolveReference);
        return reference ? [referenceToken(reference, clipboard)] : [];
      }),
    });
  }
  if (portalReady && onCommand && commands.length) {
    triggers.push({ character: "/", items: commands.map((command) => ({ ...command, type: "action" })) });
  }

  async function submit() {
    if (disabled || readOnly || submitDisabled || hasUnreadyAttachments || pending.current.has(revisionKey)) return;
    if (!hasAvailableComposerReferences(draft.parts, resolveReference)) return;
    const intent = captureComposerSubmission(draft, createSubmissionId?.(draft) ?? crypto.randomUUID());
    if (!hasAvailableComposerReferences(intent.parts, resolveReference)) return;
    pending.current.add(revisionKey);
    setSubmitting(new Set(pending.current));
    setFailedRevisions((current) => {
      if (current.get(addressKey) !== draft.revision) return current;
      const next = new Map(current);
      next.delete(addressKey);
      return next;
    });
    try {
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

  return (
    <CossComposer
      key={addressKey}
      className={cn(
        "gap-(--ole-spacing-8) px-[calc(var(--composer-padding)-1px)] [--composer-padding:var(--ole-spacing-12)]",
        className,
      )}
      value={editorValue}
      onValueChange={(next, { reason }) => onPartsChange(next.flatMap<ComposerPart>((part) => {
        if (part.type === "text") return [part];
        const key = tokenReferenceKey(part);
        return key ? [{ type: "reference", ...key }] : [];
      }), reason)}
      onSubmit={() => void submit()}
      clipboard={clipboard}
      triggers={triggers}
      onAction={(item) => {
        const command = commands.find(({ id }) => id === item.id);
        if (command && !command.disabled) onCommand?.(command);
      }}
      getSuggestionsAnnouncement={copy.suggestionCount}
      disabled={disabled}
      readOnly={readOnly}
      submitDisabled={blocked || submitting.has(revisionKey)}
      submitOnEnter={submitOnEnter}
      allowEmpty={draft.attachments.length > 0}
    >
      <ComposerInput
        ref={inputRef}
        className="px-0"
        aria-label={copy.input}
        aria-describedby={missingReference ? statusId : undefined}
        placeholder={copy.placeholder}
        renderToken={(token) => {
          const key = tokenReferenceKey(token);
          return <ComposerToken variant="chip" token={key ? referenceToken(key, clipboard) : token} />;
        }}
        onPaste={(event) => {
          const files = Array.from(event.clipboardData.files);
          if (!onAddFiles || !files.length) return;
          event.preventDefault();
          if (!disabled && !readOnly) addFiles(files);
        }}
        onDragOver={(event) => {
          if (onAddFiles && event.dataTransfer.types.includes("Files")) event.preventDefault();
        }}
        onDrop={(event) => {
          const files = Array.from(event.dataTransfer.files);
          if (!onAddFiles || !files.length) return;
          event.preventDefault();
          if (!disabled && !readOnly) addFiles(files);
        }}
      />
      {triggers.length > 0 && <ComposerPopup>
        <ComposerList aria-label={copy.suggestions}>
          {(item) => <ComposerItem key={item.id} value={item} className="wrap-anywhere">{item.label}</ComposerItem>}
        </ComposerList>
      </ComposerPopup>}
      {draft.attachments.length > 0 && (
        <ul aria-label={copy.attachments} className="grid max-h-[min(12rem,22dvh)] min-h-0 gap-(--ole-spacing-4) overflow-y-auto overscroll-contain" role="list">
          {draft.attachments.map(({ id, name, status }) => (
            <li key={id} data-slot="attachment" className="flex min-w-0 items-center gap-(--ole-spacing-8) rounded-md border border-border bg-card px-(--ole-spacing-8) py-(--ole-spacing-6)">
              <FileIcon className="size-4 shrink-0 text-muted-foreground" aria-hidden="true" />
              <span className="min-w-0 flex-1 wrap-anywhere text-sm">{name}</span>
              <AiStateChip tone={status === "failed" ? "error" : status === "ready" ? "success" : "neutral"}>
                {copy[status]}
              </AiStateChip>
              {onRemoveAttachment && <Button type="button" variant="ghost" size="icon-xs"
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
            </li>
          ))}
        </ul>
      )}
      {missingReference && <p id={statusId} role="status" className="text-sm text-warning-foreground">{copy.unavailableReference}</p>}
      {showInternalFeedback && failedRevisions.get(addressKey) === draft.revision && <p role="status" className="text-sm text-destructive-foreground">{copy.submitFailed}</p>}
      <ComposerActions className={cn("mx-0 gap-(--ole-spacing-8)", generationControls != null && "min-w-0 flex-wrap")}>
        {onAddFiles && <FileUpload accept={accept} maxSize={maxFileSize} value={[]} hint=""
          label={copy.addFiles} disabled={disabled || readOnly} onValueChange={onAddFiles}
          onReject={onRejectFiles} />}
        {generationControls}
        <ComposerSubmit render={<Button variant={submitVariant} size="sm" className="ms-auto" />}>{copy.send}</ComposerSubmit>
      </ComposerActions>
    </CossComposer>
  );
}
