import React, { useState, useRef } from "react";
import { createRoot } from "react-dom/client";
import { Input, PopoverCreateHandle } from "@ole/ui";
import { flushSync } from "react-dom";
import { AgentComposer, AgentMessage, ApprovalGate, Branch, Checkpoint, EvidencePopover, ExecutionTrace, InlineCitation, MessageScroller, Plan, Questionnaire,
  SourcesBar, Task, ThreadOutline, ToolCallCard, Trace } from "@ole/ui/ai";
import "./wave-a.fixture.css";

const record = value => window.events.push(value);
function Evidence({ id, hover = false, ...props }) {
  return <EvidencePopover {...props}>
    <EvidencePopover.Trigger openOnHover={hover}>{id}</EvidencePopover.Trigger>
    <EvidencePopover.Content title={"detail-" + id}><button>inside-{id}</button></EvidencePopover.Content>
  </EvidencePopover>;
}

function Quiz({ access, scope }) {
  const [value, change] = useState({ item: "q", answers: {} });
  return <form onSubmit={event => { event.preventDefault(); record("submit"); }}
    onKeyDown={event => { if (event.key === "Enter") record("outer"); }}>
    <Questionnaire items={[
      { name: "q", title: "班级", required: true, choices: [{ label: "一班", value: "a" }], input: { label: "班级名称" } },
      { name: "s", title: "科目", required: true, input: { label: "学科" } },
    ]} value={value} access={access} scopeKey={scope} autoFocus onChange={change}
      restoreFocus={() => document.getElementById("draft")}
      onCancel={() => record("cancel")} onNewTopic={() => record("new")}
      onConfirm={answers => { record(["send", answers]); return new Promise(resolve => { window.finish = resolve; }); }}
      onConfirmed={() => record("confirmed-" + scope)} onConfirmError={() => record("error")} />
  </form>;
}

function Rail({ count = 11, loading, restricted, stale, scope, bookmark = true, pressed, pending, height = 560, reverse, side }) {
  const viewport = useRef(null);
  const items = Array.from({ length: count }, (_, i) => ({
    id: String(i), state: restricted === i ? "redacted" : "readable", scopeKey: stale === i ? "past" : scope,
    summary: "\\# **提问 " + i + "** [标题](https://invalid) \\\\\\课堂笔记", reply: "**要点** " + i + " 归纳课堂实验中观察到的现象并给出依据。".repeat(6),
    loading, bookmarked: !!pressed, bookmarkPending: pending,
  }));
  if (reverse) items.reverse();
  return <div style={{ height }}>
    <MessageScroller ref={viewport} layout="conversation" conversationKey="demo" rows={items}
      renderRow={row => <div style={{ height: 72 }}>第 {Number(row.id) + 1} 轮</div>}
      outline={<ThreadOutline side={side} items={items} scopeKey={scope} onNavigate={id => {
        record(["navigate", id]); viewport.current.scrollToRow(id, { behavior: "smooth" });
      }} onBookmarkChange={bookmark ? (id, next) => record(["bookmark", id, next]) : undefined} />} />
  </div>;
}

function LinkedSource({ access, scope, version, removed }) {
  // The public index button remains usable after access to the underlying preview ends.
  const [handle] = useState(() => PopoverCreateHandle());
  const trigger = useRef(null);
  return <SourcesBar>
    {!removed && <EvidencePopover.Trigger openOnHover={false} handle={handle} ref={trigger}>目录项</EvidencePopover.Trigger>}
    <EvidencePopover handle={handle} access={access} scopeKey={scope} projectionKey={version}
      restoreFocus={() => trigger.current ?? document.getElementById("draft")}>
      <EvidencePopover.Content title="摘要"><button>已核实片段</button></EvidencePopover.Content>
    </EvidencePopover>
    <button id="continue">下一来源</button>
  </SourcesBar>;
}

