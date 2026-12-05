import assert from "node:assert/strict";
import { createRequire } from "node:module";
import { after, before, test } from "node:test";

const { chromium } = createRequire(import.meta.url)("playwright-core");
const base = new URL(process.env.GALLERY_URL ?? "http://127.0.0.1:5286/");
const routes = {
  thread: "?view=specimen&demo=agent#ai-message-scroller",
  message: "?view=specimen&demo=agent#ai-message",
  suggestions: "?view=specimen#ai-prompt-suggestions",
  composer: "?view=specimen&demo=agent#ai-composer",
  trace: "?view=specimen&demo=agent#ai-trace",
  tool: "?view=specimen&demo=agent#ai-tool",
};
const canonicalIds = { thread: "ai-message-scroller", message: "ai-message", suggestions: "ai-prompt-suggestions",
  composer: "ai-composer", trace: "ai-trace", tool: "ai-tool" };
const desktop = { width: 1280, height: 800, theme: "light" };
const mobile = { width: 390, height: 844, theme: "dark", hasTouch: true };
let browser;

before(async () => {
  browser = await chromium.launch({ executablePath: process.env.GALLERY_CHROME_BIN });
});

after(async () => { await browser?.close(); });

async function visit(kind, display, run, { fromLibrary = false } = {}) {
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
    const entry = fromLibrary ? "?view=library&group=agent" : routes[kind];
    await page.goto(new URL(entry, base).href);
    if (fromLibrary) await page.locator(`a[data-library-card="${canonicalIds[kind]}"]`).click();
    const frameHost = page.locator('iframe[data-gallery-embedded-stage="' + canonicalIds[kind] + '"]');
    const frame = frameHost.contentFrame();
    const kindAttribute = ["composer", "trace", "tool"].includes(kind) ? "execution" : "experience";
    const surface = frame.locator(`[data-agent-${kindAttribute}="${kind}"]`);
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
  if (label === "运行快照" || label === "工具状态") {
    await page.getByRole("combobox", { name: label }).click();
    await page.getByRole("option", { name: value, exact: true }).click();
    return;
  }
  const trigger = page.getByRole("button", { name: "场景预置" });
  if (await trigger.getAttribute("aria-expanded") !== "true") await trigger.click();
  await frame.getByRole("combobox", { name: label }).click();
  await frame.getByRole("option", { name: value, exact: true }).click();
}

