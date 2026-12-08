import { useEffect, useMemo, useRef, useState } from "react";
import { Button, ToggleGroup, ToggleGroupItem } from "@ole/ui";
import {
  AiStateChip, Composer, Message, captureComposerSubmission, clearAcceptedComposerDraft,
  type ComposerAttachment, type ComposerDraft, type ComposerReference, type ComposerSubmitIntent,
} from "@ole/ui/ai";
import { GallerySelect } from "../../src/gallery-select";
import { SandboxControls, useNextFrame, useSessionStorageEnabled } from "../../src/gallery-sandbox";
import {
  TeachingInputPresetControls, useTeachingInputPresetDocument,
  type SubmissionMode, type TeachingInputPresetAction, type TeachingInputPresetState, type TeachingInputScene,
} from "./teaching-input-presets";

const sessions = { review: "单元复习", intro: "课堂导入" };
type Session = keyof typeof sessions;
const work = {
  review: { id: "unit-review", title: "单元复习提纲", questionId: "review-steps", revisions: {
    1: { workVersion: "V3", prompt: "你要继续解释上一道题的步骤吗？" },
    2: { workVersion: "V4", prompt: "复习提纲已更新。你想先解释截距，还是先比较斜率？" },
  } },
  intro: { id: "lesson-intro", title: "课堂练习", questionId: "intro-example", revisions: {
    1: { workVersion: "V1", prompt: "你要继续讨论课堂导入的观察问题吗？" },
    2: { workVersion: "V2", prompt: "课堂练习已更新。你想先展示图像，还是先问生活中的变化率？" },
  } },
};
type QuestionRevision = 1 | 2;
type ClarificationScope = { session: Session; workId: string; workVersion: string; questionId: string; questionRevision: QuestionRevision };
type Choice = "original" | "new";
type Target = { session: Session } & ({ kind: Choice; scope: ClarificationScope } | { kind: "component" } | { kind: "legacy" });
const references: ComposerReference[] = [
  { id: "guide", version: "V3", label: "单元复习提纲 · V3" },
  { id: "worksheet", version: "V1", label: "课堂练习 · V1" },
];
const commands = [{ id: "explain", label: "解释步骤" }, { id: "practice", label: "拟定课堂练习" }];
const composerModes = { editable: "可编辑", readOnly: "只读", disabled: "禁用", reference: "引用失效" };
type ComposerMode = keyof typeof composerModes;
type Request = { intent: ComposerSubmitIntent; action: "ai" | "default"; target: Target };
type WaitingStatus = Exclude<SubmissionMode, "normal">;
type Submission = { request: Request } & (
  { status: WaitingStatus } | { status: "accepted"; detail: string; retainedDraft: boolean } | { status: "expired"; detail: string }
);
type Workspace = {
  session: Session;
  revisions: Record<Session, QuestionRevision>;
  choices: Partial<Record<string, Choice>>;
  drafts: Partial<Record<string, ComposerDraft>>;
  permission: boolean;
  submissions: Partial<Record<string, Submission>>;
  totals: Record<"ai" | "default", number>;
};
type RecoveryScene = Exclude<TeachingInputScene, "default">;
type RecoveryDemo = { scene: RecoveryScene; workspace: Workspace };
type LegacyWorkspace = Pick<Workspace, "session" | "permission" | "totals"> & {
  drafts: Record<Session, ComposerDraft>;
  recovery?: Partial<Record<Session, Pick<Request, "intent" | "action"> & { kind: WaitingStatus }>>;
};
const legacyStoreKey = "ole-gallery-pack-e-teaching-input-v1";
const storeKey = "ole-gallery-pack-e-teaching-input-v2";
export function clearTeachingInputStorage() {
  try {
    sessionStorage.removeItem(storeKey);
    sessionStorage.removeItem(legacyStoreKey);
  } catch { /* Reset still clears the mounted workspace when tab storage is disabled. */ }
}

