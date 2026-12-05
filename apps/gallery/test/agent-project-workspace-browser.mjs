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
    await surface.getByRole("heading", { name: "桌面端首期交付" }).waitFor();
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
        return ["h1", "h2", "[data-project-response] p", "[data-slot=ai-prompt-attachments] [data-slot=badge] > span"].map(size);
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
      await composer.getByText("项目材料.pdf", { exact: true }).waitFor();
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
    await trace.click();
    const tool = surface.locator('[data-slot="ai-tool-call-card"][data-state="output-available"]');
    const disclosure = tool.getByRole("button", { name: /读取项目材料/ });
    assert.equal(await disclosure.getAttribute("aria-expanded"), "false");
    await disclosure.click();
    await tool.getByText(/附件恢复：弱网下附件上传失败/).waitFor();
    await disclosure.click();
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

test("regeneration, stop and approval share the dock without consuming the next draft", () =>
  visit("dark", "/preview/agent-ui-contract#contract-flow", async (page, surface) => {
    const draft = surface.getByRole("textbox", { name: "消息草稿" });
    const reply = surface.getByRole("article", { name: "回复" });
    await reply.hover();
    await reply.getByRole("button", { name: "重新生成" }).click();
    await draft.fill("请保留这一稿");
    await page.waitForFunction(() => document.querySelector("[data-agent-project-workspace]")?.getAttribute("data-project-phase") === "generating");
    const materialTool = reply.locator('[data-slot="ai-tool-call-card"][data-state="output-available"]');
    const disclosure = materialTool.getByRole("button", { name: /读取项目材料/ });
    await disclosure.waitFor();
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
    await disclosure.click();
    await materialTool.getByText(/附件恢复：弱网下附件上传失败/).waitFor();
    assert.equal(await draft.inputValue(), "请保留这一稿");
  }));
