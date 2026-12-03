import assert from "node:assert/strict";
import { createRequire } from "node:module";
import { after, before, test } from "node:test";

const { chromium } = createRequire(import.meta.url)("playwright-core");
const base = process.env.GALLERY_URL ?? "http://127.0.0.1:5190";
let browser;

before(async () => { browser = await chromium.launch({ executablePath: process.env.GALLERY_CHROME_BIN }); });
after(async () => { await browser?.close(); });

async function scenario(settings, run) {
  const context = await browser.newContext({ reducedMotion: "reduce", ...settings });
  try {
    const page = await context.newPage();
    page.setDefaultTimeout(6000);
    const errors = [];
    page.on("pageerror", (error) => errors.push(error.message));
    await run(page);
    assert.deepEqual(errors, []);
  } finally {
    await context.close();
  }
}

const dialogFor = (page) => page.getByRole("dialog", { name: "搜索组件", exact: true });
const triggerFor = (page) => page.getByRole("button", { name: "搜索组件", exact: true });
const searchFor = (dialog) => dialog.getByRole("combobox", { name: "搜索名称、ID、类别或关联组件", exact: true });
const resultFor = (dialog, id) => dialog.getByRole("option").and(dialog.locator(`[data-gallery-command-result="${id}"]`));

async function checkCentered(page, dialog, theme) {
  await dialog.waitFor();
  const geometry = await dialog.evaluate((node) => {
    const { left, right, top, bottom } = node.getBoundingClientRect();
    return { left, right, top, bottom, width: innerWidth, height: innerHeight,
      theme: node.closest("[data-ole-context]")?.getAttribute("data-ole-context") };
  });
  assert.ok(geometry.left >= 0 && geometry.right <= geometry.width && geometry.top >= 0 && geometry.bottom <= geometry.height);
  assert.ok(Math.abs(geometry.left + geometry.right - geometry.width) <= 2, JSON.stringify(geometry));
  assert.ok(Math.abs(geometry.top + geometry.bottom - geometry.height) <= 2, JSON.stringify(geometry));
  assert.equal(geometry.theme, theme);
  await searchFor(dialog).and(page.locator(":focus")).waitFor();
}

async function visiblyReturned(page, trigger) {
  await dialogFor(page).waitFor({ state: "hidden" });
  await trigger.and(page.locator(":focus[data-gallery-command-focus-returned]")).waitFor();
  assert.ok(await trigger.evaluate((element) => {
    const style = getComputedStyle(element);
    return element.matches(":focus-visible") || (style.outlineStyle !== "none" && parseFloat(style.outlineWidth) > 0);
  }));
}

async function isSpecimen(page, id) {
  await page.locator(`main[data-gallery-view="specimen"] [data-specimen-id="${id}"]`).waitFor();
  assert.equal(new URL(page.url()).hash, `#${id}`);
}

test("L1 pointer opens a centered light Command, matches CJK and restores visible focus after navigation", () =>
  scenario({ viewport: { width: 1440, height: 900 } }, async (page) => {
    const overview = new URL("?view=overview", base).href;
    await page.goto(overview);
    const rail = page.getByRole("navigation", { name: "组件目录", exact: true });
    const trigger = triggerFor(page);
    assert.equal(await rail.getByRole("searchbox").count(), 0);
    await trigger.click();
    const dialog = dialogFor(page);
    const search = searchFor(dialog);
    await checkCentered(page, dialog, "light");
    await page.keyboard.insertText("原消息附件");
    await resultFor(dialog, "ai-original-attachment").waitFor();
    assert.equal(page.url(), overview);
    assert.equal(await search.inputValue(), "原消息附件");
    await resultFor(dialog, "ai-original-attachment").click();
    await isSpecimen(page, "ai-original-attachment");
    await visiblyReturned(page, trigger);
    await page.goBack();
    await page.getByRole("heading", { name: "Overview", exact: true }).waitFor();
    await trigger.click();
    await searchFor(dialog).waitFor();
    assert.equal(await searchFor(dialog).inputValue(), "");
    await page.mouse.click(4, 4);
    await visiblyReturned(page, trigger);
  }));

test("Ctrl+K opens a dark Command, and ArrowDown and Enter select by a backing component", () =>
  scenario({ viewport: { width: 1280, height: 800 }, colorScheme: "dark" }, async (page) => {
    await page.goto(base);
    const dialog = dialogFor(page);
    const trigger = triggerFor(page);
    await page.keyboard.press("Control+k");
    await checkCentered(page, dialog, "dark");
    const search = searchFor(dialog);
    await search.fill("ＤｒａｗｅｒＣｈａｎｎｅｌＨｏｓｔ");
    await resultFor(dialog, "ai-conversation-directory").waitFor();
    await resultFor(dialog, "ai-question-basket").waitFor();
    await page.waitForFunction(() => document.activeElement?.hasAttribute("aria-activedescendant"));
    const before = await search.getAttribute("aria-activedescendant");
    await search.press("ArrowDown");
    const selectedId = await search.getAttribute("aria-activedescendant");
    assert.ok(selectedId && selectedId !== before);
    const selected = await dialog.getByRole("option").and(dialog.locator(`[id="${selectedId}"]`)).getAttribute("data-gallery-command-result");
    await search.press("Enter");
    await isSpecimen(page, selected);
    await visiblyReturned(page, trigger);
  }));

