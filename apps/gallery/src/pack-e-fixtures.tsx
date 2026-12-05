import { useEffect, useLayoutEffect, useRef, useState, type ClipboardEvent as ReactClipboardEvent, type ReactNode } from "react";
import { Button, DrawerChannelProvider, Input, LeaveGuardProvider, PortalScope, type OleContext, type OleDensity } from "@ole/ui";
import {
  Composer, Message, MessageScroller, clearAcceptedComposerDraft,
  type ComposerDraft, type ComposerReference, type ComposerSubmitIntent,
} from "@ole/ui/ai";
import { ApprovalGateExperience, ConfidenceBadgeExperience } from "./agent-approval-demos";
import { EvidencePopoverExperience } from "./agent-evidence-demo";
import { AgentStageLayoutExperience, SourcesBarExperience, StageArtifactShellExperience } from "./agent-stage-demos";
import { ExecutionTraceExperience, PromptComposerExperience, ToolCallExperience } from "./agent-execution-demos";
import { AgentMessageExperience, AgentThreadExperience, PromptSuggestionsExperience } from "./agent-experience-demos";
import { GallerySelect } from "./gallery-select";
import { GallerySandbox, SandboxControls } from "./gallery-sandbox";
import { hasEmbeddedSpecimenToolbar } from "./gallery-embedded";
import { EmbeddedPresets } from "./gallery-presets";
import { ExampleDetails } from "./gallery-index";
import { legacyPackEExamples } from "./gallery-pack-e-catalog";
import { galleryHref, goldenSpecimenId } from "./gallery-routes";
import { agentExperienceVariantFor, type GalleryExample } from "./gallery-catalog";
import { ToolsApproval } from "./pack-e-approval";
import { OriginalAttachmentExample } from "./pack-e-attachments";
import { CodeBlockExample, StreamedAnswer } from "./pack-e-answer";
import { InlineCitationExample, MessageExample, MessageScrollerExample, SplitReviewPaneExample, StateChipExample, ToolExample, TraceExample } from "./pack-e-component-demos";
import { ConversationDirectoryExample, ExternalLinkExample } from "./pack-e-conversation";
import { PaperVersionsExample, QuestionBasketExample } from "./pack-e-paper";
import { TeachingInputExample, clearTeachingInputStorage } from "./pack-e-teaching-input";
import { DocumentBasket, clearWorkSurfacePreference } from "./pack-e-work-surface";
import { FixtureDrawerViewport } from "./fixture-viewport";
import { specimenProfiles } from "./specimen-profiles";
import "./embedded-fixtures.css";

type PackEPage = { example: GalleryExample; fixture: boolean };

export function PackESceneLinks() {
  return <nav className="flex flex-wrap gap-2" aria-label="Agent 场景">
    {legacyPackEExamples.map(({ id, label }) => <Button key={id} variant="ghost" size="sm"
      render={<a href={galleryHref(`?fixture=${id}`)} />}>{label}</Button>)}
  </nav>;
}

type Session = "a" | "b";
type Entry = { id: string; content: string; author?: "user" | "agent" };
type Pending = { intent: ComposerSubmitIntent; finish: () => void; fail: (error: Error) => void };
type CopyEventAudit = {
  defaultPrevented: boolean;
  types: string[];
  rangeTextLength: number;
  start: string;
  end: string;
  crossesEditor: boolean;
};
type ClipboardAudit = { sentinel: string; types: string[]; plain: string; custom: string; copyEvent?: CopyEventAudit };

const describeBoundary = (node: Node, offset: number) => `${node.nodeName}@${offset}`;

const sessions: Record<Session, string> = { a: "单元复习", b: "课堂导入" };
const references: readonly ComposerReference[] = [
  { id: "review-guide", version: "v3", label: "单元复习提纲 · v3" },
  { id: "worksheet", version: "v1", label: "课堂练习 · v1" },
  { id: "teacher-only", version: "v2", label: "教师诊断备注 · v2" },
];
const initialDraft = (sessionId: Session): ComposerDraft => ({
  schemaVersion: 1, address: { scopeKey: "gallery", sessionId, branchId: "main", draftId: `draft-${sessionId}` },
  revision: 0, parts: [], attachments: [],
});
const history = (session: Session, count: number): Entry[] => Array.from({ length: count }, (_, index) => ({
  id: `${session}-${index + 1}`,
  author: index % 3 === 0 ? "user" : "agent",
  content: index % 3 === 0
    ? `记录 ${index + 1} · 为课堂复盘梳理这一步的依据。`
    : `记录 ${index + 1} · 先写出已知条件，再请学生解释为什么这样分类。`,
}));

