import { createRoot } from "react-dom/client";
import { useCallback, useEffect, useLayoutEffect, useRef, useState } from "react";
import {
  AdminComposer, AgentComposer, Composer, Confirmation, ResearchComposer, TeachingComposer, captureComposerSubmission, clearAcceptedComposerDraft,
  type AgentComposerPreset, type AgentComposerReceiptHandle, type AgentDomainContext, type AgentDomainSlots,
  type ComposerDraft, type ComposerPart, type ComposerSubmitIntent,
} from "@ole/ui/ai";
import {
  Autocomplete, AutocompleteInput, AutocompleteItem, AutocompleteList, AutocompletePopup, Avatar, AvatarFallback,
  Button, Calendar, DrawerChannelProvider, Empty, EmptyContent, EmptyDescription, EmptyHeader, EmptyTitle, Kbd, LeaveGuardProvider, PortalScope, ScrollArea, Separator,
  Sidebar, SidebarContent, SidebarInset, SidebarProvider, SidebarTrigger, Spinner, Table, TableBody, TableCaption,
  TableCell, TableHead, TableHeader, TableRow, useSidebar,
} from "@ole/ui";
import "../../src/styles.css";
import { GallerySandbox } from "../../src/gallery-sandbox";
import { ToolsApproval } from "./pack-e-approval";
import { TeachingInputExample, clearTeachingInputStorage } from "./pack-e-teaching-input";
import { DocumentBasket } from "../../src/pack-e-work-surface";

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
  const mentions = scenario === "mentions" || scenario === "clipboard";
  const mentionSequence = scenario === "mention-sequence";
  const longPaste = scenario === "long-paste";
  const ComposerEntry = scenario === "teaching" ? TeachingComposer : scenario === "research" ? ResearchComposer : AgentComposer;
  const restoredDraft = admin || mentions || mentionSequence || longPaste
    ? { ...initial, attachments: [], parts: admin ? initial.parts : [] }
    : initial;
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
    canCopyReference: ({ id, version }: { id: string; version: string }) => scenario === "clipboard" && id === "old" && version === "v1",
    receiptRef: receipts,
    onSubmit: handleSubmit,
    portalReady: true,
    pendingSubmissions: pending ? [pending] : [],
    submitOnEnter: "mod-enter",
    render: (preset: AgentComposerPreset) => <output data-fixture-preset={preset}>{preset}</output>,
  } as const;
  function changeParts(parts: readonly ComposerPart[]) {
    setDraft((current) => ({ ...current, parts, revision: current.revision + 1 }));
  }

  return <PortalScope oleContext="light">
    <main className="mx-auto grid max-w-3xl gap-2">
      {mentionSequence
        ? <Composer draft={draft} resolveReference={resolveReference} references={choices} portalReady
          keepMentionsOpenOnShift onPartsChange={changeParts} onSubmit={handleSubmit} />
        : admin
        ? <AdminComposer {...shared} draft={draft} domainContext={context} domainSlots={guardPresent ? authority : undefined}
          onPartsChange={changeParts} />
        : longPaste
        ? <AgentComposer {...shared} draft={draft} onPartsChange={changeParts}
          onAddFiles={(files) => setDraft((current) => ({ ...current, revision: current.revision + 1,
            attachments: [...current.attachments, ...files.map((file) => ({
              id: file.name, name: file.name, status: "ready" as const,
            }))],
          }))}
          onRemoveAttachment={(id) => setDraft((current) => ({ ...current, revision: current.revision + 1,
            attachments: current.attachments.filter((item) => item.id !== id),
          }))} />
        : <ComposerEntry {...shared} key={mount} defaultDraft={draft} onDraftChange={setDraft}
          allowTextOnlySubmit mentionSources={mentions ? search : undefined} />}
      <output data-fixture-state={handoff} data-submissions={submissionCount} data-executions={executionCount}
        data-revision={draft.revision} data-parts={JSON.stringify(draft.parts)}
        data-aborts={aborts} data-attachments={draft.attachments.length}
        data-submitted-parts={pending ? JSON.stringify(pending.parts) : undefined}>{handoff}</output>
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