test("Meta+K opens from mobile Audit and the directory modal keeps its focus", () =>
  scenario({ viewport: { width: 390, height: 844 }, isMobile: true, hasTouch: true }, async (page) => {
    await page.goto(new URL("?view=audit", base).href);
    const directoryTrigger = page.getByRole("button", { name: "组件目录", exact: true });
    const drawer = page.getByRole("dialog", { name: "组件目录", exact: true });
    const trigger = triggerFor(page);
    const dialog = dialogFor(page);
    await directoryTrigger.tap();
    await drawer.waitFor();
    assert.equal(await drawer.getByRole("searchbox").count(), 0);
    await drawer.locator(":focus").waitFor();
    await page.keyboard.press("Meta+k");
    await drawer.locator(":focus").waitFor();
    assert.equal(await dialog.count(), 0);
    await page.keyboard.press("Escape");
    await drawer.waitFor({ state: "hidden" });
    await directoryTrigger.and(page.locator(":focus")).waitFor();

    await page.keyboard.press("Meta+k");
    await checkCentered(page, dialog, "light");
    const search = searchFor(dialog);
    await search.fill("不存在的组件 xyz");
    await dialog.getByRole("status").getByText("未找到匹配的样例。", { exact: true }).waitFor();
    assert.equal(await dialog.getByRole("option").count(), 0);
    await search.press("Enter");
    await dialog.waitFor();
    await search.fill("会话与输入");
    await resultFor(dialog, "ai-teaching-input").waitFor();
    await search.fill("AI-TEACHING-INPUT");
    await resultFor(dialog, "ai-teaching-input").waitFor();
    assert.equal(await dialog.getByRole("option").count(), 1);
    for (const key of ["Tab", "Tab", "Shift+Tab"]) {
      await page.keyboard.press(key);
      await dialog.locator(":focus").waitFor();
    }
    await dialog.getByRole("button", { name: "关闭组件搜索", exact: true }).tap();
    await visiblyReturned(page, trigger);
    await trigger.tap();
    await searchFor(dialog).fill("ai-teaching-input");
    await resultFor(dialog, "ai-teaching-input").tap();
    await isSpecimen(page, "ai-teaching-input");
    await visiblyReturned(page, trigger);
  }));

test("a Specimen iframe forwards untouched shortcuts without changing the Composer draft", () =>
  scenario({ viewport: { width: 1440, height: 900 } }, async (page) => {
    await page.goto(base);
    const iframe = page.locator('iframe[data-gallery-embedded-stage="ai-teaching-input"]').contentFrame();
    const editor = iframe.getByRole("textbox", { name: "消息", exact: true });
    const dialog = dialogFor(page);
    const trigger = triggerFor(page);
    await editor.fill("保留这段教学输入。");
    await editor.press("Control+k");
    await searchFor(dialog).and(page.locator(":focus")).waitFor();
    await page.keyboard.press("Escape");
    await visiblyReturned(page, trigger);
    assert.equal(await editor.innerText(), "保留这段教学输入。");
  }));

test("the workbench-search specimen handles its own shortcut and a legacy search anchor uses the current shell", () =>
  scenario({ viewport: { width: 1440, height: 900 } }, async (page) => {
    await page.goto(new URL("?view=specimen#workbench-search", base).href);
    const business = page.getByRole("button", { name: "搜索工作台页面", exact: true });
    await business.press("Control+k");
    const businessDialog = page.getByRole("dialog", { name: "搜索工作台页面", exact: true });
    await businessDialog.waitFor();
    assert.equal(await dialogFor(page).count(), 0);
    await page.keyboard.press("Escape");
    await businessDialog.waitFor({ state: "hidden" });
    await business.and(page.locator(":focus")).waitFor();

    await page.goto(new URL("?view=specimen#component-directory-search", base).href);
    const trigger = triggerFor(page);
    await searchFor(dialogFor(page)).and(page.locator(":focus")).waitFor();
    await page.keyboard.press("Escape");
    await visiblyReturned(page, trigger);
    await page.goto(new URL("components#component-directory-search", base).href);
    await page.getByRole("searchbox", { name: "查找组件、动作或场景", exact: true }).and(page.locator(":focus")).waitFor();
    assert.equal(await dialogFor(page).count(), 0);
  }));
