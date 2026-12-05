import assert from "node:assert/strict";
import { mkdir, writeFile } from "node:fs/promises";
import { createRequire } from "node:module";
import { resolve } from "node:path";
import { after, before, test } from "node:test";

const { chromium } = createRequire(import.meta.url)("playwright-core");
const base = new URL(process.env.GALLERY_URL ?? "http://127.0.0.1:5288/");
const contractPath = process.env.GALLERY_CONTRACT_PATH ?? "/preview/agent-ui-contract";
const csp = process.env.GALLERY_CONTRACT_CSP === "1";
const fullGallery = process.env.GALLERY_CONTRACT_STANDALONE !== "1";
const evidence = process.env.GALLERY_EVIDENCE_DIR;
const referenceBase = process.env.GALLERY_CONTRACT_REFERENCE_URL;
const root = "[data-agent-contract]";
const browserEvidence = [];
let browser;

before(async () => {
  browser = await chromium.launch({ executablePath: process.env.GALLERY_CHROME_BIN });
  if (evidence) await mkdir(evidence, { recursive: true });
});
after(async () => {
  await browser?.close();
  if (evidence) await writeFile(resolve(evidence, "agent-contract-browser.json"), JSON.stringify(browserEvidence, null, 2) + "\n");
});

const button = (scope, name) => scope.getByRole("button", { name, exact: typeof name === "string" });
const text = async (target) => (await target.textContent())?.trim();
const json = async (scope, selector) => JSON.parse(await text(scope.locator(selector)));
const show = async (scope, value) => scope.getByText(value, { exact: typeof value === "string" }).first().waitFor();
const focused = (target) => target.evaluate((node) => node === document.activeElement);

async function chipMetrics(target) {
  const metrics = await target.evaluate((node) => {
    const css = getComputedStyle(node);
    const canvas = getComputedStyle(node.querySelector("canvas"));
    const token = (name) => css.getPropertyValue(name).trim();
    return {
      display: css.display, color: css.color, background: css.backgroundColor, align: css.alignItems,
      padding: css.paddingInlineStart, border: css.borderInlineStartWidth, radius: css.borderTopLeftRadius,
      gap: css.columnGap, canvasInline: canvas.inlineSize, canvasBlock: canvas.blockSize,
      tokens: { padding: token("--ole-spacing-8"), border: token("--ole-border-width"), radius: token("--ole-radius-pill"),
        gap: token("--ole-density-compact-inline-gap"), canvas: token("--ole-spacing-16") },
    };
  });
  assert.match(metrics.display, /^(inline-)?flex$/);
  assert.match(metrics.align, /^(flex|flow)-start$/);
  assert.equal(metrics.padding, metrics.tokens.padding);
  assert.equal(metrics.border, metrics.tokens.border);
  assert.equal(metrics.radius, metrics.tokens.radius);
  assert.equal(metrics.gap, metrics.tokens.gap);
  assert.equal(metrics.canvasInline, metrics.tokens.canvas);
  assert.equal(metrics.canvasBlock, metrics.tokens.canvas);
  return metrics;
}

async function choose(page, label, value) {
  await page.getByLabel(label, { exact: true }).click();
  await page.getByRole("option", { name: value, exact: true }).click();
}

async function disabledAttempt(target) {
  assert.equal(await target.getAttribute("aria-disabled"), "true");
  await target.press("Enter");
  await target.press("Space");
  await target.evaluate((node) => node.click());
}

const startCompletionSamples = (page) => page.evaluate(() => { window.contractCompletionPixels = []; });
const completionSamples = (page, settledPixels) => page.evaluate((expected) => {
  const frames = window.contractCompletionPixels;
  const firstAt = frames[0]?.at;
  return {
    drawn: frames.length,
    durationMs: firstAt === undefined ? 0 : frames.at(-1).at - firstAt,
    distinct: new Set(frames.map(({ pixels }) => pixels)).size,
    differingAtMs: frames.filter(({ pixels }) => pixels !== expected).map(({ at }) => Math.round(at - firstAt)),
  };
}, settledPixels);

