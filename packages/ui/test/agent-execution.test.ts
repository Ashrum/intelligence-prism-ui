import assert from "node:assert/strict";
import { test } from "node:test";
import { createElement as h } from "react";
import { renderToStaticMarkup } from "react-dom/server";
import {
  ApprovalGate, ExecutionTrace, ToolCallCard, ToolChain,
  type AgentToolCall, type ApprovalDecision, type ApprovalGateState, type BlastRadiusItem,
} from "../dist/ai/index.js";
import { nextApprovalDecisionStep } from "../dist/ai/primitives/approval-gate.js";
import { shouldCollapseExecutionTrace } from "../dist/ai/primitives/execution-trace.js";

const noop = () => {};

test("ExecutionTrace opens for a running trace and collapses once on completion", () => {
  assert.match(renderToStaticMarkup(h(ExecutionTrace, { title: "Trace", state: "running" }, "Step one")), /aria-expanded="true"/);
  assert.match(renderToStaticMarkup(h(ExecutionTrace, { title: "Trace", state: "completed" }, "Step one")), /aria-expanded="false"/);
  assert.match(renderToStaticMarkup(h(ExecutionTrace, { title: "Trace", state: "completed", open: true }, "Step one")), /aria-expanded="true"/);
  assert.equal(shouldCollapseExecutionTrace("running", "completed", true), true);
  assert.equal(shouldCollapseExecutionTrace("running", "completed", false), false);
  assert.equal(shouldCollapseExecutionTrace("running", "stopped", true), false);
  assert.equal(shouldCollapseExecutionTrace("completed", "completed", true), false);
});

test("ExecutionTrace puts Reasoning and Plan into underline tabs and preserves plain steps", () => {
  const reasoning = h(ExecutionTrace.Reasoning, null, "Reasoning detail");
  const plan = h(ExecutionTrace.Plan, null, "Plan detail");
  const html = renderToStaticMarkup(h(ExecutionTrace, { title: "Trace", state: "running" }, reasoning, plan, "Extra step"));
  assert.match(html, /border-l border-border\/70/);
  assert.match(html, /role="tablist"/);
  assert.match(html, /role="tab"[^>]*>思考过程/);
  assert.match(html, /role="tab"[^>]*>执行计划/);
  assert.match(html, /data-slot="ai-execution-reasoning"[^>]*>Reasoning detail/);
  assert.match(html, /Extra step/);

  const plain = renderToStaticMarkup(h(ExecutionTrace, { title: "Trace", state: "running", variant: "card" }, reasoning));
  assert.match(plain, /rounded-\[14px\] border border-border bg-card/);
  assert.match(plain, /Reasoning detail/);
  assert.doesNotMatch(plain, /role="tablist"/);
});

test("ToolCallCard displays input, output and error slots with retry only for confirmed failures", () => {
  const slots = [
    h(ToolCallCard.Input, { key: "input" }, "query"),
    h(ToolCallCard.Output, { key: "output" }, "partial result"),
    h(ToolCallCard.Error, { key: "error" }, "timed out"),
  ];
  const props = { title: "Read", summary: "Chapter 2", defaultOpen: true, onRetry: noop };
  const html = renderToStaticMarkup(h(ToolCallCard, { ...props, state: "failed" }, slots));
  assert.match(html, /data-state="failed"/);
  assert.match(html, /aria-live="polite">失败/);
  assert.match(html, /Chapter 2/);
  assert.match(html, /data-slot="ai-tool-call-input"[^>]*>.*query/);
  assert.match(html, /data-slot="ai-tool-call-output"[^>]*>.*partial result/);
  assert.match(html, /data-slot="ai-tool-call-error"[^>]*>.*timed out/);
  assert.match(html, /rounded-md bg-muted/);
  assert.match(html, /<button[^>]*>[^]*?lucide-rotate-cw[^]*?重试<\/button>/);
  for (const [state, label] of [["running", "运行中"], ["output-available", "已完成"], ["unknown", "结果待核对"]] as const) {
    const markup = renderToStaticMarkup(h(ToolCallCard, { ...props, state }));
    assert.match(markup, new RegExp(`aria-live="polite">${label}`));
    assert.doesNotMatch(markup, /重试/);
  }
});

