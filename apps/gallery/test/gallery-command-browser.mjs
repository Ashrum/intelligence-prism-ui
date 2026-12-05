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
const triggerFor = (page) => page.getByRole("button", { name: "搜索组件、API 或场景", exact: true });
const directoryFor = (page) => page.getByRole("dialog", { name: "组件目录", exact: true });
const searchFor = (dialog) => dialog.getByRole("combobox", { name: "搜索名称、ID、分类或关联组件", exact: true });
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
  assert.ok(Math.abs(geometry.right - geometry.left - Math.min(600, geometry.width - 32)) <= 1, JSON.stringify(geometry));
  const expectedTop = geometry.height < 448 ? 16 : Math.min(geometry.height * 0.13, 108);
  assert.ok(Math.abs(geometry.top - expectedTop) <= 1, JSON.stringify(geometry));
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

async function stageAtEntry(page) {
  const section = page.locator("main [data-specimen-id]");
  const isEngineering = await section.getAttribute("data-engineering-stage") !== null;
  const focusTarget = isEngineering ? section.getByRole("heading", {level: 1}) : section;
  await focusTarget.and(page.locator(":focus")).waitFor();
  await page.waitForFunction(() => {
    const stage = document.querySelector("[data-engineering-stage] #specimen-title, [data-specimen-framed-stage]")?.getBoundingClientRect();
    const topbar = document.querySelector('[data-slot="gallery-topbar"]')?.getBoundingClientRect();
    return stage && topbar && stage.top >= topbar.bottom - 1 && stage.top < topbar.bottom + 48;
  });
}

test("number shortcuts stay in the library when a publication code is edited twice", () =>
  scenario({ viewport: { width: 1440, height: 960 } }, async (page) => {
    const fieldUrl = new URL("?view=specimen&state=publication-code#field", base).href;
    await page.goto(fieldUrl);
    const preset = page.getByRole("button", { name: "发布编号校验", exact: true });
    const form = page.locator("[data-stage-specimen] form");
    const code = form.getByRole("textbox", { name: "发布编号", exact: true });
    const publish = form.getByRole("button", { name: "发布资料", exact: true });
    const receipt = form.getByRole("status");

    for (const value of ["ZL-2026-001", "ZL-2026-012"]) {
      await preset.click();
      await code.click();
      await page.keyboard.press("Control+a");
      await page.keyboard.type(value);
      await code.and(page.locator(":focus")).waitFor();
      assert.equal(await code.inputValue(), value);
      await publish.click();
      assert.ok((await receipt.innerText()).includes(value));
      await page.keyboard.press("2");
      assert.equal(page.url(), fieldUrl, "2 on the submit button navigated out of the field");
      await preset.click();
      await page.keyboard.press("1");
      assert.equal(page.url(), fieldUrl, "1 on the selected preset navigated out of the field");
    }

    await page.keyboard.press("?");
    const help = page.getByRole("dialog", { name: "工作台快捷键" });
    await help.waitFor();
    assert.equal(await help.getByText("日期选择器", { exact: true }).count(), 0);
    await page.keyboard.press("Escape");
    await help.waitFor({ state: "hidden" });
    for (const [key, id] of [["2", "date-picker"], ["1", "ai-teaching-input"]]) {
      await page.getByRole("link", { name: "返回画廊" }).click();
      await page.locator('main[data-gallery-view="library"]').waitFor();
      await page.keyboard.press(key);
      await isSpecimen(page, id);
    }
  }));