async function pageAt(run, { theme = "light", viewport = { width: 1440, height: 900 },
  motion = csp ? "reduce" : "no-preference", fallback = false, forcedColors = "none", initial, fromMenu = false,
  sampleCompletionAtLoad = false } = {}) {
  const context = await browser.newContext({ viewport, colorScheme: theme, reducedMotion: motion, forcedColors,
    permissions: ["clipboard-read", "clipboard-write"] });
  const page = await context.newPage();
  page.setDefaultTimeout(8000);
  const errors = [];
  page.on("pageerror", (error) => errors.push(error.message));
  page.on("console", (message) => {
    if (/Content Security Policy|violates.*directive|refused.*inline/i.test(message.text())) errors.push(message.text());
  });
  await page.addInitScript(({ fallback, sampleCompletionAtLoad }) => {
    window.contractCspViolations = [];
    window.contractCanvasFrames = [];
    window.contractCompletionPixels = sampleCompletionAtLoad ? [] : null;
    window.contractInsertedStyleNonces = [];
    window.addEventListener("securitypolicyviolation", (event) => {
      window.contractCspViolations.push({ directive: event.effectiveDirective, uri: event.blockedURI });
    });
    new MutationObserver((records) => {
      for (const record of records) for (const node of record.addedNodes) {
        if (node instanceof HTMLStyleElement) window.contractInsertedStyleNonces.push(node.nonce);
      }
    }).observe(document, { childList: true, subtree: true });
    if (fallback) {
      const getContext = HTMLCanvasElement.prototype.getContext;
      HTMLCanvasElement.prototype.getContext = function (kind, ...options) {
        return kind === "2d" && this.closest(".ole-ai-task-state-chip") ? null : getContext.call(this, kind, ...options);
      };
    } else {
      const clear = CanvasRenderingContext2D.prototype.clearRect;
      CanvasRenderingContext2D.prototype.clearRect = function (...args) {
        const canvas = this.canvas;
        if (canvas.closest(rootSelector)?.closest("[data-agent-contract]")) {
          const frame = { at: performance.now(), state: canvas.parentElement.dataset.state };
          window.contractCanvasFrames.push(frame);
          const samples = window.contractCompletionPixels;
          if (samples && frame.state === "completed") {
            // ClearRect starts the draw. The microtask reads the finished raster.
            queueMicrotask(() => samples.push({ at: frame.at, pixels: canvas.toDataURL() }));
          }
        }
        return clear.apply(this, args);
      };
    }
    const rootSelector = ".ole-ai-task-state-chip";
  }, { fallback, sampleCompletionAtLoad });
  const url = new URL(contractPath, base);
  const defaultContractRoute = url.pathname.replace(/\/$/, "") === "/preview/agent-ui-contract";
  if (defaultContractRoute) url.searchParams.set("mode", "check");
  url.searchParams.set("theme", theme);
  if (initial) url.searchParams.set("state", initial);
  const report = { url: url.href, theme, viewport, motion, fallback, forcedColors, errors };
  browserEvidence.push(report);
  try {
    let response;
    if (fromMenu) {
      await page.goto(base.href);
      const link = page.getByRole("link", { name: "Agent UI 0.7.0 候选" });
      assert.equal(new URL(await link.getAttribute("href"), base).pathname, url.pathname);
      [response] = await Promise.all([page.waitForNavigation(), link.click()]);
      if (defaultContractRoute) {
        const check = page.getByRole("link", { name: "契约检查" });
        [response] = await Promise.all([page.waitForNavigation(), check.click()]);
      }
    } else {
      response = await page.goto(url.href);
    }
    assert.ok(response?.ok(), "candidate preview must load from the configured server");
    report.responseCsp = await response.headerValue("content-security-policy");
    const fixture = page.locator(root);
    await fixture.waitFor();
    assert.equal(await fixture.getAttribute("data-ole-context"), theme);
    if (csp) {
      const policy = report.responseCsp;
      for (const directive of ["default-src 'none'", "script-src 'self'", "style-src-attr 'none'", "object-src 'none'"]) {
        assert.ok(policy?.split(";").some((value) => value.trim() === directive), directive + " must be enforced by response headers");
      }
      assert.match(policy ?? "", /(?:^|;)\s*style-src 'self'(?: 'nonce-[^']+')?\s*(?:;|$)/);
      const approvedNonce = /(?:^|;)\s*style-src 'self' 'nonce-([^']+)'/.exec(policy ?? "")?.[1];
      report.initialStyleNonces = await page.locator("style").evaluateAll((nodes) => nodes.map((node) => node.nonce));
      assert.ok(report.initialStyleNonces.every((nonce) => approvedNonce !== undefined && approvedNonce === nonce));
      assert.equal(await page.evaluate(() => matchMedia("(prefers-reduced-motion: reduce)").matches), motion === "reduce");
    }
    await run(page, fixture, report);
    report.policyViolations = await page.evaluate(() => window.contractCspViolations);
    report.styleNonces = await page.locator("style").evaluateAll((nodes) => nodes.map((node) => node.nonce));
    report.insertedStyleNonces = await page.evaluate(() => window.contractInsertedStyleNonces);
    if (csp) {
      const approvedNonce = /(?:^|;)\s*style-src 'self' 'nonce-([^']+)'/.exec(report.responseCsp ?? "")?.[1];
      assert.ok([...report.styleNonces, ...report.insertedStyleNonces].every((nonce) => approvedNonce !== undefined && approvedNonce === nonce));
    }
    assert.deepEqual(report.policyViolations, []);
    assert.deepEqual(errors, []);
  } finally { await context.close(); }
}

