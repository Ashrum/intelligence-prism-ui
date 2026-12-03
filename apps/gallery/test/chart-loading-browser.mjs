import assert from "node:assert/strict";
import { openPresetControls } from "./preset-controls.mjs";
import { createRequire } from "node:module";
import { test } from "node:test";

const { chromium } = createRequire(import.meta.url)("playwright-core");
const url = new URL(process.env.GALLERY_URL ?? "http://127.0.0.1:5188/");
url.hash = "data-textures";

for (const width of [1280, 390, 320]) {
  test(`retest chart keeps its last readings while refreshing and separates empty from zero at ${width}px`, async () => {
    const browser = await chromium.launch({ executablePath: process.env.GALLERY_CHROME_BIN });
    try {
      const page = await browser.newPage({ viewport: { width, height: 900 }, reducedMotion: "reduce" });
      const errors = [];
      page.on("pageerror", (error) => errors.push(error.message));
      const theme = width === 390 ? "dark" : "light";
      await page.addInitScript((mode) => localStorage.setItem("ole-gallery-theme", mode), theme);
      await page.goto(url.href);
      await page.locator(`.gallery[data-ole-context="${theme}"]`).waitFor();
      const demo = page.locator("#data-textures");
      await openPresetControls(demo);
      const stage = demo.locator('[data-slot="stage"]');
      const controls = demo.locator('[data-slot="sandbox-controls"]');
      const figure = stage.getByRole("figure", { name: "再考结果" });
      const table = figure.getByRole("table", { name: "再考结果明细" });
      const button = (name) => (name === "刷新结果" || name === "重新演示首次读取" ? controls : stage)
        .getByRole("button", { name, exact: true });
      const see = (text) => demo.getByText(text, { exact: true }).waitFor();
      const choose = async (name) => {
        await controls.getByRole("combobox", { name: "下次读取结果" }).press("Enter");
        await page.clock.runFor(100);
        await page.getByRole("option", { name, exact: true }).press("Enter");
        await page.clock.runFor(100);
      };
      const numbers = () => table.getByRole("cell").allTextContents();
      const bars = () => figure.locator(".foundation-retest-plot > span").evaluateAll((elements) =>
        elements.map((el) => ({ height: el.getBoundingClientRect().height, color: getComputedStyle(el).color })));
      const settle = async () => {
        await page.clock.runFor(1600);
        await figure.and(page.locator('[aria-busy="false"]')).waitFor();
      };

      await see("再考结果 · 30 项次");
      await figure.getByText("查看数据", { exact: true }).press("Enter");
      assert.deepEqual(await numbers(), ["24", "6"]);
      const before = await bars();
      assert.ok(before[0].height > before[1].height && before[1].height > 0);
      assert.equal(await figure.locator(".prism-data-hatch").count(), 1);
      const start = new Date("2026-12-01T08:00:00Z");
      await page.clock.install({ time: start });
      await page.clock.pauseAt(new Date(start.getTime() + 1000));

      await button("重新读取再考结果").press("Enter");
      await see("正在刷新再考结果，保留上次读数。");
      assert.equal(await figure.getAttribute("aria-busy"), "true");
      assert.equal(await button("重新读取再考结果").getAttribute("aria-busy"), "true");
      assert.equal(await button("重新读取再考结果").locator('[data-slot="button-loading-indicator"]').isVisible(), true);
      assert.equal(await button("重新读取再考结果").evaluate((el) => el === document.activeElement), true);
      assert.equal(await figure.locator('[data-slot="skeleton"]').count(), 0);
      assert.deepEqual(await numbers(), ["24", "6"]);
      await settle();
      assert.deepEqual(await numbers(), ["26", "4"]);
      const after = await bars();
      assert.deepEqual(after.map((bar) => bar.color), before.map((bar) => bar.color));
      assert.ok(after[0].height > before[0].height && after[1].height < before[1].height);

      await choose("首次失败，重试成功");
      await button("刷新结果").press("Enter");
      await settle();
      await see("刷新失败，保留上次读数。");
      assert.deepEqual(await numbers(), ["26", "4"]);
      // Change the next fresh query. The retry still belongs to the failed one.
      await choose("没有再考记录");
      await button("重试读取").press("Enter");
      assert.equal(await button("重试读取").getAttribute("aria-busy"), "true");
      assert.deepEqual(await numbers(), ["26", "4"]);
      await settle();
      assert.deepEqual(await numbers(), ["24", "6"]);
      await button("刷新结果").press("Enter");
      await settle();
      await see("本次查询没有再考记录。");
      assert.equal(await figure.getByRole("listitem").count(), 0);

      await choose("两类计数均为零");
      await button("重新演示首次读取").press("Enter");
      await see("正在首次读取再考结果。");
      assert.equal(await figure.getByRole("listitem").count(), 0);
      assert.equal(await figure.locator('[data-slot="skeleton"]').count(), 2);
      assert.equal(await button("重新读取再考结果").getAttribute("aria-busy"), null);
      await settle();
      await see("再考结果 · 0 项次");
      await figure.getByText("查看数据", { exact: true }).press("Enter");
      assert.deepEqual(await numbers(), ["0", "0"]);
      assert.equal(await figure.locator(".foundation-retest-plot > span").count(), 0);

      // A fresh request supersedes a still-pending one; its old response cannot redraw.
      await choose("首次失败，重试成功");
      await button("重新演示首次读取").press("Enter");
      await page.clock.runFor(400);
      await choose("正常返回");
      await button("重新演示首次读取").press("Enter");
      await page.clock.runFor(1200);
      await see("正在首次读取再考结果。");
      await settle();
      await see("再考结果 · 30 项次");
      assert.equal(await demo.evaluate((el) => el.scrollWidth <= el.clientWidth + 1), true);
      assert.equal(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth + 1), true);
      const bounds = await demo.boundingBox();
      for (const label of ["重新读取再考结果", "刷新结果", "重新演示首次读取"]) {
        const action = await button(label).boundingBox();
        assert.ok(action.x >= bounds.x - 1 && action.x + action.width <= bounds.x + bounds.width + 1, label);
      }
      assert.deepEqual(errors, []);
    } finally {
      await browser.close();
    }
  });
}
