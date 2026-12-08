import { useEffect, useLayoutEffect, useRef, useState, type ReactNode } from "react";
import { createRoot } from "react-dom/client";
import {
  Button, Dialog, DialogClose, DialogDescription, DialogFooter, DialogHeader, DialogPanel, DialogPopup, DialogTitle, PortalScope,
} from "@ole/ui";
import {
  AgentComposer, AgentMessage, ApprovalGate, ExecutionTrace, InlineCitation, MessageScroller, ToolCallCard,
  agentBaseSlotCatalog, parseAgentMarkdownSlots,
  type AgentComposerReceiptHandle, type AgentMarkdownDisplayContext, type AgentMarkdownProjection, type AgentSlotFallback, type AgentSlotFencePhase,
  type AgentBaseSlotKey, type AgentValidatedSlot, type ApprovalGateState, type ComposerDraft, type ComposerReference, type ComposerReferenceKey,
  type ComposerSubmitIntent,
} from "@ole/ui/ai";
import "./uiai-01.css";

const params = new URLSearchParams(location.search);
const theme = params.get("theme") === "dark" ? "dark" : "light";
document.documentElement.dataset.oleContext = theme;
document.documentElement.dataset.oleDensity = params.get("density") === "compact" ? "compact" : "default";

const run = { conversationId: "lesson", branchId: "main", runId: "functions" };
const message = { conversationId: run.conversationId, branchId: run.branchId, messageId: "reply" };
const display: AgentMarkdownDisplayContext = { message, authzEpoch: "active", displayScope: "functions-class", sourceVersion: "v2" };
const draft: ComposerDraft = {
  schemaVersion: 1,
  address: { scopeKey: "uiai-fixture", sessionId: run.conversationId, branchId: run.branchId, draftId: "lesson" },
  revision: 0, parts: [], attachments: [],
};

const reference = { id: "textbook", version: "v2", label: "函数教材 · 第 2 版 · 第 42 页" } satisfies ComposerReference;
function resolveReference({ id, version }: ComposerReferenceKey) {
  return reference.id === id && reference.version === version ? reference : null;
}

const scopes = [
  { id: "class", label: "八年级二班", detail: "2026 学年第二学期八年级二班" },
  { id: "subject", label: "数学", detail: "八年级数学" },
  { id: "material", label: "教材", detail: reference.label },
  { id: "target", label: "学习目标", detail: "从图像比较两个函数的变化率" },
] as const;

const fixtureIds = {
  "learning-summary": "learning-summary-v1",
  "question-row": "question-row-v1",
  citation: "citation-v1",
  artifact: "artifact-v1",
  approval: "approval-v1",
} satisfies Record<AgentBaseSlotKey, string>;

for (const key of Object.keys(fixtureIds) as AgentBaseSlotKey[]) {
  if (!agentBaseSlotCatalog[key].fixtureIds.includes(fixtureIds[key])) throw new Error(`No registered fixture for ${key}`);
}

const payloads = [
  { slotKey: "learning-summary", payload: { title: "学情摘要", summary: "能准确认读坐标，仍需比较变化快慢。" } },
  { slotKey: "question-row", payload: { label: "比较两条直线的斜率", questionId: "slopes", version: "v1" } },
  { slotKey: "citation", payload: {
    label: reference.label, href: "https://example.test/textbook/v2?page=42", detail: { excerpt: "比较相同横向变化量对应的纵向变化量。" },
  } },
  { slotKey: "artifact", payload: { title: "课堂诊断单", artifactId: "diagnosis", version: "v1" } },
  { slotKey: "approval", payload: { label: "发布课堂诊断单", confirmationId: "publish", version: "v1" } },
] as const;

