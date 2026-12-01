import assert from "node:assert/strict";
import { createRequire } from "node:module";
import { test } from "node:test";

const { chromium } = createRequire(import.meta.url)("playwright-core");
const url = new URL(process.env.GALLERY_URL ?? "http://127.0.0.1:5188/");
url.hash = "grading-timeline";

for (const [width, colorScheme] of [[1440, "light"], [390, "dark"]]) {
  test(`grading timeline keeps audit facts and keyboard reachability at ${width}px`, async () => {
    const browser = await chromium.launch({ executablePath: process.env.GALLERY_CHROME_BIN });
    try {
      const page = await browser.newPage({ viewport: { width, height: 900 }, colorScheme });
      const errors = [];
      page.on("pageerror", (error) => errors.push(error.message));
      page.setDefaultTimeout(5500);
      await page.goto(url.href);
      const demo = page.locator("#grading-timeline");
      const list = demo.getByRole("list", { name: "批阅事件" });
      const rows = list.getByRole("listitem");
      const action = (name) => demo.getByRole("button", { name, exact: true });
      const select = async (name, option) => {
        await demo.getByRole("combobox", { name, exact: true }).click();
        await page.getByRole("option", { name: option, exact: true }).click();
      };
      const contains = (text) => demo.getByText(text, { exact: true }).first().waitFor();
      const keys = () => rows.evaluateAll((elements) => elements.map((element) => element.dataset.eventId));
      const live = demo.locator('[role="status"][aria-atomic="true"]');
      const score = demo.getByRole("spinbutton", { name: "核验分值" });
      const basis = demo.getByRole("textbox", { name: "复核依据" });
      await list.waitFor();
      assert.equal(await page.locator(".gallery").first().getAttribute("data-prism-theme"), colorScheme);
      assert.equal(await rows.count(), 1);
      assert.equal(await score.isDisabled(), true);
      assert.equal(await score.inputValue(), "");
      await contains("教师核验分 · 待人工核验");
      await select("事件来源", "教师复核"); await contains("所选来源暂无记录");
      await select("事件来源", "全部来源");
      await action("生成 AI 建议").click(); await contains("AI 给出建议分");
      assert.equal(await score.inputValue(), "4");
      assert.match(await live.innerText(), /AI 给出建议分，4 \/ 6 分/);
      await contains("教师核验分 · 待人工核验");
      await action("运行规则校验").click(); await contains("分值规则校验通过");
      await contains("教师核验分 · 待人工核验");
      assert.equal(await action("确认复核").isDisabled(), true);
      await basis.fill("已核对 V2 给分点，采纳模型的 4 分建议。");
      await action("确认复核").click(); await contains("教师核验分 · 4 / 6 分");
      await score.fill("7"); await basis.fill("补充证据"); assert.equal(await action("确认复核").isDisabled(), true);
      await score.fill("5.5"); await basis.fill("核对原答卷，另有推导步骤。");
      await action("确认复核").click(); await contains("教师核验分 · 5.5 / 6 分");
      await action("撤销上次复核").click(); await contains("教师核验分 · 4 / 6 分");
      assert.match(await live.innerText(), /教师撤销上次复核，4 \/ 6 分/);
      const fullOrder = await keys(); assert.equal(fullOrder.length, 6); assert.equal(new Set(fullOrder).size, 6);
      const stamps = await rows.locator("time").evaluateAll((elements) => elements.map((element) => Date.parse(element.dateTime)));
      assert.ok(stamps.every((time, index) => Number.isFinite(time) && (!index || time > stamps[index - 1])));
      await select("事件来源", "教师复核"); assert.deepEqual(await keys(), fullOrder.slice(3));
      for (const [index, before, after, reason] of [
        [0, "待人工核验", "4 / 6 分", "已核对 V2 给分点，采纳模型的 4 分建议。"],
        [1, "4 / 6 分", "5.5 / 6 分", "核对原答卷，另有推导步骤。"],
        [2, "5.5 / 6 分", "4 / 6 分", "撤销上次教师决定，恢复该决定之前的核验状态。"],
      ]) {
        const row = rows.nth(index);
        const toggle = row.getByRole("button", { name: "查看记录依据" });
        await toggle.focus(); await page.keyboard.press("Enter");
        await row.getByText("样例答卷 A-12 · 第 6 题 · V2", { exact: true }).waitFor();
        assert.deepEqual(await row.locator("dd").allTextContents(), [before, after, reason]);
        await row.getByText("操作者 · 示例教师", { exact: true }).waitFor();
      }
      await select("事件来源", "全部来源"); await select("时间线方向", "横向");
      assert.deepEqual(await keys(), fullOrder);
      const region = demo.getByRole("region", { name: "批阅事件（横向滚动）" });
      assert.ok(await region.evaluate((el) => el.scrollWidth > el.clientWidth));
      await region.focus(); await page.keyboard.press("ArrowRight");
      await page.waitForFunction(() => document.activeElement?.getAttribute("data-slot") === "timeline" && document.activeElement.scrollLeft > 0);
      await select("时间线方向", "纵向"); assert.deepEqual(await keys(), fullOrder);
      await action("撤销上次复核").click(); await contains("教师核验分 · 待人工核验");
      assert.equal(await action("撤销上次复核").isDisabled(), true);
      assert.equal(await rows.count(), 7);
      assert.equal(await page.evaluate(() => document.documentElement.scrollWidth <= document.documentElement.clientWidth + 1), true);
      assert.deepEqual(errors, []);
    } finally { await browser.close(); }
  });
}
