import assert from "node:assert/strict";
import { test } from "node:test";
import { createElement as h } from "react";
import { renderToStaticMarkup as render } from "react-dom/server";
import { AgentComposer, Artifact, Branch, Composer, ModelSelector, Plan, Questionnaire, Queue, Task,
  type ComposerDraft, type QueueItem } from "@ole/ui/ai";

test("SquarePaddingRight uses the decorative Lucide icon from the public entry", async () => {
  const { SquarePaddingRight } = await import("@ole/ui/icons");
  const html = render(h(SquarePaddingRight, { className: "size-4" }));
  assert.match(html, /lucide-square-padding-right/);
  assert.match(html, /aria-hidden="true"/);
  assert.match(html, /d="M17 16V8"/);
});

test("ThreadOutline only releases a requested row for scrolling keys", async () => {
  const { isOutlineScrollKey } = await import("../dist/ai/primitives/thread-outline.js");
  for (const key of ["Tab", "Escape", "Shift", "Enter", "x", "ArrowRight"]) assert.equal(isOutlineScrollKey(key), false, key);
  for (const key of ["ArrowUp", "ArrowDown", "PageUp", "PageDown", "Home", "End", " "]) assert.equal(isOutlineScrollKey(key), true, key);
});

const noop = () => {};
const denied = () => { throw new Error("No host action during rendering"); };

test("Queue separates live and held items and never renders revoked text, scope or reason", () => {
  const item: QueueItem = { id: "active", status: "queued", text: "下一题", onSteer: denied, onEdit: denied, onWithdraw: denied };
  const html = render(h(Queue, { items: [item, { ...item, id: "paused", status: "paused", onResume: denied },
    { ...item, id: "expired", scopeUnavailable: true, scopeLabel: "秘密班级", text: "秘密文本", statusReason: "秘密原因" }] }));
  assert.match(html, /发送队列/);
  assert.match(html, /暂缓发送/);
  assert.match(html, /原范围暂不可用/);
  assert.doesNotMatch(html, /秘密/);
  assert.equal(html.match(/立即发送/g)?.length, 1);
  assert.equal(html.match(/继续发送/g)?.length, 1);
  assert.equal(html.match(/aria-label="编辑待发消息"/g)?.length, 2);
  assert.equal(html.match(/aria-label="撤回待发消息"/g)?.length, 3);
  assert.match(render(h(Queue, { items: [] })), /暂无待发消息/);
});

test("Composer never offers direct send while stopping, with a blank label, or with references", () => {
  const draft: ComposerDraft = { schemaVersion: 1, revision: 0, parts: [{ type: "text", text: "继续" }], attachments: [],
    address: { scopeKey: "test", sessionId: "s", branchId: "b", draftId: "d" } };
  function show(stopping: boolean, queueLabel: string, value = draft) {
    return render(h(Composer, { draft: value, activeGeneration: { queueAsSend: true, stopping, queueLabel, onStop: denied },
      onPartsChange: denied, onSubmit: denied, resolveReference: () => null }));
  }
  assert.match(show(false, "发送入队"), /composer-queue/);
  assert.doesNotMatch(show(true, "发送入队"), /composer-queue/);
  assert.doesNotMatch(show(false, " "), /composer-queue/);
  assert.doesNotMatch(show(false, "发送入队", { ...draft, parts: [...draft.parts, { type: "reference", id: "r", version: "1" }] }), /composer-queue/);
});

test("Questionnaire accepts only controlled draft values and never calls host callbacks on mount", () => {
  const items = [{ name: "q", title: "选择", required: true, choices: [{ label: "甲", value: "a" }] },
    { name: "many", title: "多选", multiple: true, choices: [{ label: "乙", value: "b" }], input: { label: "补充" } }];
  const props = { items, onChange: denied, onConfirm: denied, onNewTopic: denied };
  const html = render(h(Questionnaire, { ...props, value: { item: "q", answers: { q: { choices: ["removed"] } } } }));
  assert.match(html, /role="radio"/);
  assert.match(html, /<button[^>]*disabled[^>]*>下一题/);
  assert.doesNotMatch(html, /跳过|<form|removed/);
  const many = render(h(Questionnaire, { ...props, value: { item: "many", answers: { many: { choices: ["b"], text: "第二稿" } } } }));
  assert.match(many, /role="checkbox"/);
  assert.match(many, /aria-checked="true"/);
  assert.match(many, /第二稿/);
  assert.match(many, /取消/);
  assert.match(many, /跳过/);
  assert.equal(render(h(Questionnaire, { ...props, value: { item: "missing", answers: {} } })), "");
});

test("Artifact renders host actions only when provided and names its independent document slot", () => {
  const html = render(h(Artifact, { title: "课件", version: "v3", status: "未保存", children: "正文内容",
    onSave: denied, onClose: denied, onCopy: denied }));
  for (const text of ["课件", "v3", "未保存", "正文内容", "保存", "关闭", "复制"]) assert.ok(html.includes(text));
  assert.doesNotMatch(html, /导出|type="submit"/);
  assert.match(html, /<aside[^>]*aria-labelledby/);
});

