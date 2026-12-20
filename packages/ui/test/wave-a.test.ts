import { test } from "node:test";
import assert from "node:assert/strict";
import { createElement as h } from "react";
import { renderToStaticMarkup as render } from "react-dom/server";
import { Trace, ExecutionTrace, Task, Plan, Message, AgentMessage, Branch, Questionnaire,
  InlineCitation, SourcesBar, EvidencePopover, ToolCallCard, ApprovalGate, Confirmation, ThreadOutline } from "@ole/ui/ai";

test("S1: plain trace heading, link, custom action and trigger never nest", () => {
  const Link = () => h("a", { href: "#summary" }, "summary");
  const props = { title: "标题", actions: h("button", null, "actions"), summary: h(Link) };
  assert.doesNotMatch(render(h(Trace, props)), /ai-trace-trigger/);
  const markup = render(h(Trace, props, "details"));
  assert.match(markup, /ai-trace-trigger[^>]*>.*标题.*<\/button>.*summary.*actions/);
  assert.doesNotMatch(markup, /<button[^>]*>(?:(?!<\/button>).)*<(?:a |button)/);
});

test("S2: retain only explicitly public details and discard all revoked slots", () => {
  const props = { title: "secret-title", status: "secret-status", summary: "secret-summary", actions: "secret-action", keepMounted: true };
  for (const access of ["revoked", "unverified", "unavailable"] as const) {
    assert.doesNotMatch(render(h(Trace, { ...props, access, open: true }, "secret-body")), /secret|ai-trace-trigger/);
  }
  for (const access of [undefined, "sensitive"] as const)
    assert.doesNotMatch(render(h(Trace, { ...props, access }, "secret-body")), /secret-body/);
  assert.match(render(h(Trace, { ...props, access: "public" }, "safe-body")), /safe-body/);
});

test("S2/S3: authorized retention, unique steps and precise failure mapping", () => {
  const step = { id: "alpha", title: "核对原件", status: "running" } as const;
  const props = { title: "整理", steps: [step, step, { ...step, id: "b", title: "解析" }] };
  assert.doesNotMatch(render(h(Task, { ...props, open: false })), /核对原件/);
  assert.match(render(h(Task, { ...props, open: false, access: "public" })), /核对原件/);
  assert.doesNotMatch(render(h(Plan, { ...props, access: "revoked" })), /核对原件|整理/);
  const plan = render(h(Plan, props));
  assert.equal(plan.match(/aria-current="step"/g)?.length, 1);
  assert.equal(plan.match(/核对原件/g)?.length, 1);
  assert.match(plan, /0 \/ 2/);
  assert.match(render(h(ExecutionTrace.PlanStep, { state: "completed" }, "旧调用")), /data-status="done".*已完成/);
  assert.match(render(h(Task, { title: "任务", steps: [{ ...step, status: "error" }] })), /data-status="error".*失败/);
});

test("T1: only the matching version supplies body, attachment, metadata, actions and suggestions", () => {
  const a = { id: "a", label: "first", content: "body-A", attachments: "file-A",
    actions: "act-A", metadata: "time-A", suggestions: "ask-A", scopeKey: "session-1" };
  const branch = { versions: [a, { ...a, id: "b", access: "revoked" as const }], value: "a", scopeKey: "session-1", onValueChange() {} };
  const html = render(h(AgentMessage, { branch, metadata: "stale", editor: "stale" }, "stale"));
  assert.match(html, /file-A.*body-A.*act-A.*time-A.*ask-A/);
  assert.doesNotMatch(html, /stale/);
  for (const input of [{ ...branch, value: "b" }, { ...branch, scopeKey: "session-2" }]) {
    assert.doesNotMatch(render(h(Message, { branch: input, status: "stale", messageActions: "stale" }, "stale")), /stale|-A|first/);
    assert.doesNotMatch(render(h(Branch, input)), /-A|first/);
  }
});

test("S4: a controlled questionnaire supports a separate cancel path, and denied items never render", () => {
  const never = () => assert.fail("must not submit on mount");
  const props = { items: [{ name: "q", title: "校验班级", required: true, input: { label: "补充" } }],
    value: { item: "q", answers: { q: { choices: [], text: "草稿" } } }, onConfirm: never,
    onChange: never, onCancel: never, onNewTopic: never };
  assert.match(render(h(Questionnaire, props)), /草稿.*另起话题.*取消.*确认/);
  assert.equal(render(h(Questionnaire, { ...props, access: "revoked" })), "");
});