test("preview link, stable message and reasoning, external rendering and safe downgrade", () => pageAt(async (page, fixture) => {
  const message = fixture.locator("[data-agent-message]");
  await show(message, "对照函数表");
  assert.equal(await message.locator("[data-fixture-html]").count(), 0);
  assert.match(await text(message.locator("[data-plain-reply]")), /<em.+按文本阅读<\/em>/);
  assert.equal(await text(message.locator("[data-slot=ai-code-block] strong")), "const");
  await show(message, "函数表原件.pdf");
  await show(message, "一个片段已脱敏。");
  assert.equal(await message.getAttribute("aria-label"), "一次函数回答");
  const reasoning = button(message, /解题推理/);
  assert.equal(await reasoning.getAttribute("aria-expanded"), "true");
  await reasoning.press("Space");
  assert.equal(await reasoning.getAttribute("aria-expanded"), "false");
  await button(fixture, "追加流式片段").click();
  await choose(page, "运行快照", "已确证完成");
  assert.equal(await reasoning.getAttribute("aria-expanded"), "false");
  await reasoning.press("Enter");
  await show(message, /再核对一次/);
  const footer = button(message, "切换受控推理");
  await footer.press("Tab");
  const copy = button(message, "复制授权文本");
  assert.equal(await focused(copy), true);
  await copy.press("Enter");
  assert.match(await text(fixture.locator("[data-copy-record]")), /课堂标记/);
  await page.waitForFunction(async () => await navigator.clipboard.readText() === document.querySelector("[data-copy-record]").textContent);
  const controlled = button(fixture, /参考核验/);
  assert.equal(await controlled.getAttribute("aria-expanded"), "false");
  await controlled.press("Enter");
  assert.equal(await controlled.getAttribute("aria-expanded"), "true");
  await footer.click();
  assert.equal(await controlled.getAttribute("aria-expanded"), "false");
  assert.deepEqual((await json(fixture, "[data-message-intents]"))[0], {
    kind: "copy", source: { conversationId: "functions-lesson", branchId: "lesson-branch", messageId: "lesson-reply-07" },
  });
  await copy.focus();
  for (const [choice, visibility] of [["撤销读取权限", "unreadable"], ["脱敏", "redacted"], ["固定版本失效", "unavailable"]]) {
    await choose(page, "消息权限", choice);
    assert.equal(await text(fixture.locator("[data-copy-record]")), "");
    assert.equal(await copy.count(), 0);
    assert.equal(await message.locator("[data-plain-reply], [data-host-markdown], [data-slot=ai-attachment]").count(), 0);
    assert.equal(await focused(page.getByLabel("消息权限", { exact: true })), true);
    const placeholder = message.locator("[data-message-fallback=" + visibility + "]");
    await placeholder.focus();
    assert.equal(await focused(placeholder), true);
  }
}, { fromMenu: fullGallery && !csp }));

test("flow axes, shared control lock and original intents", () => pageAt(async (page, fixture) => {
  const flow = fixture.locator("#contract-flow");
  const composer = fixture.locator("[data-composer-candidate]");
  const projection = flow.locator("[data-run-projection]");
  const attempt = { run: { conversationId: "functions-lesson", branchId: "lesson-branch", runId: "lesson-run-42" }, attemptId: "lesson-attempt-02" };
  const controls = await composer.locator("form [data-slot=ai-generation-controls] button").evaluateAll((nodes) => nodes.map((node) => node.type));
  assert.deepEqual(controls, ["button", "button"]);
  await button(composer, "停止生成").click();
  const busy = button(flow, "正在处理原操作");
  assert.equal(await busy.getAttribute("aria-busy"), "true");
  await disabledAttempt(busy);
  assert.equal(await button(composer, "正在处理原操作").getAttribute("aria-disabled"), "true");
  assert.deepEqual((await json(composer, "[data-composer-record]")).submitted, []);
  const intents = () => json(flow, "[data-generation-intents]");
  assert.deepEqual(await intents(), [{ kind: "stop-generation", attempt }]);
  await button(flow, "暂停接收").click();
  assert.equal(await projection.getAttribute("data-observation"), "paused-local");
  assert.equal(await projection.getAttribute("data-reply"), "partial");
  assert.equal(await flow.getByText("服务端停止结果待核对", { exact: true }).count(), 0);
  await choose(page, "运行快照", "本机暂停，待核对停止");
  await show(flow, "服务端停止结果待核对");
  await show(fixture.locator("[data-agent-message]"), /^已收到部分回答/);
  await button(flow, "核对停止回执").click();
  await button(composer, "恢复接收").click();
  await show(flow, "服务端停止结果待核对");
  await choose(page, "运行快照", "工具失败，仍在生成");
  await show(flow, "绘图工具失败");
  await show(flow, "正在生成");
  assert.equal(await flow.locator(".ole-ai-task-state-chip").count(), 1);
  assert.deepEqual(await intents(), [
    { kind: "stop-generation", attempt },
    { kind: "pause-receiving", run: attempt.run, observationId: "lesson-observation-04" },
    { kind: "check-stop-receipt", attempt, operationId: "stop-request-03" },
    { kind: "recover-observation", run: attempt.run, observationId: "lesson-observation-04" },
  ]);
  await choose(page, "运行快照", "原操作目标已失效");
  await show(flow, "原执行已失效");
  await disabledAttempt(button(flow, "停止生成"));
  assert.equal(await flow.locator(".ole-ai-task-state-chip").count(), 0);
  await button(flow, "核对原运行").click();
  await choose(page, "运行快照", "执行失败，可重试");
  await button(composer, "重试原执行").click();
  await button(fixture.locator("[data-agent-message]"), "重新生成原消息").click();
  assert.deepEqual(await intents(), [
    { kind: "stop-generation", attempt },
    { kind: "pause-receiving", run: attempt.run, observationId: "lesson-observation-04" },
    { kind: "check-stop-receipt", attempt, operationId: "stop-request-03" },
    { kind: "recover-observation", run: attempt.run, observationId: "lesson-observation-04" },
    { kind: "check-run-receipt", run: attempt.run },
    { kind: "retry-attempt", attempt },
    { kind: "regenerate-message", source: { conversationId: "functions-lesson", branchId: "lesson-branch", messageId: "lesson-reply-07" }, sourceVersion: "message-v4" },
  ]);
  assert.equal(await fixture.locator("[data-history-group]").count(), 3);
  assert.equal(await fixture.locator("[data-history-group] button, [data-history-group] [role=status]").count(), 0);
  await show(fixture.locator("[data-history-group=failed-history]"), /已收到的函数表仍可阅读/);
}));