test("Branch follows ID across reordering, hides a lone selector and fails closed for missing IDs", () => {
  const versions = [{ id: "b", label: "第二版", content: "旧正文" }, { id: "a", label: "第一版", content: "当前正文" }];
  const props = { versions, value: "a", onValueChange: denied };
  const html = render(h(Branch, props));
  assert.match(html, /2 \/ 2/);
  assert.match(html, /当前正文/);
  assert.doesNotMatch(html, /旧正文|第二版/);
  assert.doesNotMatch(render(h(Branch, { ...props, versions: versions.slice(1) })), /切换版本/);
  assert.equal(render(h(Branch, { ...props, value: "gone" })), "");
});

test("Plan and Task expose stable step state, progress and failure", () => {
  const steps = [{ id: "a", title: "整理", status: "done" }, { id: "b", title: "复核", status: "running" }] as const;
  const html = render(h(Plan, { title: "准备讲评", steps }));
  assert.match(html, /1 \/ 2/);
  assert.match(html, /aria-current="step"/);
  assert.match(render(h(Task, { title: "复核", steps: [{ id: "e", title: "导出", status: "error" }] })), /失败/);
  assert.match(render(h(Plan, { title: "计划", steps: [] })), /暂无步骤/);
});

test("ModelSelector never silently substitutes a model and isolates effort and rule controls", () => {
  const options = [{ id: "m", label: "演示模型" }];
  const props = { groups: [{ id: "g", label: "可用", options }], value: "gone", onValueChange: denied };
  assert.match(render(h(ModelSelector, props)), /模型，未选择/);
  const setting = { value: "x", options: [{ id: "x", label: "标准" }], onValueChange: noop };
  const html = render(h(ModelSelector, { ...props, value: "m", effort: setting, rules: setting }));
  for (const text of ["模型，演示模型", "思考，标准", "规则，标准"]) assert.ok(html.includes(text));
  assert.match(render(h(ModelSelector, { ...props, groups: [] })), /<button[^>]*disabled/);
});

test("ModelSelector only renders supplied dimensions in both variants", () => {
  const option = { id: "off", label: "标准" };
  const setting = { options: [option], value: option.id, onValueChange: denied };
  const models = { groups: [{ ...setting, id: "g", label: "模型" }], value: option.id, onValueChange: denied };
  for (const variant of ["compact", "inline"] as const) {
    assert.equal(render(h(ModelSelector, { variant })), "");
    assert.equal(render(h(ModelSelector, { variant, thinkingLevels: { ...setting, options: [] } })), "");
    for (const [props, label] of [[{ models }, "模型"], [{ thinkingLevels: setting }, "思考"], [{ ruleProfiles: setting }, "规则"]] as const) {
      const html = render(h(ModelSelector, { ...props, variant }));
      assert.equal(html.match(/<button/g)?.length, 1);
      assert.ok(html.includes(`aria-label="${label}`));
      assert.doesNotMatch(html, /未选择/);
    }
    const html = render(h(ModelSelector, { variant, models, thinkingLevels: setting }));
    assert.equal(html.match(/<button/g)?.length, variant === "compact" ? 1 : 2);
    assert.doesNotMatch(html, /规则/);
  }
});

test("AgentComposer renders the shared compact selector exactly once using controls.model", () => {
  const draft: ComposerDraft = { schemaVersion: 1, revision: 0, parts: [], attachments: [],
    address: { scopeKey: "test", sessionId: "s", branchId: "b", draftId: "d" } };
  const options = [{ id: "local", label: "本地模型", efforts: [{ id: "off", label: "标准" }] }];
  const html = render(h(AgentComposer, { draft, onPartsChange: denied, onSubmit: denied, resolveReference: () => null,
    controls: { model: { options, value: "local", onChange: denied } } }));
  assert.equal(html.match(/data-slot="ai-model-selector" data-variant="compact"/g)?.length, 1);
  assert.equal(html.match(/aria-label="模型与思考"/g)?.length, 1);
  assert.match(html, /本地模型 · 标准/);
  assert.doesNotMatch(html, /规则/);
});