async function selectAgentPreset(page, label, value) {
  await page.getByRole("combobox", { name: label }).click();
  await page.getByRole("option", { name: value, exact: true }).click();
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

test("AgentThread keeps the reading anchor while receiving new project messages", () =>
  visit("thread", desktop, async (surface, page, frame, frameHost) => {
    const viewport = surface.getByRole("region", { name: "项目材料对话" });
    const back = surface.getByRole("button", { name: "回到最新消息" });
    const load = frame.getByRole("button", { name: "载入后续消息" });
    assert.ok((await visibleAnchor(viewport)).distance <= 1);
    const context = surface.locator("[data-project-thread-footer]");
    await context.getByText("项目材料.pdf", { exact: true }).waitFor();
    await viewport.focus();
    await viewport.press("Home");
    await back.waitFor();
    const [readingBox, backBox] = await Promise.all([viewport.boundingBox(), back.boundingBox()]);
    assert.ok(readingBox && backBox && backBox.y >= readingBox.y + readingBox.height - 1,
      "the return button does not cover the reading surface");
    await viewport.evaluate((element) => new Promise((resolve) => {
      let attempts = 0;
      function waitForStart() {
        if (element.scrollTop <= 1 || ++attempts === 30) resolve();
        else requestAnimationFrame(waitForStart);
      }
      requestAnimationFrame(waitForStart);
    }));
    const initialRequest = viewport.locator('[data-message-id="project-request"]');
    await initialRequest.getByText("项目材料.pdf", { exact: true }).waitFor();
    const before = await visibleAnchor(viewport);
    assert.equal(before.id, "project-request");
    await page.getByRole("button", { name: "场景预置" }).click();
    await load.click();
    await viewport.locator('[data-message-id="shortcut-question"]').waitFor({ state: "attached" });
    const after = await visibleAnchor(viewport);
    assert.equal(after.id, before.id);
    assert.ok(Math.abs(after.offset - before.offset) <= 1);
    await back.focus();
    await page.keyboard.press("Enter");
    await back.waitFor({ state: "hidden" });
    assert.ok(await viewport.evaluate((element) => document.activeElement === element));
    await load.click();
    await viewport.getByText("普通 Enter 换行", { exact: false }).waitFor();
    assert.ok((await visibleAnchor(viewport)).distance <= 1);
    assert.equal(await load.isDisabled(), true);
    await selectPreset(page, frame, "会话记录", "空线程");
    await surface.getByText("还没有对话记录").waitFor();
    assert.equal(await viewport.locator("[data-message-id]").count(), 0);
    await surface.getByRole("button", { name: "载入对话记录" }).click();
    await viewport.locator('[data-message-id="project-summary"]').waitFor();
    await switchVariant(page, frame, frameHost, "thread", "会话");
  }));

test("AgentMessage exposes project evidence, preserves partial output, and protects the next draft", () =>
  visit("message", mobile, async (surface, page, frame, frameHost) => {
    const reply = surface.locator("[data-project-reply]");
    const trace = reply.locator('[data-slot="ai-trace-trigger"]');
    const source = reply.getByRole("button", { name: "项目材料.pdf", exact: true });
    const excerpt = frame.getByText("首期交付范围 · 资料摘录", { exact: true });
    const composer = surface.locator('[data-slot="ai-prompt-composer"]');
    const draft = composer.getByRole("textbox", { name: "下一条消息" });
    const request = surface.getByRole("article", { name: "我的消息" });
    await request.getByText("梳理这份项目材料的重点，列出待确认事项。").waitFor();
    await request.getByText("项目材料.pdf", { exact: true }).waitFor();
    assert.equal(await draft.inputValue(), "");
    const footer = reply.locator("footer");
    await reply.getByRole("heading", { name: "桌面端首期交付" }).waitFor();
    assert.equal(await source.getAttribute("aria-expanded"), "false");
    await source.tap();
    await excerpt.waitFor();
    assert.equal(await source.getAttribute("aria-expanded"), "true");
    await source.press("Escape");
    await excerpt.waitFor({ state: "hidden" });
    await trace.press("Enter");
    await reply.getByText("明确桌面端交付范围").waitFor();
    await reply.getByRole("button", { name: "复制回复" }).tap();
    await surface.getByRole("status").getByText("已复制回复").waitFor();
    assert.match(await surface.evaluate(() => navigator.clipboard.readText()), /弱网下附件上传失败/);

    const next = "下一稿：先比较两种快捷键。";
    await draft.fill(next);
    await reply.getByRole("button", { name: "编辑原消息" }).tap();
    const edit = surface.getByRole("textbox", { name: "编辑原消息草稿" });
    assert.equal(await edit.inputValue(), "梳理这份项目材料的重点，列出待确认事项。");
    await edit.fill("这次只比较快捷键。");
    await surface.getByRole("button", { name: "返回下一稿" }).tap();
    assert.equal(await draft.inputValue(), next);

    await reply.getByRole("button", { name: "重新生成" }).tap();
    await surface.locator('[data-project-reply="generating"]').waitFor();
    assert.equal(await footer.count(), 0);
    const fragment = reply.locator("[data-project-fragment]");
    await reply.locator('[data-writing="active"] [data-project-fragment]').waitFor();
    const beforeStop = await fragment.textContent();
    assert.ok(beforeStop);
    await composer.getByRole("button", { name: "停止生成" }).tap();
    await surface.locator('[data-project-reply="stopped"]').waitFor();
    await surface.getByRole("status").getByText("已停止生成，保留当前回复。").waitFor();
    const partial = await reply.locator("[data-project-finding]").allTextContents();
    assert.ok(partial.length > 0 && partial.length < 3);
    assert.equal(await draft.inputValue(), next);
    assert.equal(await trace.getAttribute("aria-expanded"), "false");
    assert.equal(await fragment.textContent(), beforeStop);
    await reply.locator('[data-writing="paused"] [data-project-fragment]').waitFor();
    assert.ok(await draft.evaluate((element) => document.activeElement === element));
    await composer.getByRole("button", { name: "继续生成" }).tap();
    await surface.locator('[data-project-reply="completed"]').waitFor();
    const completed = await reply.locator("[data-project-finding]").allTextContents();
    assert.equal(completed.length, 3);
    assert.deepEqual(completed.slice(0, partial.length), partial);
    assert.equal(await draft.inputValue(), next);
    await page.getByRole("button", { name: "无动作", exact: true }).click();
    await footer.waitFor({ state: "hidden" });
    await page.getByRole("button", { name: "动作处理中", exact: true }).click();
    const busy = reply.getByRole("button", { name: "正在复制" });
    assert.equal(await busy.getAttribute("aria-busy"), "true");
    assert.equal(await busy.getAttribute("aria-disabled"), "true");
    await page.getByRole("button", { name: "动作不可用", exact: true }).click();
    await reply.getByRole("button", { name: "复制回复" }).waitFor();
    assert.equal(await reply.getByRole("button", { name: "复制回复" }).getAttribute("aria-disabled"), "true");
    const copyDenied = reply.getByRole("button", { name: "复制回复" });
    assert.ok(await copyDenied.getAttribute("aria-describedby"));
    assert.equal(await copyDenied.evaluate((button) =>
      button.ownerDocument.getElementById(button.getAttribute("aria-describedby"))?.textContent), "此会话未授予复制权限");
    await switchVariant(page, frame, frameHost, "message", "消息变体");
  }));

test("AgentMessage keeps both turns and scopes editing and copying to the right reply", () =>
  visit("message", desktop, async (surface) => {
    const draft = surface.getByRole("textbox", { name: "下一条消息" });
    const questions = surface.getByRole("article", { name: "我的消息" });
    const replies = surface.getByRole("article", { name: "回复" });
    await draft.fill("默认发送快捷键应该怎么核对？");
    await surface.getByRole("button", { name: "发送", exact: true }).click();
    await questions.nth(1).getByText("默认发送快捷键应该怎么核对？").waitFor();
    await replies.nth(1).getByText(/如果采用|若采用/).waitFor();
    await replies.nth(0).getByText(/这份材料建议先聚焦桌面端核心链路/).waitFor();
    assert.equal(await replies.nth(0).getByRole("button", { name: "编辑原消息" }).count(), 0);
    assert.equal(await replies.nth(0).getByRole("button", { name: "重新生成" }).count(), 0);
    await replies.nth(0).hover();
    await replies.nth(0).getByRole("button", { name: "复制回复" }).click();
    assert.match(await surface.evaluate(() => navigator.clipboard.readText()), /这份材料建议先聚焦桌面端核心链路/);
    await replies.nth(1).hover();
    await replies.nth(1).getByRole("button", { name: "编辑原消息" }).click();
    assert.equal(await surface.getByRole("textbox", { name: "编辑原消息草稿" }).inputValue(), "默认发送快捷键应该怎么核对？");
  }));

test("AgentMessage shares a genuine preset from the Agent card through standalone and back", () =>
  visit("message", desktop, async (surface, page, frame, frameHost) => {
    const sheet = page.locator('[data-agent-specimen] .specimen-agent-sheet[data-slot="ruler-sheet"]');
    assert.equal(await sheet.getAttribute("data-stage-background"), "ruler");
    const ruler = sheet.locator('[data-slot="ruler-sheet-top"]');
    await ruler.waitFor();
    const viewport = await sheet.locator("[data-specimen-body]").boundingBox();
    assert.ok(viewport && Math.abs(viewport.width - 740) <= 1);
    assert.equal(await frame.locator('[data-slot="ruler-sheet"]').count(), 0);
    await page.getByRole("group", { name: "画布背景" }).getByRole("button", { name: "纯净" }).click();
    assert.equal(await sheet.getAttribute("data-stage-background"), "clean");
    await ruler.waitFor({ state: "hidden" });

    const draft = surface.getByRole("textbox", { name: "下一条消息" });
    await draft.fill("局部主题试阅的草稿应保留");
    const frameUrl = await frameHost.getAttribute("src");
    await page.getByRole("group", { name: "画布局部主题" }).getByRole("button", { name: "深色" }).click();
    await frame.locator('.gallery-embedded-document[data-ole-context="dark"]').waitFor();
    assert.equal(await frameHost.getAttribute("src"), frameUrl);
    assert.equal(await draft.inputValue(), "局部主题试阅的草稿应保留");
    await surface.getByRole("button", { name: "项目材料.pdf", exact: true }).press("Enter");
    const source = frame.locator('[data-slot="ai-evidence-popover"]:visible');
    await source.waitFor();
    assert.equal(await source.evaluate((element) => getComputedStyle(element).colorScheme), "dark");
    await page.keyboard.press("Escape");
    await source.waitFor({ state: "hidden" });

    const presets = page.getByRole("group", { name: "消息操作状态" });
    await presets.getByRole("button", { name: "可用动作", exact: true }).waitFor();
    assert.equal(await presets.getByRole("button", { name: "可用动作", exact: true }).getAttribute("aria-pressed"), "true");
    await presets.getByRole("button", { name: "动作不可用", exact: true }).click();
    const unavailable = surface.getByRole("button", { name: "复制回复", exact: true });
    await unavailable.waitFor();
    assert.equal(await unavailable.getAttribute("aria-disabled"), "true");
    assert.equal(new URL(page.url()).searchParams.get("state"), "unavailable");

    const copy = page.getByRole("button", { name: "复制预设链接" });
    await copy.click();
    await page.locator("[data-specimen-toolbar]").getByRole("status").filter({ hasText: "已复制当前预设链接。" })
      .waitFor({ state: "attached" });
    await copy.locator("svg.lucide-check").waitFor();
    const copied = new URL(await page.evaluate(() => navigator.clipboard.readText()));
    assert.equal(copied.searchParams.get("demo"), "agent");
    assert.equal(copied.searchParams.get("state"), "unavailable");
    assert.equal(copied.hash, "#ai-message");

    const previewLink = page.getByRole("link", { name: "在新窗口打开独立预览" });
    const [preview] = await Promise.all([page.waitForEvent("popup"), previewLink.click()]);
    try {
      const standalone = preview.locator('[data-agent-experience="message"]');
      await standalone.waitFor();
      assert.equal(new URL(preview.url()).searchParams.get("state"), "unavailable");
      assert.equal(await standalone.getByRole("button", { name: "复制回复", exact: true }).getAttribute("aria-disabled"), "true");
      const back = new URL(await preview.getByRole("link", { name: "返回样例详情" }).getAttribute("href"), base);
      assert.equal(back.searchParams.get("state"), "unavailable");
    } finally {
      await preview.close();
    }

    await switchVariant(page, frame, frameHost, "message", "消息变体");
    assert.equal(new URL(page.url()).searchParams.has("state"), false);
    const returnHref = await page.getByRole("link", { name: "返回画廊", exact: true }).getAttribute("href");
    assert.equal(new URL(returnHref, base).searchParams.get("group"), "agent");
  }, { fromLibrary: true }));

test("PromptSuggestions fills the editor and adds a message only after explicit send", () =>
  visit("suggestions", mobile, async (surface) => {
    const suggestions = surface.getByRole("list", { name: "提问建议" });
    const draft = surface.getByRole("textbox", { name: "消息草稿" });
    const send = surface.getByRole("button", { name: "发送", exact: true });
    const sent = surface.getByRole("region", { name: "已加入对话的消息" });
    const composer = surface.locator('[data-slot="ai-prompt-composer"]');
    assert.equal(await composer.count(), 1);
    assert.equal(await suggestions.getByRole("button").count(), 3);
    assert.equal(await send.isDisabled(), true);
    const risk = suggestions.getByRole("button", { name: "提炼附件失败风险" });
    await risk.press("Enter");
    assert.equal(await risk.getAttribute("aria-current"), "true");
    assert.ok(await draft.evaluate((element) => document.activeElement === element));
    assert.match(await draft.inputValue(), /弱网、附件上传失败与草稿恢复/);
    assert.equal(await sent.count(), 0);
    await surface.getByRole("status").getByText("已填入", { exact: false }).waitFor();
    await draft.fill((await draft.inputValue()) + " 请列出恢复步骤。");
    assert.equal(await risk.getAttribute("aria-current"), null);
    await send.tap();
    assert.equal(await risk.getAttribute("aria-current"), null);
    await sent.getByText("弱网、附件上传失败与草稿恢复", { exact: false }).waitFor();
    await sent.getByText("项目材料.pdf", { exact: true }).waitFor();
    assert.equal(await draft.inputValue(), "");
    assert.equal(await send.isDisabled(), true);
    await surface.getByRole("status").getByText("问题已加入当前对话").waitFor();
  }));

test("The three project specimens reflow at 320 CSS pixels in Dark", async () => {
  const compact = { width: 320, height: 750, theme: "dark", hasTouch: true };
  for (const kind of ["thread", "message", "suggestions"]) {
    await visit(kind, compact, async (surface) => {
      const button = surface.getByRole("button").first();
      await button.waitFor();
      const bounds = await button.boundingBox();
      assert.ok(bounds?.width >= 24 && bounds.height >= 24);
    });
  }
});

test("PromptComposer presets retain the draft, retry attachments, and pause generation", () =>
  visit("composer", desktop, async (surface, page) => {
    const composer = surface.locator('[data-slot="ai-prompt-composer"]');
    const input = composer.getByRole("textbox", { name: "消息草稿" });
    assert.equal(await composer.count(), 1);
    assert.match(await input.inputValue(), /梳理这份项目材料/);

    await page.locator('[data-preset="error"]').click();
    const retry = composer.getByRole("button", { name: "重试项目补充说明.pdf" });
    await retry.waitFor();
    const failedDraft = await input.inputValue();
    assert.equal(await composer.getByRole("button", { name: "发送", exact: true }).isDisabled(), true);
    await retry.click();
    await surface.getByRole("status").getByText(/原草稿已保留/).waitFor();
    assert.equal(await input.inputValue(), failedDraft);
    await composer.getByRole("button", { name: "移除项目材料.pdf" }).waitFor();
    await composer.getByRole("button", { name: "移除项目补充说明.pdf" }).waitFor();

    await page.locator('[data-preset="streaming"]').click();
    const partial = surface.locator("[data-project-fragment]");
    await partial.waitFor();
    const shown = await partial.textContent();
    await composer.getByText("下一条草稿", { exact: true }).waitFor();
    assert.equal(await composer.getByRole("button", { name: "追问" }).count(), 0);
    await input.fill("下一条消息还没发送");
    await composer.getByRole("button", { name: "追问" }).waitFor();
    await composer.getByRole("button", { name: "停止生成" }).click();
    assert.equal(await partial.textContent(), shown);
    assert.equal(await input.inputValue(), "下一条消息还没发送");
    await composer.getByRole("button", { name: "继续生成" }).waitFor();

    await page.locator('[data-preset="sent"]').click();
    await surface.getByRole("article", { name: "我的追问" }).waitFor();
    const turns = surface.getByRole("region", { name: "项目材料对话" }).getByRole("article");
    assert.deepEqual(await turns.evaluateAll((nodes) => nodes.map((node) => node.getAttribute("aria-label"))),
      ["我的消息", "回复", "我的追问", "回复"]);
    await turns.last().getByText(/确认前沿用现有发送规则/).waitFor();
    assert.equal(await turns.last().getByRole("heading", { name: "桌面端首期交付" }).count(), 0);
    assert.ok(await input.isEditable());
    assert.equal(await surface.getByRole("button", { name: "停止生成" }).count(), 0);
    await page.locator('[data-preset="draft"]').click();
    await input.waitFor();
    await composer.getByRole("button", { name: "选择指令" }).click();
    await composer.getByRole("textbox", { name: "消息草稿" }).press("Enter");
    assert.match(await input.inputValue(), /请梳理项目范围/);
    await input.fill("");
    await composer.getByRole("button", { name: "引用资料" }).click();
    await input.press("Enter");
    assert.match(await input.inputValue(), /@项目材料[.]pdf/);
    await composer.getByRole("button", { name: "移除项目材料.pdf" }).click();
    await composer.locator('input[type="file"]').setInputFiles({ name: "补充材料.txt", mimeType: "text/plain", buffer: Buffer.from("补充说明") });
    await composer.getByRole("button", { name: "移除补充材料.txt" }).waitFor();
    await composer.getByRole("button", { name: "发送", exact: true }).click();
    await surface.getByRole("region", { name: "项目材料对话" }).getByText("补充材料.txt", { exact: true }).waitFor();
    await composer.getByRole("button", { name: "停止生成" }).click();
  }));

test("ExecutionTrace shows counted project steps and separately collapsible queues", () =>
  visit("trace", desktop, async (surface, page) => {
    const live = surface.getByRole("button", { name: "正在检索" });
    const plan = surface.getByRole("tab", { name: "计划", exact: true });
    await surface.locator("[data-project-retrieval]").getByText(/查找第 3–4 页/).waitFor();
    assert.equal(await surface.locator("[data-project-excerpt],[data-project-response]").count(), 0);
    const planSteps = surface.getByRole("list", { name: "计划步骤" });
    await live.click();
    await plan.click();
    await surface.getByRole("button", { name: /执行计划.*已完成 0\/3/ }).waitFor();
    await planSteps.getByText("提取首期项目范围").waitFor();
    assert.equal(await planSteps.locator('[data-plan-step-status="running"]').count(), 1);
    assert.equal(await planSteps.locator('[data-plan-step-status="pending"]').count(), 2);
    assert.equal(await surface.getByText("OLE Agent", { exact: true }).count(), 0);

    await selectAgentPreset(page, "运行快照", "正在分析");
    await surface.locator('[data-project-excerpt="risk"]').getByText(/默认发送快捷键需要单独确认/).waitFor();
    assert.equal(await surface.locator("[data-project-response]").count(), 0);
    await surface.getByRole("button", { name: /执行计划.*已完成 1\/3/ }).waitFor();
    const pending = surface.getByRole("button", { name: "待办 2 项" });
    const done = surface.getByRole("button", { name: "已完成 1 项" });
    const pendingList = surface.getByRole("list", { name: "待办任务" });
    const doneList = surface.getByRole("list", { name: "已完成任务" });
    await pending.click();
    await done.click();
    assert.equal(await pendingList.getByRole("listitem").count(), 2);
    assert.equal(await doneList.getByRole("listitem").count(), 1);
    assert.equal(await doneList.locator('[data-plan-step-status="done"]').count(), 1);
    await pending.click();
    assert.equal(await pending.getAttribute("aria-expanded"), "false");
    assert.equal(await done.getAttribute("aria-expanded"), "true");

    await selectAgentPreset(page, "运行快照", "运行中，阶段待确认");
    await surface.getByText("这个运行快照的计划进度待确认。").waitFor();
    assert.equal(await surface.getByRole("button", { name: /执行计划.*已完成/ }).count(), 0);

    await selectAgentPreset(page, "运行快照", "正在生成");
    const fragment = surface.locator("[data-project-fragment]");
    await fragment.waitFor();
    assert.match(await fragment.textContent(), /弱网下附件上传失败/);
    assert.equal(await surface.locator("[data-project-response]").getByText(/需支持就地重试/).count(), 0);

    await selectAgentPreset(page, "运行快照", "已确认完成");
    const completed = surface.getByRole("button", { name: /已确认完成/ });
    assert.equal(await completed.getAttribute("aria-expanded"), "false");
    await surface.getByRole("button", { name: "项目材料.pdf · 第 3 页" }).waitFor();
    await completed.click();
    await plan.click();
    await surface.getByRole("button", { name: /执行计划.*已完成 3\/3/ }).waitFor();
    await surface.getByRole("button", { name: "已完成 3 项" }).waitFor();
    assert.equal(await surface.getByRole("button", { name: /^待办 .* 项$/ }).count(), 0);
    assert.equal(await surface.locator("[data-trace-send-rule-decision]").count(), 0);

    await selectAgentPreset(page, "运行快照", "等待人工处理");
    const waiting = surface.getByRole("region", { name: "采用 ⌘/Ctrl + Enter 发送？" });
    const chooseKeep = waiting.getByRole("button", { name: "保持现状" });
    await chooseKeep.waitFor();
    assert.equal(await surface.locator('[data-slot="ai-execution-trace"]').getAttribute("data-state"), "running");
    await chooseKeep.click();
    const kept = surface.locator('[data-trace-send-rule-decision="deny"]');
    await kept.waitFor();
    assert.match(await kept.textContent(), /保留现有发送规则/);
    const afterChoice = surface.getByRole("button", { name: /已确认完成.*保持现状/ });
    assert.equal(await afterChoice.getAttribute("aria-expanded"), "false");
    assert.equal(await chooseKeep.count(), 0);

    await selectAgentPreset(page, "运行快照", "历史回复已完成");
    await surface.getByRole("button", { name: /历史回复已完成/ }).waitFor();
    assert.equal(await surface.locator("[data-trace-send-rule-decision]").count(), 0);
    await selectAgentPreset(page, "运行快照", "等待人工处理");
    await waiting.getByRole("button", { name: "采用组合键" }).click();
    const adopted = surface.locator('[data-trace-send-rule-decision="approve"]');
    await adopted.waitFor();
    assert.match(await adopted.textContent(), /已采用.*Enter/);
    await surface.getByRole("button", { name: /已确认完成.*采用组合键/ }).waitFor();
  }));

test("ToolCallCard separates tool state, page four evidence, and the proposed change", () =>
  visit("tool", desktop, async (surface, page) => {
    const tool = surface.locator('[data-slot="ai-tool-call-card"]');
    const trigger = tool.getByRole("button", { name: /读取项目材料/ });
    assert.match(await trigger.innerText(), /项目材料[.]pdf · 第 3–4 页 · 已取得 2 页摘录/);
    assert.equal(await trigger.getAttribute("aria-expanded"), "false");
    await trigger.click();
    await tool.getByRole("button", { name: "查看第 4 页原文摘录" }).click();
    const quote = tool.locator("blockquote");
    await quote.getByText(/默认发送快捷键需要单独确认/).waitFor();
    assert.doesNotMatch(await quote.textContent(), /支持就地重试/);
    await tool.getByRole("button", { name: "对照核对清单版本" }).click();
    await tool.getByText("附件上传失败后保留草稿，并支持就地重试。").waitFor();

    await selectAgentPreset(page, "工具状态", "调用失败");
    await surface.locator('[data-slot="ai-tool-call-card"][data-state="error"]').waitFor();
    assert.match(await trigger.innerText(), /读取超时 · 项目材料[.]pdf · 第 3–4 页 · 可重试/);
    await trigger.click();
    await tool.getByRole("button", { name: "重试读取" }).click();
    await surface.locator('[data-slot="ai-tool-call-card"][data-state="running"]').waitFor();
    assert.equal(await tool.locator('[data-slot="ai-tool-call-output"]').count(), 0);
    assert.match(await trigger.innerText(), /正在读取 项目材料[.]pdf · 第 3–4 页/);

    await selectAgentPreset(page, "工具状态", "等待确认");
    await tool.getByRole("button", { name: /等待读取授权.*第 3–4 页/ }).waitFor();
    await selectAgentPreset(page, "工具状态", "正在接收输入");
    await tool.getByRole("button", { name: /已收到文件名.*页码待接收/ }).waitFor();
  }));
