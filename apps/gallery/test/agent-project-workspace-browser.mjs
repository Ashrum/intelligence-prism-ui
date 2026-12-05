import assert from "node:assert/strict";
import { mkdir } from "node:fs/promises";
import { createRequire } from "node:module";
import { resolve } from "node:path";
import { after, before, test } from "node:test";

const { chromium } = createRequire(import.meta.url)("playwright-core");
const base = new URL(process.env.GALLERY_URL ?? "http://127.0.0.1:5286/");
const evidenceDirectory = process.env.GALLERY_EVIDENCE_DIR;
let browser;

before(async () => {
  browser = await chromium.launch({ executablePath: process.env.GALLERY_CHROME_BIN });
  if (evidenceDirectory) await mkdir(evidenceDirectory, { recursive: true });
});

after(async () => { await browser?.close(); });

async function visit(theme, path, run) {
  const context = await browser.newContext({
    viewport: { width: 1440, height: 900 }, colorScheme: theme,
    reducedMotion: "reduce", permissions: ["clipboard-read", "clipboard-write"],
  });
  try {
    await context.addInitScript((value) => localStorage.setItem("ole-gallery-theme", value), theme);
    const page = await context.newPage();
    const errors = [], foreignRequests = [];
    page.on("pageerror", (error) => errors.push(error.message));
    page.on("request", (request) => {
      if (new URL(request.url()).origin !== base.origin || !["GET", "HEAD"].includes(request.method())) {
        foreignRequests.push({ url: request.url(), method: request.method() });
      }
    });
    const response = await page.goto(new URL(path, base).href);
    assert.equal(response?.status(), 200);
    const surface = page.locator("[data-agent-project-workspace]");
    await surface.getByRole("heading", { name: "项目材料", exact: true }).waitFor();
    assert.equal(await surface.getAttribute("data-ole-context"), theme);
    await run(page, surface);
    assert.deepEqual(errors, []);
    assert.deepEqual(foreignRequests, []);
  } finally {
    await context.close();
  }
}