function InputRecovery({ portalReady }: { portalReady: boolean }) {
  const [session, setSession] = useState<Session>("a");
  const [drafts, setDrafts] = useState({ a: initialDraft("a"), b: initialDraft("b") });
  const [rows, setRows] = useState<Record<Session, Entry[]>>({
    a: [...history("a", 150), { id: "typing", content: "正在整理课堂记录…" }],
    b: history("b", 10),
  });
  const [pending, setPending] = useState<Pending[]>([]);
  const pendingRequests = useRef(new Set<Pending>());
  const [count, setCount] = useState(0);
  const [viewAccess, setViewAccess] = useState(true);
  const viewAccessRef = useRef(true);
  const [exportAccess, setExportAccess] = useState(true);
  const [readOnly, setReadOnly] = useState(false);
  const [command, setCommand] = useState("");
  const [clipboardAudit, setClipboardAudit] = useState<ClipboardAudit>();
  const [clipboardMessage, setClipboardMessage] = useState("");
  const [copyEventAudit, setCopyEventAudit] = useState<CopyEventAudit>();
  const [compositionMessage, setCompositionMessage] = useState("");
  const [compositionSnapshot, setCompositionSnapshot] = useState({ text: "", partCount: 0 });
  const [resolverMessage, setResolverMessage] = useState("");
  const composerInput = useRef<HTMLDivElement>(null);
  const clipboardHeading = useRef<HTMLHeadingElement>(null);
  const clipboardSentinel = useRef("");
  const clipboardRequest = useRef(0);
  const copyEventAuditRef = useRef<CopyEventAudit | undefined>(undefined);
  const prependCount = useRef(0);
  const draft = drafts[session];

  useLayoutEffect(() => () => {
    clipboardRequest.current++;
    pendingRequests.current.forEach(({ fail }) => fail(new DOMException("请求已取消", "AbortError")));
    pendingRequests.current.clear();
  }, []);

  useEffect(() => {
    const onCopy = (event: ClipboardEvent) => {
      const selection = document.getSelection();
      const range = selection?.rangeCount ? selection.getRangeAt(0) : null;
      const input = composerInput.current;
      const containsStart = Boolean(range && input?.contains(range.startContainer));
      const containsEnd = Boolean(range && input?.contains(range.endContainer));
      if (!input || (!containsStart && !containsEnd && !(event.target instanceof Node && input.contains(event.target)))) return;
      const receipt: CopyEventAudit = {
        defaultPrevented: event.defaultPrevented,
        types: Array.from(event.clipboardData?.types ?? []),
        rangeTextLength: selection?.toString().length ?? 0,
        start: range ? describeBoundary(range.startContainer, range.startOffset) : "none",
        end: range ? describeBoundary(range.endContainer, range.endOffset) : "none",
        crossesEditor: containsStart !== containsEnd,
      };
      copyEventAuditRef.current = receipt;
      setCopyEventAudit(receipt);
    };
    window.addEventListener("copy", onCopy);
    return () => window.removeEventListener("copy", onCopy);
  }, []);

  useLayoutEffect(() => {
    if (!compositionMessage) return;
    setCompositionSnapshot({ text: composerInput.current?.textContent ?? "", partCount: draft.parts.length });
  }, [compositionMessage, draft.address.draftId, draft.revision, readOnly]);

  function revise(update: (current: ComposerDraft) => ComposerDraft) {
    setDrafts((all) => ({ ...all, [session]: { ...update(all[session]), revision: all[session].revision + 1 } }));
  }

  function submit(intent: ComposerSubmitIntent) {
    setCount((current) => current + 1);
    return new Promise<void>((finish, fail) => {
      const request = { intent, finish, fail };
      pendingRequests.current.add(request);
      setPending((all) => [...all, request]);
    });
  }

  function settle(accepted: boolean) {
    const item = pending[0];
    if (!item) return;
    pendingRequests.current.delete(item);
    setPending((all) => all.slice(1));
    if (!accepted) {
      item.fail(new Error("Gallery 合成失败"));
      return;
    }
    const owner = item.intent.identity.address.sessionId as Session;
    setDrafts((all) => ({ ...all, [owner]: clearAcceptedComposerDraft(all[owner], item.intent.identity, {
      identity: item.intent.identity, status: "accepted",
    }) }));
    const text = item.intent.parts.map((part) => part.type === "text" ? part.text : "［引用］").join("");
    setRows((all) => ({ ...all, [owner]: [...all[owner], {
      id: item.intent.identity.submissionId, author: "user", content: text || `${item.intent.attachmentIds.length} 个附件`,
    }] }));
    item.finish();
  }

  function settleLatestAsFailure() {
    const item = pending.at(-1);
    if (!item) return;
    pendingRequests.current.delete(item);
    setPending((all) => all.filter((candidate) => candidate !== item));
    item.fail(new Error("Gallery 合成失败"));
  }

  function prepend() {
    const marker = ++prependCount.current;
    const earlier = history(session, 7).map((row) => ({ ...row, id: `earlier-${marker}-${row.id}` }));
    setRows((all) => ({ ...all, [session]: [...earlier, ...all[session]] }));
  }

  function replaceTyping() {
    setRows((all) => ({ ...all, [session]: all[session].map((row) => row.id === "typing"
      ? { id: "reply", content: "复习建议已经整理完成。先对照固定版提纲，再核对课堂练习。" } : row) }));
  }

  function growLast() {
    setRows((all) => ({ ...all, [session]: all[session].map((row, index) => index === all[session].length - 1
      ? { ...row, content: row.content + "\n" + "补充讲解，请核对这个步骤。\n".repeat(12) } : row) }));
  }

  function fileStatus(status: "ready" | "failed") {
    revise((current) => ({ ...current, attachments: current.attachments.map((attachment) => ({ ...attachment, status })) }));
  }

  async function selectComposerRange(kind: "whole" | "partial" | "mixed" | "cross") {
    const input = composerInput.current;
    if (!input) return;
    const selection = input.ownerDocument.getSelection();
    if (!selection) {
      setClipboardMessage("先在消息框中插入一个固定版引用。 ");
      return;
    }
    copyEventAuditRef.current = undefined;
    setCopyEventAudit(undefined);
    setClipboardAudit(undefined);
    const sentinel = `ole-pack-e-no-custom:${crypto.randomUUID()}`;
    const request = ++clipboardRequest.current;
    try {
      await navigator.clipboard.writeText(sentinel);
    } catch {
      if (request === clipboardRequest.current) setClipboardMessage("Chrome 未允许写入本轮无自定义 MIME 哨兵，未开始复制测试。 ");
      return;
    }
    if (request !== clipboardRequest.current || composerInput.current !== input) return;
    clipboardSentinel.current = sentinel;
    input.focus({ preventScroll: true });
    const token = input.querySelector<HTMLElement>('[data-composer-token="mention"]');
    if (kind !== "mixed" && !token) {
      setClipboardMessage("先在消息框中插入一个固定版引用。 ");
      return;
    }
    const range = input.ownerDocument.createRange();
    if (kind === "mixed") range.selectNodeContents(input);
    else if (kind === "whole") range.selectNode(token!);
    else {
      const label = token!.querySelector<HTMLElement>('[data-slot="composer-token-label"]');
      const walker = label && input.ownerDocument.createTreeWalker(label, NodeFilter.SHOW_TEXT);
      const text = walker?.nextNode();
      if (!(text instanceof Text) || text.length === 0) return;
      if (kind === "cross") {
        if (!clipboardHeading.current) return;
        range.setStart(text, 1);
        range.setEndAfter(clipboardHeading.current);
      } else {
        range.setStart(text, 0);
        range.setEnd(text, Math.max(1, text.length - 1));
      }
    }
    selection.removeAllRanges();
    selection.addRange(range);
    const activeRange = selection.getRangeAt(0);
    const names = { whole: "完整引用", partial: "部分引用标签", mixed: "消息框混合内容", cross: "跨编辑器边界内容" };
    setClipboardMessage(`已选中${names[kind]}。Range 文本长度 ${selection.toString().length}，起点 ${describeBoundary(activeRange.startContainer, activeRange.startOffset)}，终点 ${describeBoundary(activeRange.endContainer, activeRange.endOffset)}。请按系统复制，再粘贴到检查框。`);
  }

  function startCompositionProbe() {
    const input = composerInput.current;
    if (!input) return;
    input.focus({ preventScroll: true });
    input.dispatchEvent(new CompositionEvent("compositionstart", { bubbles: true, data: "" }));
    input.replaceChildren(document.createTextNode("预编辑中的中文"));
    input.dispatchEvent(new InputEvent("input", { bubbles: true, inputType: "insertCompositionText", data: "预编辑中的中文", isComposing: true }));
    setCompositionMessage("组合进行中：编辑区有预编辑文字，宿主草稿未提交。 ");
  }

  function revokeAndClearComposition() {
    viewAccessRef.current = false;
    setViewAccess(false);
    setReadOnly(true);
    setDrafts((all) => ({ ...all, [session]: { ...all[session], revision: all[session].revision + 1, parts: [], attachments: [] } }));
    setCompositionMessage("已撤回查看权限并发出权威清空。 ");
  }

  function finishCompositionProbe() {
    const input = composerInput.current;
    if (!input) return;
    input.dispatchEvent(new CompositionEvent("compositionend", { bubbles: true, data: "预编辑中的中文" }));
    if (readOnly) input.replaceChildren(document.createTextNode("预编辑中的中文"));
    input.dispatchEvent(new InputEvent("input", { bubbles: true, inputType: "insertText", data: "预编辑中的中文" }));
    setCompositionMessage("组合已结束；检查编辑区和宿主草稿，不能回写预编辑文字。 ");
  }

  function revokeViewThenAttemptSubmit() {
    viewAccessRef.current = false;
    composerInput.current?.closest("form")?.requestSubmit();
    setResolverMessage("已在同一事件内撤权并触发提交；提交次数应保持不变。 ");
    setViewAccess(false);
  }

  function restoreComposerAccess() {
    viewAccessRef.current = true;
    setViewAccess(true);
    setReadOnly(false);
  }

  function inspectClipboard(event: ReactClipboardEvent<HTMLInputElement>) {
    event.preventDefault();
    const customType = "application/x-ole-composer-v1";
    setClipboardAudit({
      sentinel: clipboardSentinel.current,
      types: Array.from(event.clipboardData.types),
      plain: event.clipboardData.getData("text/plain"),
      custom: event.clipboardData.getData(customType),
      copyEvent: copyEventAuditRef.current,
    });
  }

  return <div className="grid w-full max-w-3xl gap-4">
    <header className="flex flex-wrap items-center justify-between gap-2">
      <GallerySelect label="会话" options={sessions} value={session} onValueChange={setSession} />
      <div className="flex flex-wrap gap-1">
        <Button size="sm" variant="outline" onClick={prepend}>加载更早消息</Button>
      </div>
      <SandboxControls>
        <Button size="sm" variant="outline" onClick={replaceTyping} disabled={!rows[session].some(({ id }) => id === "typing")}>完成回复</Button>
        <Button size="sm" variant="outline" onClick={growLast}>增长末行</Button>
      </SandboxControls>
    </header>
    <div className="agent-input-history min-w-0 overflow-hidden rounded-lg border border-border bg-card">
      <MessageScroller conversationKey={session} rows={rows[session]} renderRow={(row) => (
        <Message align={row.author === "user" ? "end" : "start"} author={row.author === "user" ? "教师" : "Agent"}>
          <span className="whitespace-pre-wrap">{row.content}</span>
        </Message>
      )} />
    </div>
    <Composer draft={draft} portalReady={portalReady} references={references}
      commands={[{ id: "explain", label: "解释步骤" }]}
      onCommand={(value) => setCommand(value.label)}
      resolveReference={({ id, version }) => viewAccessRef.current ? references.find((item) => item.id === id && item.version === version) ?? null : null}
      canCopyReference={({ id }) => exportAccess && id !== "teacher-only"}
      onPartsChange={(parts) => revise((current) => ({ ...current, parts }))}
      onSubmit={submit}
      inputRef={composerInput}
      readOnly={readOnly}
      onAddFiles={(files) => revise((current) => ({
        ...current,
        attachments: [...current.attachments, ...files.map(({ name }) => ({ id: crypto.randomUUID(), name, status: "uploading" as const }))],
      }))}
      onRemoveAttachment={(id) => revise((current) => ({ ...current, attachments: current.attachments.filter((file) => file.id !== id) }))} />
    <SandboxControls>
      <Button size="sm" variant="outline" disabled={!pending.length} onClick={() => settle(true)}>确认最早提交</Button>
      <Button size="sm" variant="outline" disabled={!pending.length} onClick={() => settle(false)}>模拟最早提交失败</Button>
      <Button size="sm" variant="outline" disabled={!pending.length} onClick={settleLatestAsFailure}>模拟最近提交失败</Button>
      <Button size="sm" variant="outline" onClick={() => setDrafts((all) => ({
        ...all, [session]: { ...draft, address: { ...draft.address, draftId: crypto.randomUUID() } },
      }))}>恢复为同文新稿</Button>
      <Button size="sm" variant="outline" onClick={() => {
        const next = !viewAccess;
        viewAccessRef.current = next;
        setViewAccess(next);
      }}>{viewAccess ? "收回查看权限" : "恢复查看权限"}</Button>
      <Button size="sm" variant="outline" onClick={() => setExportAccess(!exportAccess)}>
        {exportAccess ? "撤回引用导出权限" : "恢复引用导出权限"}
      </Button>
      {draft.attachments.length > 0 && <>
        <Button size="sm" variant="outline" onClick={() => fileStatus("ready")}>完成上传</Button>
        <Button size="sm" variant="outline" onClick={() => fileStatus("failed")}>模拟上传失败</Button>
      </>}
    </SandboxControls>
    <p className="text-sm text-muted-foreground" role="status" data-submission-count={count}>
      已发送 {count} 次意图，等待 {pending.length} 份回执{command && ` · 已选命令 ${command}`}
    </p>
    <section className="agent-fixture-section grid min-w-0 gap-2" aria-label="复制与输入法复核">
      <h2 ref={clipboardHeading} className="text-sm font-semibold">复制与输入法复核</h2>
      <div className="flex flex-wrap gap-2">
        <Button size="sm" variant="outline" onClick={() => void selectComposerRange("whole")}>选择完整引用</Button>
        <Button size="sm" variant="outline" onClick={() => void selectComposerRange("partial")}>选择部分引用标签</Button>
        <Button size="sm" variant="outline" onClick={() => void selectComposerRange("mixed")}>选择消息框混合内容</Button>
        <Button size="sm" variant="outline" onClick={() => void selectComposerRange("cross")}>选择跨编辑器边界内容</Button>
      </div>
      {clipboardMessage && <p role="status" className="text-sm text-muted-foreground">{clipboardMessage}</p>}
      <label className="grid gap-1 text-sm">剪贴板检查框
        <Input onPaste={inspectClipboard} placeholder="在此粘贴，查看 text/plain 与受控引用类型" />
      </label>
      <pre aria-label="剪贴板粘贴回执" className="max-h-40 overflow-auto whitespace-pre-wrap wrap-anywhere rounded bg-muted p-2 text-xs">{clipboardAudit
        ? JSON.stringify(clipboardAudit, null, 2)
        : "等待复制后粘贴。教师诊断备注始终可见，但不允许导出引用标识。"}</pre>
      {copyEventAudit && <p role="status" className="text-xs text-muted-foreground">Copy 事件：{JSON.stringify(copyEventAudit)}</p>}
      <SandboxControls>
        <Button size="sm" variant="outline" onClick={revokeViewThenAttemptSubmit} disabled={!draft.parts.some((part) => part.type === "reference")}>
          同帧撤权后尝试提交
        </Button>
        <Button size="sm" variant="outline" onClick={() => {
          const input = composerInput.current;
          if (!input) return;
          input.focus({ preventScroll: true });
          input.dispatchEvent(new CompositionEvent("compositionstart", { bubbles: true, data: "" }));
          input.replaceChildren(document.createTextNode("合成的中文输入"));
          input.dispatchEvent(new InputEvent("input", { bubbles: true, inputType: "insertCompositionText", data: "合成的中文输入", isComposing: true }));
          input.dispatchEvent(new CompositionEvent("compositionend", { bubbles: true, data: "合成的中文输入" }));
          setCompositionMessage("普通组合已提交到宿主草稿；编辑区仍可正常输入。 ");
        }} disabled={readOnly}>模拟正常中文组合</Button>
        <Button size="sm" variant="outline" onClick={startCompositionProbe} disabled={readOnly}>开始权威清空复测</Button>
        <Button size="sm" variant="outline" onClick={revokeAndClearComposition}>撤权并权威清空</Button>
        <Button size="sm" variant="outline" onClick={finishCompositionProbe}>结束组合事件</Button>
        <Button size="sm" variant="outline" onClick={restoreComposerAccess}>恢复查看和编辑</Button>
      </SandboxControls>
      {compositionMessage && <p role="status" className="text-sm text-muted-foreground">{compositionMessage} 编辑区文字：{compositionSnapshot.text}；当前宿主 parts：{compositionSnapshot.partCount}。</p>}
      {resolverMessage && <p role="status" className="text-sm text-muted-foreground">{resolverMessage}</p>}
    </section>
  </div>;
}

