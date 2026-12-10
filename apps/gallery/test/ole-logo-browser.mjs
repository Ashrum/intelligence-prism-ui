import assert from "node:assert/strict";
import { createRequire } from "node:module";
import { after, before, test } from "node:test";

const { chromium } = createRequire(import.meta.url)("playwright-core");
const base = process.env.GALLERY_URL ?? "http://127.0.0.1:59639/";
let browser;
before(async () => { browser = await chromium.launch({ executablePath: process.env.GALLERY_CHROME_BIN }); });
after(async () => { await browser?.close(); });

test("Logo guide renders its assets and sizing ladders across themes and widths", async () => {
  for (const width of [1440, 390]) for (const theme of ["light", "dark"]) {
    const page = await browser.newPage({ viewport: { width, height: 900 }, colorScheme: theme });
    const errors = [];
    page.on("pageerror", (error) => errors.push(error.message));
    try {
      await page.goto(new URL(`?view=specimen&canvas-theme=${theme}#ole-logo`, base).href);
      const guide = page.locator(".ole-logo-specimen");
      await guide.waitFor();
      await page.waitForLoadState("networkidle");
      assert.equal(await guide.locator(".ole-logo-ladder").count(), 4);
      assert.equal(await guide.locator(".ole-logo-ladder figure").count(), 32);
      assert.equal(await guide.locator("a[download]").count(), 7);
      assert.deepEqual(await guide.locator("img").evaluateAll((images) => images.filter((image) => !image.complete || !image.naturalWidth).map((image) => image.src)), []);
      assert.ok(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth));
      assert.deepEqual(errors, []);
    } finally { await page.close(); }
  }
});

test("Logo grid, keyboard resizing and SVG copy report success or failure", async () => {
  const page = await browser.newPage({ viewport: { width: 390, height: 900 } });
  await page.addInitScript(() => {
    window.copyShouldFail = false;
    Object.defineProperty(navigator, "clipboard", { configurable: true, value: { writeText: async (value) => {
      if (window.copyShouldFail) throw new Error("denied");
      window.copiedSvg = value;
    } } });
  });
  try {
    await page.goto(new URL("?view=specimen#ole-logo", base).href);
    const guide = page.locator(".ole-logo-specimen");
    await guide.waitFor();
    await guide.getByRole("switch", { name: "显示网格与安全净空线" }).click();
    assert.equal(await guide.locator(".ole-logo-grid-overlay").count(), 1);
    const slider = guide.getByRole("slider", { name: "自由缩放测试" });
    await slider.focus();
    await slider.press("End");
    assert.equal(await slider.getAttribute("aria-valuenow"), "192");
    assert.deepEqual(await guide.locator(".ole-logo-scrub-image").evaluateAll((images) => images.map((image) => image.getBoundingClientRect().width)), [192, 192, 192]);
    await slider.press("Home");
    assert.equal(await slider.getAttribute("aria-valuenow"), "12");
    await guide.getByRole("button", { name: "复制 SVG" }).first().click();
    await guide.getByRole("status").getByText("横版 · 浅色 SVG 已复制").waitFor();
    assert.match(await page.evaluate(() => window.copiedSvg), /^<svg/);
    await page.evaluate(() => { window.copyShouldFail = true; });
    await guide.getByRole("button", { name: "复制 SVG" }).first().click();
    await guide.getByRole("status").getByText("无法复制横版 · 浅色 SVG，请使用查看 SVG 或下载").waitFor();
    for (const link of await guide.locator("a[download]").all()) assert.equal((await page.request.get(new URL(await link.getAttribute("href"), page.url()).href)).status(), 200);
    assert.ok(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth));
  } finally { await page.close(); }
});

test("Logo retains number 78 in the current overview and review directory", async () => {
  const page = await browser.newPage();
  try {
    await page.goto(new URL("?view=overview", base).href);
    const row = page.locator('[data-specimen-index] tr[data-specimen-id="ole-logo"]');
    await row.waitFor();
    assert.equal((await row.locator("td").first().innerText()).trim(), "78");
    assert.equal(await page.locator("[data-specimen-index] tbody tr").count(), 74);
    await page.goto(new URL("?view=review", base).href);
    await page.locator(".review-example").first().waitFor();
    assert.equal(await page.locator(".review-example").count(), 74);
    await page.getByRole("button", { name: "搜索组件、API 或场景" }).click();
    const search = page.getByRole("dialog", { name: "搜索组件", exact: true });
    await search.getByRole("combobox", { name: "搜索名称、ID、分类或关联组件" }).fill("OLE 品牌标识");
    const result = search.locator('[data-gallery-command-result="ole-logo"]');
    await result.waitFor();
    await result.click();
    await page.locator('[data-stage-id="ole-logo"] .ole-logo-specimen').waitFor();
  } finally { await page.close(); }
});