const emptyDraft = (sessionId: Session, draftId: string): ComposerDraft => ({
  schemaVersion: 1, address: { scopeKey: "gallery-teaching-input", sessionId, branchId: "main", draftId },
  revision: 0, parts: [], attachments: [],
});
const resetWorkspace = (): Workspace => ({
  session: "review", revisions: { review: 1, intro: 1 }, choices: {}, drafts: {},
  permission: true, submissions: {}, totals: { ai: 0, default: 0 },
});
const markChecking = (draft: ComposerDraft): ComposerDraft => ({
  ...draft, attachments: draft.attachments.map((attachment) => attachment.status === "ready" ? { ...attachment, status: "checking" } : attachment),
});
function recheckDrafts(drafts: Workspace["drafts"]): Workspace["drafts"] {
  return Object.fromEntries(Object.entries(drafts).map(([id, draft]) => [id, draft && markChecking(draft)]));
}

function storedWorkspace(): Workspace {
  try {
    const saved = sessionStorage.getItem(storeKey);
    if (saved) {
      const workspace = JSON.parse(saved) as Workspace;
      if (Object.hasOwn(sessions, workspace.session)) return { ...workspace, drafts: recheckDrafts(workspace.drafts) };
    }
    const legacy = sessionStorage.getItem(legacyStoreKey);
    if (legacy) {
      const { session, drafts, permission, recovery, totals } = JSON.parse(legacy) as LegacyWorkspace;
      if (Object.hasOwn(sessions, session) && drafts.review.schemaVersion === 1 && drafts.intro.schemaVersion === 1) {
        const workspace = resetWorkspace();
        workspace.session = session;
        workspace.permission = permission ?? true;
        workspace.totals = totals ?? workspace.totals;
        for (const owner of Object.keys(sessions) as Session[]) {
          // The old selection was never stored. Keep the draft available under 新话题 without attributing it to a question.
          const id = `teaching-${owner}`;
          workspace.drafts[id] = markChecking(drafts[owner]);
          const waiting = recovery?.[owner];
          if (waiting) workspace.submissions[id] = { status: waiting.kind, request: {
            intent: waiting.intent, action: waiting.action, target: { kind: "legacy", session: owner },
          } };
        }
        return workspace;
      }
    }
  } catch { /* Browsers can disable storage. The fixture remains operable with the open draft. */ }
  return resetWorkspace();
}

function actionFor({ parts, attachments }: ComposerDraft): "ai" | "default" {
  return attachments.length || parts.some(({ type }) => type === "reference") ? "default" : "ai";
}

function scopeFor(session: Session, questionRevision: QuestionRevision): ClarificationScope {
  const { id, questionId, revisions } = work[session];
  return { session, workId: id, workVersion: revisions[questionRevision].workVersion, questionId, questionRevision };
}

function scopeKey({ session, workId, workVersion, questionId, questionRevision }: ClarificationScope) {
  return `${session}/${workId}/${workVersion}/${questionId}/${questionRevision}`;
}

function draftIdFor(target: Target) {
  if (target.kind === "original") return `teaching-${scopeKey(target.scope)}`;
  return target.kind === "component" ? "teaching-component" : `teaching-${target.session}`;
}

function createRecoveryDemo(scene: RecoveryScene): RecoveryDemo {
  const workspace = resetWorkspace();
  const { session } = workspace;
  const scope = scopeFor(session, workspace.revisions[session]);
  const target: Target = { kind: "original", scope, session };
  const draftId = draftIdFor(target);
  const draft: ComposerDraft = {
    ...emptyDraft(session, draftId), revision: 1,
    parts: [{ type: "text", text: "请先解释上一道题的解题步骤。" }],
  };
  workspace.drafts[draftId] = draft;
  workspace.submissions[draftId] = {
    status: scene,
    request: { target, action: "ai", intent: captureComposerSubmission(draft, `gallery-${scene}`) },
  };
  return { scene, workspace };
}

