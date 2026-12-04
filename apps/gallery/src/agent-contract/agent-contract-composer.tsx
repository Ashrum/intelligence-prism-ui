import { Button } from "@ole/ui";
import {
  Composer, GenerationControls, clearAcceptedComposerDraft,
  type AgentActionView, type AgentGenerationAction, type ComposerDraft, type ComposerPart, type ComposerReferenceKey, type ComposerSubmitIntent,
} from "@ole/ui/ai";
import { useEffect, useRef, useState } from "react";
import { draftAddress, enabled, type FixtureAnnouncement } from "./agent-contract-model";
import { reference, type useTeachingDomain } from "./agent-contract-domain";

const initialDraft: ComposerDraft = {
  schemaVersion: 1, address: draftAddress, revision: 7,
  parts: [{ type: "text", text: "请准备一次函数练习。" }, { type: "reference", id: reference.id, version: reference.version }],
  attachments: [{ id: "class-notes-07", name: "课堂记录.pdf", status: "ready" }],
};
const legacyDraft: ComposerDraft = {
  ...initialDraft, address: { ...draftAddress, draftId: "legacy-draft" },
  parts: [{ type: "text", text: "补充一道课堂练习。" }], attachments: [],
};

type DraftReference = Extract<ComposerPart, { type: "reference" }>;
const referenceKey = ({ id, version }: ComposerReferenceKey) => JSON.stringify([id, version]);

function concealReferences(draft: ComposerDraft) {
  const originals = new Map<string, DraftReference>();
  const parts = draft.parts.map((part, index): ComposerPart => {
    if (part.type !== "reference") return part;
    const placeholder = { type: "reference", id: "unavailable-reference-" + index, version: "unavailable" } as const;
    originals.set(referenceKey(placeholder), part);
    return placeholder;
  });
  return { view: { ...draft, parts }, originals };
}