for (const theme of ["light", "dark"]) {
  test(theme + " desktop has a full-height chat and a single docked input surface", () =>
    visit(theme, "/preview/agent-ui-contract", async (page, surface) => {
      const scroller = surface.getByRole("region", { name: "项目材料对话" });
      const question = surface.locator('[data-project-turn="person"] [data-slot="ai-message-body"]');
      const response = surface.locator("[data-project-response]");
      const composer = surface.locator('form[data-slot="ai-prompt-composer"]');
      const field = composer.getByRole("textbox", { name: "消息草稿" });
      await scroller.waitFor();
      const boxes = await Promise.all([surface.boundingBox(), scroller.boundingBox(), question.boundingBox(),
        response.boundingBox(), composer.boundingBox()]);
      const [root, viewport, bubble, reply, input] = boxes;
      assert.ok(root && viewport && bubble && reply && input);
      assert.ok(root.height >= 899 && root.height <= 901);
      assert.ok(viewport.height > 450 && viewport.y + viewport.height <= input.y + 1);
      assert.ok(bubble.x > reply.x && bubble.y < reply.y);
      const heading = surface.getByRole("heading", { name: "项目材料", exact: true });
      const [topBar, title, back] = await Promise.all([surface.locator(".project-chat-header").boundingBox(),
        heading.boundingBox(), surface.getByRole("link", { name: "返回画廊" }).boundingBox()]);
      assert.ok(topBar && title && back);
      assert.ok(Math.abs(topBar.height - 52) <= 1, "the public top bar follows the 52px product height");
      assert.ok(Math.abs(title.x - (back.x + back.width) - 8) <= 1, "the back control sits in the margin alongside the title");
      assert.ok(Math.abs(reply.x - input.x) <= 1 && Math.abs(title.x - input.x) <= 1,
        "header, reply and dock share the same reading edge");
      const typography = await surface.evaluate((element) => {
        const size = (selector) => Number.parseFloat(getComputedStyle(element.querySelector(selector)).fontSize);
        return ["h1", "h2", "[data-project-response] p", ".project-question-files .agent-gallery-attachment"].map(size);
      });
      assert.deepEqual(typography, [26, 20, 16, 12]);
      assert.ok(input.y + input.height <= 900 && input.y > 680);
      assert.equal(await composer.count(), 1);
      const shell = composer.locator('[data-slot="input-group"]');
      assert.equal(await shell.count(), 1);
      assert.ok(await shell.evaluate((element) => Number.parseFloat(getComputedStyle(element).borderTopWidth) > 0));
      assert.equal(await field.evaluate((element) => getComputedStyle(element).borderTopWidth), "0px");
      assert.equal(await surface.locator("canvas").count(), 0);
      assert.equal(await response.evaluate((element) => getComputedStyle(element.closest("article")).borderTopWidth), "0px");
      assert.equal(await field.inputValue(), "");
      const send = composer.getByRole("button", { name: "发送", exact: true });
      const [emptyField, sendControl] = await Promise.all([field.boundingBox(), send.boundingBox()]);
      assert.ok(emptyField && sendControl);
      assert.ok(Math.abs(emptyField.height - 56) <= 1, "empty input is 56 CSS pixels high");
      assert.ok(Math.abs(sendControl.width - 32) <= 1 && Math.abs(sendControl.height - 32) <= 1,
        "send control is 32 × 32 CSS pixels");
      await question.getByText("项目材料.pdf", { exact: true }).waitFor();
      await question.getByText("2.4 MB · 14 页", { exact: true }).waitFor();
      assert.doesNotMatch(await question.innerText(), /本地附件|暂不可预览/);
      assert.equal(await composer.getByText("项目材料.pdf", { exact: true }).count(), 0);
      assert.ok(await page.evaluate(() => document.documentElement.scrollHeight <= window.innerHeight + 1));
      assert.ok(await page.evaluate(() => document.documentElement.scrollWidth <= window.innerWidth + 1));
      if (evidenceDirectory) {
        await page.evaluate(() => document.fonts.ready);
        await page.screenshot({ path: resolve(evidenceDirectory, "project-chat-" + theme + ".png"), animations: "disabled" });
      }

      const message = surface.getByRole("article", { name: "回复" });
      const copy = message.getByRole("button", { name: "复制回复" });
      const actionOpacity = () => copy.evaluate((button) => {
        let opacity = 1;
        for (let element = button; element; element = element.parentElement) {
          opacity *= Number(getComputedStyle(element).opacity);
        }
        return opacity;
      });
      assert.equal(await actionOpacity(), 0, "response actions are quiet at rest");
      await message.hover();
      assert.equal(await actionOpacity(), 1, "hover reveals response actions");
      await page.mouse.move(2, 2);
      await copy.focus();
      assert.ok(await copy.evaluate((button) => button === button.ownerDocument.activeElement));
      assert.equal(await actionOpacity(), 1, "keyboard focus reveals response actions");

      await field.fill(Array.from({ length: 36 }, (_, index) => "第 " + (index + 1) + " 行：保留完整草稿").join("\n"));
      assert.ok(await send.isEnabled());
      const draftAction = await send.evaluate((button) => {
        const reference = document.createElement("span");
        reference.style.backgroundColor = "var(--ole-action-ai-bg)";
        reference.style.color = "var(--ole-action-ai-fg)";
        button.after(reference);
        const actual = getComputedStyle(button);
        const expected = getComputedStyle(reference);
        const matches = actual.backgroundColor === expected.backgroundColor && actual.color === expected.color;
        reference.remove();
        return matches;
      });
      assert.ok(draftAction, "the enabled send control uses the OLE AI action colors");
      const overflow = await field.evaluate((element) => {
        const { overflowY, resize } = getComputedStyle(element);
        element.scrollTop = element.scrollHeight;
        return {
          visible: element.clientHeight, total: element.scrollHeight, scrollTop: element.scrollTop,
          overflowY, resize,
        };
      });
      assert.equal(overflow.resize, "none");
      assert.ok(["auto", "scroll"].includes(overflow.overflowY));
      assert.ok(overflow.visible < 240 && overflow.total > overflow.visible && overflow.scrollTop > 0,
        "long drafts scroll inside the bounded textarea");
      const [expandedViewport, expandedDock] = await Promise.all([scroller.boundingBox(), composer.boundingBox()]);
      assert.ok(expandedViewport && expandedDock);
      assert.ok(expandedViewport.height > 420 && expandedViewport.y + expandedViewport.height <= expandedDock.y + 1,
        "the long draft leaves room for the thread and does not overlap it");
      assert.ok(expandedDock.y + expandedDock.height <= 901, "the long draft keeps the dock in the viewport");
      assert.ok(await page.evaluate(() => document.documentElement.scrollHeight <= window.innerHeight + 1
        && document.documentElement.scrollWidth <= window.innerWidth + 1), "the long draft creates no page overflow");
    }));
}