test("Deep links and category navigation focus the stage, with one active specimen on the continuous rail", () =>
  scenario({ viewport: { width: 1440, height: 900 } }, async (page) => {
    await page.goto(new URL("?view=specimen#ai-teaching-input", base).href);
    await stageAtEntry(page);
    const category = page.locator('[data-gallery-category="conversation-and-input"]');
    const disclosure = category.locator("button[aria-expanded]");
    const teachingInput = category.locator('[data-gallery-directory-result="ai-teaching-input"]');
    await disclosure.and(page.locator('[aria-expanded="true"]')).waitFor();
    await teachingInput.and(page.locator('[aria-current="location"]')).waitFor();
    assert.deepEqual(await teachingInput.evaluate((link) => {
      const list = link.closest("ul");
      const marker = getComputedStyle(link, "::after");
      const railStart = list.getBoundingClientRect().left;
      return [getComputedStyle(list).borderInlineStartWidth, marker.inlineSize,
        link.getBoundingClientRect().left + parseFloat(getComputedStyle(link).borderInlineStartWidth) + parseFloat(marker.left) - railStart];
    }), ["1px", "2px", 0]);
    assert.equal(await teachingInput.innerText(), "教学输入与草稿");
    await category.locator('[data-gallery-directory-result="ai-conversation-directory"]').press("Tab");
    await teachingInput.and(page.locator(":focus-visible")).waitFor();
    const full = "教学输入、澄清与附件草稿恢复";
    assert.equal(await teachingInput.getAttribute("title"), full);
    await page.getByRole("tooltip").filter({ hasText: full }).waitFor();
    await disclosure.press("Enter");
    await teachingInput.waitFor({ state: "hidden" });
    await disclosure.press("Enter");
    await teachingInput.waitFor();
    const next = category.locator("a[data-gallery-directory-result]:not([aria-current])").first();
    const id = await next.getAttribute("data-gallery-directory-result");
    await next.press("Enter");
    await isSpecimen(page, id);
    await stageAtEntry(page);
    await category.locator(`[data-gallery-directory-result="${id}"][aria-current="location"]`).waitFor();
  }));

test("The Library category chip keeps keyboard focus while its URL and card grid update", () =>
  scenario({ viewport: { width: 1440, height: 900 } }, async (page) => {
    await page.goto(base);
    const chips = page.locator(".gallery-library-categories");
    const chip = chips.getByRole("button", { name: "Agent 与工作台", exact: true });
    await chip.press("Enter");
    await page.waitForURL((url) => url.searchParams.get("view") === "library" && url.hash === "#library-agent-workbench");
    await page.evaluate(() => new Promise((resolve) => requestAnimationFrame(() => requestAnimationFrame(resolve))));
    assert.equal(await chip.getAttribute("aria-pressed"), "true");
    assert.equal(await chip.evaluate((node) => document.activeElement === node), true);
  }));

test("The dark sidebar keeps long specimen labels on one line and separates hover from selection", () =>
  scenario({ viewport: { width: 1440, height: 900 }, colorScheme: "dark" }, async (page) => {
    await page.goto(new URL("?view=specimen#data-textures", base).href);
    const rail = page.getByRole("complementary", { name: "组件目录", exact: true });
    const item = rail.locator('[data-gallery-directory-result="data-textures"][aria-current="location"]');
    await stageAtEntry(page);
    await page.evaluate(() => document.fonts.ready);
    assert.equal(await item.getAttribute("title"), "图表加载与刷新 · 再考结果");
    const selected = await item.evaluate((link) => {
      const label = link.firstElementChild;
      const style = getComputedStyle(label);
      return { oneLine: style.whiteSpace === "nowrap", ellipsis: style.textOverflow, fill: getComputedStyle(link).backgroundColor };
    });
    assert.equal(selected.oneLine, true);
    assert.equal(selected.ellipsis, "ellipsis");
    assert.equal(await item.evaluate((link) => {
      const label = link.firstElementChild;
      const scrollPane = link.closest(".gallery-sidebar-scroll");
      label.style.fontSize = "125%";
      const clipped = label.scrollWidth > label.clientWidth && label.getClientRects().length === 1 &&
        scrollPane.scrollWidth === scrollPane.clientWidth;
      label.style.removeProperty("font-size");
      return clipped;
    }), true);
    assert.notEqual(selected.fill, await rail.evaluate((node) => getComputedStyle(node).backgroundColor));
    await item.hover();
    await page.getByRole("tooltip").filter({ hasText: "图表加载与刷新 · 再考结果" }).waitFor();
    assert.notEqual(await item.evaluate((node) => getComputedStyle(node).backgroundColor), selected.fill);
  }));