const fence = "```";
const firstParagraph = "先在同一坐标系中画出两组数据。\n";
const opening = (entry: { slotKey: AgentBaseSlotKey; payload: object }, schemaVersion: number = agentBaseSlotCatalog[entry.slotKey].schemaVersion) => `${fence}ole-slot\n${JSON.stringify({ ...entry, schemaVersion })}\n`;
const firstOpen = opening(payloads[0]);
const blocks = [`${fence}\n`, ...payloads.slice(1).map((entry) => opening(entry) + fence + "\n"),
  opening({ slotKey: "artifact", payload: { title: "不可展示的旧版内容", artifactId: "old", version: "v0" } }, 99) + fence + "\n",
  "对照两组数据后，写下一条可检验的观察。\n",
];
const historyText = "比较起点和斜率，并写明横坐标、纵坐标的单位。";
type Row = { id: string; role?: "user" | "assistant"; text?: string };
const rows: Row[] = Array.from({ length: 100 }, (_, i) => [
  { id: `question-${i}`, role: "user" as const, text: `第 ${i + 1} 轮 · 怎样比较变化率？` },
  { id: `answer-${i}`, role: "assistant" as const, text: historyText },
]).flat();
function SlotPlaceholder({ children, state, offset }: { children: ReactNode; state: string; offset: number }) {
  return <div data-uiai-slot={state} data-uiai-offset={offset}
    className="flex min-h-12 min-w-0 items-center rounded-lg bg-muted px-3 py-2 text-ui-body text-muted-foreground">{children}</div>;
}
function fallbackText(fallback: AgentSlotFallback) {
  return fallback.kind === "summary" ? fallback.text : "内容不可用";
}

function RenderFixtureSlot({ slot, fault, state, decide, portalReady }: {
  slot: AgentValidatedSlot; fault: boolean; state: ApprovalGateState; decide: (next: "approved" | "denied") => void; portalReady: boolean;
}) {
  if (slot.slotKey === "learning-summary" && fault) throw new Error("UIAI-01 isolated slot renderer");
  switch (slot.slotKey) {
    case "learning-summary": return <div className="grid gap-1">
      <strong className="font-medium">{slot.payload.title}</strong><p>{slot.payload.summary}</p>
    </div>;
    case "question-row": return <p>{slot.payload.label} · {slot.payload.version}</p>;
    case "citation": return <InlineCitation label={slot.payload.label} preview={slot.payload.detail?.excerpt} portalReady={portalReady} />;
    case "artifact": return <p>{slot.payload.title} · {slot.payload.version}</p>;
    case "approval": return <ApprovalGate title={slot.payload.label} state={state} announcement="off"
      target={{ run, confirmationId: slot.payload.confirmationId, version: slot.payload.version }}
      decisions={[{ id: "approve", label: "允许本次", intent: "secondary" }, { id: "deny", label: "拒绝", intent: "secondary" }]}
      details={<ApprovalGate.Diff title="生效后果">本班讲评单可见范围变更为任课教师。</ApprovalGate.Diff>}
      blastRadius={[{ id: "class", target: "八年级二班", effect: "发布课堂诊断单", severity: "caution" }]}
      onDecision={({ id }) => decide(id === "approve" ? "approved" : "denied")} />;
  }
}