test("trace, source, attachment, composer menus and editing operate within the chat", () =>
  visit("light", "/preview/agent-ui-contract#contract-composer", async (page, surface) => {
    const draft = surface.getByRole("textbox", { name: "消息草稿" });
    await draft.waitFor();
    await page.waitForFunction(() => document.activeElement === document.querySelector('#contract-composer textarea'));
    const trace = surface.getByRole("button", { name: "已整理项目材料" });
    assert.equal(await trace.getAttribute("aria-expanded"), "false");
    await trace.click();
    const plan = surface.getByRole("tab", { name: "计划" });
    await plan.click();
    await surface.getByRole("region", { name: "执行计划和任务队列" }).getByText("已完成 3/3").waitFor();
    await surface.getByRole("tab", { name: "处理记录" }).click();
    const tool = surface.locator('[data-slot="ai-tool-call-card"][data-state="output-available"]');
    const disclosure = tool.getByRole("button", { name: /读取项目材料/ });
    assert.equal(await disclosure.getAttribute("aria-expanded"), "false");
    await disclosure.click();
    await tool.getByText(/附件恢复：弱网下附件上传失败/).waitFor();
    await disclosure.click();
    await trace.click();
    const source = surface.getByRole("button", { name: "项目材料.pdf", exact: true });
    await source.click();
    await page.getByText("首期交付范围 · 资料摘录").waitFor();
    await page.keyboard.press("Escape");

    const [chooser] = await Promise.all([
      page.waitForEvent("filechooser"),
      surface.getByRole("button", { name: "添加附件" }).click(),
    ]);
    await chooser.setFiles({ name: "复核说明.txt", mimeType: "text/plain", buffer: Buffer.from("用于验证本地选择。") });
    const remove = surface.getByRole("button", { name: "移除 复核说明.txt" });
    await remove.waitFor();
    await remove.click();
    assert.equal(await remove.count(), 0);

    await surface.getByRole("button", { name: "引用资料" }).click();
    await page.getByRole("option", { name: "项目材料.pdf" }).waitFor();
    await draft.press("Enter");
    assert.match(await draft.inputValue(), /@项目材料\.pdf/);
    await draft.fill("");
    await surface.getByRole("button", { name: "打开指令" }).click();
    await page.getByRole("option", { name: "总结" }).waitFor();
    await draft.press("Enter");
    assert.match(await draft.inputValue(), /请总结项目材料/);

    await draft.fill("下一稿保留");
    await surface.getByRole("article", { name: "回复" }).hover();
    await surface.getByRole("button", { name: "复制回复" }).click();
    await surface.locator('[data-slot="toast-popup"]').getByText("已复制回复").waitFor();
    assert.match(await page.evaluate(() => navigator.clipboard.readText()), /聚焦桌面端核心链路/);
    await surface.getByRole("button", { name: "编辑原消息" }).click();
    assert.match(await draft.inputValue(), /梳理这份项目材料/);
    await surface.getByRole("button", { name: "取消编辑" }).click();
    assert.equal(await draft.inputValue(), "下一稿保留");
  }));

async function currentPhaseTrace(surface, phase) {
  assert.equal(await surface.getAttribute("data-project-phase"), phase);
  const trace = surface.locator('[data-slot="ai-execution-trace"]');
  const row = trace.locator('[data-slot="ai-execution-trace-strip"]');
  assert.equal(await trace.count(), 1);
  assert.equal(await row.count(), 1);
  const trigger = trace.locator('button[data-slot="ai-trace-trigger"]').first();
  const box = await trigger.boundingBox();
  assert.ok(box?.height > 0 && box.height <= 40, "all four snapshots use the same compact disclosure");
  assert.equal(await trigger.getAttribute("aria-expanded"), "false");
  return trigger;
}

test("active snapshot thinking shows planning without source results or a reply", () =>
  visit("light", "/preview/agent-ui-contract?state=thinking", async (page, surface) => {
    const trace = await currentPhaseTrace(surface, "thinking");
    await trace.press("Enter");
    assert.equal(await trace.getAttribute("aria-expanded"), "true");
    const thinking = surface.locator("[data-project-thinking]");
    await thinking.waitFor();
    assert.equal(await thinking.locator("dt").innerText(), "处理范围");
    assert.equal(await thinking.locator("dd").innerText(), "交付范围 · 附件恢复 · 待确认项");
    assert.equal(await surface.locator("[data-project-retrieval], [data-project-excerpt], [data-project-response]").count(), 0);
  }));