test("The mobile drawer visits each fine category and opens its specimens with separate tap targets", () =>
  scenario({ viewport: { width: 390, height: 844 }, isMobile: true, hasTouch: true }, async (page) => {
    await page.goto(base);
    const directoryTrigger = page.getByRole("button", { name: "组件目录", exact: true });
    const drawer = directoryFor(page);
    await directoryTrigger.tap();
    const categories = drawer.getByRole("navigation", { name: "分类", exact: true });
    const links = categories.locator("a.gallery-sidebar-category");
    await links.first().waitFor();
    const hashes = await links.evaluateAll((items) => items.map((link) => new URL(link.href).hash));
    assert.equal(hashes.length, 10);
    assert.equal(new Set(hashes).size, 10);
    for (const hash of hashes) {
      const target = categories.locator(`a.gallery-sidebar-category[href$="${hash}"]`);
      const row = target.locator("..");
      const toggle = row.locator("button[aria-expanded]");
      await target.scrollIntoViewIfNeeded();
      const resolved = await row.evaluate((node) => [...node.children].map((control) => {
        const { left, right, top, bottom } = control.getBoundingClientRect();
        const y = (top + bottom) / 2;
        return [(left + right) / 2, left + 2, right - 2].every((x) => control.contains(document.elementFromPoint(x, y)));
      }));
      assert.deepEqual(resolved, [true, true], hash);
      if (hash === "#library-basic-controls") {
        await toggle.tap();
        await toggle.and(page.locator('[aria-expanded="true"]')).waitFor();
        await row.locator("..").locator('a[data-gallery-directory-result="controls"]').waitFor();
      }
      await target.tap();
      await page.waitForURL((url) => url.searchParams.get("view") === "library" && url.hash === hash);
      await drawer.waitFor({ state: "hidden" });
      await page.locator(`main [id="${hash.slice(1)}"]:focus`).waitFor();
      await directoryTrigger.tap();
      await drawer.waitFor();
    }
    await page.keyboard.press("Escape");
    await drawer.waitFor({ state: "hidden" });
    await directoryTrigger.and(page.locator(":focus-visible")).waitFor();
  }));

