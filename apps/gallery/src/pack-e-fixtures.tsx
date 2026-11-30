import { useEffect, useLayoutEffect, useRef, useState, type ClipboardEvent as ReactClipboardEvent, type ReactNode } from "react";
import {
  BasketTrigger, Button, DrawerChannelHost, DrawerChannelProvider, Field, FieldLabel, Input,
  PortalScope, SplitReviewPane, useBasketDrawer, type OleContext, type OleDensity,
} from "@ole/ui";
import {
  AiStateChip, CodeBlock, Composer, Confirmation, InlineCitation, Message, MessageScroller, Tool, Trace,
  clearAcceptedComposerDraft,
  type ComposerDraft, type ComposerReference, type ComposerSubmitIntent, type ConfirmationDecision,
} from "@ole/ui/ai";
import { GallerySelect } from "./gallery-select";

const scenes = {
  "ai-input-recovery": "输入与恢复",
  "ai-tool-approval": "工具与审批",
  "ai-document-basket": "文档与题篮",
} as const;

export type PackEScene = keyof typeof scenes;
export function readPackEScene(): PackEScene | undefined {
  const id = new URLSearchParams(window.location.search).get("fixture");
  return id && Object.hasOwn(scenes, id) ? id as PackEScene : undefined;
}

export function PackESceneLinks({ active }: { active?: PackEScene }) {
  return <nav className="flex flex-wrap gap-2" aria-label="Agent 场景">
    {Object.entries(scenes).map(([id, label]) => <Button key={id} variant="outline" size="sm"
      render={<a href={`?fixture=${id}`} aria-current={active === id ? "page" : undefined} />}>{label}</Button>)}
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
  const copyEventAuditRef = useRef<CopyEventAudit | undefined>(undefined);
  const prependCount = useRef(0);
  const draft = drafts[session];

  useEffect(() => {
    const onCopy = (event: ClipboardEvent) => {
      const selection = document.getSelection();
      const range = selection?.rangeCount ? selection.getRangeAt(0) : null;
      const input = composerInput.current;
      const containsStart = Boolean(range && input?.contains(range.startContainer));
      const containsEnd = Boolean(range && input?.contains(range.endContainer));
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
    return new Promise<void>((finish, fail) => setPending((all) => [...all, { intent, finish, fail }]));
  }

  function settle(accepted: boolean) {
    const item = pending[0];
    if (!item) return;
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
    try {
      await navigator.clipboard.writeText(sentinel);
    } catch {
      setClipboardMessage("Chrome 未允许写入本轮无自定义 MIME 哨兵，未开始复制测试。 ");
      return;
    }
    clipboardSentinel.current = sentinel;
    if (composerInput.current !== input) return;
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

  return <div className="mx-auto grid w-full max-w-3xl gap-4">
    <header className="flex flex-wrap items-center justify-between gap-2">
      <GallerySelect label="会话" options={sessions} value={session} onValueChange={setSession} />
      <div className="flex flex-wrap gap-1">
        <Button size="sm" variant="outline" onClick={prepend}>加载更早消息</Button>
        <Button size="sm" variant="outline" onClick={replaceTyping} disabled={!rows[session].some(({ id }) => id === "typing")}>完成回复</Button>
        <Button size="sm" variant="outline" onClick={growLast}>增长末行</Button>
      </div>
    </header>
    <div className="h-[min(52dvh,27rem)] min-h-48 min-w-0 overflow-hidden rounded-lg border border-border bg-card">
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
    <div className="flex flex-wrap gap-2">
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
      <p className="basis-full text-sm text-muted-foreground" role="status" data-submission-count={count}>
        已发送 {count} 次意图，等待 {pending.length} 份回执{command && ` · 已选命令 ${command}`}
      </p>
    </div>
    <section className="grid min-w-0 gap-2 rounded-lg border border-border p-3" aria-label="复制与输入法复核">
      <h2 ref={clipboardHeading} className="text-sm font-semibold">复制与输入法复核</h2>
      <div className="flex flex-wrap gap-2">
        <Button size="sm" variant="outline" onClick={() => void selectComposerRange("whole")}>选择完整引用</Button>
        <Button size="sm" variant="outline" onClick={() => void selectComposerRange("partial")}>选择部分引用标签</Button>
        <Button size="sm" variant="outline" onClick={() => void selectComposerRange("mixed")}>选择消息框混合内容</Button>
        <Button size="sm" variant="outline" onClick={() => void selectComposerRange("cross")}>选择跨编辑器边界内容</Button>
        <Button size="sm" variant="outline" onClick={revokeViewThenAttemptSubmit} disabled={!draft.parts.some((part) => part.type === "reference")}>
          同帧撤权后尝试提交
        </Button>
      </div>
      {clipboardMessage && <p role="status" className="text-sm text-muted-foreground">{clipboardMessage}</p>}
      <label className="grid gap-1 text-sm">剪贴板检查框
        <input aria-label="剪贴板检查框" className="h-9 rounded-md border border-input bg-background px-2"
          onPaste={inspectClipboard} placeholder="在此粘贴，查看 text/plain 与受控引用类型" />
      </label>
      <pre aria-label="剪贴板粘贴回执" className="max-h-40 overflow-auto rounded bg-muted p-2 text-xs">{clipboardAudit
        ? JSON.stringify(clipboardAudit, null, 2)
        : "等待复制后粘贴。教师诊断备注始终可见，但不允许导出引用标识。"}</pre>
      {copyEventAudit && <p role="status" className="text-xs text-muted-foreground">Copy 事件：{JSON.stringify(copyEventAudit)}</p>}
      <div className="flex flex-wrap gap-2">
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
      </div>
      {compositionMessage && <p role="status" className="text-sm text-muted-foreground">{compositionMessage} 编辑区文字：{compositionSnapshot.text}；当前宿主 parts：{compositionSnapshot.partCount}。</p>}
      {resolverMessage && <p role="status" className="text-sm text-muted-foreground">{resolverMessage}</p>}
    </section>
  </div>;
}

const plainCode = `const chapters = ["函数", "概率"];
return chapters.map((chapter) => ({ chapter, questions: 3 }));
// ${"课堂练习和学情建议 ".repeat(22)}`;

function ToolsApproval() {
  const [decision, setDecision] = useState<ConfirmationDecision>();
  const [state, setState] = useState<"pending" | "submitting" | "approved" | "denied" | "failed">("pending");
  const [dropNext, setDropNext] = useState(false);
  const [count, setCount] = useState(0);
  const [copied, setCopied] = useState(false);
  const inFlight = useRef(false);
  const status = { pending: "等待教师确认", submitting: "提交中", approved: "已批准", denied: "已拒绝", failed: "等待查询原回执" };
  const finish = (value: ConfirmationDecision) => setState(value === "approve" ? "approved" : "denied");

  function decide(value: ConfirmationDecision) {
    if (inFlight.current || decision) return;
    inFlight.current = true;
    setDecision(value);
    setState("submitting");
    setCount((current) => current + 1);
    setTimeout(() => {
      inFlight.current = false;
      if (dropNext) setState("failed");
      else finish(value);
    }, 240);
  }

  return <div className="mx-auto grid max-w-2xl gap-3">
    <Message author="Agent">已汇总本单元的练习分布。请确认能否生成课堂练习草案。</Message>
    <Trace title="查看处理过程" status={<AiStateChip tone="success">已完成</AiStateChip>}>
      <p>按知识点读取了两组练习，保留了无权限条目的空位。</p>
    </Trace>
    <Tool title="生成课堂练习草案" state={{ label: "待确认", tone: "warning" }}>
      <CodeBlock code={plainCode} language="JavaScript" onCopy={(text) => {
        void navigator.clipboard.writeText(text).then(() => setCopied(true), () => setCopied(false));
      }} />
      {copied && <p role="status">已复制代码</p>}
    </Tool>
    <Confirmation title="批准生成练习草案" state={state} statusLabel={status[state]} onDecision={(value) => {
      if (state === "failed" && decision) finish(decision);
      else decide(value);
    }} approveLabel={state === "failed" ? "查询原回执" : "批准"} denyLabel={state === "failed" ? "核对原决定" : "拒绝"}>
      此场景通过合成回执演示两种决定及回查。
    </Confirmation>
    <div className="flex flex-wrap items-center gap-2">
      <Button type="button" size="sm" variant="outline" disabled={!!decision} onClick={() => setDropNext(!dropNext)}>
        {dropNext ? "恢复回执" : "模拟回执丢失"}
      </Button>
      <span className="text-sm text-muted-foreground" data-decision-count={count}>已提交 {count} 次决定</span>
    </div>
  </div>;
}

function DocumentBasket({ portalReady }: { portalReady: boolean }) {
  const host = useRef<HTMLDivElement>(null);
  const [widthPreset, setWidthPreset] = useState(() => {
    const preset = Number(new URLSearchParams(location.search).get("reviewWidth"));
    return [1015, 1016, 1064, 1200].includes(preset) ? preset : undefined;
  });
  const [split, setSplit] = useState(false);
  const [panel, setPanel] = useState<"primary" | "secondary">("primary");
  const [percentage, setPercentage] = useState(() => {
    const saved = Number(sessionStorage.getItem("ole-gallery-pack-e-secondary"));
    return saved > 0 && saved < 100 ? saved : undefined;
  });
  const [inBasket, setInBasket] = useState(false);
  const [open, setOpen] = useState(false);
  const [note, setNote] = useState("");
  const basket = useBasketDrawer({ title: "题篮" });
  const heading = useRef<HTMLHeadingElement>(null);
  const citation = useRef<HTMLButtonElement>(null);

  useLayoutEffect(() => {
    const element = host.current;
    if (!element) return;
    let previous: boolean | undefined;
    const measure = () => {
      const width = element.clientWidth;
      previous = width >= (previous === false ? 1064 : 1016);
      setSplit(previous);
    };
    const observer = new ResizeObserver(measure);
    measure();
    observer.observe(element);
    return () => observer.disconnect();
  }, []);

  function commit(next: number) {
    setPercentage(next);
    sessionStorage.setItem("ole-gallery-pack-e-secondary", String(next));
  }

  function openDocument() {
    setOpen(true);
    setPanel("secondary");
    requestAnimationFrame(() => heading.current?.focus({ preventScroll: true }));
  }

  function returnToMessage() {
    setPanel("primary");
    requestAnimationFrame(() => citation.current?.focus({ preventScroll: true }));
  }

  return <div className="grid min-w-0 gap-3">
    <header className="flex flex-wrap items-center justify-between gap-2">
      <div className="flex flex-wrap gap-1" aria-label="分栏预设">
        {[1015, 1016, 1064, 1200].map((size) => <Button key={size} size="sm" variant="outline"
          aria-pressed={widthPreset === size} onClick={() => setWidthPreset(size)}>{size} px</Button>)}
        <Button size="sm" variant="outline" disabled={!split} onClick={() => commit(53)}>较宽审阅面</Button>
        <Button size="sm" variant="outline" disabled={!split} onClick={() => commit(44)}>较窄审阅面</Button>
      </div>
      <BasketTrigger label="题篮" count={inBasket ? 1 : 0} onClick={() => basket.onOpenChange(true)} />
    </header>
    <div ref={host} data-review-width="" className="h-[min(67dvh,35rem)] min-h-72 w-full min-w-0 overflow-hidden rounded-lg bg-card ring-1 ring-inset ring-border"
      style={{ maxWidth: widthPreset === undefined ? undefined : widthPreset }}>
      <SplitReviewPane mode={split ? "split" : panel} secondaryPercentage={percentage} onSecondaryPercentageChange={commit}
        primary={<div className="h-full overflow-auto p-4">
          <Message author="Agent">请先核对难度与知识点，再决定是否加入题篮。</Message>
          <div className="mt-3">
            <InlineCitation ref={citation} label="课堂练习 · v1" preview="固定版引用，包含 3 道课堂练习。"
              portalReady={portalReady} onOpen={openDocument} />
          </div>
        </div>}
        secondary={open ? <section className="grid h-full content-start gap-3 overflow-auto p-4" aria-label="审阅文档">
          <div className="flex flex-wrap items-start justify-between gap-2">
            <h2 ref={heading} tabIndex={-1} className="text-lg font-semibold">课堂练习 · v1</h2>
            <Button size="sm" variant="outline" onClick={returnToMessage}>返回消息</Button>
          </div>
          <p className="text-sm text-muted-foreground">第一题 · 判断这两种解法各自适用的条件。</p>
          <Field>
            <FieldLabel>审阅备注</FieldLabel>
            <Input value={note} onChange={(event) => setNote(event.currentTarget.value)} />
          </Field>
          <Button size="sm" className="w-fit" disabled={inBasket} onClick={() => setInBasket(true)}>{inBasket ? "已加入题篮" : "加入题篮"}</Button>
        </section> : <div className="grid h-full place-items-center p-4 text-sm text-muted-foreground">打开消息中的引用以审阅固定版。</div>} />
    </div>
    <DrawerChannelHost closeLabel="关闭题篮" backLabel="返回" renderView={() => inBasket
      ? <p className="p-4">课堂练习 · v1，第一题</p>
      : <p className="p-4">题篮为空</p>} />
  </div>;
}

export function PackEFixtures({ scene, theme, density, themeSelector }: {
  scene: PackEScene; theme: OleContext; density: OleDensity; themeSelector: ReactNode;
}) {
  const [portalHost, setPortalHost] = useState<HTMLDivElement | null>(null);
  return <div className="gallery" data-ole-context={theme} data-ole-density={density} data-prism-theme={theme} lang="zh">
    <PortalScope container={portalHost} oleContext={theme} oleDensity={density}>
      <DrawerChannelProvider>
        <div className="gallery-layout mx-auto max-w-7xl">
          <header className="flex flex-wrap items-center justify-between gap-3 border-b border-border py-3">
            <a className="font-semibold text-foreground underline-offset-4 hover:underline" href="./">OLE UI Gallery</a>
            <PackESceneLinks active={scene} />
            {themeSelector}
          </header>
          <main className="grid min-w-0 gap-4 pt-6">
            <h1 className="text-xl font-semibold">{scenes[scene]}</h1>
            {scene === "ai-input-recovery" && <InputRecovery portalReady={portalHost !== null} />}
            {scene === "ai-tool-approval" && <ToolsApproval />}
            {scene === "ai-document-basket" && <DocumentBasket portalReady={portalHost !== null} />}
          </main>
        </div>
      </DrawerChannelProvider>
    </PortalScope>
    <div ref={setPortalHost} data-gallery-portal="" />
  </div>;
}
