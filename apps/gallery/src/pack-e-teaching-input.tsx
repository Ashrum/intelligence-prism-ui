import { useEffect, useRef, useState } from "react";
import { Button } from "@ole/ui";
import {
  AiStateChip, Composer, Message, clearAcceptedComposerDraft,
  type ComposerAttachment, type ComposerDraft, type ComposerReference, type ComposerSubmitIntent,
} from "@ole/ui/ai";
import { GallerySelect } from "./gallery-select";

const sessions = { review: "单元复习", intro: "课堂导入" };
type Session = keyof typeof sessions;
const references: ComposerReference[] = [
  { id: "guide", version: "V3", label: "单元复习提纲 · V3" },
  { id: "worksheet", version: "V1", label: "课堂练习 · V1" },
];
const commands = [{ id: "explain", label: "解释步骤" }, { id: "practice", label: "拟定课堂练习" }];
const submissionModes = { normal: "正常接收", pending: "待回执", unreceived: "未送达", bound: "附件已绑定，登记失败" };
const composerModes = { editable: "可编辑", readOnly: "只读", disabled: "禁用", reference: "引用失效" };
type SubmissionMode = keyof typeof submissionModes;
type ComposerMode = keyof typeof composerModes;
type Recovery = { intent: ComposerSubmitIntent; action: "ai" | "default"; kind: "pending" | "unreceived" | "bound" };
type Workspace = {
  session: Session;
  drafts: Record<Session, ComposerDraft>;
  permission: boolean;
  recovery: Partial<Record<Session, Recovery>>;
  totals: Record<"ai" | "default", number>;
};
const storeKey = "ole-gallery-pack-e-teaching-input-v1";
const emptyDraft = (sessionId: Session): ComposerDraft => ({
  schemaVersion: 1, address: { scopeKey: "gallery-teaching-input", sessionId, branchId: "main", draftId: `teaching-${sessionId}` },
  revision: 0, parts: [], attachments: [],
});
const resetWorkspace = (): Workspace => ({
  session: "review", drafts: { review: emptyDraft("review"), intro: emptyDraft("intro") },
  permission: true, recovery: {}, totals: { ai: 0, default: 0 },
});
const markChecking = (draft: ComposerDraft): ComposerDraft => ({
  ...draft, attachments: draft.attachments.map((attachment) => attachment.status === "ready" ? { ...attachment, status: "checking" } : attachment),
});
function storedWorkspace(): Workspace {
  try {
    const saved = sessionStorage.getItem(storeKey);
    if (saved) {
      const { session, drafts, permission, recovery, totals } = JSON.parse(saved) as Workspace;
      if (Object.hasOwn(sessions, session) && drafts.review.schemaVersion === 1 && drafts.intro.schemaVersion === 1) {
        return {
          session, drafts: { review: markChecking(drafts.review), intro: markChecking(drafts.intro) },
          permission: permission ?? true, recovery: recovery ?? {}, totals: totals ?? { ai: 0, default: 0 },
        };
      }
    }
  } catch { /* Browsers can disable storage. The fixture remains operable with the open draft. */ }
  return resetWorkspace();
}

function actionFor({ parts, attachments }: ComposerDraft): "ai" | "default" {
  return attachments.length || parts.some(({ type }) => type === "reference") ? "default" : "ai";
}

