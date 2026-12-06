"use client";

import { useId, useImperativeHandle, useRef, useState, type ReactNode, type Ref } from "react";
import { PopoverCreateHandle } from "../coss/popover.js";
import { AgentComposerSourceMenu, configureAgentComposerControls, type AgentComposerControls } from "./agent-composer-controls.js";
import { AgentComposerUsagePopover, type AgentComposerUsage } from "./agent-composer-usage.js";
import type { AgentDomainContext, AgentDomainSlots } from "./agent-contract.js";
import { ComposerSurface, type ComposerChangeReason, type ComposerProps } from "./composer.js";
import {
  captureComposerSubmission, clearAcceptedComposerDraft, composerIdentityMatches, composerRevisionKey,
  type ComposerDraft, type ComposerPart, type ComposerReceipt, type ComposerSubmitIntent,
} from "./draft.js";

export type AgentComposerPreset = "general" | "teaching" | "research" | "admin";

export interface AgentComposerReceiptHandle {
  applyReceipt(receipt: ComposerReceipt): void;
}

type AgentComposerDraftProps = {
  draft: ComposerDraft;
  defaultDraft?: never;
  onPartsChange: ComposerProps["onPartsChange"];
} | {
  draft?: never;
  defaultDraft: ComposerDraft;
  onPartsChange?: ComposerProps["onPartsChange"];
};

export type AgentComposerProps = Omit<ComposerProps, "draft" | "onPartsChange"> & AgentComposerDraftProps & {
  /** Defaults to the general conversation context. */
  preset?: AgentComposerPreset;
  allowTextOnlySubmit?: boolean;
  /** Restore the original snapshots of submissions still awaiting verified receipts. */
  pendingSubmissions?: readonly ComposerSubmitIntent[];
  /** Hosts may also apply a receipt to release a controlled draft's same-revision lock. */
  receiptRef?: Ref<AgentComposerReceiptHandle>;
  onDraftChange?: (draft: ComposerDraft) => void;
  domainContext?: AgentDomainContext;
  domainSlots?: AgentDomainSlots;
  /** Controlled host capabilities. Omit a capability to remove its control. */
  controls?: AgentComposerControls;
  /** Host-provided context, model limits and request usage. */
  usage?: AgentComposerUsage;
  /** Render the active scene's controls inside the composer toolbar. */
  render?: (preset: AgentComposerPreset) => ReactNode;
};

const guardNotices = {
  denied: "当前权限无法发送此操作",
  unavailable: "无法核验此操作，请检查所选对象",
  "stale-version": "所选对象已更新，请重新选择",
};

function freezeSubmission(intent: ComposerSubmitIntent) {
  Object.freeze(intent.identity.address);
  Object.freeze(intent.identity);
  for (const part of intent.parts) Object.freeze(part);
  Object.freeze(intent.parts);
  Object.freeze(intent.attachmentIds);
  return Object.freeze(intent);
}

function matchesSnapshot(draft: ComposerDraft, intent: ComposerSubmitIntent): boolean {
  const expected = captureComposerSubmission(draft, intent.identity.submissionId,
    intent.mode === "text-only" ? { mode: intent.mode } : undefined);
  return composerIdentityMatches(expected.identity, intent.identity) &&
    expected.attachmentIds.length === intent.attachmentIds.length &&
    expected.attachmentIds.every((id, index) => id === intent.attachmentIds[index]) &&
    expected.parts.length === intent.parts.length &&
    expected.parts.every((part, index) => {
      const original = intent.parts[index];
      return part.type === "text"
        ? original?.type === "text" && original.text === part.text
        : original?.type === "reference" && original.id === part.id && original.version === part.version;
    });
}