test("six chip phases and independent submission, historical and approval facts", () => pageAt(async (page, fixture) => {
  const flow = fixture.locator("#contract-flow");
  const primary = flow.locator(".ole-ai-task-state-chip");
  for (const [label, state] of [
    ["已确认思考阶段", "thinking"], ["已确认检索阶段", "retrieving"], ["已确认分析阶段", "analyzing"],
    ["接收部分回答", "generating"], ["审批阻塞当前尝试", "awaiting_human"], ["已确证完成", "completed"],
  ]) {
    await choose(page, "运行快照", label);
    assert.equal(await primary.count(), 1);
    assert.equal(await primary.getAttribute("data-state"), state);
    assert.equal(await primary.getAttribute("aria-live"), null);
    if (state === "awaiting_human") {
      await show(fixture.locator("[data-approval-extended]"), "等待决定");
      assert.equal(await button(fixture.locator("[data-approval-extended]"), "批准资料").count(), 1);
    }
  }
  for (const label of ["已排队，尚无可停止尝试", "已处理，阶段未细分", "审批归属未确认", "本机连接断开",
    "正在读取本轮进度", "正在提交，尚未取得运行", "原提交结果待核对", "尚未查到原提交回执"]) {
    await choose(page, "运行快照", label);
    assert.equal(await primary.count(), 0);
  }
  assert.equal(await flow.locator("[data-run-projection]").getAttribute("data-run-phase"), null);
  await choose(page, "运行快照", "历史理解完成，答复中断");
  assert.equal(await primary.count(), 0);
  await show(flow, "回复已中断");
  await show(fixture.locator("[data-agent-message]"), /^已收到部分回答/);
  assert.equal(await flow.locator("[data-slot=ai-generation-controls]").count(), 0);
  assert.equal(await fixture.locator("[data-agent-message] [data-slot=ai-message-actions]").count(), 0);
  assert.equal(await fixture.locator("[data-approval-extended] button").count(), 0);
}, { motion: "reduce" }));

test("extended approvals emit exact intents, legacy decisions keep their separate callback", () => pageAt(async (page, fixture) => {
  const scope = fixture.locator("#contract-tools");
  const extended = scope.locator("[data-approval-extended]");
  const legacy = scope.locator("[data-approval-legacy]");
  await show(scope, "工具运行中");
  await show(scope, "函数表：1、3、5");
  assert.equal(await scope.getByText("旧状态占位", { exact: true }).count(), 0);
  assert.equal(await extended.getByRole("status").count(), 0);
  await legacy.locator("summary").click();
  assert.equal(await text(legacy.getByRole("status")), "旧审批等待决定");
  await button(legacy, "批准").click();
  assert.deepEqual(await json(legacy, "[data-legacy-intents]"), ["approve"]);
  await legacy.locator("summary").click();
  await button(extended, "拒绝资料").click();
  await show(extended, "正在提交决定");
  await button(extended, "返回匹配审批回执").click();
  await show(extended, "已拒绝");
  assert.equal(await text(extended.locator("[data-approval-counts]")), "onAction 1 · onDecision 0");
  await choose(page, "审批回执场景", "等待决定");
  await button(extended, "撤回申请").click();
  await show(extended, "正在撤回");
  for (const choice of ["决定回执待核对", "撤回回执待核对"]) {
    await choose(page, "审批回执场景", choice);
    await button(extended, "核对审批回执").click();
    await disabledAttempt(button(extended, "正在核对审批回执"));
  }
  const target = { run: { conversationId: "functions-lesson", branchId: "lesson-branch", runId: "lesson-run-42" },
    confirmationId: "teaching-material-approval", version: "approval-v3" };
  const result = () => json(extended, "[data-approval-intents]");
  assert.deepEqual(await result(), [
    { kind: "decide", target, decision: "deny" }, { kind: "withdraw", target },
    { kind: "check-approval-receipt", target, operation: "decision", operationId: "lesson-decision-08" },
    { kind: "check-approval-receipt", target, operation: "withdrawal", operationId: "lesson-withdrawal-09" },
  ]);
  for (const choice of ["决定未受理", "正在提交决定", "已批准", "执行失败", "审批不可用", "已撤回"]) {
    await choose(page, "审批回执场景", choice);
    await show(extended, choice);
  }
  await choose(page, "审批回执场景", "等待决定");
  for (const choice of ["无控制槽", "权限已撤销"]) {
    await choose(page, "审批操作权限", choice);
    assert.equal(await button(extended, "批准资料").count(), 0);
  }
  for (const choice of ["目标不可用", "操作进行中"]) {
    await choose(page, "审批操作权限", choice);
    await disabledAttempt(button(extended, "批准资料"));
  }
  assert.equal((await result()).length, 0);
  assert.equal(await text(extended.locator("[data-approval-counts]")), "onAction 0 · onDecision 0");
}));

