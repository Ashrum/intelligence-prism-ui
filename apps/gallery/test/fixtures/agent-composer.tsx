import { createRoot } from "react-dom/client";
import { useCallback, useRef, useState } from "react";
import {
  AdminComposer, AgentComposer, Confirmation, captureComposerSubmission, clearAcceptedComposerDraft,
  type AgentComposerReceiptHandle, type AgentDomainContext, type AgentDomainSlots,
  type ComposerDraft, type ComposerPart, type ComposerSubmitIntent,
} from "@ole/ui/ai";
import { Button, PortalScope } from "@ole/ui";
import "../../src/styles.css";

const initial: ComposerDraft = {
  schemaVersion: 1, address: { scopeKey: "fixture", sessionId: "one", branchId: "main", draftId: "manual" },
  revision: 0, parts: [{ type: "text", text: "给这份课堂练习提建议。" }],
  attachments: [{ id: "failed", name: "课堂练习.pdf", status: "failed", error: { message: "超时", retryable: true } }],
};
const choices = [
  { id: "old", version: "v1", label: "旧资料" },
  { id: "new", version: "v1", label: "新资料" },
  { id: "retry", version: "v1", label: "重试资料" },
];
const resolveReference = ({ id, version }: { id: string; version: string }) =>
  choices.find((item) => item.id === id && item.version === version) ?? null;

function ContractFixture() {
  const scenario = new URLSearchParams(location.search).get("scenario");
  const admin = scenario === "admin";
  const mentions = scenario === "mentions";
  const restoredDraft = admin || mentions ? { ...initial, attachments: [], parts: admin ? initial.parts : [] } : initial;
  const [draft, setDraft] = useState(restoredDraft);
  const [mount, setMount] = useState(0);
  const [pending, setPending] = useState<ComposerSubmitIntent>();
  const [pendingContext, setPendingContext] = useState<AgentDomainContext>();
  const [submissionCount, setSubmissionCount] = useState(0);
  const [executionCount, setExecutionCount] = useState(0);
  const [aborts, setAborts] = useState(0);
  const [handoff, setHandoff] = useState("未提交");
  const [permission, setPermission] = useState<AgentDomainContext["permission"]>("denied");
  const [version, setVersion] = useState("v1");
  const [guardPresent, setGuardPresent] = useState(true);
  const receipts = useRef<AgentComposerReceiptHandle>(null);
  const pendingRef = useRef<ComposerSubmitIntent>(null);
  const attempts = useRef(0);
  const context: AgentDomainContext = { id: "exam", version, permission, source: { kind: "composer", address: draft.address } };
  const authority: AgentDomainSlots = {
    guardSubmission: (original, current) => {
      if (context.permission !== "allowed") return { state: context.permission };
      if (original.version !== version) return { state: "stale-version" };
      const expected = captureComposerSubmission(draft, current.identity.submissionId);
      return { state: JSON.stringify(expected) === JSON.stringify(current) ? "allowed" : "unavailable" };
    },
  };

  const search = useCallback((query: string, { signal }: { signal: AbortSignal }) => new Promise<typeof choices>((resolve, reject) => {
    signal.addEventListener("abort", () => setAborts((count) => count + 1), { once: true });
    // The slow response ignores cancellation so the editor must reject late results itself.
    const fail = query === "重试" && attempts.current++ === 0;
    setTimeout(() => fail ? reject(new Error("offline")) : resolve(choices.filter(({ label }) => label.includes(query))), query === "旧" ? 500 : 50);
  }), []);

  function handleSubmit(intent: ComposerSubmitIntent) {
    pendingRef.current = intent;
    setPending(intent);
    setPendingContext(context);
    setSubmissionCount((count) => count + 1);
    return Promise.resolve().then(() => setHandoff("交接完成"));
  }

  function confirm(allowed: boolean) {
    const original = pendingRef.current;
    if (!original || !pendingContext) return;
    pendingRef.current = null;
    setPending(undefined);
    const accepted = allowed && guardPresent && authority.guardSubmission?.(pendingContext, original).state === "allowed";
    if (accepted) setExecutionCount((count) => count + 1);
    const receipt = { identity: original.identity, status: accepted ? "accepted" : "failed" } as const;
    receipts.current?.applyReceipt(receipt);
    setDraft((current) => clearAcceptedComposerDraft(current, original.identity, receipt));
    setHandoff(accepted ? "已执行" : "确认未通过");
  }

  const shared = {
    resolveReference,
    receiptRef: receipts,
    onSubmit: handleSubmit,
    portalReady: true,
    pendingSubmissions: pending ? [pending] : [],
    submitOnEnter: "mod-enter",
  } as const;

  return <PortalScope oleContext="light">
    <main className="mx-auto grid max-w-3xl gap-2">
      {admin
        ? <AdminComposer {...shared} draft={draft} domainContext={context} domainSlots={guardPresent ? authority : undefined}
          onPartsChange={(parts: readonly ComposerPart[]) => setDraft((current) => ({ ...current, parts, revision: current.revision + 1 }))} />
        : <AgentComposer {...shared} key={mount} defaultDraft={draft} onDraftChange={setDraft}
          allowTextOnlySubmit mentionSources={mentions ? search : undefined} />}
      <output data-fixture-state={handoff} data-submissions={submissionCount} data-executions={executionCount}
        data-revision={draft.revision} data-parts={JSON.stringify(draft.parts)}
        data-aborts={aborts} data-attachments={draft.attachments.length}>{handoff}</output>
      {admin ? <>
        <Button onClick={() => setPermission((current) => current === "allowed" ? "denied" : "allowed")}>
          {permission === "allowed" ? "撤回权限" : "授予权限"}
        </Button>
        <Button onClick={() => setVersion((current) => current === "v1" ? "v2" : "v1")}>更改对象版本</Button>
        <Button onClick={() => setGuardPresent((current) => !current)}>{guardPresent ? "移除保护" : "恢复保护"}</Button>
        {pending && <Confirmation title="提交课程安排" state="pending" statusLabel="等待确认"
          onDecision={(decision) => confirm(decision === "approve")} />}
      </> : <>
        <Button onClick={() => setHandoff("等待回执核对")}>标记未知</Button>
        <Button onClick={() => setMount((current) => current + 1)}>恢复草稿与在途记录</Button>
        <Button onClick={() => {
          if (pending) receipts.current?.applyReceipt({
            identity: { ...pending.identity, submissionId: "wrong-receipt" }, status: "accepted",
          });
        }}>应用异单回执</Button>
        <Button onClick={() => {
          if (pending) receipts.current?.applyReceipt({ identity: pending.identity, status: "accepted" });
        }}>应用原单回执</Button>
      </>}
    </main>
  </PortalScope>;
}

createRoot(document.getElementById("root")!).render(<ContractFixture />);