test("S5: canonical execution state wins, ownership stays at the outer trace", () => {
  const title = "执行";
  for (const [motionState, label] of [["thinking", "思考中"], ["retrieving", "检索中"],
    ["analyzing", "分析中"], ["generating", "生成中"]] as const) {
    const html = render(h(ExecutionTrace, { title, state: "running", motionState },
      h(Task, { title, steps: [{ id: "s", title, status: "running" }] }),
      h(Plan, { title, steps: [{ id: "p", title, status: "done" }] }),
      h(ToolCallCard, { title, state: "running" })));
    assert.match(html, new RegExp('data-state="' + motionState + '"'));
    assert.match(html, new RegExp(label));
    assert.equal(html.match(/data-slot="ai-motion-matrix"/g)?.length, 1);
    assert.equal(html.match(/aria-live="polite"/g)?.length, 1);
    assert.doesNotMatch(html, /role="status"|ai-state-chip/);
  }
  for (const [state, text] of [["completed", "已完成"], ["error", "执行失败"], ["stopped", "已中断"]] as const) {
    const html = render(h(ExecutionTrace, { title, state, status: "生成中", motionState: "generating", awaitingHuman: true }));
    assert.match(html, new RegExp(text));
    assert.doesNotMatch(html, /生成中|awaiting_human|generating/);
  }
  for (const [awaitingHuman, label] of [["input", "等待补充"], ["handoff", "等待交接"], [true, "等待确认"]] as const)
    assert.match(render(h(ExecutionTrace, { title, state: "idle", awaitingHuman })), new RegExp("awaiting_human.*" + label));
  assert.doesNotMatch(render(h(ExecutionTrace, { title, state: "idle", motionState: "generating" })), /ai-motion-matrix/);
  assert.doesNotMatch(render(h(ExecutionTrace, { title, state: "running", access: "revoked" }, "secret")), /执行|secret|aria-live|canvas/);
});

test("T2: source leases remove revoked or mismatched trigger and popup slots", () => {
  const stale = { scopeKey: "new", projectionKey: "old" };
  for (const policy of [stale, { access: "revoked" as const }]) {
    assert.doesNotMatch(render(h(EvidencePopover, { ...policy, open: true },
      h(EvidencePopover.Trigger, null, "secret"), h(EvidencePopover.Content, { title: "secret" }))), /secret|trigger/);
    assert.doesNotMatch(render(h(InlineCitation, { ...policy, label: "secret", preview: "secret", portalReady: true })), /secret/);
    assert.doesNotMatch(render(h(SourcesBar, { ...policy, summary: "secret", open: true }, "secret")), /secret/);
  }
  const html = render(h(SourcesBar, { open: true, sources: [
    { id: "s", label: "secret", access: "revoked", anchors: [] }, { id: "ok", label: "public", anchors: [] }] }));
  assert.doesNotMatch(html, /secret/);
  assert.match(html, /public/);
});

test("S3: a tool decision is not an execution result and cannot cross a run boundary", () => {
  const run = { conversationId: "c", branchId: "b", runId: "r" };
  const target = { run, confirmationId: "id", version: "v" };
  const toolCall = { attempt: { run, attemptId: "attempt" }, toolCallId: "tool" };
  const base = { title: "授权", state: "approved", target } as const;
  assert.doesNotMatch(render(h(ApprovalGate, base)), /ai-tool|data-state="completed"/);
  const approved = render(h(ApprovalGate, { ...base, toolCall }));
  assert.match(approved, /ai-tool.*已批准/);
  assert.doesNotMatch(approved, /已完成|output-available/);
  assert.match(render(h(ApprovalGate, { ...base, toolCall, state: "rejected" })), /ai-tool.*已拒绝/);
  assert.doesNotMatch(render(h(ApprovalGate, { ...base, toolCall, target: { ...target, run: { ...run, branchId: "other" } } })), /ai-tool/);
  assert.doesNotMatch(render(h(Confirmation, { ...base, statusLabel: "approved", onDecision() {}, access: "revoked" }, "secret")), /secret|<button/);
  assert.doesNotMatch(render(h(ApprovalGate, { ...base, toolCall, access: "revoked", onWithdraw() {} }, "secret")), /secret|<button/);
});

test("#88: old summaries, safe fallback, Markdown escapes, literal code and symmetric wave", async () => {
  const { outlineText, tickWidth } = await import("../dist/ai/primitives/outline-text.js");
  assert.equal(outlineText(String.raw`\# **标题** [示例](https://invalid) \\\正文`), "标题 示例 正文");
  assert.equal(outlineText("`C:\\work\\one` 和 $\\alpha$ 以及 x_y"), "C:\\work\\one 和 $\\alpha$ 以及 x_y");
  assert.equal(outlineText("  ## **标题**\n  - _要点_ <em>说明</em>"), "标题 要点 说明");
  assert.equal(tickWidth(0), 28);
  assert.equal(tickWidth(44), 6);
  for (const distance of [0.1, 0.5, 1, 2.4, 4, 5, 7.25, 10]) {
    assert.equal(tickWidth(-distance), tickWidth(distance));
    assert.ok(Math.abs(tickWidth(distance) - (6 + 22 * Math.exp(-0.5 * (distance / 2.4) ** 2))) < 1e-10);
    assert.ok(tickWidth(distance) < tickWidth(distance - 0.1));
  }
  const out = render(h(ThreadOutline, { items: [
    { id: "a", state: "readable", summary: "**标题**" },
    { id: "b", state: "redacted", summary: "secret", reply: "secret", replyTitle: "secret", bookmarked: true },
    { id: "c", state: "unavailable", trailing: "secret" },
  ], onNavigate() {} }));
  assert.match(out, /第 1 轮，标题/);
  assert.doesNotMatch(out, /secret|\*\*/);
});