export function TeachingInputExample({ portalReady, standalone = false }: { portalReady: boolean; standalone?: boolean }) {
  const [workspace, setWorkspace] = useState(standalone ? resetWorkspace : storedWorkspace);
  const [submission, setSubmission] = useState<SubmissionMode>("normal");
  const [mode, setMode] = useState<ComposerMode>("editable");
  const [receipt, setReceipt] = useState("");
  const [clarify, setClarify] = useState<"original" | "new">("original");
  const [command, setCommand] = useState("");
  const pendingFinish = useRef(new Map<string, () => void>());
  const { session, drafts, permission, recovery, totals } = workspace;
  const draft = drafts[session];
  const currentRecovery = recovery[session];
  const checking = draft.attachments.some(({ status }) => status === "checking");
  const uploading = draft.attachments.some(({ status }) => status === "uploading");
  const failed = draft.attachments.some(({ status }) => status === "failed");
  const action = actionFor(draft);
  const editable = mode === "editable" || mode === "reference";
  const canUpload = editable && permission && !currentRecovery;
  const resourceBlocked = action === "default" && !permission;
  const recoveryBlocked = !editable || (currentRecovery?.action === "default" && !permission)
    || (currentRecovery?.kind === "unreceived" && checking);

  useEffect(() => {
    if (standalone) return;
    try { sessionStorage.setItem(storeKey, JSON.stringify(workspace)); }
    catch { setReceipt("本浏览器未开放标签页存储。仍可操作当前草稿。"); }
  }, [standalone, workspace]);

  function updateDraft(update: (current: ComposerDraft) => ComposerDraft, contentChanged = true) {
    setWorkspace((current) => ({
      ...current,
      drafts: { ...current.drafts, [session]: { ...update(current.drafts[session]), revision: current.drafts[session].revision + (contentChanged ? 1 : 0) } },
    }));
  }

  function accept(intent: ComposerSubmitIntent, kind: "ai" | "default", message?: string) {
    if (kind === "default" && !permission) return;
    const owner = intent.identity.address.sessionId as Session;
    setWorkspace((current) => ({
      ...current,
      recovery: { ...current.recovery, [owner]: undefined },
      totals: { ...current.totals, [kind]: current.totals[kind] + 1 },
      drafts: {
        ...current.drafts,
        [owner]: clearAcceptedComposerDraft(current.drafts[owner], intent.identity, { identity: intent.identity, status: "accepted" }),
      },
    }));
    pendingFinish.current.get(intent.identity.submissionId)?.();
    pendingFinish.current.delete(intent.identity.submissionId);
    setReceipt(message ?? (kind === "ai" ? "模型请求已接收。" : "附件或固定版引用已登记。"));
  }

  function submit(intent: ComposerSubmitIntent) {
    if (currentRecovery || resourceBlocked) return;
    const nextAction = action;
    if (submission === "normal" || (submission === "bound" && !intent.attachmentIds.length)) {
      accept(intent, nextAction);
      return;
    }
    setWorkspace((current) => ({ ...current, recovery: { ...current.recovery, [session]: { intent, action: nextAction, kind: submission } } }));
    setReceipt(submission === "pending" ? "等待原提交的回执。" : submission === "unreceived" ? "原提交未送达，已保留原稿。"
      : "附件已绑定，原消息登记未完成。");
    if (submission === "pending") return new Promise<void>((resolve) => pendingFinish.current.set(intent.identity.submissionId, resolve));
  }

  function addAttachments(names: readonly string[], status: ComposerAttachment["status"]) {
    const attachments = names.map((name) => ({ name, id: crypto.randomUUID(), status }));
    updateDraft((current) => ({ ...current, attachments: [...current.attachments, ...attachments] }));
  }

  function changeAttachmentStatus(from: ComposerAttachment["status"], to: ComposerAttachment["status"]) {
    // Rechecking the same attachment IDs does not change the submitted draft content.
    updateDraft((current) => ({
      ...current, attachments: current.attachments.map((item) => item.status === from ? { ...item, status: to } : item),
    }), false);
  }

  return <div className="agent-fixture-stack">
    <div className="agent-controls">
      {!standalone && <GallerySelect label="会话" options={sessions} value={session} onValueChange={(next) => {
        setWorkspace((current) => ({ ...current, session: next }));
        setReceipt("");
      }} />}
      {standalone && <GallerySelect label="Composer 变体" options={composerModes} value={mode} onValueChange={(next) => {
        setMode(next);
        if (next === "reference" && !draft.parts.some(({ type }) => type === "reference")) {
          updateDraft((current) => ({ ...current, parts: [...current.parts, { type: "reference", id: "guide", version: "V3" }] }));
        }
      }} />}
      <GallerySelect label="提交回执条件" options={submissionModes} value={submission} onValueChange={setSubmission} />
    </div>
    {!standalone && <section className="agent-fixture-surface grid gap-3" aria-label="澄清对话">
      <Message author="Agent" footer={<>
        <Button size="sm" variant={clarify === "original" ? "secondary" : "ghost"} aria-pressed={clarify === "original"}
          onClick={() => setClarify("original")}>继续原问题</Button>
        <Button size="sm" variant={clarify === "new" ? "secondary" : "ghost"} aria-pressed={clarify === "new"}
          onClick={() => setClarify("new")}>另起话题</Button>
      </>}>
        <p className="agent-reading">{clarify === "original" ? "你要继续解释上一道题的步骤吗？" : "已选另起话题。请写下新的教学问题，原草稿仍在。"}</p>
      </Message>
    </section>}
    <section className="grid gap-2 min-w-0" aria-label="教学草稿">
      <div className="agent-controls">
        <AiStateChip tone={action === "ai" ? "ai" : "neutral"}>{action === "ai" ? "纯文字调用模型" : "附件或引用进行资源登记"}</AiStateChip>
        <p className="text-sm text-muted-foreground" role="status">模型请求 {totals.ai} 次 · 资源登记 {totals.default} 次</p>
      </div>
      <Composer draft={draft} portalReady={portalReady} references={references} commands={commands}
        readOnly={mode === "readOnly"} disabled={mode === "disabled"} submitDisabled={!!currentRecovery || resourceBlocked}
        submitVariant={action} labels={{ send: action === "ai" ? "发送" : "登记资源" }}
        onCommand={({ label }) => setCommand(label)}
        resolveReference={({ id, version }) => permission && mode !== "reference" ? references.find((item) => item.id === id && item.version === version) ?? null : null}
        canCopyReference={() => false}
        onPartsChange={(parts) => updateDraft((current) => ({ ...current, parts }))}
        onSubmit={submit}
        accept="image/*,application/pdf,.pdf,.txt,.docx"
        onAddFiles={canUpload ? (files) => addAttachments(files.map(({ name }) => name), "uploading") : undefined}
        onRemoveAttachment={editable && !currentRecovery ? (id) => updateDraft((current) => ({ ...current, attachments: current.attachments.filter((file) => file.id !== id) })) : undefined} />
      <div className="agent-controls">
        <Button size="sm" variant="outline" disabled={!canUpload}
          onClick={() => addAttachments(Array.from({ length: 8 }, (_, index) =>
            `课堂复习活动小组任务与学习成果记录第${index + 1}份完整文件名.txt`), "uploading")}>导入长文件示例</Button>
        {uploading && <>
          <Button size="sm" variant="outline" disabled={!canUpload} onClick={() => changeAttachmentStatus("uploading", "ready")}>完成上传</Button>
          <Button size="sm" variant="ghost" disabled={!canUpload} onClick={() => changeAttachmentStatus("uploading", "failed")}>模拟上传失败</Button>
        </>}
        {failed && <Button size="sm" variant="outline" disabled={!canUpload} onClick={() => changeAttachmentStatus("failed", "uploading")}>重试上传</Button>}
        {!standalone && <Button size="sm" variant="outline" onClick={() => {
          if (currentRecovery) return;
          if (draft.attachments.some(({ status }) => status === "ready")) changeAttachmentStatus("ready", "checking");
          setReceipt("已模拟重新读取草稿。已就绪附件须重新核对。");
        }} disabled={!!currentRecovery}>模拟刷新</Button>}
        {checking && <Button size="sm" variant="outline" onClick={() => {
          if (permission) changeAttachmentStatus("checking", "ready");
          setReceipt(permission ? "附件核对完成。" : "当前无权核对附件。恢复授权或移除附件后再发送。");
        }}>重新核对附件</Button>}
        <Button size="sm" variant="ghost" onClick={() => {
          setWorkspace((current) => ({
            ...current, permission: !current.permission,
            drafts: current.permission
              ? { review: markChecking(current.drafts.review), intro: markChecking(current.drafts.intro) }
              : current.drafts,
          }));
        }}>{permission ? "撤销资源权限" : "恢复资源权限"}</Button>
        {currentRecovery && <Button size="sm" disabled={recoveryBlocked}
          onClick={() => accept(currentRecovery.intent, currentRecovery.action,
          currentRecovery.kind === "bound" ? "原附件已绑定，仅补登记完成。" : currentRecovery.kind === "unreceived" ? "已按原稿续发并收到回执。" : "已收到原提交回执。")}>
          {currentRecovery.kind === "pending" ? "确认收到回执" : currentRecovery.kind === "unreceived" ? "按原稿续发" : "仅补登记"}
        </Button>}
      </div>
      {checking && <p className="text-sm text-muted-foreground">待核对的附件保留在草稿中。</p>}
      {command && <p role="status" className="text-sm text-muted-foreground">已选命令 {command}。</p>}
      {receipt && <p role="status" className="text-sm text-muted-foreground">{receipt}</p>}
    </section>
  </div>;
}