test("Desktop Command preserves golden placement and supports pointer, CJK, API, clear and keyboard", () =>
  scenario({ viewport: { width: 1440, height: 900 } }, async (page) => {
    const overview = new URL("?view=overview", base).href;
    await page.goto(overview);
    const rail = page.getByRole("complementary", { name: "组件目录", exact: true });
    const trigger = triggerFor(page);
    assert.equal(await rail.getByRole("searchbox").count(), 0);
    assert.equal(await rail.locator('[aria-keyshortcuts="/ Control+K Meta+K"]').count(), 0);
    assert.equal(await trigger.count(), 1);
    assert.equal(await page.locator('[data-slot="gallery-topbar"]').getByRole("button", { name: "搜索组件、API 或场景", exact: true }).count(), 1);
    await trigger.click();
    const dialog = dialogFor(page);
    const search = searchFor(dialog);
    await checkCentered(page, dialog, "light");
    assert.equal(await dialog.getAttribute("data-slot"), "command-dialog-popup");
    assert.equal(await search.getAttribute("data-slot"), "autocomplete-input");
    const groups = dialog.locator('[data-slot="command-group-label"]');
    const clear = dialog.getByRole("button", { name: "清空搜索", exact: true });
    const close = dialog.getByRole("button", { name: "关闭组件搜索", exact: true });
    assert.deepEqual(await groups.allTextContents(), ["样例", "状态预设", "工作台命令"]);
    assert.equal(await clear.isVisible(), false);
    await close.waitFor();
    await page.keyboard.insertText("原消息附件");
    await resultFor(dialog, "ai-original-attachment").waitFor();
    assert.equal(page.url(), overview);
    assert.equal(await search.inputValue(), "原消息附件");
    assert.equal(await clear.getAttribute("data-slot"), "autocomplete-clear");
    assert.equal(await clear.innerText(), "清空");
    await clear.click();
    await search.and(page.locator(":focus")).waitFor();
    assert.equal(await search.inputValue(), "");
    await clear.waitFor({ state: "hidden" });
    assert.deepEqual(await groups.allTextContents(), ["样例", "状态预设", "工作台命令"]);
    await search.fill("原消息附件");
    await page.keyboard.press("Tab");
    await clear.and(page.locator(":focus-visible")).waitFor();
    await page.keyboard.press("Enter");
    await search.and(page.locator(":focus")).waitFor();
    assert.equal(await search.inputValue(), "");
    await page.keyboard.insertText("原消息附件");
    await resultFor(dialog, "ai-original-attachment").click();
    await isSpecimen(page, "ai-original-attachment");
    await visiblyReturned(page, trigger);
    await page.goBack();
    await page.locator('main[data-gallery-view="overview"]').waitFor();
    await trigger.click();
    await searchFor(dialog).waitFor();
    assert.equal(await searchFor(dialog).inputValue(), "");
    await page.mouse.click(4, 4);
    await visiblyReturned(page, trigger);

    await page.keyboard.press("/");
    await search.and(page.locator(":focus")).waitFor();
    await search.fill("原消息附件");
    await page.keyboard.press("Escape");
    await visiblyReturned(page, trigger);

    await page.keyboard.press("Control+k");
    await search.and(page.locator(":focus")).waitFor();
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

test("Ctrl+K opens a dark Command, and ArrowDown and Enter select by a backing component", () =>
  scenario({ viewport: { width: 1280, height: 800 }, colorScheme: "dark" }, async (page) => {
    await page.goto(base);
    await page.locator('main[data-gallery-view="library"]').waitFor();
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

test("Mobile search uses one modal at a time and restores visible focus after dismissals and selection", () =>
  scenario({ viewport: { width: 390, height: 844 }, isMobile: true, hasTouch: true }, async (page) => {
    await page.goto(new URL("?view=audit", base).href);
    const directoryTrigger = page.getByRole("button", { name: "组件目录", exact: true });
    const drawer = directoryFor(page);
    const trigger = triggerFor(page);
    const dialog = dialogFor(page);
    await directoryTrigger.tap();
    await drawer.waitFor();
    assert.equal(await drawer.getByRole("searchbox").count(), 0);
    await drawer.locator(":focus").waitFor();
    await page.keyboard.press("Meta+k");
    await drawer.locator(":focus").waitFor();
    assert.equal(await dialog.count(), 0);
    await trigger.tap();
    await drawer.waitFor({ state: "hidden" });
    await checkCentered(page, dialog, "light");
    await page.keyboard.press("Escape");
    await visiblyReturned(page, trigger);

    for (const shortcut of ["/", "Control+k", "Meta+k"]) {
      await page.keyboard.press("Escape");
      await drawer.waitFor({ state: "hidden" });
      await directoryTrigger.and(page.locator(":focus")).waitFor();
      await page.keyboard.press(shortcut);
      await checkCentered(page, dialog, "light");
      if (shortcut !== "Meta+k") {
        await page.keyboard.press("Escape");
        await visiblyReturned(page, trigger);
      }
    }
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
    await drawer.locator('[data-gallery-directory-result="ai-teaching-input"][aria-current="location"]').waitFor();
    await page.keyboard.press("Escape");
    await drawer.waitFor({ state: "hidden" });
    await directoryTrigger.and(page.locator(":focus")).waitFor();
  }));

for (const id of ["ai-composer", "ai-teaching-input"]) {
test(`${id} opens directory search without changing the Composer draft`, () =>
  scenario({ viewport: { width: 1440, height: 900 } }, async (page) => {
    await page.goto(new URL("?view=specimen#" + id, base).href);
    const editor = id === "ai-teaching-input"
      ? page.locator('[data-stage-id="ai-teaching-input"] [contenteditable=true]')
      : page.frameLocator('iframe[data-gallery-embedded-stage="ai-composer"]').getByRole("textbox", { name: "消息", exact: true });
    const dialog = dialogFor(page);
    const trigger = triggerFor(page);
    await editor.fill("保留这段教学输入。");
    await editor.press("End");
    await editor.press("/");
    assert.equal(await dialog.count(), 0);
    await editor.press("Control+k");
    await searchFor(dialog).and(page.locator(":focus")).waitFor();
    await page.keyboard.press("Escape");
    await visiblyReturned(page, trigger);
    assert.equal(await editor.innerText(), "保留这段教学输入。/");
  }));
}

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