test("S2/S3: late scope and version mismatches cannot restore steps or decisions", () => {
  const late = { scopeKey: "b", projectionKey: "a", title: "old", access: "public", open: true } as const;
  assert.doesNotMatch(render(h(ExecutionTrace, { ...late, state: "running" }, "old")), /old|canvas/);
  assert.doesNotMatch(render(h(Plan, { ...late, steps: [] })), /old/);
  assert.doesNotMatch(render(h(ToolCallCard, { ...late, state: "failed", onRetry() {} }, "old")), /old|failed|重试/);
  const failure = render(h(ToolCallCard, { title: "失败", state: "failed", error: "请核对", onRetry() {} }));
  assert.equal(failure.match(/重试/g)?.length, 1);
  const target = { run: { conversationId: "c", branchId: "b", runId: "r" }, confirmationId: "id", version: "1" };
  const approved = { identity: { ...target, version: "2" }, state: "pending" } as const;
  const confirmation = { model: approved, controls: { onAction() {}, actions: [
    { label: "过期审批操作", intent: { kind: "decide", target, decision: "approve" }, availability: "enabled" },
  ] } } as const;
  assert.doesNotMatch(render(h(Confirmation, { title: "decision", state: "pending", statusLabel: "待核对",
    onDecision() {}, confirmation })), /过期审批操作|<button/);
  const steps = render(h(ExecutionTrace.Plan, null, h("ol", null,
    h(ExecutionTrace.PlanStep, { state: "active" }, "one"), h(ExecutionTrace.PlanStep, { state: "active" }, "two"))));
  assert.equal(steps.match(/aria-current="step"/g)?.length, 1);
  assert.match(steps, /one.*two/);
  assert.doesNotMatch(render(h(Trace, { title: "empty" }, false, null)), /ai-trace-trigger/);
});

test("#88 literal spans, inequalities and incomplete or nested Markdown destinations", async () => {
  const { outlineText } = await import("../dist/ai/primitives/outline-text.js");
  for (const [source, expected] of [
    ["$$a * b$$ 与 $x_y$", "$$a * b$$ 与 $x_y$"],
    ["```js\nconst x = a * b;\n```", "const x = a * b;"],
    ["``a ` b``", "a ` b"],
    ["若 x<y 且 z>0 成立", "若 x<y 且 z>0 成立"],
    ["List<string> 与 C:\\work\\_temp\\a.txt", "List<string> 与 C:\\work\\_temp\\a.txt"],
    ["[<b>_标题_</b>](https://invalid/path(a)) 继续", "标题 继续"],
    ["[未闭合](https://invalid 后续重要内容", "未闭合 后续重要内容"],
    ["\\[示例](https://invalid) 和 ![图][ref]", "示例 和 图"],
    [String.raw`C:\work\one 与 \(a * b\)`, String.raw`C:\work\one 与 \(a * b\)`],
  ] as const) assert.equal(outlineText(source), expected);
  assert.equal(outlineText("🌻示例", 1), "🌻");
});

test("T2 scoped source arrays require a matching row stamp, unscoped old calls stay readable", () => {
  const row = { id: "s", label: "授权来源", anchors: [] };
  assert.match(render(h(SourcesBar, { sources: [row], open: true })), /授权来源/);
  for (const stamp of [{}, { scopeKey: "old" }, { scopeKey: "new", projectionKey: "old" }])
    assert.doesNotMatch(render(h(SourcesBar, { scopeKey: "new", sources: [{ ...row, ...stamp }], open: true })), /授权来源/);
  for (const stamp of [{ scopeKey: "new" }, { projectionKey: "new" }])
    assert.match(render(h(SourcesBar, { scopeKey: "new", sources: [{ ...row, ...stamp }], open: true })), /授权来源/);
});

test("S5 nested traces have one animation and live owner, status regions stay outside buttons", () => {
  const trace = { state: "running", title: "轨迹" } as const;
  const html = render(h(ExecutionTrace, trace, h(ExecutionTrace, trace)));
  assert.equal(html.match(/aria-live="polite"/g)?.length, 1);
  assert.equal(html.match(/data-slot="ai-motion-matrix"/g)?.length, 1);
  const plan = render(h(Plan, { title: "计划", steps: [] }));
  assert.match(plan, /<\/button>.*role="status"/);
  assert.doesNotMatch(render(h(Confirmation, { title: "回执", state: "approved", onDecision() {}, statusLabel: "已批准" })),
    /ai-confirmation-actions/);
});