export function ComposerExamples({ domain, runControls, portalReady, announce, onRunAction }: {
  domain: ReturnType<typeof useTeachingDomain>; runControls: readonly AgentActionView<AgentGenerationAction>[];
  portalReady: boolean; announce: (event: FixtureAnnouncement) => void;
  onRunAction: (intent: AgentGenerationAction) => void;
}) {
  const [draft, setDraft] = useState(() => ({ ...initialDraft, address: domain.composerAddress }));
  const [old, setOld] = useState(() => ({ ...legacyDraft, address: { ...domain.composerAddress, draftId: legacyDraft.address.draftId } }));
  const [legacyCount, setLegacyCount] = useState(0);
  const [pending, setPending] = useState<ComposerSubmitIntent | null>(null);
  const [status, setStatus] = useState<"idle" | "sending" | "uncertain">("idle");
  const [receiptText, setReceiptText] = useState("");
  const [submitted, setSubmitted] = useState<readonly ComposerSubmitIntent[]>([]);
  const [received, setReceived] = useState<readonly AgentGenerationAction[]>([]);
  const releaseSubmit = useRef<(() => void) | null>(null);
  const pendingRef = useRef<ComposerSubmitIntent | null>(null);
  const idCounter = useRef(0);
  const attachmentCounter = useRef(0);
  const concealed = domain.canRead ? null : concealReferences(draft);

  useEffect(() => () => { releaseSubmit.current?.(); }, []);
  useEffect(() => {
    if (domain.canRead) return;
    releaseSubmit.current?.();
    releaseSubmit.current = null;
    pendingRef.current = null;
    setPending(null);
    setStatus("idle");
    setReceiptText("");
    setSubmitted([]);
    setReceived([]);
  }, [domain.canRead]);

  function changeParts(parts: readonly ComposerPart[]) {
    const canonicalParts = concealed ? parts.flatMap<ComposerPart>((part) => {
      if (part.type !== "reference") return [part];
      const original = concealed.originals.get(referenceKey(part));
      return original ? [original] : [];
    }) : parts;
    setDraft((current) => ({ ...current, revision: current.revision + 1, parts: canonicalParts }));
  }

  function report(eventKey: string, text: string) {
    setReceiptText(text);
    announce({ eventKey, text, priority: 1 });
  }

  async function submit(intent: ComposerSubmitIntent) {
    if (pendingRef.current) return;
    const guard = domain.slots.guardSubmission(domain.composerContext, intent);
    if (guard.state !== "allowed") {
      report("submission:guard:" + intent.identity.revision, guard.notice ?? "提交未获准，草稿已保留。");
      return;
    }
    pendingRef.current = intent;
    setPending(intent);
    setStatus("sending");
    setReceiptText("正在等待原提交回执。");
    setSubmitted((previous) => [...previous, intent]);
    await new Promise<void>((resolve) => { releaseSubmit.current = resolve; });
  }

  function settle(outcome: "accepted" | "failed" | "wrong" | "uncertain") {
    const original = pendingRef.current;
    if (!original) return;
    const { identity } = original;
    releaseSubmit.current?.();
    releaseSubmit.current = null;
    if (outcome === "uncertain") {
      setStatus("uncertain");
      report("submission:uncertain:" + identity.submissionId, "原提交受理结果待核对。");
      return;
    }
    const returnedIdentity = outcome === "wrong" ? { ...identity, submissionId: "different-submission" } : { ...identity };
    const receipt = { identity: returnedIdentity, status: outcome === "failed" ? "failed" : "accepted" } as const;
    setDraft((current) => clearAcceptedComposerDraft(current, identity, receipt));
    pendingRef.current = null;
    setPending(null);
    setStatus("idle");
    report("submission:" + outcome + ":" + identity.submissionId, {
      accepted: "已查到原提交的受理回执。",
      failed: "原提交未受理，草稿已保留。",
      wrong: "回执身份不匹配，草稿已保留。",
    }[outcome]);
  }

  const submissionControls: readonly AgentActionView<AgentGenerationAction>[] = domain.canRead && status === "uncertain" && pending ? [
    enabled({ kind: "check-submission-receipt", submission: pending.identity }, "核对原提交"),
    enabled({ kind: "resume-original-submission", submission: pending.identity }, "按原稿续发"),
  ] : [];

  function onAction(intent: AgentGenerationAction) {
    switch (intent.kind) {
      case "check-submission-receipt":
      case "resume-original-submission":
        if (pendingRef.current?.identity !== intent.submission || status !== "uncertain") return;
        setReceived((previous) => [...previous, intent]);
        if (intent.kind === "check-submission-receipt") settle("accepted");
        else {
          setStatus("sending");
          setReceiptText("正在等待原稿续发的回执。");
        }
        break;
      default: onRunAction(intent);
    }
  }

  return <section id="contract-composer" className="agent-contract-section" aria-labelledby="contract-composer-heading">
    <h2 id="contract-composer-heading">发送与原稿回执</h2>
    <div data-composer-candidate="" className="agent-contract-stack">
      <Composer draft={concealed?.view ?? draft} onPartsChange={changeParts} onSubmit={submit}
        createSubmissionId={() => "lesson-submit-" + ++idCounter.current} references={domain.canRead ? [reference] : []}
        resolveReference={domain.resolveReference} canCopyReference={(key) => domain.resolveReference(key) !== null}
        onAddFiles={(files) => {
          const attachments = files.map((file) => ({ id: "picked-file-" + ++attachmentCounter.current, name: file.name, status: "ready" as const }));
          setDraft((current) => ({ ...current, revision: current.revision + 1, attachments: [...current.attachments, ...attachments] }));
        }}
        onRemoveAttachment={(id) => setDraft((current) => ({
          ...current, revision: current.revision + 1, attachments: current.attachments.filter((file) => file.id !== id),
        }))}
        portalReady={portalReady} submitVariant="ai" submitDisabled={status !== "idle"}
        labels={{ input: "教学消息", send: "发送教学消息" }}
        submissionFeedback="host"
        generationControls={<GenerationControls actions={[...runControls, ...submissionControls]} onAction={onAction} />} />
      {receiptText && <p data-composer-receipt="" className="text-sm text-muted-foreground">{receiptText}</p>}
      <div className="agent-contract-controls">
        {domain.canRead && status === "sending" && <>
          <Button type="button" variant="outline" size="sm" onClick={() => settle("uncertain")}>模拟回执丢失</Button>
          <Button type="button" variant="outline" size="sm" onClick={() => settle("accepted")}>返回匹配回执</Button>
          <Button type="button" variant="outline" size="sm" onClick={() => settle("failed")}>返回失败回执</Button>
          <Button type="button" variant="outline" size="sm" onClick={() => settle("wrong")}>返回其他身份回执</Button>
        </>}
      </div>
      <details>
        <summary>提交身份与操作记录</summary>
        <pre data-composer-record="" className="whitespace-pre-wrap wrap-anywhere">{JSON.stringify(domain.canRead
          ? { submitted, received, draft }
          : { submitted: submitted.length, received: received.length, revision: draft.revision }, null, 2)}</pre>
      </details>
    </div>
    <details data-composer-legacy="">
      <summary>旧输入器</summary>
      <Composer draft={old}
        onPartsChange={(parts) => setOld((current) => ({ ...current, revision: current.revision + 1, parts }))}
        onSubmit={async () => {
          setLegacyCount((count) => count + 1);
          throw new Error("synthetic legacy failure");
        }}
        createSubmissionId={() => "legacy-submit-" + legacyCount} resolveReference={() => null}
        labels={{ input: "旧输入器消息", send: "旧输入器发送" }} />
      <p data-legacy-submission-count="" className="text-sm tabular-nums">调用 {legacyCount} 次</p>
    </details>
  </section>;
}
