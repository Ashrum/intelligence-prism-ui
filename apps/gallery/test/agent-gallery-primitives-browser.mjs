import assert from "node:assert/strict";
import { createRequire } from "node:module";
import { after, before, test } from "node:test";

const { chromium } = createRequire(import.meta.url)("playwright-core");
const base = new URL(process.env.GALLERY_URL ?? "http://127.0.0.1:5286/");
const routes = {
  thread: "?view=specimen&demo=agent#ai-message-scroller",
  message: "?view=specimen&demo=agent#ai-message",
  suggestions: "?view=specimen#ai-prompt-suggestions",
};
const canonicalIds = { thread: "ai-message-scroller", message: "ai-message", suggestions: "ai-prompt-suggestions" };
const desktop = { width: 1280, height: 800, theme: "light" };
const mobile = { width: 390, height: 844, theme: "dark", hasTouch: true };
let browser;

before(async () => {
  browser = await chromium.launch({ executablePath: process.env.GALLERY_CHROME_BIN });
});

after(async () => { await browser?.close(); });

async function visit(kind, display, run) {
  const context = await browser.newContext({
    viewport: { width: display.width, height: display.height },
    colorScheme: display.theme, hasTouch: display.hasTouch,
    reducedMotion: "reduce", permissions: ["clipboard-read", "clipboard-write"],
  });
  try {
    await context.addInitScript((theme) => localStorage.setItem("ole-gallery-theme", theme), display.theme);
    const page = await context.newPage();
    const errors = [];
    const wrongRequests = [];
    page.on("pageerror", (error) => errors.push(error.message));
    page.on("request", (request) => {
      if (new URL(request.url()).origin !== base.origin || !["GET", "HEAD"].includes(request.method())) {
        wrongRequests.push({ url: request.url(), method: request.method() });
      }
    });
    await page.goto(new URL(routes[kind], base).href);
    const frameHost = page.locator('iframe[data-gallery-embedded-stage="' + canonicalIds[kind] + '"]');
    const frame = frameHost.contentFrame();
    const surface = frame.locator('[data-agent-experience="' + kind + '"]');
    await surface.waitFor();
    await run(surface, page, frame, frameHost);
    assert.ok(await page.evaluate(() => document.documentElement.scrollWidth <= window.innerWidth + 1),
      "Agent specimen keeps the outer document inside the viewport");
    assert.ok(await frame.locator("body").evaluate(() => document.documentElement.scrollWidth <= window.innerWidth + 1),
      "Agent specimen keeps its iframe document inside the viewport");
    assert.deepEqual(wrongRequests, [], "Agent specimen only requests same-origin static resources");
    assert.deepEqual(errors, []);
  } finally {
    await context.close();
  }
}

async function selectPreset(page, frame, label, value) {
  const trigger = page.getByRole("button", { name: "场景预置" });
  if (await trigger.getAttribute("aria-expanded") !== "true") await trigger.click();
  await frame.getByRole("combobox", { name: label }).click();
  await frame.getByRole("option", { name: value, exact: true }).click();
}

async function switchVariant(page, frame, frameHost, kind, originalControl) {
  const isAgent = (href) => new URL(href, base).searchParams.get("demo") === "agent";
  assert.equal(isAgent(await frameHost.getAttribute("src")), true);
  await page.getByRole("link", { name: "切回原样例" }).click();
  await page.getByRole("link", { name: "打开通用变体" }).waitFor();
  await frame.getByRole("combobox", { name: originalControl, includeHidden: true }).waitFor({ state: "attached" });
  assert.equal(isAgent(await frameHost.getAttribute("src")), false);
  assert.equal(await frame.locator('[data-agent-experience="' + kind + '"]').count(), 0);
  await page.getByRole("link", { name: "打开通用变体" }).click();
  await frame.locator('[data-agent-experience="' + kind + '"]').waitFor();
  assert.equal(isAgent(await frameHost.getAttribute("src")), true);
}

async function visibleAnchor(viewport) {
  return viewport.evaluate((element) => {
    const top = element.getBoundingClientRect().top;
    const rows = Array.from(element.querySelectorAll("[data-message-id]"));
    const first = rows.find((row) => row.getBoundingClientRect().bottom > top);
    return {
      id: first?.dataset.messageId, offset: first?.getBoundingClientRect().top - top,
      distance: element.scrollHeight - element.clientHeight - element.scrollTop,
    };
  });
}

