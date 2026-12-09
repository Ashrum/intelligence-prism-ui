import assert from "node:assert/strict";
import { createRequire } from "node:module";
import { after, before, test } from "node:test";
const { chromium } = createRequire(import.meta.url)("playwright-core");
const base = process.env.GALLERY_URL ?? "http://127.0.0.1:5188/";
let browser;
before(async () => { browser = await chromium.launch({ executablePath: process.env.GALLERY_CHROME_BIN }); });
after(async () => { await browser?.close(); });
for (const width of [1440, 390]) for (const theme of ["light", "dark"]) {
  test(`气候双轴缺测与联动 ${width}/${theme}`, async () => {
    const context = await browser.newContext({ viewport: { width, height: 900 } });
    await context.addInitScript(value => localStorage.setItem("ole-gallery-theme", value), theme);
    const page = await context.newPage(); const errors = []; page.on("pageerror", e => errors.push(e.message));
    try {
      await page.goto(new URL("/preview/chart-combo", base).href);
      const region = page.getByRole("region", { name: "气候双轴和缺测示例" });
      const first = region.getByRole("group", { name: "甲地气候示例" }); const second = region.getByRole("group", { name: "乙地气候示例" });
      await first.waitFor();
      assert.equal(await first.locator('[data-combo-line-segment]').count(), 2);
      assert.equal(await first.locator('[data-combo-point="1"]').count(), 0);
      assert.equal(await second.locator('[data-combo-bar="1"]').count(), 1);
      const zero = await second.locator('[data-combo-bar="1"]').evaluate(n => ({ y: Number(n.getAttribute("y")), h: Number(n.getAttribute("height")) }));
      assert.ok(zero.h > 0 && zero.y < 198 && zero.y + zero.h <= 198, "zero bar must remain inside plot");
      await first.focus(); await page.keyboard.press("ArrowRight");
      assert.match(await first.getByRole("status").innerText(), /缺测/);
      await page.keyboard.press("Enter");
      assert.match(await region.getByRole("status").first().innerText(), /2月/);
      assert.equal(await second.locator('[data-combo-category="1"]').getAttribute("data-combo-selected"), "true");
      await second.locator('[data-combo-bar="3"]').click();
      assert.match(await region.getByRole("status").first().innerText(), /4月/);
      const labels = await first.locator('[data-combo-label]').evaluateAll(nodes => nodes.map(n => {const r=n.getBoundingClientRect();return {left:r.left,right:r.right}}));
      for(let i=1;i<labels.length;i++) assert.ok(labels[i-1].right <= labels[i].left);
      assert.deepEqual(errors, []);
    } finally { await context.close(); }
  });
}