test("one polite status batches semantic events and drops duplicates and invalidated queues", () => pageAt(async (page, fixture) => {
  const speaker = fixture.locator("[data-agent-announcer]");
  assert.equal(await fixture.locator('[role="status"][aria-live="polite"]').count(), 1);
  const composerStatus = fixture.locator("[data-composer-candidate]").getByRole("status");
  assert.ok((await composerStatus.allTextContents()).every((value) => !value.trim()));
  assert.equal(await speaker.getAttribute("aria-live"), "polite");
  assert.equal(await speaker.getAttribute("aria-atomic"), "true");
  assert.equal(await fixture.getByRole("region", { name: "教学对话记录" }).getByRole("log").getAttribute("aria-live"), "off");
  assert.equal(await speaker.evaluate((element) => element.closest("[role=log]") === null), true);
  await speaker.evaluate((name) => {
    window.contractSpeechChanges = [];
    let previous = name.textContent;
    new MutationObserver(() => {
      if (name.textContent === previous) return;
      previous = name.textContent;
      if (previous.trim()) window.contractSpeechChanges.push(previous);
    }).observe(name, { childList: true, characterData: true, subtree: true });
  });
  await page.clock.install({ time: new Date("2031-01-01T00:00:00.000Z") });
  await page.clock.pauseAt(new Date("2031-01-01T00:00:03.000Z"));
  const click = (name) => button(fixture, name).evaluate((node) => node.click());
  await click("接收同批状态");
  await page.clock.runFor(299);
  assert.equal(await text(speaker), "");
  await page.clock.runFor(1);
  const spoken = "教学资料等待批准。 绘图工具未完成。 推理已完成。";
  assert.equal(await text(speaker), spoken);
  await click("重放相同快照");
  await click("追加流式片段");
  await page.clock.runFor(510);
  assert.deepEqual(await page.evaluate(() => window.contractSpeechChanges), [spoken]);
  await click("切换会话");
  await click("接收同批状态");
  await click("切换会话");
  await page.clock.runFor(500);
  assert.equal(await text(speaker), "");
  await click("切换会话");
  const permission = page.getByLabel("消息权限", { exact: true });
  await permission.evaluate((node) => node.click());
  await page.clock.runFor(120);
  await click("接收同批状态");
  await page.getByRole("option", { name: "撤销读取权限", exact: true }).evaluate((node) => node.click());
  await page.clock.runFor(500);
  assert.equal(await text(speaker), "");
  assert.deepEqual(await page.evaluate(() => window.contractSpeechChanges), [spoken]);
  await page.clock.resume();
  const legacy = fixture.locator("[data-legacy-log]");
  await legacy.locator("summary").click();
  const oldViewport = legacy.getByRole("region", { name: "旧聊天日志" });
  const oldLog = oldViewport.getByRole("log");
  assert.equal(await oldLog.getAttribute("aria-live"), null);
  assert.equal(await oldViewport.getAttribute("tabindex"), "0");
  await oldViewport.press("Home");
  await page.waitForFunction(() => document.querySelector("[data-legacy-log] [data-slot=message-scroller-viewport]").scrollTop === 0);
  await button(legacy, "添加旧消息").click();
  assert.equal(await oldLog.getByText("旧课堂记录 8", { exact: true }).count(), 1);
}));