const examples: Record<string, (portalReady: boolean, externalPresets: boolean) => ReactNode> = {
  "ai-input-recovery": (portalReady) => <InputRecovery portalReady={portalReady} />,
  "ai-tool-approval": () => <ToolsApproval />,
  "ai-document-basket": (portalReady) => <DocumentBasket portalReady={portalReady} />,
  "ai-conversation-directory": () => <ConversationDirectoryExample />,
  "ai-teaching-input": (portalReady, externalPresets) => <TeachingInputExample portalReady={portalReady} externalPresets={externalPresets} />,
  "ai-streamed-answer": () => <StreamedAnswer />,
  "ai-external-link": (portalReady) => <ExternalLinkExample portalReady={portalReady} />,
  "ai-generation-approval": () => <ToolsApproval generation />,
  "ai-original-attachment": () => <OriginalAttachmentExample />,
  "ai-question-basket": () => <QuestionBasketExample />,
  "ai-paper-versions": () => <PaperVersionsExample />,
  "ai-work-surface": (portalReady) => <DocumentBasket portalReady={portalReady} showcase />,
  "ai-attachment": () => <OriginalAttachmentExample />,
  "ai-composer": (portalReady) => <TeachingInputExample portalReady={portalReady} standalone />,
  "ai-message-scroller": () => <MessageScrollerExample />,
  "ai-message": () => <MessageExample />,
  "ai-trace": () => <TraceExample />,
  "ai-tool": () => <ToolExample />,
  "ai-confirmation": () => <ToolsApproval standalone />,
  "ai-state-chip": () => <StateChipExample />,
  "ai-inline-citation": (portalReady) => <InlineCitationExample portalReady={portalReady} />,
  "ai-code-block": () => <CodeBlockExample />,
  "ai-prompt-suggestions": (portalReady) => <PromptSuggestionsExperience portalReady={portalReady} />,
  "ai-confidence-badge": (portalReady) => <ConfidenceBadgeExperience portalReady={portalReady} />,
  "ai-sources-bar": (portalReady) => <SourcesBarExperience portalReady={portalReady} />,
  "ai-stage-artifact-shell": () => <StageArtifactShellExperience />,
  "split-review-pane": () => <SplitReviewPaneExample />,
};