export function AgentComposer({
  draft: controlledDraft, defaultDraft, pendingSubmissions = [], receiptRef, onDraftChange, onPartsChange, onSubmit,
  preset = "general", allowTextOnlySubmit = false, domainContext, domainSlots, controls, usage, render, pasteAsFileThreshold = 2000,
  onRemoveAttachment, ...props
}: AgentComposerProps) {
  const [localDraft, setLocalDraft] = useState(() => controlledDraft ?? defaultDraft);
  const controlled = controlledDraft !== undefined;
  const draft = controlledDraft ?? localDraft!;
  const draftRef = useRef(draft);
  if (controlled) draftRef.current = draft;
  const active = useRef(new Map<string, ComposerSubmitIntent>());
  const settled = useRef(new Set<string>());
  const [, refreshPending] = useState(0);
  const usageTriggerId = useId();
  const [usagePopover] = useState(() => PopoverCreateHandle());

  function writeDraft(next: ComposerDraft) {
    draftRef.current = next;
    setLocalDraft(next);
    onDraftChange?.(next);
  }

  function changeParts(parts: readonly ComposerPart[], reason: ComposerChangeReason) {
    const current = draftRef.current;
    if (!controlled) writeDraft({ ...current, parts, revision: current.revision + 1 });
    onPartsChange?.(parts, reason);
  }

  function removeAttachment(id: string) {
    const current = draftRef.current;
    if (!controlled && current.attachments.some((attachment) => attachment.id === id)) {
      writeDraft({
        ...current,
        attachments: current.attachments.filter((attachment) => attachment.id !== id),
        revision: current.revision + 1,
      });
    }
    onRemoveAttachment?.(id);
  }

  function isPending(current: ComposerDraft) {
    const key = composerRevisionKey(current);
    return [...active.current.values(), ...pendingSubmissions].some(({ identity }) =>
      !settled.current.has(identity.submissionId) && composerRevisionKey(identity) === key);
  }

  useImperativeHandle(receiptRef, () => ({
    applyReceipt(receipt) {
      const id = receipt.identity.submissionId;
      if (settled.current.has(id)) return;
      const original = active.current.get(id) ?? pendingSubmissions.find(({ identity }) => composerIdentityMatches(identity, receipt.identity));
      if (!original || !composerIdentityMatches(original.identity, receipt.identity)) return;
      settled.current.add(id);
      active.current.delete(id);
      refreshPending((previous) => previous + 1);
      const current = draftRef.current;
      if (controlled || receipt.status !== "accepted" || !matchesSnapshot(current, original)) return;
      const next = clearAcceptedComposerDraft(current, original.identity, receipt,
        original.mode === "text-only" ? { mode: original.mode } : undefined);
      if (next !== current) writeDraft(next);
    },
  }));

  function guard(intent: ComposerSubmitIntent): { allowed: boolean; notice?: string } {
    const guardSubmission = domainSlots?.guardSubmission;
    // The same captured value reaches the synchronous guard and the host.
    freezeSubmission(intent);
    if (settled.current.has(intent.identity.submissionId) || active.current.has(intent.identity.submissionId) ||
      pendingSubmissions.some(({ identity }) => identity.submissionId === intent.identity.submissionId)) {
      return { allowed: false, notice: "该提交已经登记，请核对原回执" };
    }
    if (domainContext && domainContext.permission !== "allowed") {
      return { allowed: false, notice: guardNotices[domainContext.permission] };
    }
    if (domainContext?.source.kind === "composer" && composerRevisionKey({ address: domainContext.source.address, revision: intent.identity.revision }) !==
      composerRevisionKey(intent.identity)) {
      return { allowed: false, notice: guardNotices["stale-version"] };
    }
    if (domainContext && guardSubmission) {
      try {
        const decision = guardSubmission(domainContext, intent);
        if (decision.state === "allowed") return { allowed: true };
        return { allowed: false, notice: decision.notice ?? guardNotices[decision.state] };
      } catch {
        return { allowed: false, notice: guardNotices.unavailable };
      }
    }
    return preset === "admin" ? { allowed: false, notice: guardNotices.unavailable } : { allowed: true };
  }

  async function handOff(intent: ComposerSubmitIntent) {
    const id = intent.identity.submissionId;
    active.current.set(id, intent);
    refreshPending((previous) => previous + 1);
    try {
      await onSubmit(intent);
    } catch (error) {
      active.current.delete(id);
      refreshPending((previous) => previous + 1);
      throw error;
    }
  }

  const { toolbar, selectedTools, trailingTools, submissionTools, selection } = configureAgentComposerControls(
    controls, Boolean(props.disabled || props.readOnly),
    usage ? { usage, open: () => usagePopover.open(usageTriggerId) } : undefined,
  );
  const customTools = render?.(preset);
  const sources = controls?.sources?.options.length ? controls.sources : undefined;
  return <ComposerSurface {...props} draft={draft} onPartsChange={changeParts} onSubmit={handOff}
    allowTextOnlySubmit={allowTextOnlySubmit} expandableEditor detailedSuggestions renderSelectedTools={selectedTools}
    isSubmissionPending={isPending} guardSubmission={guard}
    onRemoveAttachment={onRemoveAttachment || !controlled ? removeAttachment : undefined}
    pasteAsFileThreshold={pasteAsFileThreshold} requestOptions={selection}
    renderContentSources={sources ? (label, disabled, picker) =>
      <AgentComposerSourceMenu config={sources} label={label} disabled={disabled} picker={picker} /> : undefined}
    renderTools={toolbar ? <>{toolbar}{customTools}</> : customTools}
    renderSubmissionTools={submissionTools} renderTrailingTools={usage
      ? <><AgentComposerUsagePopover usage={usage} triggerId={usageTriggerId} handle={usagePopover} />{trailingTools}</>
      : trailingTools} />;
}

type PresetComposerProps = Omit<AgentComposerProps, keyof AgentComposerDraftProps | "preset"> & AgentComposerDraftProps;

export function TeachingComposer(props: PresetComposerProps) {
  return <AgentComposer {...props} preset="teaching" />;
}

export function ResearchComposer(props: PresetComposerProps) {
  return <AgentComposer {...props} preset="research" />;
}

export function AdminComposer(props: PresetComposerProps) {
  return <AgentComposer {...props} preset="admin" />;
}
