import assert from "node:assert/strict";
import { openPresetControls } from "./preset-controls.mjs";
import { createRequire } from "node:module";
import { test } from "node:test";

const { chromium } = createRequire(import.meta.url)("playwright-core");
const url = new URL(process.env.GALLERY_URL ?? "http://127.0.0.1:5188/");
url.hash = "chapter-tree";

test("chapter navigation uses one tab stop, separates focus and selection, retries and ignores stale children", async () => {
  const browser = await chromium.launch({ executablePath: process.env.GALLERY_CHROME_BIN });
  try {
    const page = await browser.newPage({ viewport: { width: 390, height: 844 } });
    page.setDefaultTimeout(6500);
    const failures = [];
    page.on("pageerror", (e) => failures.push(e.message));
    await page.goto(url.href);
    const demo = page.locator("#chapter-tree");
    await openPresetControls(demo);
    const stage = demo.locator('[data-slot="stage"]');
    const controls = demo.locator('[data-slot="sandbox-controls"]');
    const tree = stage.getByRole("tree", { name: "教材章节" });
    const row = (name) => tree.getByRole("treeitem", { name, exact: true });
    const press = (key) => page.keyboard.press(key);
    const focusIs = (name) => page.waitForFunction((name) => document.activeElement?.getAttribute("role") === "treeitem" && document.activeElement.getAttribute("aria-label") === name, name);
    const choose = async (label, option) => {
      const scope = label === "教材单元" ? stage : controls;
      await scope.getByRole("combobox", { name: label, exact: true }).click();
      await page.getByRole("option", { name: option, exact: true }).click();
    };
    await row("一次函数").waitFor();
    await page.evaluate(() => document.fonts.ready.then(() => undefined));
    const headingTop = await demo.getByRole("heading", { name: "章节树导航", exact: true }).evaluate((heading) => heading.getBoundingClientRect().top);
    const navigationBottom = await page.getByRole("banner").evaluate((header) => header.getBoundingClientRect().bottom);
    assert.ok(headingTop >= navigationBottom, "the direct link must leave the heading below the top bar");
    assert.equal(await tree.locator('[role="treeitem"][tabindex="0"]').count(), 1);
    await stage.getByRole("combobox", { name: "教材单元", exact: true }).focus();
    await press("Tab"); await focusIs("单元导读");
    await press("Space"); assert.equal(await row("单元导读").getAttribute("aria-selected"), "true");
    await press("End"); await focusIs("拓展阅读");
    await press("ArrowRight"); await demo.getByText("拓展阅读 · 暂无子项").waitFor();
    await press("ArrowLeft"); await focusIs("拓展阅读");
    await press("Home"); await focusIs("单元导读");
    await press("ArrowDown"); await focusIs("一次函数");
    await press("ArrowRight"); await row("认识函数图像").waitFor();
    await press("ArrowRight"); await focusIs("认识函数图像");
    assert.equal(await row("单元导读").getAttribute("aria-selected"), "true");
    await press("ArrowDown"); await focusIs("从图像到解析式");
    await press("ArrowRight"); await row("根据两点坐标确定一次函数的解析式").waitFor();
    await press("ArrowRight"); await focusIs("根据两点坐标确定一次函数的解析式");
    await press("Enter");
    assert.equal(await row("根据两点坐标确定一次函数的解析式").getAttribute("aria-level"), "3");
    assert.equal(await row("根据两点坐标确定一次函数的解析式").getAttribute("aria-selected"), "true");
    assert.ok(await row("根据两点坐标确定一次函数的解析式").evaluate((element) => parseFloat(getComputedStyle(element).paddingInlineStart) > 0));
    await press("ArrowLeft"); await focusIs("从图像到解析式");
    await press("ArrowLeft"); await focusIs("从图像到解析式");
    await row("根据两点坐标确定一次函数的解析式").waitFor({ state: "hidden" });
    await press("ArrowLeft"); await focusIs("一次函数");
    await press("ArrowLeft"); await focusIs("一次函数");
    await row("认识函数图像").waitFor({ state: "hidden" });
    await press("ArrowRight"); await row("认识函数图像").waitFor();
    assert.equal(await tree.locator('[role="treeitem"][tabindex="0"]').count(), 1);

    const collapse = stage.getByRole("button", { name: "收起所有章节" });
    const sync = controls.getByRole("button", { name: "同步目录更新" });
    const undo = controls.getByRole("button", { name: "还原目录" });
    async function openSubsection() {
      if (await row("一次函数").getAttribute("aria-expanded") !== "true") await tree.getByRole("button", { name: "展开一次函数" }).click();
      await row("从图像到解析式").waitFor();
      if (await row("从图像到解析式").getAttribute("aria-expanded") !== "true") await tree.getByRole("button", { name: "展开从图像到解析式" }).click();
    }
    // These programmatic host updates leave DOM focus on the tree row.
    await openSubsection();
    await row("根据两点坐标确定一次函数的解析式").click();
    await collapse.evaluate((element) => element.click());
    await focusIs("一次函数");
    await openSubsection();
    await row("认识函数图像").click();
    await sync.evaluate((element) => element.click());
    await focusIs("认识函数图像（修订）");
    assert.equal(await row("认识函数图像（修订）").getAttribute("aria-selected"), "true");
    await undo.click();
    await row("认识函数图像").waitFor();
    assert.ok(await undo.count() === 0 && await sync.evaluate((element) => document.activeElement === element));
    await row("根据两点坐标确定一次函数的解析式").click();
    await sync.evaluate((element) => element.click());
    await focusIs("从图像到解析式");
    assert.equal(await row("根据两点坐标确定一次函数的解析式").count(), 0);
    await press("ArrowDown"); await focusIs("课后验证");
    await collapse.click();
    assert.ok(await collapse.evaluate((element) => document.activeElement === element));
    await row("课后验证").waitFor({ state: "hidden" });
    await choose("章节读取", "首次读取失败");
    await tree.getByRole("button", { name: "展开一次函数" }).click();
    await demo.getByText("一次函数 · 正在加载").waitFor();
    await demo.getByRole("button", { name: "重试读取一次函数" }).click();
    await row("认识函数图像").waitFor(); await focusIs("一次函数");
    await choose("章节读取", "延迟返回");
    await tree.getByRole("button", { name: "展开一次函数" }).click();
    await demo.getByText("一次函数 · 正在加载").waitFor();
    await choose("教材单元", "几何单元");
    // Inspect every rendered update while both editions' requests are in flight.
    const staleRow = page.waitForFunction(() => {
      return !!document.querySelector('#chapter-tree [role="treeitem"][aria-label="认识函数图像"]');
    }, null, { polling: "raf", timeout: 1500 }).then(() => true, (error) => {
      if (error.name !== "TimeoutError") throw error;
      return false;
    });
    await tree.getByRole("button", { name: "展开三角形" }).click();
    await row("三边关系").waitFor();
    assert.equal(await staleRow, false);
    assert.equal(await row("认识函数图像").count(), 0);
    await row("三边关系").click();
    await demo.getByText("当前章节：三边关系", { exact: true }).waitFor();
    assert.ok(await demo.evaluate((element) => element.scrollWidth <= element.clientWidth + 1));
    const theme = page.getByRole("combobox", { name: "Theme", exact: true });
    const settings = page.getByRole("button", { name: "主题与密度", exact: true });
    const openedSettings = !(await theme.isVisible());
    if (openedSettings) await settings.press("Enter");
    await theme.click();
    await page.getByRole("option", { name: "Dark", exact: true }).click();
    if (openedSettings) {
      if (await settings.getAttribute("aria-expanded") === "true") await press("Escape");
      await page.getByRole("dialog", { name: "主题与密度", exact: true }).waitFor({ state: "hidden" });
      await settings.and(page.locator(":focus")).waitFor();
    }
    assert.equal(await tree.evaluate((element) => element.closest("[data-ole-context]")?.getAttribute("data-ole-context")), "dark");
    assert.deepEqual(failures, []);
  } finally { await browser.close(); }
});