test("Queue uses focusable status hints and named icon actions, including stopping and redaction", () => {
  const item: QueueItem = { id: "q", status: "queued", text: "演示", onSteer: denied, onEdit: denied, onWithdraw: denied };
  const paused: QueueItem = { ...item, id: "p", status: "paused", onResume: denied, statusReason: "核对后再发送" };
  const items = [item, paused, { ...item, status: "sending", id: "s" }, { ...item, status: "locked", id: "l" }] as const;
  const html = render(h(Queue, { items }));
  assert.equal(html.match(/tabindex="0" data-queue-indicator=/g)?.length, 4);
  for (const hint of ["待发送", "已暂停 · 核对后再发送", "发送中", "已锁定"]) {
    assert.ok(html.includes('<span class="sr-only">' + hint + '</span>'));
  }
  const stopped = render(h(Queue, { items, stopping: true }));
  for (const label of ["立即发送", "继续发送", "编辑待发消息", "撤回待发消息"]) {
    assert.match(html, new RegExp('<button[^>]*aria-label="' + label + '"[^>]*><svg[^>]*aria-hidden="true"'));
    assert.ok(!html.includes('>' + label + '<'));
    const action = stopped.match(new RegExp('<button[^>]*aria-label="' + label + '"[^>]*>'))?.[0];
    assert.ok(action);
    assert.equal(action.includes('disabled=""'), ["立即发送", "继续发送"].includes(label));
  }
  assert.doesNotMatch(render(h(Queue, { items: [{ ...paused, scopeUnavailable: true }] })), /核对后再发送|演示|继续发送|编辑待发消息/);
});

test("ImagePreview is inert until opened and accepts a single original, a collection and an empty selection", async () => {
  const { Button, ImagePreview } = await import("@ole/ui");
  const src = new Blob(["file"], { type: "image/png" });
  const image = { src, alt: "原图", canDownload: denied };
  for (const images of [image, [image, image]]) {
    const html = render(h(ImagePreview, { images, initialIndex: 1, onOpenChange: denied, trigger: h(Button, {}, "查看图片") }));
    assert.match(html, /查看图片/);
    assert.match(html, /aria-haspopup="dialog"/);
    assert.doesNotMatch(html, /blob:|<img|下载原图/);
  }
  assert.equal(render(h(ImagePreview, { images: [], open: true })), "");
});

test("Questionnaire keeps cancel immediately before confirmation with a right aligned 8px gap", () => {
  const props = { items: [{ name: "q", title: "班科", required: true, input: { label: "其他回答" } }],
    value: { item: "q", answers: {} }, onChange: denied, onConfirm: denied, onNewTopic: denied };
  const html = render(h(Questionnaire, props));
  assert.match(html, /questionnaire-actions" class="[^"]*justify-end gap-2"/);
  assert.match(html, /取消<\/button><button[^>]*disabled[^>]*>确认/);
  assert.doesNotMatch(html, /ms-auto|另起话题/);
  assert.match(render(h(Questionnaire, { ...props, cancelLabel: "跳过", confirmLabel: "提交" })), /跳过.*提交/);
});

test("Message metadata shares the native footer and decorative sending marks have no second label", async () => {
  const { AgentMessage, MessageMetadata, MessageActionIcon } = await import("@ole/ui/ai");
  const { Spinner } = await import("@ole/ui");
  assert.doesNotMatch(render(h(Spinner, { "aria-hidden": true })), /role=|aria-label=/);
  assert.match(render(h(Spinner)), /role="status"/);
  assert.match(render(h(Queue, { items: [{ id: "s", text: "一", status: "sending" }] })), /role="img" aria-label="发送中"/);
  for (const align of ["start", "end"] as const) {
    const html = render(h(AgentMessage, { align, metadata: h(MessageMetadata, { children: "刚刚" }),
      messageActions: h(MessageActionIcon, { label: "阅读", onClick: denied }) }, "内容"));
    if (align === "end") {
      assert.match(html, /ai-message-footer.*items-end.*ai-message-metadata.*刚刚.*aria-label="阅读"/);
      assert.doesNotMatch(html, /ai-message-divider/);
    } else {
      assert.match(html, /ai-message-footer.*items-start.*aria-label="阅读".*ai-message-metadata.*ai-message-divider.*刚刚/);
    }
  }
});

test("empty and access-controlled metadata never advertise a divider while waiting", async () => {
  const { AgentMessage, MessageMetadata, MessageActionIcon } = await import("@ole/ui/ai");
  const actions = h(MessageActionIcon, { label: "阅读", onClick: denied });
  for (const metadata of [undefined, null, "", h("span"), h(() => null), h(MessageMetadata, { children: null })]) {
    const html = render(h(AgentMessage, { metadata, messageActions: actions }, "回复"));
    assert.doesNotMatch(html, /data-slot="ai-message-divider"/);
    assert.match(html, /data-slot="ai-message-bar"[^>]*flex-wrap/);
  }
});

test("ThreadOutline omits short threads and never exposes restricted summaries or accessories", async () => {
  const { ThreadOutline } = await import("@ole/ui/ai");
  const items = [
    { id: "a", state: "readable", summary: "比较斜率" },
    { id: "b", state: "redacted", summary: "秘密提问", trailing: "秘密附件" },
    { id: "c", state: "unavailable", summary: "失效提问", trailing: "失效附件" },
  ] as const;
  assert.equal(render(h(ThreadOutline, { items: items.slice(0, 2), onNavigate: denied })), "");
  const html = render(h(ThreadOutline, { items, onNavigate: denied }));
  assert.match(html, /第 1 轮，比较斜率/);
  assert.match(html, /第 2 轮（内容受限）.*第 3 轮（内容受限）/);
  assert.doesNotMatch(html, /秘密|失效/);
});