test("ToolCallCard renders structured partial and complete tool content", () => {
  const toolCall: AgentToolCall = {
    identity: {
      attempt: { run: { conversationId: "c", branchId: "b", runId: "r" }, attemptId: "a" }, toolCallId: "t",
    },
    status: "running",
    input: { state: "complete", text: "request" },
    output: { state: "partial", text: "stream" },
  };
  const html = renderToStaticMarkup(h(ToolCallCard, { title: "Read", toolCall, defaultOpen: true }));
  assert.match(html, /data-state="running"/);
  assert.match(html, /输入.*request/);
  assert.match(html, /输出 · 接收中.*stream/);
});

const approve: ApprovalDecision = { id: "approve", label: "Approve", intent: "primary" };
const sendBack: ApprovalDecision = { id: "return", label: "Send back", intent: "secondary", requiresReason: true };
const replace: ApprovalDecision = { id: "replace", label: "Replace", intent: "destructive", requiresReason: true };
const deleteDecision: ApprovalDecision = { id: "delete", label: "Delete", intent: "destructive" };

test("ApprovalGate asks for a reason and confirms destructive decisions in sequence", () => {
  const html = renderToStaticMarkup(h(ApprovalGate, {
    title: "Update", state: "pending", decisions: [approve, sendBack, replace, deleteDecision],
    onDecision: noop, confirmDestructive: true,
  }, "Review proposed changes"));
  assert.match(html, /<button(?=[^>]*aria-expanded="false")(?=[^>]*data-decision-id="return")[^>]*>Send back/);
  assert.match(html, /<button(?=[^>]*aria-haspopup="dialog")(?=[^>]*data-decision-id="delete")[^>]*>Delete/);
  assert.match(html, /data-decision-id="approve"[^>]*>Approve/);
  assert.doesNotMatch(html, /<textarea|role="alertdialog"/);

  assert.equal(nextApprovalDecisionStep(approve, true, "", false), "submit");
  assert.equal(nextApprovalDecisionStep(sendBack, true, "  ", false), "reason");
  assert.equal(nextApprovalDecisionStep(sendBack, true, "Add evidence", false), "submit");
  assert.equal(nextApprovalDecisionStep(replace, true, "", false), "reason");
  assert.equal(nextApprovalDecisionStep(replace, true, "Version outdated", false), "confirm");
  assert.equal(nextApprovalDecisionStep(replace, true, "Version outdated", true), "submit");
  assert.equal(nextApprovalDecisionStep(deleteDecision, true, "", false), "confirm");
  assert.equal(nextApprovalDecisionStep(deleteDecision, false, "", false), "submit");
});

test("ApprovalGate collapses change details by default and renders diff and impact slots", () => {
  const impact: BlastRadiusItem[] = [{ id: "class", target: "Class A", effect: "Three items added", severity: "caution" }];
  const diff = h(ApprovalGate.Diff, { title: "Proposed edits" }, "Version two");
  const blast = h(ApprovalGate.BlastRadius, { items: impact });
  const html = renderToStaticMarkup(h(ApprovalGate, { title: "Update", state: "pending", details: diff, blastRadius: impact }));
  assert.match(html, /aria-expanded="false"[^>]*>.*查看变更与影响范围/);
  assert.doesNotMatch(html, /Version two|Three items added/);
  assert.match(renderToStaticMarkup(diff), /data-slot="ai-approval-diff".*Proposed edits.*Version two/);
  assert.match(renderToStaticMarkup(blast), /data-slot="ai-approval-blast-radius".*Class A.*Three items added/);
});

