import assert from "node:assert/strict";
import { createRequire } from "node:module";
import { test } from "node:test";

const require = createRequire(import.meta.url);
const { chromium } = require("playwright-core");
const url = new URL(process.env.GALLERY_URL ?? "http://127.0.0.1:5188/");
url.hash = "filter-list-bulk";

test("edit and restore a controlled query on the Gallery assignment list", async () => {
  const browser = await chromium.launch({ executablePath: process.env.GALLERY_CHROME_BIN });
  try {
    const page = await browser.newPage({ viewport: { width: 360, height: 900 }, timezoneId: "America/Los_Angeles" });
    page.setDefaultTimeout(6000);
    const errors = [];
    page.on("pageerror", (error) => errors.push(error.message));
    await page.addInitScript(() => localStorage.setItem("ole-gallery-theme", "dark"));
    await page.goto(url.href);

    const section = page.locator("#filter-list-bulk");
    const status = section.getByRole("status").filter({ hasText: /项作业|没有符合当前条件的作业/ });
    const button = (name) => page.getByRole("button", { name, exact: true });
    const choose = async (label, option) => {
      await page.getByRole("combobox", { name: label, exact: true }).click();
      await page.getByRole("option", { name: option, exact: true }).click();
    };
    const expectStatus = async (text) => {
      await status.filter({ hasText: text }).waitFor();
      assert.equal(await status.innerText(), text);
    };
    const add = async (field, operator, value) => {
      await button("添加条件").click();
      await choose("字段", field);
      await choose("操作符", operator);
      if (field === "学科") await choose("条件值", value);
      else await page.getByRole("dialog").getByLabel("条件值", { exact: true }).fill(value);
      await button("应用条件").click();
    };

    await expectStatus("共 4 项作业");
    await add("学科", "等于", "数学");
    await expectStatus("共 2 项作业");
    await add("已交份数", "大于等于", "28");
    await add("已交份数", "小于等于", "30");
    await expectStatus("共 1 项作业");
    await choose("条件关系", "任一满足");
    await expectStatus("共 4 项作业");
    await choose("条件关系", "全部满足");

    const editScore = "编辑 已交份数 大于等于 28";
    await button(editScore).click();
    const popup = page.getByRole("dialog", { name: "编辑条件", exact: true });
    assert.equal(await popup.evaluate((element) => element.closest("[data-ole-context]")?.getAttribute("data-ole-context")), "dark");
    await popup.getByLabel("条件值", { exact: true }).fill("31");
    await page.keyboard.press("Escape");
    await page.waitForFunction((name) => document.activeElement?.getAttribute("aria-label") === name, editScore);
    await expectStatus("共 1 项作业");
    await button(editScore).click();
    await popup.getByLabel("条件值", { exact: true }).fill("31");
    await button("应用条件").click();
    await expectStatus("没有符合当前条件的作业");

    await button("移除 已交份数 大于等于 31").click();
    await expectStatus("共 2 项作业");
    assert.equal(await page.evaluate(() => document.activeElement?.textContent), "添加条件");
    await button("保存当前条件").click();
    await button("清空条件").click();
    await expectStatus("共 4 项作业");
    await button("恢复已保存条件").click();
    await expectStatus("共 2 项作业");
    await button("清空条件").click();
    await add("作业名称", "包含", "  图  ");
    await expectStatus("共 3 项作业");

    await button("清空条件").click();
    await button("添加条件").click();
    await choose("字段", "截止日期");
    await page.getByRole("button", { name: /条件日期/ }).click();
    const dayButton = page.locator('[data-slot="calendar"] button[tabindex="0"]').first();
    const day = await dayButton.evaluate((element) => element.closest("[data-day]")?.getAttribute("data-day"));
    assert.match(day, /^\d{4}-\d{2}-\d{2}$/);
    await dayButton.click();
    await button("应用条件").click();
    await button(`编辑 截止日期 当天 ${day}`).waitFor();
    assert.ok(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth));
    assert.deepEqual(errors, []);
  } finally {
    await browser.close();
  }
});
