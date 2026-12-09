import assert from "node:assert/strict";
import { createRequire } from "node:module";
import { after, before, test } from "node:test";
const { chromium } = createRequire(import.meta.url)("playwright-core");
const base = process.env.GALLERY_URL ?? "http://127.0.0.1:5188/";
let browser;
before(async () => { browser = await chromium.launch({ executablePath: process.env.GALLERY_CHROME_BIN }); });
after(async () => { await browser?.close(); });
for (const width of [1440, 390]) for (const theme of ["light", "dark"]) {
  test(`分数区间参考线及缺测读数 ${width}/${theme}`, async () => {
    const context = await browser.newContext({ viewport: { width, height: 900 } });
    await context.addInitScript((value) => localStorage.setItem("ole-gallery-theme", value), theme);
    const page = await context.newPage();
    const errors = []; page.on("pageerror", (error) => errors.push(error.message));
    try {
      await page.goto(new URL("/preview/chart-distribution", base).href);
      const region = page.getByRole("region", { name: "分数段目标线示例" });
      const chart = region.getByRole("group", { name: "分数段人数与目标线" });
      await chart.waitFor();
      const positions = await chart.evaluate((node) => {
        const svg = node.querySelector("svg"); const width = Number(svg.getAttribute("width"));
        return { width, pass: Number(svg.querySelector('[data-bar-reference="pass"]').getAttribute("x1")),
          excellent: Number(svg.querySelector('[data-bar-reference="excellent"]').getAttribute("x1")) };
      });
      assert.ok(Math.abs(positions.pass - (44 + (positions.width - 60) * .5)) < .01);
      assert.ok(Math.abs(positions.excellent - (44 + (positions.width - 60) * .75)) < .01);
      assert.equal(await chart.locator('[data-bar-category="1"]').count(), 0, "missing reading is not a zero bar");
      await chart.focus(); await page.keyboard.press("ArrowRight");
      assert.match(await chart.getByRole("status").innerText(), /未提供/);
      await page.keyboard.press("ArrowRight"); assert.match(await chart.getByRole("status").innerText(), /0/);
      const bounds = await region.getByRole("list", { name: "目标线" }).locator("li").evaluateAll((nodes) => nodes.map((node) => {
        const r = node.getBoundingClientRect(); return { left: r.left, right: r.right, top: r.top, bottom: r.bottom };
      }));
      assert.equal(bounds.length, 2);
      assert.ok(bounds[0].right <= bounds[1].left || bounds[0].bottom <= bounds[1].top, "target labels overlap");
      assert.deepEqual(errors, []);
    } finally { await context.close(); }
  });
}