function scopeLabel(scope: ClarificationScope) {
  return `${work[scope.session].title} · ${scope.workVersion} · 澄清第 ${scope.questionRevision} 版`;
}

function targetLabel(target: Target): string {
  const session = sessions[target.session];
  if (target.kind === "legacy") return `${session} · 旧版提交的回复目标未记录`;
  if (target.kind === "component") return "组件样例";
  return `${target.kind === "original" ? "回复原问题" : "另起话题"} · ${session} · ${scopeLabel(target.scope)}`;
}

const waitingDetails: Record<WaitingStatus, { message: string; action: string; accepted: string }> = {
  pending: { message: "等待原提交的回执。", action: "确认收到回执", accepted: "已收到原提交回执。" },
  unreceived: { message: "原提交未送达，已保留原稿。", action: "按原稿续发", accepted: "已按原稿续发并收到回执。" },
  bound: { message: "附件已绑定，原消息登记未完成。", action: "仅补登记", accepted: "原附件已绑定，仅补登记完成。" },
};

function isWaiting(submission: Submission | undefined): submission is { request: Request; status: WaitingStatus } {
  return Boolean(submission && submission.status !== "accepted" && submission.status !== "expired");
}

function expiredTarget(workspace: Workspace, { target }: Request) {
  return target.kind === "original" && scopeKey(target.scope) !== scopeKey(scopeFor(target.session, workspace.revisions[target.session]));
}

function receive(workspace: Workspace, request: Request, waiting?: WaitingStatus): Workspace {
  const { identity } = request.intent;
  const id = identity.address.draftId;
  if (expiredTarget(workspace, request)) return { ...workspace, submissions: {
    ...workspace.submissions, [id]: { request, status: "expired", detail: "原问题已更新，这份旧请求已结束。" },
  } };
  const draft = workspace.drafts[id] ?? emptyDraft(request.target.session, id);
  const acceptedDraft = clearAcceptedComposerDraft(draft, identity, { identity, status: "accepted" });
  const detail = waiting ? waitingDetails[waiting].accepted
    : request.action === "ai" ? "模型请求已接收。" : "附件或固定版引用已登记。";
  return {
    ...workspace,
    submissions: { ...workspace.submissions, [id]: { request, status: "accepted", detail, retainedDraft: draft === acceptedDraft } },
    totals: { ...workspace.totals, [request.action]: workspace.totals[request.action] + 1 },
    drafts: { ...workspace.drafts, [id]: acceptedDraft },
  };
}