test("Composer submits through the form and clears only a matching accepted original draft", () => pageAt(async (page, fixture) => {
  const current = fixture.locator("[data-composer-candidate]");
  const legacy = fixture.locator("[data-composer-legacy]");
  const composer = fixture.locator("#contract-composer");
  const editor = current.getByRole("textbox", { name: "教学消息" });
  const submit = button(current, "发送教学消息");
  const form = current.locator("form");
  const record = () => json(current, "[data-composer-record]");
  assert.equal(await submit.evaluate((node) => node.type), "button");
  await form.evaluate((node) => {
    node.dataset.nativeSubmits = "0";
    node.addEventListener("submit", () => { node.dataset.nativeSubmits = String(Number(node.dataset.nativeSubmits) + 1); });
  });
  await button(current, "停止生成").click();
  await button(current, "暂停接收").press("Enter");
  assert.equal(await form.getAttribute("data-native-submits"), "0");
  assert.deepEqual((await record()).submitted, []);
  await current.locator("input[type=file]").setInputFiles({
    name: "课堂补充.pdf", mimeType: "application/pdf", buffer: Buffer.from("%PDF-demo"),
  });
  await show(current, "课堂补充.pdf");
  await submit.click();
  await show(current, "正在等待原提交回执。");
  assert.equal(await form.getAttribute("data-native-submits"), "1");
  assert.equal(await submit.isDisabled(), true);
  await editor.press("Enter");
  assert.equal((await record()).submitted.length, 1);
  assert.equal(await form.getAttribute("data-native-submits"), "1");
  await button(current, "模拟回执丢失").click();
  await show(current, "原提交受理结果待核对。");
  const original = (await record()).submitted[0];
  await editor.press("End");
  await editor.press("Space");
  await editor.press("x");
  const updated = (await record()).draft;
  assert.ok(updated.revision > original.identity.revision);
  assert.ok(updated.attachments.some((file) => file.name === "课堂补充.pdf"));
  await button(current, "核对原提交").click();
  let state = await record();
  assert.deepEqual(state.draft, updated);
  assert.deepEqual(state.received, [{ kind: "check-submission-receipt", submission: original.identity }]);
  assert.equal(state.submitted.length, 1);
  assert.ok((await current.getByRole("status").allTextContents()).every((value) => !value.includes("发送失败")));
  await form.evaluate((node) => node.requestSubmit());
  assert.equal(await form.getAttribute("data-native-submits"), "2");
  assert.equal((await record()).submitted.length, 2);
  await button(current, "返回其他身份回执").click();
  assert.deepEqual((await record()).draft, updated);

  for (const [label, preserves] of [["返回失败回执", true], ["返回匹配回执", false]]) {
    await submit.click();
    await button(current, label).click();
    state = await record();
    assert.equal(state.draft.attachments.length > 0, preserves);
    assert.equal(state.draft.parts.length > 0, preserves);
  }
  assert.equal(state.draft.revision, updated.revision + 1);
  await legacy.locator("summary").click();
  const oldEditor = legacy.getByRole("textbox", { name: "旧输入器消息" });
  await oldEditor.evaluate((element) => {
    element.dispatchEvent(new CompositionEvent("compositionstart", { bubbles: true }));
    element.dispatchEvent(new KeyboardEvent("keydown", { key: "Enter", bubbles: true, isComposing: true }));
    element.dispatchEvent(new CompositionEvent("compositionend", { bubbles: true }));
  });
  assert.equal(await text(legacy.locator("[data-legacy-submission-count]")), "调用 0 次");
  await oldEditor.press("Enter");
  const legacyFailure = legacy.getByRole("status").filter({ hasText: "发送失败，草稿已保留" });
  await legacyFailure.waitFor();
  assert.equal(await text(legacyFailure), "发送失败，草稿已保留");
  assert.equal(await text(legacy.locator("[data-legacy-submission-count]")), "调用 1 次");
  assert.equal(await composer.locator("form").count(), 2);
}));

test("fixed teaching slots separate read access and write permission and restore portal focus", () => pageAt(async (page, fixture) => {
  const domain = fixture.locator("#contract-domain");
  const composer = fixture.locator("[data-composer-candidate]");
  const launch = button(domain, "预览固定练习");
  const save = button(domain, "存入教学资料");
  await launch.press("Enter");
  const panel = page.getByRole("dialog", { name: "一次函数练习原件" });
  await panel.waitFor();
  assert.equal(await panel.evaluate((node) => node.closest("[data-agent-scope-portal]") !== null), true);
  assert.equal(await panel.evaluate((node) => node.closest("[data-ole-context]").dataset.oleContext), "dark");
  await page.keyboard.press("Escape");
  await panel.waitFor({ state: "hidden" });
  assert.equal(await focused(launch), true);
  await save.click();
  const [intent] = await json(domain, "[data-domain-intents]");
  assert.equal(intent.actionId, "save-teaching-example");
  assert.equal(intent.context.id, "linear-function-exercise");
  assert.equal(intent.context.version, "exercise-v2");
  assert.equal(intent.context.source.message.messageId, "lesson-reply-07");
  const reference = fixture.getByRole("button", { name: "课程提纲 · 第 2 版" });
  await reference.click();
  await show(fixture.locator("[data-agent-scope-portal]"), "教材第四章：一次函数。");
  await page.keyboard.press("Escape");
  await choose(page, "教学对象权限", "仅可阅读");
  assert.equal(await save.count(), 0);
  assert.equal(await launch.count(), 1);
  await show(domain, /固定练习第 2 版/);
  await button(composer, "发送教学消息").click();
  await show(composer, "当前只可阅读，草稿已保留。");
  await show(composer, "课堂记录.pdf");
  assert.deepEqual((await json(composer, "[data-composer-record]")).submitted, []);
  const editor = composer.getByRole("textbox", { name: "教学消息" });
  const publicReference = /exercise-v2|linear-function-exercise/;
  assert.match(await editor.evaluate((node) => node.outerHTML), publicReference);
  for (const label of ["读取被拒绝", "资源不可用", "固定版本失效"]) {
    await choose(page, "教学对象权限", label);
    await show(domain, "固定练习不可用。");
    assert.equal(await domain.locator("[data-domain-content], [data-domain-panel-content]").count(), 0);
    assert.deepEqual(await json(domain, "[data-domain-intents]"), []);
    assert.equal(await launch.count(), 0);
    assert.equal(await save.count(), 0);
    assert.equal(await button(composer, "发送教学消息").isDisabled(), true);
    assert.equal(await composer.getByText("一次函数练习 · 第 2 版", { exact: true }).count(), 0);
    assert.doesNotMatch(await fixture.evaluate((node) => node.outerHTML), publicReference);
  }
  await editor.press("End");
  await editor.press("y");
  assert.doesNotMatch(await fixture.evaluate((node) => node.outerHTML), publicReference);
  await choose(page, "教学对象权限", "可读可写");
  const restored = (await json(composer, "[data-composer-record]")).draft;
  assert.deepEqual(restored.parts.filter((part) => part.type === "reference"), [
    { type: "reference", id: "linear-function-exercise", version: "exercise-v2" },
  ]);
  assert.ok(restored.parts.some((part) => part.type === "text" && part.text.includes("y")));
  assert.equal(restored.attachments[0].name, "课堂记录.pdf");
}, { theme: "dark", viewport: { width: 390, height: 844 } }));

