import assert from "node:assert/strict";
import { createRequire } from "node:module";
import { after, before, test } from "node:test";

const { chromium } = createRequire(import.meta.url)("playwright-core");
const base = new URL(process.env.GALLERY_URL ?? "http://127.0.0.1:5284/");
assert.ok(["127.0.0.1", "localhost", "[::1]"].includes(base.hostname));
let browser;
before(async () => { browser = await chromium.launch({ executablePath: process.env.GALLERY_CHROME_BIN }); });
after(async () => { await browser?.close(); });

async function scenario(hash, viewport, run, theme = "light") {
  const page = await browser.newPage({ viewport, colorScheme: theme, reducedMotion: "reduce" });
  const errors = [];
  page.on("pageerror", (error) => errors.push(error.message));
  page.setDefaultTimeout(6000);
  try {
    await page.addInitScript((value) => localStorage.setItem("ole-gallery-theme", value), theme);
    const url = new URL(base);
    url.hash = hash;
    const response = await page.goto(url.href, { waitUntil: "domcontentloaded", timeout: 15000 });
    assert.equal(response.status(), 200, url.href);
    await run(page);
    assert.deepEqual(errors, []);
  } finally {
    await page.close();
  }
}

function focused(page, locator) {
  return locator.and(page.locator(":focus")).waitFor();
}

function clickTwice(locator) {
  return locator.evaluate((element) => { element.click(); element.click(); });
}

test("multi-class Select updates the named tasks and keeps the open list anchored", () => scenario(
  "select?state=multi", { width: 1440, height: 960 }, async (page) => {
    const specimen = page.locator('[data-select-specimen="multi"]');
    const trigger = specimen.getByRole("combobox", { name: "班级筛选" });
    const tasks = specimen.getByRole("listitem");
    const gradeSevenOne = "七年级（1）班";
    const gradeSevenTwo = "七年级（2）班";
    const gradeEightTwo = "八年级（2）班";
    const rationalNumbers = ["有理数运算周测", gradeSevenOne];
    const parallelLines = ["平行线性质随堂练习", gradeSevenTwo];
    const gradeEightTasks = [["一次函数单元测验", gradeEightTwo], ["整式乘法随堂练习", gradeEightTwo]];
    const allTasks = [rationalNumbers, parallelLines, ...gradeEightTasks];

    async function assertTasks(expected) {
      assert.equal(await tasks.count(), expected.length);
      for (const [title, className] of expected) {
        const row = tasks.filter({ has: page.getByText(title, { exact: true }) });
        assert.equal(await row.getByText(className, { exact: true }).count(), 1, `${title} · ${className}`);
      }
    }

    await trigger.waitFor();
    await assertTasks(allTasks);
    await trigger.click();
    const popup = page.getByRole("listbox");
    await popup.waitFor();
    const start = await trigger.boundingBox();
    const popupStart = await popup.boundingBox();
    assert.ok(start && popupStart);
    const steps = [
      [gradeSevenTwo, true, [parallelLines]],
      [gradeSevenOne, true, [rationalNumbers, parallelLines]],
      [gradeSevenTwo, false, [rationalNumbers]],
      [gradeEightTwo, true, [rationalNumbers, ...gradeEightTasks]],
      [gradeSevenTwo, true, allTasks],
      [gradeSevenTwo, false, [rationalNumbers, ...gradeEightTasks]],
    ];

    for (const [label, selected, expectedTasks] of steps) {
      const option = popup.getByRole("option", { name: label, exact: true });
      await option.click();
      assert.equal(await option.getAttribute("aria-selected"), String(selected), label);
      await option.locator('svg[aria-hidden="true"]').waitFor({ state: selected ? "visible" : "hidden" });
      await assertTasks(expectedTasks);
      const box = await trigger.boundingBox();
      assert.ok(box, "The multi-class filter disappeared");
      assert.ok(Math.abs(box.x - start.x) <= 1 && Math.abs(box.y - start.y) <= 1,
        `Toggling ${label} moved the multi-class filter from (${start.x}, ${start.y}) to (${box.x}, ${box.y})`);
      const popupBox = await popup.boundingBox();
      assert.ok(popupBox && Math.abs(popupBox.x - popupStart.x) <= 1 && Math.abs(popupBox.y - popupStart.y) <= 1,
        `Toggling ${label} moved the open listbox`);
    }
    await page.keyboard.press("Escape");
    await popup.waitFor({ state: "hidden" });
    await focused(page, trigger);
    const clear = specimen.getByRole("button", { name: "清空筛选" });
    await clear.press("Enter");
    await assertTasks(allTasks);
    assert.equal(await trigger.innerText(), "全部班级");
    await focused(page, trigger);
  },
));