export function TeachingInputExample({ portalReady, standalone = false, externalPresets = false }: {
  portalReady: boolean; standalone?: boolean; externalPresets?: boolean;
}) {
  const sameTabStorage = useSessionStorageEnabled();
  const persist = sameTabStorage && !standalone;
  const [manualWorkspace, setManualWorkspace] = useState(persist ? storedWorkspace : resetWorkspace);
  const [demo, setDemo] = useState<RecoveryDemo>();
  const scene = demo?.scene ?? "default";
  const workspace = demo?.workspace ?? manualWorkspace;
  const nextFrame = useNextFrame();
  const [submission, setSubmission] = useState<SubmissionMode>("normal");
  const [mode, setMode] = useState<ComposerMode>("editable");
  const [storageUnavailable, setStorageUnavailable] = useState(false);
  const [attachmentNotice, setAttachmentNotice] = useState<{ context: string; message: string }>();
  const [command, setCommand] = useState<{ context: string; label: string }>();
  const prompt = useRef<HTMLParagraphElement>(null);
  const { session, revisions, choices, drafts, permission, submissions, totals } = workspace;
  const scope = scopeFor(session, revisions[session]);
  const clarificationKey = scopeKey(scope);
  const choice = choices[clarificationKey] ?? "original";
  const target: Target = standalone ? { kind: "component", session } : { kind: choice, scope, session };
  const draftId = draftIdFor(target);
  const displayContext = `${scene}/${draftId}`;
  const draft = drafts[draftId] ?? emptyDraft(session, draftId);
  const otherDraft = drafts[draftIdFor({ kind: choice === "original" ? "new" : "original", scope, session })];
  const waiting = isWaiting(submissions[draftId]);
  const answered = target.kind === "original" && submissions[draftId]?.status === "accepted";
  const sessionSubmissions = Object.values(submissions).filter((item) => item?.request.target.session === session);
  const checking = draft.attachments.some(({ status }) => status === "checking");
  const uploading = draft.attachments.some(({ status }) => status === "uploading");
  const failed = draft.attachments.some(({ status }) => status === "failed");
  const action = actionFor(draft);
  const editable = mode === "editable" || mode === "reference";
  const canUpload = editable && !answered && permission && !waiting;
  const resourceBlocked = action === "default" && !permission;
  const canRevise = !standalone && scope.questionRevision === 1;
  const canRefresh = !standalone && !waiting && !answered;
  const presets = useMemo<TeachingInputPresetState>(() => ({ scene, submission, canRevise, canUpload, uploading, canRefresh, permission }),
    [scene, submission, canRevise, canUpload, uploading, canRefresh, permission]);
  useTeachingInputPresetDocument(externalPresets, presets, applyPreset);

  useEffect(() => {
    if (!persist) return;
    try { sessionStorage.setItem(storeKey, JSON.stringify(manualWorkspace)); }
    catch { setStorageUnavailable(true); }
  }, [persist, manualWorkspace]);

  function setWorkspace(update: (current: Workspace) => Workspace) {
    if (demo) setDemo((current) => current?.scene === demo.scene ? { ...current, workspace: update(current.workspace) } : current);
    else setManualWorkspace(update);
  }

  function updateDraft(update: (current: ComposerDraft) => ComposerDraft, contentChanged = true) {
    setWorkspace((current) => {
      const previous = current.drafts[draftId] ?? emptyDraft(session, draftId);
      return { ...current, drafts: {
        ...current.drafts, [draftId]: { ...update(previous), revision: previous.revision + (contentChanged ? 1 : 0) },
      } };
    });
  }

  function selectChoice(next: string | undefined) {
    if (next !== "original" && next !== "new") return;
    setWorkspace((current) => ({ ...current, choices: { ...current.choices, [clarificationKey]: next } }));
  }

  function submit(intent: ComposerSubmitIntent) {
    if (intent.identity.address.draftId !== draftId || intent.identity.address.sessionId !== session) return;
    const request = { intent, action, target };
    setWorkspace((current) => {
      const previous = current.submissions[draftId];
      if (current.drafts[draftId]?.revision !== intent.identity.revision || isWaiting(previous)
        || (target.kind === "original" && previous?.status === "accepted")
        || (action === "default" && !current.permission) || expiredTarget(current, request)) return current;
      if (submission === "normal" || (submission === "bound" && !intent.attachmentIds.length)) return receive(current, request);
      return { ...current, submissions: { ...current.submissions, [draftId]: { request, status: submission } } };
    });
  }

  function recoveryBlocked(current: Workspace, item: { request: Request; status: WaitingStatus }) {
    if (expiredTarget(current, item.request)) return false;
    const { intent, action: requestAction } = item.request;
    const attachments = current.drafts[intent.identity.address.draftId]?.attachments;
    return !editable || (requestAction === "default" && !current.permission) ||
      (item.status === "unreceived" && intent.attachmentIds.some((id) => !attachments?.some((file) => file.id === id && file.status === "ready")));
  }

  function recover(item: { request: Request; status: WaitingStatus }) {
    const { identity } = item.request.intent;
    setWorkspace((current) => {
      const waitingItem = current.submissions[identity.address.draftId];
      if (!isWaiting(waitingItem) || waitingItem.request.intent.identity.submissionId !== identity.submissionId ||
        recoveryBlocked(current, waitingItem)) return current;
      return receive(current, waitingItem.request, waitingItem.status);
    });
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

  function applyPreset(preset: TeachingInputPresetAction) {
    if (typeof preset !== "string") {
      if ("scene" in preset) {
        if (preset.scene === scene) return;
        setDemo(preset.scene === "default" ? undefined : createRecoveryDemo(preset.scene));
      } else setSubmission(preset.submission);
      return;
    }
    switch (preset) {
      case "revise":
        if (!canRevise) return;
        setWorkspace((current) => ({ ...current, revisions: { ...current.revisions, [session]: 2 } }));
        nextFrame(() => prompt.current?.focus({ preventScroll: true }));
        break;
      case "import":
        if (canUpload) addAttachments(Array.from({ length: 8 }, (_, index) =>
          `课堂复习活动小组任务与学习成果记录第${index + 1}份完整文件名.txt`), "uploading");
        break;
      case "uploaded":
      case "uploadFailed":
        if (canUpload && uploading) changeAttachmentStatus("uploading", preset === "uploaded" ? "ready" : "failed");
        break;
      case "refresh":
        if (!canRefresh) return;
        if (draft.attachments.some(({ status }) => status === "ready")) changeAttachmentStatus("ready", "checking");
        setAttachmentNotice({ context: displayContext, message: "已模拟重新读取草稿。已就绪附件须重新核对。" });
        break;
      case "permission":
        setWorkspace((current) => ({
          ...current, permission: !current.permission,
          drafts: current.permission ? recheckDrafts(current.drafts) : current.drafts,
        }));
        break;
    }
  }

  return <div className="agent-fixture-stack" data-teaching-input-scene={externalPresets ? scene : undefined}>
    {!standalone && <div className="agent-controls">
      <GallerySelect label="会话" options={sessions} value={session} onValueChange={(next) =>
        setWorkspace((current) => ({ ...current, session: next }))} />
    </div>}
    {!externalPresets && <SandboxControls>
      {standalone && <GallerySelect label="Composer 变体" options={composerModes} value={mode} onValueChange={(next) => {
        setMode(next);
        if (next === "reference" && !draft.parts.some(({ type }) => type === "reference")) {
          updateDraft((current) => ({ ...current, parts: [...current.parts, { type: "reference", id: "guide", version: "V3" }] }));
        }
      }} />}
      <TeachingInputPresetControls state={presets} standalone={standalone} onAction={applyPreset} />
    </SandboxControls>}
    {!standalone && <section className="agent-fixture-section grid gap-3" aria-label="澄清对话">
      <Message author="Agent" footer={<ToggleGroup aria-label="澄清回复目标" size="sm" multiple={false} value={[choice]}
        onValueChange={([next]) => selectChoice(next)}>
        <ToggleGroupItem value="original">继续原问题</ToggleGroupItem>
        <ToggleGroupItem value="new">另起话题</ToggleGroupItem>
      </ToggleGroup>}>
        <p className="text-ui-meta text-muted-foreground">{scopeLabel(scope)}</p>
        <p ref={prompt} tabIndex={-1} className="focus-visible:outline-2 focus-visible:outline-ring">{work[session].revisions[scope.questionRevision].prompt}</p>
      </Message>
    </section>}
    <section className="grid gap-2 min-w-0" aria-label="教学草稿">
      {!standalone && <p role="status" className="text-sm">{answered ? "原问题已收到回复，可另起话题。"
        : choice === "original" ? "当前消息将回复上面的原问题。" : "当前消息将发起新话题。"}</p>}
      {!standalone && otherDraft && (otherDraft.parts.length > 0 || otherDraft.attachments.length > 0) &&
        <p className="text-ui-meta text-muted-foreground">{choice === "original" ? "另起话题中有草稿。" : "原问题中有草稿。"}</p>}
      <div className="agent-controls">
        <AiStateChip tone={action === "ai" ? "ai" : "neutral"}>{action === "ai" ? "纯文字调用模型" : "附件或引用进行资源登记"}</AiStateChip>
        <p className="text-sm text-muted-foreground" role="status">模型请求 {totals.ai} 次 · 资源登记 {totals.default} 次</p>
      </div>
      <Composer key={scene} draft={draft} portalReady={portalReady} references={references} commands={commands}
        readOnly={mode === "readOnly" || answered} disabled={mode === "disabled"} submitDisabled={waiting || resourceBlocked}
        submitVariant={action} labels={{ send: action === "ai" ? "发送" : "登记资源" }}
        onCommand={({ label }) => setCommand({ context: displayContext, label })}
        resolveReference={({ id, version }) => permission && mode !== "reference" ? references.find((item) => item.id === id && item.version === version) ?? null : null}
        canCopyReference={() => false}
        onPartsChange={(parts) => updateDraft((current) => ({ ...current, parts }))}
        onSubmit={submit}
        accept="image/*,application/pdf,.pdf,.txt,.docx"
        onAddFiles={canUpload ? (files) => addAttachments(files.map(({ name }) => name), "uploading") : undefined}
        onRemoveAttachment={editable && !answered && !waiting ? (id) => updateDraft((current) => ({ ...current, attachments: current.attachments.filter((file) => file.id !== id) })) : undefined} />
      <div className="agent-controls">
        {failed && <Button size="sm" variant="outline" disabled={!canUpload} onClick={() => changeAttachmentStatus("failed", "uploading")}>重试上传</Button>}
        {checking && <Button size="sm" variant="outline" onClick={() => {
          if (permission) changeAttachmentStatus("checking", "ready");
          setAttachmentNotice({ context: displayContext, message: permission ? "附件核对完成。" : "当前无权核对附件。恢复授权或移除附件后再发送。" });
        }}>重新核对附件</Button>}
      </div>
      {checking && <p className="text-sm text-muted-foreground">待核对的附件保留在草稿中。</p>}
      {command?.context === displayContext && <p role="status" className="text-sm text-muted-foreground">已选命令 {command.label}。</p>}
      {attachmentNotice?.context === displayContext && <p role="status" className="text-sm text-muted-foreground">{attachmentNotice.message}</p>}
      {storageUnavailable && <p role="status" className="text-sm text-muted-foreground">本浏览器未开放标签页存储。仍可操作当前草稿。</p>}
    </section>
    {sessionSubmissions.length > 0 && <section className="agent-fixture-section grid gap-2" aria-labelledby="teaching-input-receipts">
      <h2 id="teaching-input-receipts" className="teaching-input-receipt-title">本地提交与回执</h2>
      <ul className="grid gap-3">
        {sessionSubmissions.map((item) => {
          if (!item) return null;
          const oldQuestion = expiredTarget(workspace, item.request);
          return <li className="grid gap-1" key={item.request.intent.identity.submissionId}>
            <p className="text-ui-meta text-muted-foreground">{targetLabel(item.request.target)}</p>
            <p role="status" className="text-sm">{isWaiting(item) ? oldQuestion ? "原问题已更新，可核对旧请求。"
              : waitingDetails[item.status].message : item.detail}</p>
            {item.status === "accepted" && item.retainedDraft && <p className="text-ui-meta text-muted-foreground">提交后的草稿改动已保留。</p>}
            {isWaiting(item) && <Button size="sm" variant="outline" className="w-fit" disabled={recoveryBlocked(workspace, item)} onClick={() => recover(item)}>
              {oldQuestion ? "核对旧请求" : waitingDetails[item.status].action}
            </Button>}
          </li>;
        })}
      </ul>
    </section>}
  </div>;
}
