import assert from "node:assert/strict";
import { openPresetControls } from "./preset-controls.mjs";
import { createRequire } from "node:module";
import { test } from "node:test";

const { chromium } = createRequire(import.meta.url)("playwright-core");
const url = new URL(process.env.GALLERY_URL ?? "http://127.0.0.1:5188/");
url.hash = "exam-stepper";
url.searchParams.set("view", "components");

for (const scenario of [{ width: 1280, theme: "light", retry: false }, { width: 390, theme: "dark", retry: true }]) {
  test(`exam creation enforces host validation and saves once per attempt at ${scenario.width}px`, async () => {
    const browser = await chromium.launch({ executablePath: process.env.GALLERY_CHROME_BIN });
    try {
      const page = await browser.newPage({ viewport: { width: scenario.width, height: 900 } });
      const errors = [];
      page.on("pageerror", (error) => errors.push(error.message));
      await page.addInitScript((theme) => localStorage.setItem("ole-gallery-theme", theme), scenario.theme);
      page.setDefaultTimeout(6000);
      await page.goto(url.href);
      const demo = page.locator("#exam-stepper");
      await openPresetControls(demo);
      const nav = demo.getByRole("navigation", { name: "考试创建步骤" });
      const name = demo.getByRole("textbox", { name: "考试名称" });
      const button = (label) => demo.getByRole("button", { name: label, exact: true });
      const stage = (label) => nav.getByRole("button", { name: label, exact: true });
      const firstClass = demo.getByRole("checkbox", { name: "七年级一班", exact: true });
      const secondClass = demo.getByRole("checkbox", { name: "七年级二班", exact: true });
      const focused = async (locator) => assert.ok(await locator.evaluate((element) => document.activeElement === element));
      const current = async (label) => {
        assert.equal(await nav.locator('[aria-current="step"]').count(), 1, errors.join("\n"));
        assert.equal(await stage(label).evaluate((element) => element.closest('[aria-current="step"]') !== null), true);
      };
      await current("考试信息");
      assert.equal(await stage("考试范围").isEnabled(), false);
      assert.equal(await stage("确认创建").isEnabled(), false);
      await stage("确认创建").evaluate((element) => element.click());
      await current("考试信息");
      await button("下一步").click();
      await demo.getByRole("alert").filter({ hasText: "请填写考试名称。" }).waitFor();
      await focused(name);
      await name.fill("第一单元检测");
      await demo.getByRole("combobox", { name: "考试学科" }).click();
      await page.getByRole("option", { name: "科学", exact: true }).click();
      await button("下一步").click();
      await current("考试范围");
      await focused(demo.getByRole("heading", { name: "考试范围", exact: true }));
      await button("下一步").click();
      await demo.getByText("请至少选择一个参加班级。", { exact: true }).waitFor();
      await focused(firstClass);
      await firstClass.check();
      await secondClass.check();
      await button("下一步").click();
      await current("确认创建");
      await stage("确认创建").focus();
      await page.keyboard.press("Home"); await focused(stage("考试信息"));
      await current("确认创建");
      await page.keyboard.press("ArrowRight"); await focused(stage("考试范围"));
      await page.keyboard.press("Enter");
      await current("考试范围");
      assert.ok(await firstClass.isChecked()); assert.ok(await secondClass.isChecked());
      await button("上一步").click();
      assert.equal(await name.inputValue(), "第一单元检测");
      assert.match(await demo.getByRole("combobox", { name: "考试学科" }).innerText(), /科学/);
      await name.fill("第一单元检测（修订）");
      assert.equal(await stage("确认创建").isEnabled(), false);
      await button("下一步").click();
      assert.ok(await firstClass.isChecked());
      await firstClass.uncheck();
      await button("下一步").click();
      const summary = demo.locator('dl[aria-label="考试创建摘要"]');
      assert.deepEqual(await summary.locator("dd").allTextContents(), ["第一单元检测（修订）", "科学", "七年级二班"]);
      if (scenario.retry) await demo.getByRole("checkbox", { name: "模拟首次保存失败" }).check();
      await button("创建考试").evaluate((element) => { element.click(); element.click(); });
      await demo.getByText("正在保存考试…", { exact: true }).waitFor();
      assert.equal(await stage("考试信息").isEnabled(), false);
      if (scenario.retry) {
        await demo.getByText("保存失败，考试草稿已保留。", { exact: true }).waitFor();
        await focused(button("重试保存"));
        assert.deepEqual(await summary.locator("dd").allTextContents(), ["第一单元检测（修订）", "科学", "七年级二班"]);
        await page.keyboard.press("Space");
      }
      const saved = demo.getByRole("heading", { name: "考试已创建", exact: true });
      await saved.waitFor(); await focused(saved);
      await demo.getByText(`样例创建回执 EX-DEMO-01 · 提交 ${scenario.retry ? 2 : 1} 次`, { exact: true }).waitFor();
      assert.equal(await nav.locator('[data-state="done"]').count(), 3);
      assert.equal(await nav.evaluate((element) => element.closest("[data-ole-context]")?.getAttribute("data-ole-context")), scenario.theme);
      assert.ok(await demo.evaluate((element) => element.scrollWidth <= element.clientWidth + 1));
      await button("重置考试样例").click(); await focused(name);
      assert.equal(await name.inputValue(), "");
      assert.deepEqual(errors, []);
    } finally { await browser.close(); }
  });
}