function ImeFixture() {
  const [draft, setDraft] = useState<ComposerDraft>(() => ({ ...initial, parts: [], attachments: [] }));
  const [submits, setSubmits] = useState(0);
  const [commands, setCommands] = useState(0);
  const [stops, setStops] = useState(0);
  const surface = useRef<HTMLElement>(null);
  const input = useRef<HTMLDivElement>(null);
  const nativeInput = useRef<HTMLTextAreaElement>(null);
  const trace = useRef<HTMLPreElement>(null);

  useEffect(() => {
    const target = surface.current;
    if (!target) return;
    const events = ["compositionstart", "compositionupdate", "compositionend", "keydown", "input"];
    function observe(event: Event) {
      if (!(event.target instanceof Element) || !trace.current) return;
      const source = event.target === nativeInput.current ? "textarea"
        : event.target.closest('[data-slot="composer-input"]') === input.current ? "composer" : null;
      if (!source) return;
      const details = event instanceof KeyboardEvent ? {
        key: event.key, code: event.code, keyCode: event.keyCode, isComposing: event.isComposing,
      } : event instanceof CompositionEvent ? { data: event.data } : event instanceof InputEvent ? {
        data: event.data, inputType: event.inputType, isComposing: event.isComposing,
      } : {};
      trace.current.append(`${JSON.stringify({ source, type: event.type, isTrusted: event.isTrusted, ...details })}\n`);
    }
    for (const event of events) target.addEventListener(event, observe, { capture: true, passive: true });
    return () => {
      for (const event of events) target.removeEventListener(event, observe, true);
    };
  }, []);

  function seed(text: string) {
    setDraft((current) => ({ ...current, revision: current.revision + 1, parts: text ? [{ type: "text", text }] : [] }));
    requestAnimationFrame(() => {
      const editor = input.current;
      if (!editor) return;
      editor.focus();
      document.getSelection()?.collapse(editor.lastChild ?? editor, editor.textContent?.length ?? 0);
    });
  }

  return <PortalScope oleContext="light">
    <main ref={surface} className="mx-auto grid max-w-3xl gap-3 p-4">
      <h1>Windows 中文组合输入验收</h1>
      <p>切到 Windows 中文拼音后，输入拼音，在候选仍打开时用 Enter 确认或用 Esc 取消。用空格另外提交一个中文候选，核对实际写入草稿的字。</p>
      <p>复验指令时先点“预置斜杠”，再键入拼音并在候选打开时按 Enter 或 Esc。</p>
      <p>每次重新打开本页会清除计数和事件。输入仅供本机验收。</p>
      <div className="flex gap-2">
        <Button onClick={() => seed("")}>预置空草稿</Button>
        <Button onClick={() => seed("/")}>预置斜杠</Button>
      </div>
      <AgentComposer draft={draft} inputRef={input} resolveReference={resolveReference} submitOnEnter="always" portalReady
        commands={[{ id: "lesson", label: "讲解步骤" }]}
        onSubmit={() => setSubmits((count) => count + 1)}
        onCommand={() => setCommands((count) => count + 1)}
        onEscape={() => setStops((count) => count + 1)}
        onPartsChange={(parts) => setDraft((current) => ({ ...current, revision: current.revision + 1, parts }))} />
      <output data-ime-counts={JSON.stringify({ submits, commands, stops })}>
        发送 {submits} · 指令 {commands} · 停流 {stops}
      </output>
      <output data-ime-text={draft.parts.flatMap((part) => part.type === "text" ? [part.text] : []).join("")}>
        草稿 {draft.parts.flatMap((part) => part.type === "text" ? [part.text] : []).join("")}
      </output>
      <label className="grid gap-1">原生 textarea 对照
        <textarea ref={nativeInput} data-ime-native="" rows={1} className="rounded border border-border px-2 py-1" />
      </label>
      <pre aria-label="组合输入事件" data-ime-events="" ref={trace} className="max-h-72 overflow-auto whitespace-pre-wrap text-xs" />
    </main>
  </PortalScope>;
}

const isIme = new URLSearchParams(location.search).get("scenario") === "ime";
if (isIme) document.title = "OLE Composer Windows IME";

function SidebarStatus() {
  const { state } = useSidebar();
  return <output aria-label="Sidebar state">{state}</output>;
}