function Scene({ scene, scope = "one", access, value = "A", state = "running", version, ...opts }) {
  const [open, setOpen] = useState(false);
  const run = { conversationId: "c", branchId: "b", runId: "r" };
  const steps = [{ id: "s", title: "预知步骤", status: "running" }];
  switch (scene) {
    case "trace":
      return <Trace scopeKey={scope} projectionKey={version} access={access} title="heading" keepMounted
        open={opts.controlled ? open : undefined} onOpenChange={v => { record(v); setOpen(v); }}
        actions={<Evidence id="menu" />} summary={<a href="#summary">summary</a>}>
        {!opts.empty && <><input id="detail" /><Evidence id="source" /></>}
      </Trace>;
    case "quiz": return <Quiz key={scope} scope={scope} access={access} />;
    case "steps": return <ExecutionTrace scopeKey={scope} access={access} title="进度" state={state}
      onOpenChange={next => record([opts.revision, next])} {...opts}>
      <ExecutionTrace.Reasoning>已获权的步骤摘要</ExecutionTrace.Reasoning>
      <ExecutionTrace.Plan><ExecutionTrace.PlanStep state="active">已登记步骤</ExecutionTrace.PlanStep></ExecutionTrace.Plan>
      <Plan title="计划" steps={steps} />
      <Task title="任务" steps={[{ ...steps[0], title: "动态记录" }]} />
      <ToolCallCard title="工具" state="running" />
    </ExecutionTrace>;
    case "approval": return <ApprovalGate state={state} title="确认请求" details="范围" access={access}
      target={{ run, confirmationId: "id", version: "v" }}
      toolCall={opts.tool ? { attempt: { run, attemptId: "a" }, toolCallId: "t" } : undefined}
      decisions={[{ id: "yes", label: "批准", intent: "primary" }, { id: "no", label: "拒绝", intent: "secondary" }]}
      onDecision={intent => record(intent.id)} onRetry={() => record("retry")} onCheckReceipt={() => record("check")} />;
    case "branch": return <AgentMessage branch={{ scopeKey: scope, value, onValueChange: record,
      versions: ["A", "B", "C"].map(id => ({
        id, label: id, scopeKey: id === "C" ? version ?? scope : scope, access: id === "B" ? access ?? "revoked" : "public",
        content: "body-" + id, attachments: "file-" + id, actions: <Evidence id={"menu-" + id} />,
        metadata: "meta-" + id, suggestions: <button>{"ask-" + id}</button>, allowTextExport: id !== "B",
      })) }} />;
    case "linked": return <LinkedSource access={access} scope={scope} version={version} removed={opts.removed} />;
    case "standalone": return <Branch value={value} onValueChange={record} versions={["A", "B"].map(id => ({
      id, label: "标签" + id, metadata: <span id="meta">备注</span>, access: "sensitive", content: id,
    }))} />;
    case "citation": return <InlineCitation scopeKey={scope} selection={{ sourceId: "x" }} onSelect={record}
      portalReady={!opts.expired} disabled={opts.disabled} restoreFocus={() => document.getElementById("draft")}
      preview="片段" label="索引" />;
    case "array": return <SourcesBar scopeKey={scope} open access={access}
      restoreFocus={() => document.getElementById("draft")} sources={[
        { id: "a", label: "来源甲", scopeKey: scope, anchors: [], access: opts.first },
        { id: "b", label: "来源乙", projectionKey: scope, anchors: [] },
      ]} />;
    case "retry": return <Questionnaire items={[{ name: "q", title: "补充", input: { label: "内容" } }]}
      value={{ item: "q", answers: { q: { text: "草稿", choices: [] } } }} onChange={record}
      access={access} restoreFocus={() => document.getElementById("draft")}
      onConfirm={() => { record("try"); throw Error("failed"); }} />;
    case "sources": return <SourcesBar access={opts.all ? "revoked" : undefined} restoreFocus={() => document.getElementById("draft")}>
      <Evidence id="secret" hover={opts.hover} scopeKey={scope} projectionKey={version ?? scope} access={access}
        restoreFocus={opts.keep ? () => document.getElementById("survivor") : undefined} />
      <button id="survivor">保留来源</button>
    </SourcesBar>;
    case "input": return <Input aria-label="名称" aria-invalid={opts.invalid} disabled={opts.disabled} />;
    case "checkpoint": return <Checkpoint turnId="t2" label="第二轮" actionLabel={opts.actionLabel} onRestore={record} />;
    case "context": return <AgentComposer disabled={opts.disabled} readOnly={opts.readOnly} onSubmit={record}
      defaultDraft={{ schemaVersion: 1, revision: 0, parts: [], attachments: [],
        address: { scopeKey: scope, sessionId: "s", branchId: "b", draftId: "d" } }}
      usage={{ context: { usedTokens: 12, capacityTokens: 120 } }}
      controls={{ replySettings: { open: !!opts.panelOpen, onOpenChange: record } }} />;
    case "rail": return <Rail scope={scope} {...opts} />;
  }
}

const root = createRoot(document.querySelector("main"));
window.events = [];
window.show = (scene, options) => flushSync(() => root.render(<Scene key={scene} scene={scene} {...options} />));