test("textarea presets share the saved note and reset to the example", () => scenario(
  "textarea", { width: 1440, height: 960 }, async (page) => {
    const stage = page.locator("[data-stage-specimen]");
    const note = stage.getByRole("textbox", { name: "讲评备注" });
    const toolbar = page.getByRole("group", { name: "预览画布工具栏" });
    const original = await note.inputValue();
    const saved = "先读图。\n再找截距。";
    await note.fill(saved);
    await stage.getByRole("button", { name: "保存草稿" }).click();
    await note.fill("未保存的修改");
    await toolbar.getByRole("button", { name: "只读回看" }).click();
    assert.equal(await note.inputValue(), saved);
    assert.equal(await note.isEditable(), false);
    await toolbar.getByRole("button", { name: "编辑备注" }).click();
    assert.equal(await note.inputValue(), saved);
    await toolbar.getByRole("button", { name: "必填校验" }).click();
    assert.equal(await note.inputValue(), "");
    await stage.getByRole("alert").waitFor();
    await toolbar.getByRole("button", { name: "重置" }).click();
    assert.equal(await note.inputValue(), original);
  },
));

test("course tree separates keyboard focus from the selected knowledge point", () => scenario(
  "chapter-tree?state=course", { width: 1440, height: 960 }, async (page) => {
    const tree = page.getByRole("tree", { name: "课程与知识点" });
    const item = (name) => tree.getByRole("treeitem", { name, exact: true });
    const detail = page.locator("[data-course-tree-details]").getByRole("heading");
    const selected = item("一次函数的图像");
    await selected.waitFor();
    assert.equal(await selected.getAttribute("aria-selected"), "true");
    await selected.click();
    await selected.press("ArrowDown");
    const chapter = item("三角形");
    await focused(page, chapter);
    assert.equal(await detail.innerText(), "一次函数的图像");
    await chapter.press("ArrowLeft");
    await item("三角形的内角和").waitFor({ state: "hidden" });
    await chapter.press("ArrowRight");
    await chapter.press("ArrowRight");
    const point = item("三角形的内角和");
    await focused(page, point);
    await point.press("Enter");
    assert.equal(await point.getAttribute("aria-selected"), "true");
    assert.equal(await detail.innerText(), "三角形的内角和");
    assert.equal(await tree.locator('[role="treeitem"][tabindex="0"]').count(), 1);
  },
));

test("projection slider scales the handout text at all three stops", () => scenario(
  "sliders?state=projection", { width: 1440, height: 960 }, async (page) => {
    const specimen = page.locator('[data-slider-specimen="projection"]');
    const slider = specimen.getByRole("slider", { name: "投影文字缩放" });
    const sample = specimen.getByText("观察并记录数据。", { exact: true });
    const fontSize = () => sample.evaluate((el) => parseFloat(getComputedStyle(el).fontSize));
    await slider.focus();
    const baseSize = await fontSize();
    for (const [key, percent] of [["Home", 100], ["ArrowRight", 125], ["ArrowRight", 150], ["PageDown", 125]]) {
      await slider.press(key);
      assert.equal(await slider.getAttribute("aria-valuenow"), String(percent));
      assert.equal(await slider.getAttribute("aria-valuetext"), percent + "%");
      assert.equal(await fontSize(), baseSize * percent / 100);
    }
  },
));

test("publication code distinguishes required and format errors and clears stale receipts", () => scenario(
  "field?state=publication-code", { width: 1440, height: 960 }, async (page) => {
    const form = page.locator("[data-stage-specimen] form");
    const input = form.getByRole("textbox", { name: "发布编号", exact: true });
    const alert = form.getByRole("alert");
    const receipt = form.getByRole("status");
    await input.waitFor();
    const original = await input.boundingBox();
    await form.getByRole("button", { name: "发布资料" }).click();
    await focused(page, input);
    const invalid = await input.boundingBox();
    assert.ok(original && invalid && Math.abs(invalid.y - original.y) <= 1, "Displaying an error moved the input");
    assert.equal(await alert.innerText(), "请输入发布编号。");
    await input.fill("ZL-26-1");
    await input.press("Enter");
    assert.match(await alert.innerText(), /四位年份.*三位序号/);
    assert.equal(await input.getAttribute("aria-invalid"), "true");
    await input.fill("ZL-2027-002");
    await alert.waitFor({ state: "hidden" });
    await input.press("Enter");
    assert.match(await receipt.innerText(), /已提交编号 ZL-2027-002/);
    await input.fill("ZL-2027-003");
    assert.equal(await receipt.innerText(), "");
  },
));