function Fixture() {
  const [portal, setPortal] = useState<HTMLDivElement | null>(null);
  const [step, setStep] = useState(params.get("state") === "complete" ? blocks.length : 0);
  const [phase, setPhase] = useState<AgentSlotFencePhase>(params.get("state") === "complete" ? "complete" : "streaming");
  const [readable, setReadable] = useState(params.get("state") !== "revoked");
  const [fault, setFault] = useState<"none" | "callback" | "child">("none");
  const [approval, setApproval] = useState<ApprovalGateState>("pending");
  const [older, setOlder] = useState(0);
  const [sent, setSent] = useState(0);
  const [text, setText] = useState("");
  const [documentOpen, setDocumentOpen] = useState(false);
  const announced = useRef(new Set<string>());
  const citation = useRef<HTMLButtonElement>(null);
  const editor = useRef<HTMLDivElement>(null);
  const receipt = useRef<AgentComposerReceiptHandle>(null);
  const openingDocument = useRef(false);
  const returnFromRevokedSurface = useRef(false);

  useEffect(() => {
    // The browser harness can inject a service delivery while modal focus is active.
    function receiveRevocation() {
      const focus = document.activeElement;
      returnFromRevokedSurface.current = Boolean(focus?.closest(
        '[data-slot="dialog-popup"],[data-slot="popover-popup"],[data-slot="message-scroller-content"]',
      ));
      openingDocument.current = false;
      setReadable(false);
      setDocumentOpen(false);
      setText("");
    }

    document.addEventListener("uiai-fixture-revoke", receiveRevocation);
    return () => document.removeEventListener("uiai-fixture-revoke", receiveRevocation);
  }, []);

  useLayoutEffect(() => {
    if (readable || !returnFromRevokedSurface.current) return;
    returnFromRevokedSurface.current = false;
    editor.current?.focus({ preventScroll: true });
  }, [readable]);
  const live = readable ? text : "";
  const markdown = firstParagraph + firstOpen + blocks.slice(0, step).join("");
  const projection: AgentMarkdownProjection = readable ? {
    visibility: "readable", ...display, markdown,
    safeSummaries: [{ offset: firstParagraph.length, text: "按相同的横向变化量比较两条直线。" }],
  } : { visibility: "unavailable" };
  const parts = parseAgentMarkdownSlots(projection, readable ? display : undefined, phase);

  function announce(event: string, value: string) {
    if (!readable || announced.current.has(event)) return;
    announced.current.add(event);
    setText(value);
  }

  function advance() {
    const nextStep = Math.min(step + 1, blocks.length);
    setStep(nextStep);
    if (nextStep === blocks.length) {
      setPhase("complete");
      announce("run:complete", "生成已完成");
    } else if (nextStep === 5) {
      announce("approval:pending", "需要审批");
    }
  }

  function submit({ identity }: ComposerSubmitIntent) {
    setSent((count) => count + 1);
    receipt.current?.applyReceipt({ identity, status: "accepted" });
    announce(identity.submissionId, "已收到消息");
  }

  return <PortalScope container={portal} oleContext={theme}>
    <main className="mx-auto grid h-dvh min-h-dvh w-full max-w-3xl grid-rows-[auto_minmax(10rem,1fr)_auto] gap-2 px-2 py-3 text-foreground sm:px-4"
      data-uiai-fixture="">
      <div className="flex min-w-0 flex-wrap gap-1" role="group" aria-label="验证操作">
        <Button size="sm" variant="outline" onClick={() => setOlder((count) => count + 1)}>载入历史</Button>
        <Button size="sm" variant="outline" disabled={phase !== "streaming"} onClick={advance}>推进流片</Button>
        <Button size="sm" variant="outline" disabled={phase !== "streaming"} onClick={() => {
          setPhase("interrupted");
          announce("run:stopped", "接收已停止");
        }}>停止接收</Button>
        <Button size="sm" variant="outline" onClick={() => { setStep(blocks.length); setPhase("complete"); }}>历史重放</Button>
        <Button size="sm" variant="outline" onClick={() => setApproval("stale")}>失效审批</Button>
        <Button size="sm" variant="outline" onClick={() => setFault(fault === "callback" ? "none" : "callback")}>插槽异常</Button>
        <Button size="sm" variant="outline" onClick={() => setFault(fault === "child" ? "none" : "child")}>组件异常</Button>
        <Button size="sm" variant="outline" onClick={() => {
          if (readable) document.dispatchEvent(new Event("uiai-fixture-revoke"));
          else setReadable(true);
        }}>{readable ? "撤回权限" : "恢复权限"}</Button>
        <span className="self-center text-ui-hint text-muted-foreground" data-uiai-send-count={sent}>已发送 {sent}</span>
      </div>
      <MessageScroller<Row> conversationKey="functions" ariaLabel="备课对话" announcement="off" layout="conversation"
        rows={[...Array.from({ length: older }, (_, i) => ({ id: `older-${i}`, text: historyText })), ...rows, { id: message.messageId }]}
        renderRow={(row) => <AgentMessage variant="reading" align={row.role === "user" ? "end" : "start"}>
          {row.id !== message.messageId ? (readable ? row.text : "内容不可用") : <div className="grid min-w-0 gap-2">
            <ExecutionTrace title="课堂资料核对" state={phase === "streaming" ? "running" : phase === "complete" ? "completed" : "stopped"}
              status={phase === "streaming" ? "检索资料" : undefined} duration="2 秒" presentation="rollup" announcement="off"
              visibility={readable ? "readable" : "unavailable"}>
              <ToolCallCard title="检索函数教材" state={step > 0 ? "output-available" : "running"} announcement="off"
                defaultOpen input={<ToolCallCard.Input>八年级数学 · 一次函数</ToolCallCard.Input>}
                output={<ToolCallCard.Output>教材第 2 版 · 第 42 页</ToolCallCard.Output>} />
            </ExecutionTrace>
            <InlineCitation ref={citation} label={reference.label} portalReady={Boolean(portal)} openLabel="查看原文"
              preview="第 42 页 · 比较相同横向变化量对应的纵向变化量。" visibility={readable ? "readable" : "unavailable"}
              finalFocus={() => openingDocument.current ? false : citation.current}
              onOpen={() => { openingDocument.current = true; setDocumentOpen(true); }} />
            {parts.map((part) => {
              if (part.type === "markdown") return <p key={part.offset}>{part.text}</p>;
              if (part.state === "pending") return <SlotPlaceholder key={part.offset} state="pending" offset={part.offset}>正在等待内容</SlotPlaceholder>;
              if (part.state === "fallback") return <SlotPlaceholder key={part.offset} state="fallback" offset={part.offset}>{fallbackText(part.fallback)}</SlotPlaceholder>;
              return <AgentMessage.Slot key={part.offset} part={part} resetKey={`${message.messageId}:${part.offset}:${fault}`}
                renderSlot={(slot) => {
                  if (slot.slotKey === "learning-summary" && fault === "callback") throw new Error("UIAI-01 isolated renderer callback");
                  return <div className="min-w-0" data-uiai-slot="ready" data-uiai-slot-key={slot.slotKey}
                    data-uiai-fixture-id={fixtureIds[slot.slotKey]}>
                    <RenderFixtureSlot slot={slot} state={approval} fault={fault === "child"} portalReady={Boolean(portal)} decide={(next) => {
                      setApproval(next);
                      announce(`approval:${next}`, next === "approved" ? "已批准" : "已拒绝");
                    }} />
                  </div>;
                }} />;
            })}
          </div>}
        </AgentMessage>} />
      <AgentComposer appearance="dock" defaultDraft={draft} receiptRef={receipt} onSubmit={submit}
        inputRef={editor} contextItems={readable ? scopes : []} portalReady={Boolean(portal)}
        submissionFeedback="host" submitOnEnter="always" resolveReference={readable ? resolveReference : () => null}
        references={readable ? [reference] : []}
        commands={[{ id: "outline", label: "拟定提纲", description: "先列观察步骤" }]}
        onCommand={() => announce("command:outline", "已选拟定提纲")} />
    </main>
    <p className="sr-only" data-uiai-announcer="" role="status" aria-live="polite" aria-atomic="true">{live}</p>
    {readable && <Dialog open={documentOpen} onOpenChange={(open) => {
      if (!open) openingDocument.current = false;
      setDocumentOpen(open);
    }}>
      <DialogPopup finalFocus={() => citation.current?.isConnected ? citation.current : editor.current}
        closeProps={{ "aria-label": "关闭原文" }} className="motion-reduce:transition-none">
        <DialogHeader className="pe-12">
          <DialogTitle>{reference.label}</DialogTitle>
          <DialogDescription>教材第 42 页</DialogDescription>
        </DialogHeader>
        <DialogPanel>
          <p className="text-read-body">记录两条直线在横坐标增加 1 时的纵坐标变化。</p>
        </DialogPanel>
        <DialogFooter variant="bare">
          <DialogClose render={<Button type="button" variant="outline" size="sm" />}>返回引用</DialogClose>
        </DialogFooter>
      </DialogPopup>
    </Dialog>}
    <div ref={setPortal} />
  </PortalScope>;
}

createRoot(document.getElementById("root")!).render(<Fixture />);