test("ApprovalGate offers only actions allowed by the receipt state and hides all actions when revoked", () => {
  function render(state: ApprovalGateState) {
    return renderToStaticMarkup(h(ApprovalGate, {
      title: "Update", state, decisions: [approve, sendBack], onDecision: noop,
      onRetry: noop, onCheckReceipt: noop, onWithdraw: noop,
    }, "Receipt summary"));
  }

  for (const [state, label] of [
    ["failed", "重试"], ["uncertain", "核对回执"], ["unknown", "核对回执"],
    ["approved", "撤回决定"], ["accepted", "撤回决定"], ["denied", "撤回决定"], ["rejected", "撤回决定"],
  ] as const) {
    const html = render(state);
    assert.match(html, new RegExp(`<button[^>]*>${label}</button>`));
    assert.doesNotMatch(html, /data-decision-id/);
  }

  for (const state of ["submitting", "checking", "withdrawing"] as const) {
    const html = render(state);
    assert.match(html, /aria-busy="true"/);
    assert.doesNotMatch(html, /<button|<textarea/);
  }

  const revoked = render("unavailable");
  assert.match(revoked, /权限已撤回.*Receipt summary/);
  assert.doesNotMatch(revoked, /<button|<textarea|ai-approval-actions/);
});


test("tool payloads show approved summaries, expose raw controls, and omit engineering suffixes", () => {
  const toolCall: AgentToolCall = { identity: { attempt: { run: { conversationId: "c", branchId: "b", runId: "r" }, attemptId: "a" }, toolCallId: "t" },
    status: "running", input: { state: "complete", text: '{"classId":"DEMO"}' } };
  const html = renderToStaticMarkup(h(ToolCallCard, { title: "Read", toolCall, inputFields: [{ label: "班级", value: "二班" }] }));
  assert.match(html, /<dt[^>]*>班级<.*<dd[^>]*>二班</);
  assert.match(html, /aria-label="输入原始数据" aria-pressed="false"/);
  assert.match(html, /aria-label="复制输入原始数据"/);
  assert.doesNotMatch(html, /classId|DEMO|（完整）/);
  assert.match(html, /data-slot="ai-motion-matrix"/);
  for (const [state, marker] of [["failed", "circle-alert"], ["output-available", "check"]] as const) {
    const terminal = renderToStaticMarkup(h(ToolCallCard, { title: "Read", state }, "Details"));
    assert.doesNotMatch(terminal, /ai-motion-matrix/);
    assert.match(terminal, new RegExp("lucide-" + marker));
    assert.match(terminal, new RegExp('aria-expanded="' + (state === "failed") + '"'));
  }
});

test("ToolChain never hides unfinished steps and only rolls up a non-empty all-success chain", () => {
  const first = { id: "read", title: "读取作答", state: "output-available" as const, children: "已读" };
  const second = { id: "score", title: "归类", state: "running" as const, children: "计算中" };
  assert.equal(renderToStaticMarkup(h(ToolChain, { steps: [] })), "");
  for (const state of ["running", "failed", "cancelled", "unknown", "approval-required"] as const) {
    const html = renderToStaticMarkup(h(ToolChain, { steps: [first, { ...second, state }], open: false }));
    assert.match(html, /data-slot="ai-tool-chain-timeline"/); assert.doesNotMatch(html, /已完成 2 步/);
  }
  const steps = [first, { ...second, state: "output-available" as const }];
  const html = renderToStaticMarkup(h(ToolChain, { steps }));
  assert.match(html, /已完成 2 步/); assert.match(html, /读取作答、归类/); assert.match(html, /aria-expanded="false"/);
  assert.doesNotMatch(html, /data-slot="ai-tool-chain-timeline"/);
  assert.match(renderToStaticMarkup(h(ToolChain, { steps, open: true })), /data-slot="ai-tool-chain-timeline"/);
});