test("starting another publication clears the form without submitting the new draft", () => scenario(
  "field", { width: 1440, height: 900 }, async (page) => {
    const form = page.locator("[data-stage-specimen] form");
    const name = form.getByRole("textbox", { name: "资料名称", exact: true });
    await name.fill("课堂讲义");
    await name.press("Enter");
    await form.getByRole("button", { name: "发布另一份" }).press("Enter");
    await focused(page, name);
    assert.equal(await name.inputValue(), "");
    assert.equal(await form.getByRole("alert").count(), 0);
    await name.press("Enter");
    await form.getByRole("alert").waitFor();
  },
));

test("grouped Tooltip stays closed on entry and reload until explicitly triggered", () => scenario(
  "tooltip?state=grouped&background=clean", { width: 1440, height: 900 }, async (page) => {
    const group = page.locator('[data-tooltip-specimen="grouped"]');
    const wide = group.getByRole("button", { name: "适合宽度", exact: true });
    const openTip = page.locator('[data-slot="tooltip-popup"][data-open]');
    await wide.waitFor();
    assert.equal(await openTip.count(), 0);
    await page.reload();
    await wide.waitFor();
    assert.equal(await openTip.count(), 0);
    assert.equal(await group.locator(":focus").count(), 0);

    await wide.hover();
    await openTip.getByText("将讲义铺满预览宽度", { exact: true }).waitFor();
    const [anchor, bubble] = await Promise.all([wide.boundingBox(), openTip.boundingBox()]);
    assert.ok(anchor && bubble);
    assert.ok(Math.abs((anchor.x + anchor.width / 2) - (bubble.x + bubble.width / 2)) < 2);
    assert.ok(bubble.y >= anchor.y + anchor.height && bubble.y < anchor.y + anchor.height + 16);
    await page.keyboard.press("Escape");
    await openTip.waitFor({ state: "hidden" });
    const replay = group.getByRole("button", { name: "演示提示" });
    await replay.click();
    await openTip.getByText("将讲义铺满预览宽度", { exact: true }).waitFor();
    await openTip.waitFor({ state: "hidden", timeout: 4200 });
    assert.equal(await wide.getAttribute("aria-pressed"), "false");
    await replay.click();
    const full = group.getByRole("button", { name: "显示整页", exact: true });
    await full.hover();
    await openTip.getByText("完整显示这一页讲义", { exact: true }).waitFor();
    assert.equal(await openTip.count(), 1);
    await wide.click();
    await group.locator('[data-document-fit="width"]').waitFor();
    await page.mouse.move(0, 0);
    await openTip.waitFor({ state: "hidden" });

    const toolbar = page.getByRole("group", { name: "预览画布工具栏" });
    await toolbar.locator('[data-preset="keyboard"]').click();
    const keyboard = page.locator('[data-tooltip-specimen="keyboard"]');
    await keyboard.waitFor();
    assert.equal(await openTip.count(), 0);
    await keyboard.getByRole("button", { name: "解题提示" }).press("Tab");
    await openTip.getByText("核对斜率计算结果", { exact: true }).waitFor();
    await page.keyboard.press("Escape");
    await openTip.waitFor({ state: "hidden" });

    const standalone = await toolbar.getByRole("link", { name: "独立预览" }).getAttribute("href");
    await page.goto(new URL(standalone, page.url()).href);
    await keyboard.waitFor();
    assert.equal(await openTip.count(), 0);
  },
));

const popup = (stage) => stage.locator('[data-slot="popover-popup"]:has([data-slot="calendar"])');
const dateTrigger = (stage) => stage.locator('[data-stage-specimen] [data-date-picker-trigger]');