function LegacyPrimitivesFixture() {
  const [hasResults, setHasResults] = useState(false);
  const settings = new URLSearchParams(location.search);
  const theme = settings.get("theme") === "dark" ? "dark" : "light";
  const density = settings.get("density") === "compact" ? "compact" : "default";
  return <PortalScope oleContext={theme} oleDensity={density}>
    <main data-ole-context={theme} data-ole-density={density} className="mx-auto grid max-w-3xl gap-4 bg-background text-foreground">
      <Autocomplete items={["Algebra", "Geometry", "Statistics"]}>
        <AutocompleteInput aria-label="Suggested topic" />
        <AutocompletePopup>
          <AutocompleteList>{(item: string) => <AutocompleteItem key={item} value={item}>{item}</AutocompleteItem>}</AutocompleteList>
        </AutocompletePopup>
      </Autocomplete>
      <Calendar mode="single" defaultMonth={new Date(2026, 11, 1)} />
      <Table>
        <TableCaption>Assignment scores</TableCaption>
        <TableHeader><TableRow><TableHead scope="col">Assignment</TableHead><TableHead scope="col">Score</TableHead></TableRow></TableHeader>
        <TableBody><TableRow><TableCell>Geometry</TableCell><TableCell>9</TableCell></TableRow></TableBody>
      </Table>
      <Avatar role="img" aria-label="Teacher OL"><AvatarFallback>OL</AvatarFallback></Avatar>
      <Kbd>Esc</Kbd>
      <Separator orientation="vertical" style={{ height: 24 }} />
      <ScrollArea aria-label="Assignment result history" style={{ height: 80 }}>
        <ol>{Array.from({ length: 20 }, (_, index) => <li key={index}>Entry {index + 1}</li>)}</ol>
      </ScrollArea>
      <Spinner aria-label="Loading assignments" />
      {hasResults ? <p>Assignment found</p> : <Empty>
        <EmptyHeader><EmptyTitle>No assignments</EmptyTitle><EmptyDescription>Refresh to try again</EmptyDescription></EmptyHeader>
        <EmptyContent><Button onClick={() => setHasResults(true)}>Refresh assignments</Button></EmptyContent>
      </Empty>}
      <SidebarProvider defaultOpen className="min-h-0">
        <Sidebar collapsible="icon"><SidebarContent>Teacher tools</SidebarContent></Sidebar>
        <SidebarInset><SidebarTrigger aria-label="Toggle teacher tools" /><SidebarStatus /></SidebarInset>
      </SidebarProvider>
    </main>
  </PortalScope>;
}

function PrimaryActionFixture() {
  const [draft, setDraft] = useState<ComposerDraft>({ ...initial, attachments: [] });
  const [phase, setPhase] = useState<"idle" | "active" | "stopping">("idle");
  const [sends, setSends] = useState(0);
  const [stops, setStops] = useState(0);
  return <PortalScope oleContext="light">
    <main className="mx-auto grid max-w-3xl gap-2">
      <Composer draft={draft}
        onPartsChange={(parts) => setDraft((current) => ({ ...current, parts, revision: current.revision + 1 }))}
        onSubmit={() => {
          setSends((count) => count + 1);
          setPhase("active");
        }}
        activeGeneration={phase === "idle" ? undefined : {
          queueLabel: "加入待发",
          stopping: phase === "stopping",
          onStop: () => {
            setStops((count) => count + 1);
            setPhase("stopping");
          },
        }} />
      <Button disabled={phase !== "stopping"} onClick={() => setPhase("idle")}>应用停止回执</Button>
      <output data-primary-handoff={phase} data-primary-sends={sends} data-primary-stops={stops}>{phase}</output>
    </main>
  </PortalScope>;
}

const scenario = new URLSearchParams(location.search).get("scenario");
function PrivateScene({ scene }: { scene: string }) {
  const controls = useRef<HTMLDivElement>(null);
  const stage = useRef<HTMLDivElement>(null);
  const [generation, setGeneration] = useState(0);
  const embedded = new URLSearchParams(location.search).has("embedded");
  const teaching = scene === "compat-input";
  useLayoutEffect(() => { if (generation) stage.current?.focus({ preventScroll: true }); }, [generation]);
  return <PortalScope oleContext="light"><main data-gallery-example={teaching ? "ai-teaching-input" : undefined}>
    <div ref={stage} data-slot="stage" tabIndex={-1}>
      <GallerySandbox key={generation} storage={teaching && !embedded ? "session" : "memory"} controlsHost={controls}>
        <LeaveGuardProvider><DrawerChannelProvider>
          {scene === "work-surface" ? <DocumentBasket portalReady showcase /> : teaching ? <TeachingInputExample portalReady />
            : <ToolsApproval generation={scene === "generation-control"} standalone={scene === "compat-approval"} />}
        </DrawerChannelProvider></LeaveGuardProvider>
      </GallerySandbox>
    </div>
    <div data-slot="sandbox-controls" ref={controls}><Button onClick={() => {
      if (teaching && !embedded) clearTeachingInputStorage();
      setGeneration(value => value + 1);
    }}>重置演示</Button></div>
  </main></PortalScope>;
}

const content = isIme ? <ImeFixture /> : scenario === "legacy-primitives" ? <LegacyPrimitivesFixture />
  : scenario === "primary-action" ? <PrimaryActionFixture />
  : scenario && ["work-surface", "generation-control", "compat-input", "compat-approval"].includes(scenario) ? <PrivateScene scene={scenario} />
  : <ContractFixture />;
createRoot(document.getElementById("root")!).render(content);