test("task chip completion animates once with preceding visible frame outside reduced motion", () => pageAt(async (page, fixture, report) => {
  const chip = fixture.locator(".ole-ai-task-state-chip");
  const canvas = chip.locator("canvas");
  await chip.scrollIntoViewIfNeeded();
  await canvas.and(page.locator("[data-canvas-ready]")).waitFor();
  await canvas.evaluate((node) => { window.contractInitialCanvas = node; });
  await startCompletionSamples(page);
  await choose(page, "运行快照", "已确证完成");
  await page.waitForFunction(() => window.contractCanvasFrames.filter((frame) => frame.state === "completed").length > 4);
  await page.waitForTimeout(410);
  const completedPixels = await canvas.evaluate((node) => node.toDataURL());
  const first = await completionSamples(page, completedPixels);
  assert.ok(first.durationMs >= 230 && first.durationMs <= 440, "observed completion animation: " + first.durationMs + " ms");
  assert.ok(first.distinct > 1 && first.differingAtMs.length > 0, "first completion changes actual pixels before settling");
  await page.waitForTimeout(140);
  assert.equal((await completionSamples(page, completedPixels)).drawn, first.drawn, "first completion stops scheduling frames");
  assert.equal(await canvas.evaluate((node) => node.toDataURL()), completedPixels);
  await choose(page, "运行快照", "接收部分回答");
  await startCompletionSamples(page);
  await choose(page, "运行快照", "已确证完成");
  await page.waitForTimeout(400);
  assert.equal(await canvas.evaluate((node) => node === window.contractInitialCanvas), true, "the attempt keeps the same canvas");
  const replay = await completionSamples(page, completedPixels);
  assert.ok(replay.drawn > 0, "the second completion must draw at least one observed frame");
  assert.deepEqual(replay.differingAtMs, [], "a replayed completion must match the settled first raster on every draw");
  await page.waitForTimeout(140);
  const replayStopsDrawing = (await completionSamples(page, completedPixels)).drawn === replay.drawn;
  assert.equal(replayStopsDrawing, true, "replay remains idle after static repainting");
  report.canvas = { first, replay, settledPixelsUnchanged: true, replayStopsDrawing };
}, { motion: "no-preference" }));

test("initial completion and reduced motion stay static, CSP fallback keeps the label", async () => {
  await pageAt(async (page, fixture, report) => {
    const chip = fixture.locator(".ole-ai-task-state-chip");
    await chip.scrollIntoViewIfNeeded();
    await show(chip, "生成已完成");
    await chip.locator(":scope > canvas[data-canvas-ready]").waitFor();
    report.chipStyle = await chipMetrics(chip);
    const canvas = chip.locator("canvas");
    const staticPixels = await canvas.evaluate((node) => node.toDataURL());
    const atLoad = await completionSamples(page, staticPixels);
    assert.ok(atLoad.drawn > 0, "the initial completed chip draws a visible raster");
    assert.deepEqual(atLoad.differingAtMs, [], "reduced motion opens with the completed raster");
    await page.waitForTimeout(160);
    assert.equal((await completionSamples(page, staticPixels)).drawn, atLoad.drawn, "initial completion stays idle");
    await choose(page, "运行快照", "接收部分回答");
    await startCompletionSamples(page);
    await choose(page, "运行快照", "已确证完成");
    await page.waitForTimeout(400);
    const subsequent = await completionSamples(page, staticPixels);
    assert.ok(subsequent.drawn > 0, "reduced motion completion draws a visible raster");
    assert.deepEqual(subsequent.differingAtMs, [], "reduced motion never morphs pixels into the completed raster");
    await page.waitForTimeout(160);
    assert.equal((await completionSamples(page, staticPixels)).drawn, subsequent.drawn, "reduced motion stays idle after repainting");
    assert.equal(await canvas.evaluate((node) => node.toDataURL()), staticPixels);
    report.canvas = { atLoad, subsequent, settledPixelsUnchanged: true, stopsDrawing: true };
  }, { initial: "completed", motion: "reduce", sampleCompletionAtLoad: true });
  await pageAt(async (page, fixture) => {
    const chip = fixture.locator(".ole-ai-task-state-chip");
    await chip.scrollIntoViewIfNeeded();
    await show(chip, "正在生成");
    assert.equal(await chip.locator("canvas").evaluate((node) => getComputedStyle(node).visibility), "hidden");
    await choose(page, "运行快照", "已确证完成");
    await show(chip, "生成已完成");
    assert.equal(await chip.locator("canvas").getAttribute("data-canvas-ready"), null);
    assert.equal(await chip.locator("canvas").evaluate((node) => getComputedStyle(node).visibility), "hidden");
    if (evidence) await page.screenshot({ path: resolve(evidence, "canvas-fallback.png"), animations: "disabled" });
  }, { fallback: true, motion: "reduce" });
  await pageAt(async (page, fixture, report) => {
    const chip = fixture.locator(".ole-ai-task-state-chip");
    await chip.scrollIntoViewIfNeeded();
    await show(chip, "正在生成");
    await choose(page, "运行快照", "已确证完成");
    await show(chip, "生成已完成");
    const canvas = chip.locator("canvas");
    assert.equal(await canvas.evaluate((node) => getComputedStyle(node).visibility), "hidden");
    assert.equal(await canvas.getAttribute("data-canvas-ready"), null);
    report.canvas = { forcedColorsFallbackLabel: await text(chip) };
    if (evidence) await page.screenshot({ path: resolve(evidence, "canvas-forced-colors.png"), animations: "disabled" });
  }, { forcedColors: "active", motion: "reduce" });
});