async function assertDateAlignment(trigger, popup) {
  const field = await trigger.boundingBox();
  const panel = await popup.boundingBox();
  assert.ok(Math.abs(field.x - panel.x) <= 1, JSON.stringify({ field, panel }));
  assert.ok(Math.abs(field.width - panel.width) <= 1, JSON.stringify({ field, panel }));
}

for (const width of [1920, 1440, 390, 320]) {
  test(`date stage ${width}px restores focus and keeps the ruler aligned`, (context) => scenario(
    "date-picker?state=ready&width=720", { width, height: 1000 }, async (page) => {
      const stage = page.locator("[data-date-stage]");
      const trigger = dateTrigger(stage);
      const outside = stage.getByRole("textbox", { name: "备注" });
      const overlay = popup(stage);
      assert.match(await trigger.innerText(), /12月10日/);
      assert.equal(await stage.locator("[data-date-picker-trigger]").count(), 1);
      assert.equal(await outside.count(), 0);
      await page.getByRole("button", { name: "表单联动", exact: true }).click();
      await trigger.press("ArrowDown");
      await overlay.waitFor();
      const activeDay = overlay.locator('[data-day] button[tabindex="0"]');
      await focused(page, activeDay);
      await page.waitForFunction(() => {
        const stage = document.querySelector("[data-date-stage]");
        const floating = stage?.querySelector('[data-slot="popover-popup"]')?.getBoundingClientRect();
        const ruler = stage?.closest('[data-slot="ruler-sheet-canvas"]')?.getBoundingClientRect();
        return floating && ruler && ruler.bottom - floating.bottom >= 63.75;
      });
      const geometry = await stage.evaluate((element) => {
        const box = (selector) => element.querySelector(selector).getBoundingClientRect();
        const calendar = box('[data-slot="popover-popup"]');
        const positioner = element.querySelector('[data-slot="popover-positioner"]');
        const anchor = box("[data-stage-specimen] [data-date-picker-trigger]");
        const surface = element.closest('[data-slot="ruler-sheet-canvas"]');
        const canvas = surface.getBoundingClientRect();
        const left = surface.parentElement.querySelector('[data-slot="ruler-sheet-left"]').getBoundingClientRect();
        const specimen = element.querySelector("[data-stage-specimen]").getBoundingClientRect();
        const topProjection = surface.parentElement.querySelector('[data-slot="ruler-sheet-top"] [data-slot="ruler-sheet-projection"]').getBoundingClientRect();
        const leftProjection = surface.parentElement.querySelector('[data-slot="ruler-sheet-left"] [data-slot="ruler-sheet-projection"]').getBoundingClientRect();
        const gap = positioner.dataset.side === "top" ? anchor.top - calendar.bottom : calendar.top - anchor.bottom;
        return { gap, bottom: canvas.bottom - calendar.bottom, rail: [left.width, left.height, canvas.height],
          projection: [topProjection.left - specimen.left, topProjection.width - specimen.width,
            leftProjection.top - specimen.top, leftProjection.height - specimen.height],
          overflow: document.documentElement.scrollWidth - document.documentElement.clientWidth };
      });
      assert.ok(Math.abs(geometry.gap - 6) <= 1, JSON.stringify(geometry));
      assert.ok(geometry.bottom >= 63.75, JSON.stringify(geometry));
      assert.deepEqual(geometry.rail, [24, geometry.rail[2], geometry.rail[2]]);
      assert.ok(geometry.projection.every((difference) => Math.abs(difference) <= 1), JSON.stringify(geometry));
      assert.ok(geometry.overflow <= 1, JSON.stringify(geometry));
      context.diagnostic(JSON.stringify({ width, ...geometry }));

      await overlay.locator('[data-day="2026-12-05"] button').click();
      await overlay.waitFor();
      await outside.click();
      await overlay.waitFor({ state: "hidden" });
      await focused(page, outside);
      assert.match(await trigger.innerText(), /12月5日/);
      await trigger.press("Enter");
      await overlay.locator('[data-day="2026-12-08"] button').click();
      await overlay.waitFor({ state: "hidden" });
      await focused(page, trigger);
      assert.match(await trigger.innerText(), /12月5日.*12月8日/);
      await trigger.press("Space");
      await overlay.getByRole("button", { name: "清除", exact: true }).click();
      await overlay.waitFor({ state: "hidden" });
      assert.match(await trigger.innerText(), /选择日期范围/);
      await trigger.press("Enter");
      await overlay.waitFor();
      await page.keyboard.press("ArrowRight");
      await focused(page, overlay.locator('[data-day="2026-12-06"] button'));
      await page.keyboard.press("PageDown");
      await focused(page, overlay.locator('[data-day="2027-01-06"] button'));
      await page.keyboard.press("Home");
      await focused(page, overlay.locator('[data-day="2027-01-04"] button'));
      await page.keyboard.press("End");
      await focused(page, overlay.locator('[data-day="2027-01-10"] button'));
      await page.keyboard.press("PageUp");
      await focused(page, overlay.locator('[data-day="2026-12-10"] button'));
      await page.keyboard.press("Escape");
      await overlay.waitFor({ state: "hidden" });
      await focused(page, trigger);
    }, "dark",
  ));
}

