import assert from "node:assert/strict";
import { after, before, test } from "node:test";
import { createRequire } from "node:module";
const { chromium } = createRequire(import.meta.url)("playwright-core");
const base = process.env.GALLERY_URL ?? "http://127.0.0.1:5531";
let browser;
before(async () => { browser = await chromium.launch({ executablePath: process.env.GALLERY_CHROME_BIN }); });
after(async () => { await browser?.close(); });
for (const width of [390, 1440]) {
  test(`数值矩阵区分零值、缺测并支持键盘读取 ${width}`, async () => {
    const page = await browser.newPage({ viewport: { width, height: 900 } });
    try {
      await page.goto(`${base}/preview/chart-mastery?state=mastery`, { waitUntil: "domcontentloaded" });
      const section = page.locator('[data-value-matrix-specimen]'); await section.waitFor();
      const grid = section.getByRole("grid", {name:"题型与难度分值矩阵"});
      const zero = grid.getByRole("gridcell", {name:"选择题，基础，0 分"});
      await zero.focus(); await page.keyboard.press("ArrowRight");
      const missing = grid.getByRole("gridcell", {name:"选择题，提升，缺测"});
      assert.equal(await missing.evaluate(element => element === document.activeElement), true);
      await page.keyboard.press("ArrowDown");
      assert.equal(await grid.getByRole("gridcell", {name:"解答题，提升，5 分"}).evaluate(element => element === document.activeElement), true);
      assert.match(await section.locator('[data-slot="value-matrix-legend"]').innerText(), /数值范围.*0.*5/s);
      assert.doesNotMatch(await section.innerText(), /待补强|熟练|掌握度/);
    } finally { await page.close(); }
  });
}
