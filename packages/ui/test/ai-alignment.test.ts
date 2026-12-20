import assert from "node:assert/strict";
import { test } from "node:test";
import { createElement as h, type ReactElement } from "react";
import { renderToStaticMarkup as render } from "react-dom/server";
import {
  ChainOfThought, Checkpoint, CodeBlock, Queue, Reasoning, SourcesBar, StackTrace, Subagent, Terminal,
  TestResults, TodoQueue, ToolCallCard,
} from "@ole/ui/ai";
import { reasoningOpen } from "../dist/ai/primitives/reasoning-state.js";
import { outsideCitation } from "../dist/ai/primitives/source-selection.js";
import { nextTurnAnchor, remainingSpacer, turnSpacer } from "../dist/ai/primitives/turn-anchor.js";

test("a new turn anchors once, leaving saved history and subsequent row jumps alone", () => {
  assert.equal(nextTurnAnchor(undefined, "q1", false, true), undefined);
  assert.equal(nextTurnAnchor(undefined, "q1", false, false), "q1");
  assert.equal(nextTurnAnchor("q1", "q1", true, false), undefined);
  assert.equal(nextTurnAnchor("q1", "q2", true, true), "q2");
  assert.equal(nextTurnAnchor("q1", undefined, true, false), undefined);
  assert.deepEqual([40, 210, 304, 500].map(tail => turnSpacer(320, tail, 16)), [264, 94, 0, 0]);
});

test("TodoQueue partitions work without inheriting any outbound message actions", () => {
  const items = [{ id: "1", title: "完成项", status: "done" }, { id: "2", title: "未完项", status: "running" }] as const;
  const html = render(h(TodoQueue, { items }));
  assert.match(html, /待办.*未完项.*已完成.*完成项/);
  assert.doesNotMatch(html, /发送|撤回|ai-queue|继续发送/);
  assert.equal(render(h(TodoQueue, { items, scopeKey: "new", projectionKey: "old" })), "");
  const queued = render(h(Queue, { items: [{ id: "1", text: "等待发送", status: "queued" }] }));
  assert.match(queued, /等待发送/);
  assert.doesNotMatch(queued, /ai-todo-queue/);
});

test("Reasoning respects manual choices, interruption and controlled overrides", () => {
  assert.equal(reasoningOpen("complete", "streaming", false), true);
  assert.equal(reasoningOpen("streaming", "streaming", false), false);
  assert.equal(reasoningOpen("streaming", "interrupted", true), true);
  assert.equal(reasoningOpen("streaming", "complete", true), false);
  assert.equal(reasoningOpen("streaming", "complete", false, true), true);
  assert.equal(reasoningOpen("complete", "streaming", true, false), false);
  const view = { title: "摘要", children: "分析片段" };
  assert.doesNotMatch(render(h(Reasoning, { ...view, phase: "complete" })), /分析片段/);
  assert.match(render(h(Reasoning, { ...view, phase: "complete", durationMs: 3400, open: true })), /3\.4 秒.*分析片段/);
});

test("Checkpoint requests exactly the host turn on activation only", () => {
  const calls: string[] = [];
  const props = { turnId: "t2", label: "第二轮", onRestore: (turn: string) => calls.push(turn) };
  assert.match(render(h(Checkpoint, props)), /恢复到此处/);
  assert.match(render(h(Checkpoint, { ...props, actionLabel: "从这里新开对话" })), /从这里新开对话/);
  assert.match(render(h(Checkpoint, { ...props, actionLabel: " " })), /恢复到此处/);
  assert.doesNotMatch(render(h(Checkpoint, { ...props, onRestore: undefined })), /button/);
  assert.equal(render(h(Checkpoint, { ...props, access: "revoked" })), "");
  const action = (disabled: boolean) => (Checkpoint({ ...props, disabled })!.props.action as ReactElement<{onClick(): void}>).props;
  action(true).onClick();
  assert.deepEqual(calls, []);
  action(false).onClick();
  assert.deepEqual(calls, ["t2"]);
});