test("active snapshot retrieving names the file and page range without returning results", () =>
  visit("light", "/preview/agent-ui-contract?state=retrieving", async (_page, surface) => {
    await currentPhaseTrace(surface, "retrieving");
    const retrieval = surface.locator("[data-project-retrieval]");
    await retrieval.waitFor();
    const input = await retrieval.innerText();
    assert.match(input, /项目材料\.pdf/);
    assert.match(input, /第\s*3[–-]4\s*页.*交付与恢复条款/);
    const tool = retrieval.locator('[data-slot="ai-tool-call-card"][data-state="running"]');
    await tool.getByRole("button").first().press("Enter");
    await tool.locator('[data-slot="ai-tool-call-input"]').waitFor();
    assert.equal(await surface.locator('[data-slot="ai-tool-call-output"], [data-project-excerpt], [data-project-response]').count(), 0);
  }));

test("active snapshot analyzing shows two sourced excerpts with keyboard and themed popovers", () =>
  visit("dark", "/preview/agent-ui-contract?state=analyzing", async (page, surface) => {
    await currentPhaseTrace(surface, "analyzing");
    await surface.getByRole("article", { name: "提问" }).getByText("2.4 MB · 14 页", { exact: true }).waitFor();
    assert.equal(await surface.locator("#contract-composer").getByText("项目材料.pdf", { exact: true }).count(), 0);
    const review = surface.locator("[data-project-evidence-review]");
    await review.waitFor();
    const scope = review.locator('[data-project-excerpt="scope"]');
    const risk = review.locator('[data-project-excerpt="risk"]');
    await scope.waitFor();
    await risk.waitFor();
    assert.match(await scope.innerText(), /桌面端.*通用交互/);
    assert.match(await risk.innerText(), /弱网.*附件.*草稿/);
    await review.locator("[data-project-review-question]").waitFor();
    assert.equal(await surface.locator("[data-project-response]").count(), 0);

    async function openExcerpt(excerpt, pageNumber, text, theme) {
      const source = excerpt.getByRole("button", { name: new RegExp("第\\s*" + pageNumber + "\\s*页") });
      await source.focus();
      await source.press("Enter");
      const popup = page.locator('[data-slot="ai-evidence-popover"]:visible');
      await popup.waitFor();
      const popupText = await popup.innerText();
      assert.match(popupText, /项目材料\.pdf/);
      assert.match(popupText, new RegExp("第\\s*" + pageNumber + "\\s*页"));
      assert.match(popupText, text);
      const appearance = await popup.evaluate((element) => ({
        context: element.closest("[data-ole-context]")?.getAttribute("data-ole-context"),
        scheme: getComputedStyle(element).colorScheme,
        background: getComputedStyle(element).backgroundColor,
      }));
      assert.equal(appearance.context, theme);
      assert.equal(appearance.scheme, theme);
      await page.keyboard.press("Escape");
      await popup.waitFor({ state: "hidden" });
      assert.ok(await source.evaluate((button) => button === button.ownerDocument.activeElement));
      return appearance.background;
    }

    const dark = await openExcerpt(scope, 3, /桌面端.*通用交互/, "dark");
    await surface.getByRole("button", { name: "切换浅色主题" }).click();
    const light = await openExcerpt(risk, 4, /弱网.*附件.*草稿/, "light");
    assert.notEqual(dark, light, "the source surface uses the active Gallery palette");
    assert.equal(await surface.locator("[data-project-response]").count(), 0);
  }));