test("Gate B desktop and narrow light/dark evidence", { skip: !evidence }, async () => {
  const captures = [];
  for (const viewport of [{ width: 1920, height: 1080 }, { width: 1440, height: 900 }, { width: 390, height: 844 }]) {
    for (const theme of ["light", "dark"]) {
      const id = theme + "-" + viewport.width + "x" + viewport.height;
      await pageAt(async (page, fixture) => {
        await choose(page, "运行快照", "本机暂停，待核对停止");
        const flow = fixture.locator("#contract-flow");
        await show(flow, "本机接收已暂停");
        await show(flow, "未完成回复");
        await show(flow, "服务端停止结果待核对");
        await flow.scrollIntoViewIfNeeded();
        await page.screenshot({ path: resolve(evidence, id + "-paused.png"), animations: "disabled" });
        await choose(page, "运行快照", "工具失败，仍在生成");
        const confirmation = fixture.locator("[data-approval-extended]");
        await page.keyboard.press("Tab");
        await button(confirmation, "拒绝资料").focus();
        const report = await fixture.evaluate((element) => {
          const body = document.documentElement;
          const active = document.activeElement;
          const buttonRect = active.getBoundingClientRect();
          return { pageWidth: body.clientWidth, scrollWidth: body.scrollWidth, theme: element.dataset.oleContext,
            background: getComputedStyle(element).backgroundColor, ink: getComputedStyle(element).color,
            focus: { text: active.textContent.trim(), visible: active.matches(":focus-visible"),
              outline: getComputedStyle(active).outlineColor, width: buttonRect.width, height: buttonRect.height },
            live: element.querySelectorAll('[role="status"][aria-live="polite"]').length,
          };
        });
        assert.equal(report.pageWidth, report.scrollWidth);
        report.chip = await chipMetrics(fixture.locator(".ole-ai-task-state-chip"));
        assert.equal(report.focus.visible, true);
        assert.ok(report.focus.width >= 24 && report.focus.height >= 24);
        assert.equal(report.live, 1);
        await confirmation.scrollIntoViewIfNeeded();
        await page.screenshot({ path: resolve(evidence, id + "-approval-focus.png"), animations: "disabled" });
        await page.evaluate(() => window.scrollTo(0, 0));
        await page.screenshot({ path: resolve(evidence, id + "-candidate-viewport.png"), animations: "disabled" });
        await page.screenshot({ path: resolve(evidence, id + "-candidate.png"), fullPage: true, animations: "disabled" });
        captures.push({ id, url: page.url(), report });
        const reference = referenceBase ? new URL(referenceBase) : fullGallery ? base : null;
        if (!reference) return;
        const referencePage = await page.context().newPage();
        try {
          for (const specimen of ["ai-streamed-answer", "ai-generation-approval", "ai-teaching-input"]) {
            const target = new URL("preview/" + specimen, reference);
            const response = await referencePage.goto(target.href);
            assert.ok(response?.ok(), target.href);
            const referenceStage = referencePage.locator("[data-gallery-example]");
            await referenceStage.waitFor();
            const referenceTheme = await referenceStage.evaluate((node) => node.closest("[data-ole-context]")?.dataset.oleContext);
            assert.equal(referenceTheme, theme);
            await referencePage.screenshot({ path: resolve(evidence, id + "-reference-" + specimen + ".png"), animations: "disabled" });
            captures.push({ id, reference: specimen, url: referencePage.url(), theme: referenceTheme });
          }
        } finally { await referencePage.close(); }
      }, { theme, viewport, motion: "reduce" });
    }
  }
  await writeFile(resolve(evidence, "agent-contract-visual.json"), JSON.stringify(captures, null, 2) + "\n");
});