test("Subagent and mixed steps expose only authorized summaries and tool results", () => {
  const calls = [{ id: "call", title: "查找", state: "running" as const }];
  const props = { title: "核对", calls, state: "running" as const, result: "收到" };
  assert.match(render(h(Subagent, props)), /查找.*收到/);
  assert.doesNotMatch(render(h(Subagent, { ...props, access: "revoked" })), /核对|收到|查找/);
  assert.match(render(h(ChainOfThought, { title: "过程", defaultOpen: true, steps: [
    { kind: "tools", id: "a", title: "检索", calls }, { kind: "code", id: "b", title: "输出", code: "42" },
  ] })), /查找.*输出.*42/);
});

test("StackTrace shows exact locations and never calls the host during render", () => {
  const markup = render(h(StackTrace, { error: "异常", defaultOpen: true,
    frames: [{ name: "read()", file: "lesson.ts", line: 4, column: 2 }], onLocate: () => assert.fail() }));
  assert.match(markup, /异常.*read\(\).*lesson\.ts:4:2/);
});

test("Terminal renders escaped partial text and reports zero exit without executable actions", () => {
  const props = { command: "check", output: "<script>bad()</script>" };
  const html = render(h(Terminal, props));
  assert.match(html, /运行中/);
  assert.match(html, /<code>&lt;script&gt;bad\(\)&lt;\/script&gt;<\/code>/);
  assert.doesNotMatch(html, /<script>|<form/);
  assert.match(render(h(Terminal, { ...props, exitCode: 0 })), /退出码 0/);
});

test("TestResults counts every case and reveals failure diagnostics", () => {
  const html = render(h(TestResults, { suites: [{ id: "s", name: "套件", tests: [
    { id: "1", name: "正常", state: "passed" }, { id: "2", name: "异常", state: "failed", error: "缺少编号" },
    { id: "3", name: "略过", state: "skipped" },
  ] }] }));
  assert.match(html, /1 通过 · 1 失败 · 1 跳过.*套件.*缺少编号/);
});

test("CodeBlock handles diffs and streams without overriding legacy highlighted content", () => {
  const props = { code: "a\nb", highlighted: "旧高亮", lineNumbers: true };
  assert.match(render(h(CodeBlock, props)), /旧高亮/);
  assert.doesNotMatch(render(h(CodeBlock, { ...props, streaming: true })), /旧高亮/);
  assert.match(render(h(CodeBlock, { ...props, highlighted: null, changes: { 1: "removed", 2: "added" } })), /removed.*added/);
  assert.match(render(h(ToolCallCard, { title: "读取", disclosure: "trace", state: "failed", error: "未读到" })), /失败.*未读到/);
});

test("SourcesBar combines material anchors with safe links and filters stale projections", () => {
  const sources = ["javascript:alert(1)", "https://example.org/read", "https://stale.example.org"].map((href, i) =>
    ({ id: String(i), label: "外链" + i, href, anchors: [], projectionKey: i === 2 ? "old" : "now" }));
  const html = render(h(SourcesBar, { scopeKey: "now", defaultOpen: true, sources: [
    ...sources, { id: "m", label: "材料", anchors: [{ id: "p", label: "第 2 页" }], projectionKey: "now" },
  ] }));
  assert.match(html, /href="https:\/\/example.org\/read".*第 2 页/);
  assert.doesNotMatch(html, /外链0|javascript:|外链2|stale/);
});

test("turn takeover preserves the visible spacer and shrinks it on upward scroll or reply growth", () => {
  assert.equal(remainingSpacer(264, 320, 56), 264);
  assert.equal(remainingSpacer(264, 320, 86), 234);
  assert.equal(remainingSpacer(234, 320, 85.4), 234);
  assert.equal(remainingSpacer(234, 320, 321), 0);
});

test("citation Tab stays inside its portal bridge and dismisses on the next reference", () => {
  const element = (guard = false) => ({
    hasAttribute: (name: string) => guard && name === "data-base-ui-focus-guard",
    contains(target: Element) { return target === this; },
  }) as HTMLElement;
  const trigger = element(), popup = element(), next = element();
  assert.equal(outsideCitation(trigger, trigger, popup), false);
  assert.equal(outsideCitation(element(true), trigger, popup), false);
  assert.equal(outsideCitation(popup, trigger, popup), false);
  assert.equal(outsideCitation(next, trigger, popup), true);
  assert.equal(outsideCitation(next, trigger, null), true);
});