test("AgentThread appends outside the reader's position and resumes following by keyboard", () =>
  visit("thread", desktop, async (surface, page, frame, frameHost) => {
    const viewport = surface.getByRole("region", { name: "展陈研究对话" });
    const back = surface.getByRole("button", { name: "回到最新消息" });
    const load = surface.getByRole("button", { name: "载入复测记录" });
    assert.ok((await visibleAnchor(viewport)).distance <= 1);
    await viewport.focus();
    await viewport.press("Home");
    await back.waitFor();
    await viewport.evaluate((element) => new Promise((resolve) => {
      let attempts = 0;
      function waitForStart() {
        if (element.scrollTop <= 1 || ++attempts === 30) resolve();
        else requestAnimationFrame(waitForStart);
      }
      requestAnimationFrame(waitForStart);
    }));
    const before = await visibleAnchor(viewport);
    await load.click();
    await surface.getByText("入口复测完成。", { exact: false }).waitFor({ state: "attached" });
    const after = await visibleAnchor(viewport);
    assert.equal(after.id, before.id);
    assert.ok(Math.abs(after.offset - before.offset) <= 1);
    await back.focus();
    await page.keyboard.press("Enter");
    await back.waitFor({ state: "hidden" });
    assert.ok(await viewport.evaluate((element) => document.activeElement === element));
    await load.click();
    await surface.getByText("短墙复测完成。", { exact: false }).waitFor();
    assert.ok((await visibleAnchor(viewport)).distance <= 1);
    assert.equal(await load.isDisabled(), true);
    await selectPreset(page, frame, "会话记录", "空线程");
    await surface.getByText("还没有展陈研究记录").waitFor();
    assert.equal(await viewport.locator("[data-message-id]").count(), 0);
    await surface.getByRole("button", { name: "载入现场笔记" }).click();
    await viewport.locator("[data-message-id='placement-summary']").waitFor();
    await switchVariant(page, frame, frameHost, "thread", "会话");
  }));

test("AgentMessage reveals concrete evidence and records actions on a narrow touch viewport", () =>
  visit("message", mobile, async (surface, page, frame, frameHost) => {
    const evidence = surface.getByRole("button", { name: /现场笔记/ });
    const entrance = surface.getByText("四组访客中有三组", { exact: false });
    assert.equal(await evidence.getAttribute("aria-expanded"), "false");
    await evidence.tap();
    await entrance.waitFor();
    await surface.getByText("西窗的反光会盖住", { exact: false }).waitFor();
    assert.equal(await evidence.getAttribute("aria-expanded"), "true");
    await evidence.press("Enter");
    await entrance.waitFor({ state: "hidden" });
    await surface.getByRole("button", { name: "复制建议" }).click();
    await surface.getByRole("status").getByText("已复制布局建议").waitFor();
    assert.match(await surface.evaluate(() => navigator.clipboard.readText()), /入口只展示展名/);
    await surface.getByRole("button", { name: "采纳建议" }).tap();
    assert.equal(await surface.getByRole("button", { name: "撤回采纳" }).getAttribute("aria-pressed"), "true");
    await surface.getByRole("status").getByText("已记入布展决定").waitFor();
    await selectPreset(page, frame, "消息操作状态", "无动作");
    assert.equal(await surface.locator('[data-slot="ai-message-actions"]').count(), 0);
    await selectPreset(page, frame, "消息操作状态", "动作处理中");
    const busy = surface.getByRole("button", { name: "正在复制" });
    assert.equal(await busy.getAttribute("aria-busy"), "true");
    assert.equal(await busy.getAttribute("aria-disabled"), "true");
    await selectPreset(page, frame, "消息操作状态", "动作不可用");
    assert.equal(await surface.getByRole("button", { name: "复制建议" }).getAttribute("aria-disabled"), "true");
    await surface.getByText("此会话未授予复制权限").waitFor();
    await switchVariant(page, frame, frameHost, "message", "消息变体");
  }));

test("PromptSuggestions creates a focused draft, then separately records the sent question", () =>
  visit("suggestions", mobile, async (surface) => {
    const suggestions = surface.getByRole("list", { name: "研究建议" });
    const draft = surface.getByRole("textbox", { name: "问题草稿" });
    const send = surface.getByRole("button", { name: "发送问题" });
    const sent = surface.getByRole("article", { name: "已发送的问题" });
    assert.equal(await suggestions.getByRole("button").count(), 3);
    assert.equal(await send.isDisabled(), true);
    await suggestions.getByRole("button", { name: "把入口动线做成现场复测表" }).press("Enter");
    assert.ok(await draft.evaluate((element) => document.activeElement === element));
    assert.match(await draft.inputValue(), /门口是否积人/);
    assert.equal(await sent.count(), 0);
    await surface.getByRole("status").getByText("已填入", { exact: false }).waitFor();
    await send.tap();
    await sent.getByText("门口是否积人", { exact: false }).waitFor();
    assert.equal(await draft.inputValue(), "");
    assert.equal(await send.isDisabled(), true);
    await surface.getByRole("status").getByText("问题已发送").waitFor();
  }));