const agentExperiences: Partial<typeof examples> = {
  "ai-message-scroller": (portalReady) => <AgentThreadExperience portalReady={portalReady} />,
  "ai-message": (portalReady) => <AgentMessageExperience portalReady={portalReady} />,
  "ai-composer": (portalReady) => <PromptComposerExperience portalReady={portalReady} />,
  "ai-trace": (portalReady) => <ExecutionTraceExperience portalReady={portalReady} />,
  "ai-tool": (portalReady) => <ToolCallExperience portalReady={portalReady} />,
  "ai-confirmation": () => <ApprovalGateExperience />,
  "ai-inline-citation": (portalReady) => <EvidencePopoverExperience portalReady={portalReady} />,
  "split-review-pane": (portalReady) => <AgentStageLayoutExperience portalReady={portalReady} />,
};

export function PackEFixtures({ page, theme, density, themeSelector, embedded = false, agentExperience = false }: {
  page: PackEPage; theme: OleContext; density: OleDensity; themeSelector: ReactNode;
  embedded?: boolean; agentExperience?: boolean;
}) {
  const [portalHost, setPortalHost] = useState<HTMLDivElement | null>(null);
  const [generation, setGeneration] = useState(0);
  const controlsHost = useRef<HTMLDivElement>(null);
  const stage = useRef<HTMLDivElement>(null);
  const { fixture } = page;
  const variant = agentExperience ? agentExperienceVariantFor(page.example.id) : undefined;
  const example = variant ?? page.example;
  const renderExample = (variant ? agentExperiences[example.id] : undefined) ?? examples[example.id];
  const specimenToolbar = embedded && hasEmbeddedSpecimenToolbar();
  const externalPresets = specimenToolbar && example.id === goldenSpecimenId;
  useLayoutEffect(() => {
    if (generation) stage.current?.focus({ preventScroll: true });
  }, [generation]);

  function resetExample() {
    if (!embedded && example.id === goldenSpecimenId) clearTeachingInputStorage();
    if (!embedded && (example.id === "ai-document-basket" || example.id === "ai-work-surface")) clearWorkSurfacePreference();
    setGeneration((value) => value + 1);
  }

  if (!renderExample) throw new Error(`Missing interactive Gallery example ${example.id}`);
  const resetControl = <Button size="sm" variant="ghost" data-role="sandbox-control" onClick={resetExample}>重置演示</Button>;
  const controls = <div ref={controlsHost} />;

  return <div className="gallery agent-fixture-page" data-embedded-fixture={embedded ? "" : undefined}
    data-visual-scope={embedded ? undefined : "stage"}
    data-stage-mode={embedded ? undefined : specimenProfiles[example.id]?.stageMode ?? "auto"}
    data-ole-context={theme} data-ole-density={density} data-prism-theme={theme} lang="zh">
    {!embedded && <a className="skip-link" href="#gallery-main">跳转到操作样例</a>}
    <PortalScope container={portalHost} oleContext={theme} oleDensity={density}>
    <div className="gallery-layout">
      {!embedded && <header className="agent-fixture-header">
        <Button size="sm" variant="ghost" render={<a href={galleryHref()} />}>OLE UI 画廊</Button>
        <nav className="agent-controls" aria-label="样例目录">
          <Button size="sm" variant="ghost" render={<a href={galleryHref("?view=agent")} />}>Agent 操作样例</Button>
          <Button size="sm" variant="ghost" render={<a href={galleryHref("?view=review&query=Agent+组件")} />}>Agent 组件</Button>
        </nav>
        {themeSelector}
      </header>}
      <main id="gallery-main" data-gallery-example={example.id} tabIndex={-1} className="agent-fixture-main">
        {!embedded && <header className="grid gap-1.5">
          <h1 className="text-xl font-semibold">{example.label}</h1>
          <p className="text-sm text-muted-foreground">{example.fidelity}</p>
        </header>}
        <div ref={stage} data-slot="stage" data-visual-scope="component"
          data-stage-mode={specimenProfiles[example.id]?.stageMode ?? "auto"} tabIndex={-1} className="min-w-0">
          <GallerySandbox key={generation} storage={embedded ? "memory" : "session"} controlsHost={controlsHost}>
            <LeaveGuardProvider>
              <DrawerChannelProvider>
                {embedded && <FixtureDrawerViewport />}
                {renderExample(portalHost !== null, externalPresets)}
              </DrawerChannelProvider>
            </LeaveGuardProvider>
          </GallerySandbox>
        </div>
        {embedded ? (externalPresets ? null :
          <EmbeddedPresets external={specimenToolbar} reset={resetControl}>{controls}</EmbeddedPresets>) : <>
          <section className="showcase-sandbox" data-slot="sandbox-controls" aria-label="演示设置">{resetControl}{controls}</section>
          <details className="agent-fixture-details">
            <summary>公开 API、来源与相关样例</summary>
            <ExampleDetails example={example} fixture={fixture} />
          </details>
        </>}
      </main>
    </div>
    </PortalScope>
    <div ref={setPortalHost} data-gallery-portal="" />
  </div>;
}