test("date validation is associated with the field and clears after a valid selection", () => scenario(
  "date-picker?state=error&width=720", { width: 1440, height: 1000 }, async (page) => {
    const stage = page.locator("[data-date-stage]");
    const primary = dateTrigger(stage);
    await primary.waitFor();
    assert.match(await primary.getAttribute("id"), /^b-stage-date-/);
    assert.equal(await primary.getAttribute("aria-invalid"), "true");
    const messages = await primary.evaluate((element) =>
      element.getAttribute("aria-describedby").split(/\s+/).map((id) => document.getElementById(id)?.textContent));
    assert.deepEqual(new Set(messages), new Set(["考试日期为必填项。", "请选择今天或之后的考试日期。"]));
    assert.equal(messages.length, 2);
    await primary.press("Enter");
    const overlay = popup(stage);
    await overlay.waitFor();
    assert.equal(await overlay.evaluate((element) => getComputedStyle(element).colorScheme), "dark");
    await overlay.getByRole("button", { name: "今天", exact: true }).click();
    await overlay.waitFor({ state: "hidden" });
    await focused(page, primary);
    assert.equal(await primary.getAttribute("aria-invalid"), null);
    assert.match(await primary.innerText(), /12月5日/);
  }, "dark",
));

test("form companion fields keep readonly and nested Escape behavior in the paper scope", () => scenario(
  "date-picker?state=related&width=720", { width: 1440, height: 1000 }, async (page) => {
    const stage = page.locator("[data-date-stage]");
    const readonly = stage.locator("[data-date-picker-trigger][data-readonly]");
    await readonly.press("Space");
    await focused(page, readonly);
    assert.equal(await readonly.getAttribute("aria-expanded"), "false");

    await stage.getByRole("button", { name: "更多日期选项" }).click();
    const outer = stage.getByRole("dialog", { name: "更多日期选项", exact: true });
    const nested = outer.locator("[data-date-picker-trigger]");
    const initialWidth = await outer.evaluate((node) => node.offsetWidth);
    await nested.click();
    const inner = stage.getByRole("dialog", { name: "补考日期", exact: true });
    await inner.waitFor();
    for (const overlay of [outer, inner]) {
      assert.equal(await overlay.evaluate((element) => getComputedStyle(element).colorScheme), "light");
    }
    await page.keyboard.press("Escape");
    await inner.waitFor({ state: "hidden" });
    await outer.waitFor();
    await focused(page, nested);
    await page.keyboard.press("Escape");
    await outer.waitFor({ state: "hidden" });
    await focused(page, stage.getByRole("button", { name: "更多日期选项" }));
    await stage.getByRole("button", { name: "更多日期选项" }).click();
    await nested.click();
    await inner.locator('[data-day="2026-12-22"] button').click();
    await inner.waitFor({ state: "hidden" });
    await focused(page, nested);
    assert.match(await nested.innerText(), /12月22日/);
    assert.equal(await outer.evaluate((node) => node.offsetWidth), initialWidth);
    const optionsButton = await stage.getByRole("button", { name: "更多日期选项" }).boundingBox();
    const optionsPanel = await outer.boundingBox();
    assert.ok(Math.abs(optionsButton.x + optionsButton.width - optionsPanel.x - optionsPanel.width) <= 1,
      JSON.stringify({ optionsButton, optionsPanel }));
    await page.keyboard.press("Escape");
    await outer.waitFor({ state: "hidden" });
    await stage.getByRole("button", { name: "更多日期选项" }).click();
    assert.match(await nested.innerText(), /12月22日/);
  }, "dark",
));

