import assert from "node:assert/strict";
import { after, before, test } from "node:test";
import { createRequire } from "node:module";

const { chromium } = createRequire(import.meta.url)("playwright-core");
const base = process.env.GALLERY_URL ?? "http://127.0.0.1:5521";
let browser;
before(async () => { browser = await chromium.launch({ executablePath: process.env.GALLERY_CHROME_BIN }); });
after(async () => { await browser?.close(); });

for (const width of [390, 1440]) {
  test(`题型环的图形、键盘、详情和无目标项 ${width}`, async () => {
    const page = await browser.newPage({ viewport: { width, height: 900 } });
    try {
      await page.goto(`${base}/preview/chart-donut?state=question-type`, { waitUntil: "domcontentloaded" });
      const sample = page.locator('[data-chart-donut-specimen="question-type"]');
      await sample.waitFor();
      const chart = sample.locator('[data-slot="prism-donut-chart"]');
      await chart.waitFor();
      const first = chart.getByRole("button", { name: /解答题（建模与综合）：4 题 · 48 分 · 48.0%/ }).last();
      await first.focus(); await page.keyboard.press("Enter");
      await sample.getByRole("status").getByText("已选择 解答题（建模与综合）").waitFor();
      const unavailable = chart.getByRole("button", { name: /易错压轴附加问.*无可定位题目/ }).last();
      assert.equal(await unavailable.getAttribute("aria-disabled"), "true");
      await unavailable.focus(); await page.keyboard.press("Enter");
      assert.match(await sample.getByRole("status").filter({ hasText: "已选择" }).innerText(), /已选择 解答题/);
      await sample.getByRole("button", { name: "现代环" }).click();
      const circle = chart.locator('svg [role="button"]').filter({ hasText: "" }).first();
      await circle.focus(); await page.keyboard.press("Space");
      assert.match(await sample.getByRole("status").filter({ hasText: "已选择" }).innerText(), /已选择 解答题/);
      assert.equal(await chart.locator('svg [role="button"]').count(), 3);
    } finally { await page.close(); }
  });
}
