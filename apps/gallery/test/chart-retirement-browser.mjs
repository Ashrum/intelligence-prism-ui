import assert from "node:assert/strict";
import { createRequire } from "node:module";
import { after, before, test } from "node:test";

const { chromium } = createRequire(import.meta.url)("playwright-core");
const base = process.env.GALLERY_URL ?? "http://127.0.0.1:5188/";
let browser;
before(async () => { browser = await chromium.launch({ executablePath: process.env.GALLERY_CHROME_BIN }); });
after(async () => { await browser?.close(); });

for (const width of [1440, 390]) for (const theme of ["light", "dark"]) {
  test(`segmented bar: exact selection and accessible small segments ${width}/${theme}`, async () => {
    const context = await browser.newContext({ viewport: { width, height: 900 }, hasTouch: true });
    await context.addInitScript((value) => localStorage.setItem("ole-gallery-theme", value), theme);
    const page = await context.newPage();
    try {
      await page.goto(new URL("/preview/chart-donut", base).href);
      const bars = page.locator('[data-slot="prism-segmented-bar"]');
      await bars.nth(1).waitFor();
      const tiny = bars.nth(0), normal = bars.nth(1), result = page.locator('[data-segment-demo-result]');
      assert.equal(await tiny.locator('[data-segment-action]').count(), 0);
      for (const label of ["已完成", "待复核", "待确认"]) {
        await tiny.getByRole("button", { name: new RegExp(`^${label}`) }).tap();
        assert.match(await result.innerText(), new RegExp(label));
      }
      const buttons = normal.locator('[data-segment-action]');
      const bounds = await buttons.evaluateAll((nodes) => nodes.map((node) => {
        const r = node.getBoundingClientRect(); return { left: r.left, right: r.right, width: r.width, height: r.height };
      }));
      assert.equal(bounds.length, 2);
      assert.ok(bounds.every((r) => r.width >= 24 && r.height >= 24));
      assert.ok(bounds[0].right <= bounds[1].left + .1);
      await buttons.nth(1).tap(); assert.match(await result.innerText(), /常规复核/);
      const track = await normal.locator('[data-segment-track]').boundingBox();
      const previous = await result.innerText();
      await page.mouse.click(track.x + track.width * .9, track.y + track.height / 2);
      assert.equal(await result.innerText(), previous, "remainder is not a control");
      await normal.evaluate((node) => { node.style.width = "20px"; });
      await normal.locator('[data-segment-action]').first().waitFor({ state: "detached" });
      await normal.getByRole("button", { name: /^常规完成/ }).waitFor();
      assert.equal(await normal.locator('[data-segment-action]').count(), 0);
      await normal.evaluate((node) => { node.style.width = ""; });
      await normal.locator('[data-segment-action]').first().waitFor();
      await buttons.first().focus(); await page.keyboard.press("Tab"); await page.keyboard.press("Enter");
      assert.match(await result.innerText(), /常规复核/);
    } finally { await context.close(); }
  });
}

test("spark tooltip remains readable and on-screen at 48–180px", async () => {
  const page = await browser.newPage({ viewport: { width: 390, height: 844 } });
  try {
    await page.goto(new URL("/preview/chart-trend", base).href);
    const chart = page.getByRole("region", { name: "紧凑趋势示例" }).locator('[data-slot="prism-area-line-chart"]');
    await chart.waitFor();
    for (const width of [48, 80, 120, 180]) {
      await chart.evaluate((node, value) => { node.style.width = `${value}px`; }, width);
      await page.waitForTimeout(100);
      const slider = chart.getByRole("slider"); await slider.focus();
      await page.keyboard.press("Home"); await page.keyboard.press("ArrowRight");
      assert.match(await slider.getAttribute("aria-valuetext"), /均分 75 \/ 100/);
      const tooltip = chart.locator('[data-slot="chart-reading-tooltip"]'); await tooltip.waitFor();
      const rect = await tooltip.boundingBox();
      assert.ok(rect.x >= 0 && rect.x + rect.width <= 390);
      const size = await tooltip.evaluate((node) => ({ scroll: node.scrollWidth, client: node.clientWidth }));
      assert.ok(size.scroll <= size.client + 1, `text clipped at ${width}px`);
    }
  } finally { await page.close(); }
});