test("desktop date presets show the calendar beside shortcuts and share blocked days with range selection", () => scenario(
  "date-picker?state=open&width=720", { width: 1440, height: 1000 }, async (page) => {
    const stage = page.locator("[data-date-stage]");
    const overlay = popup(stage);
    const trigger = dateTrigger(stage);
    await overlay.waitFor();
    assert.match(await trigger.innerText(), /12月10日/);
    await overlay.getByRole("grid", { name: "2026 年 12 月" }).waitFor();
    assert.equal(await trigger.evaluate((node) => node.offsetHeight), 38);
    const positionerTransition = await overlay.evaluate((node) =>
      getComputedStyle(node.closest('[data-slot="popover-positioner"]')).transitionProperty);
    assert.doesNotMatch(positionerTransition, /\b(all|top|left|bottom|right|transform|translate)\b/);
    assert.equal(await overlay.locator('[data-day="2026-12-05"][data-today]').count(), 1);
    assert.equal(await overlay.locator('[data-day="2026-12-10"][data-selected]').count(), 1);
    await assertDateAlignment(trigger, overlay);
    const grid = await overlay.getByRole("grid").boundingBox();
    const today = await overlay.getByRole("button", { name: "今天", exact: true }).boundingBox();
    assert.ok(today.x + today.width <= grid.x + 1, JSON.stringify({ today, grid }));
    const specimen = await stage.locator("[data-stage-specimen]").boundingBox();
    const calendar = await overlay.boundingBox();
    assert.ok(Math.abs(specimen.y + specimen.height - calendar.y - calendar.height) <= 2,
      JSON.stringify({ specimen, calendar }));
    const hint = stage.getByText("用方向键移动", { exact: false });
    assert.equal(await hint.evaluate((element) => element.getBoundingClientRect().width), 1);
    await page.locator('[data-preset="range"]').click();
    await overlay.getByRole("button", { name: "月底两天" }).waitFor();
    assert.equal(await overlay.locator("[data-day][data-selected]").count(), 7);
    await assertDateAlignment(trigger, overlay);
    assert.equal(await overlay.getByRole("button", { name: "含停用日", exact: true }).isEnabled(), false);
    assert.equal(await overlay.locator('[data-day="2026-12-12"] button').isEnabled(), false);
    await overlay.locator('[data-day="2026-12-11"] button').click();
    await overlay.locator('[data-day="2026-12-13"] button').click();
    await overlay.waitFor();
    assert.match(await trigger.innerText(), /12月13日$/);
    assert.doesNotMatch(await trigger.innerText(), /–/);
    await overlay.getByRole("button", { name: "月底两天", exact: true }).click();
    await overlay.waitFor({ state: "hidden" });
    assert.match(await trigger.innerText(), /12月30日.*12月31日/);
    await page.goto(new URL("#date-picker?state=disabled&width=720", base).href, { waitUntil: "domcontentloaded" });
    await stage.waitFor();
    assert.equal(await trigger.isEnabled(), false);
    assert.equal(await overlay.count(), 0);
  },
));

test("a preopened date popup preserves the heading and initial scroll at 390px", () => scenario(
  "date-picker?state=open&width=720", { width: 390, height: 844 }, async (page) => {
    const stage = page.locator("[data-date-stage]");
    const overlay = popup(stage);
    await overlay.waitFor();
    await page.evaluate(() => new Promise((resolve) => requestAnimationFrame(() => requestAnimationFrame(resolve))));
    const geometry = await page.evaluate(() => {
      const title = document.querySelector(".specimen-title").getBoundingClientRect();
      const topbar = document.querySelector('[data-slot="gallery-topbar"]').getBoundingClientRect();
      return { scroll: window.scrollY, titleTop: title.top, titleBottom: title.bottom, headerBottom: topbar.bottom };
    });
    assert.equal(geometry.scroll, 0, JSON.stringify(geometry));
    assert.ok(geometry.titleTop >= geometry.headerBottom && geometry.titleBottom <= 844, JSON.stringify(geometry));
    await page.keyboard.press("Escape");
    await overlay.waitFor({ state: "hidden" });
  },
));