test("active snapshot generating preserves the draft fragment on stop and resumes without duplicate findings", () =>
  visit("light", "/preview/agent-ui-contract?state=generating", async (_page, surface) => {
    await currentPhaseTrace(surface, "generating");
    const response = surface.locator("[data-project-response]");
    const committed = response.locator('[data-project-output="complete"]');
    const partial = response.locator('[data-project-output="partial"]');
    const fragment = partial.locator("[data-project-fragment]");
    await committed.first().waitFor();
    await partial.getByText("正在写 · 关键风险", { exact: true }).waitFor();
    const firstText = (await committed.first().innerText()).trim();
    const fragmentText = (await fragment.innerText()).trim();
    assert.ok(firstText && fragmentText);

    await surface.getByRole("button", { name: "停止生成" }).click();
    await partial.getByText("已暂停 · 关键风险", { exact: true }).waitFor();
    assert.equal(await surface.getAttribute("data-project-phase"), "stopped");
    assert.equal((await fragment.innerText()).trim(), fragmentText);
    assert.equal((await committed.first().innerText()).trim(), firstText);

    await surface.getByRole("button", { name: "继续生成" }).click();
    await surface.getByRole("button", { name: "等待确认发送规则", exact: true }).waitFor();
    assert.equal(await fragment.count(), 0);
    const findings = response.locator("[data-project-finding]");
    const keys = await findings.evaluateAll((items) => items.map((item) => item.getAttribute("data-project-finding")));
    assert.deepEqual(keys, ["scope", "risk", "decision"]);
    assert.ok((await findings.nth(1).innerText()).includes(fragmentText), "the frozen fragment becomes part of the completed risk paragraph");
    assert.equal((await committed.first().innerText()).trim(), firstText);
  }));

test("regeneration, stop and approval share the dock without consuming the next draft", () =>
  visit("dark", "/preview/agent-ui-contract#contract-flow", async (page, surface) => {
    const draft = surface.getByRole("textbox", { name: "消息草稿" });
    const reply = surface.getByRole("article", { name: "回复" });
    await reply.hover();
    await reply.getByRole("button", { name: "重新生成" }).click();
    await draft.fill("请保留这一稿");
    await page.waitForFunction(() => document.querySelector("[data-agent-project-workspace]")?.getAttribute("data-project-phase") === "generating");
    assert.equal(await reply.locator('[data-slot="ai-tool-call-card"][data-state="error"]').count(), 0);
    await surface.getByRole("button", { name: /停止/ }).click();
    assert.equal(await surface.getAttribute("data-project-phase"), "stopped");
    assert.equal(await draft.inputValue(), "请保留这一稿");
    assert.ok(await surface.locator("[data-project-finding]").count() > 0);
    await surface.getByRole("button", { name: "继续生成" }).click();
    await surface.getByRole("button", { name: "等待确认发送规则", exact: true }).waitFor();
    await surface.getByRole("button", { name: "采用组合键" }).click();
    await surface.locator('[data-project-decision="approve"]').waitFor();
    assert.ok(await draft.evaluate((element) => element === document.activeElement),
      "the dock regains focus when the decision actions are removed");
    await reply.getByRole("button", { name: "已整理项目材料" }).click();
    await reply.getByRole("tab", { name: "处理记录" }).click();
    const materialTool = reply.locator('[data-slot="ai-tool-call-card"][data-state="output-available"]');
    await materialTool.getByRole("button", { name: /读取项目材料/ }).click();
    await materialTool.getByText(/附件恢复：弱网下附件上传失败/).waitFor();
    assert.equal(await draft.inputValue(), "请保留这一稿");
  }));

test("full-height follow-up keeps the previous turn and answers the next question directly", () =>
  visit("light", "/preview/agent-ui-contract", async (page, surface) => {
    const draft = surface.getByRole("textbox", { name: "消息草稿" });
    const questions = surface.getByRole("article", { name: "提问" });
    const replies = surface.getByRole("article", { name: "回复" });
    await draft.fill("附件上传失败时，用户还能做什么？");
    await surface.getByRole("button", { name: "发送", exact: true }).click();
    await questions.nth(1).getByText("附件上传失败时，用户还能做什么？").waitFor();
    await replies.nth(1).getByText(/可就地重试失败项/).waitFor();
    await replies.nth(0).getByText(/这份材料建议先聚焦桌面端核心链路/).waitFor();
    assert.equal(await replies.nth(0).getByRole("button", { name: "编辑原消息" }).count(), 0);
    assert.equal(await replies.nth(0).getByRole("button", { name: "重新生成" }).count(), 0);
    assert.equal(await replies.nth(1).getByRole("heading", { name: "桌面端首期交付" }).count(), 0);
    await replies.nth(0).hover();
    await replies.nth(0).getByRole("button", { name: "复制回复" }).click();
    assert.match(await page.evaluate(() => navigator.clipboard.readText()), /这份材料建议先聚焦桌面端核心链路/);
  }));