for (const width of [1920, 1440, 390, 320]) {
  test(`exam wizard ${width}px cancels obsolete validation and locks duplicate actions`, () => scenario(
    "exam-stepper?state=draft&width=720", { width, height: 1000 }, async (page) => {
      const stage = page.getByRole("region", { name: "创建考试示例" });
      const form = stage.locator('[data-slot="form-wizard"]');
      const name = form.getByRole("textbox", { name: "考试名称" });
      const advance = form.locator('button[type="submit"]');
      const save = form.getByRole("button", { name: "保存草稿", exact: true });
      const current = (id) => form.locator(`[data-slot="form-wizard-step"][data-step="${id}"]`).waitFor();
      const status = (text) => stage.getByRole("status").filter({ hasText: text });
      const saved = status("草稿已保存");
      const dirty = status("有未保存更改");

      await status("模拟业务流程").waitFor();
      await name.fill("");
      await dirty.waitFor();
      await advance.click();
      await form.getByRole("alert").filter({ hasText: "请输入考试名称" }).waitFor();
      await focused(page, name);
      await name.fill("过时的名称");
      await advance.click();
      await name.fill("修订后的测验");
      await clickTwice(save);
      await saved.waitFor();
      assert.equal(await saved.count(), 1);
      assert.equal(await saved.getAttribute("data-draft-saved"), "true");
      assert.equal(await stage.getAttribute("data-exam-save-count"), "1");
      await current("info");
      await name.fill("临时改动");
      await dirty.waitFor();
      assert.equal(await dirty.getAttribute("data-draft-saved"), null);
      await name.fill("修订后的测验");
      await saved.waitFor();

      await advance.click();
      await current("scope");
      await saved.waitFor();
      const duration = form.getByRole("spinbutton", { name: "考试时长（分钟）" });
      await duration.fill("95");
      await dirty.waitFor();
      await duration.fill("90");
      await saved.waitFor();
      const boxes = form.getByRole("checkbox");
      await boxes.first().click();
      await dirty.waitFor();
      await boxes.first().click();
      await saved.waitFor();
      for (const checkbox of await boxes.all()) if (await checkbox.isChecked()) await checkbox.click();
      await dirty.waitFor();
      await advance.click();
      await form.getByRole("alert").filter({ hasText: "请选择至少一个参考班级" }).waitFor();
      await focused(page, boxes.first());
      await boxes.first().click();
      await advance.click();
      await current("confirm");

      const nav = form.getByRole("navigation", { name: "创建考试" });
      await nav.getByRole("button", { name: "考试信息", exact: true }).click();
      assert.equal(await name.inputValue(), "修订后的测验");
      await name.fill("再次修订");
      assert.equal(await nav.getByRole("button", { name: "确认创建", exact: true }).isEnabled(), false);
      await advance.click();
      await current("scope");
      assert.equal(await boxes.first().isChecked(), true);
      await advance.click();
      await current("confirm");
      await clickTwice(advance);
      await stage.getByText("回执单号 EX-202612-084").waitFor();
      assert.equal(await stage.getAttribute("data-exam-create-count"), "1");
      await page.evaluate(() => Object.defineProperty(navigator, "clipboard", {
        configurable: true,
        value: { writeText: async (value) => { document.body.dataset.copiedReceipt = value; } },
      }));
      await stage.getByRole("button", { name: "复制单号", exact: true }).click();
      await stage.getByText("已复制单号", { exact: true }).waitFor();
      assert.equal(await page.locator("body").getAttribute("data-copied-receipt"), "EX-202612-084");
      assert.ok(await stage.evaluate((el) => el.scrollWidth <= el.clientWidth + 1));
    },
  ));
}

test("exam unknown result only looks up the original operation until an unreceived response releases it", () => scenario(
  "exam-stepper?state=confirm&width=720", { width: 1440, height: 1000 }, async (page) => {
    const stage = page.getByRole("region", { name: "创建考试示例" });
    const advance = stage.locator('button[type="submit"]');
    await clickTwice(advance);
    const lookup = stage.getByRole("button", { name: "核对原单", exact: true });
    await lookup.waitFor();
    assert.equal(await stage.getAttribute("data-exam-create-count"), "1");
    await clickTwice(lookup);
    await stage.getByRole("button", { name: "重试创建", exact: true }).waitFor();
    assert.equal(await stage.getAttribute("data-exam-create-count"), "1");
    await clickTwice(advance);
    await stage.getByText("回执单号 EX-202612-084").waitFor();
    assert.equal(await stage.getAttribute("data-exam-create-count"), "2");
  },
));
