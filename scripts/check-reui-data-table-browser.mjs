import assert from "node:assert/strict";
import { createRequire } from "node:module";
import { test } from "node:test";

// Run against a built Gallery; NODE_PATH can point to an existing Playwright installation.
const { chromium } = createRequire(import.meta.url)("playwright-core");
const gallery = new URL(process.env.GALLERY_URL ?? "http://127.0.0.1:5371/");
gallery.hash = "reui-data-table";

for (const [width, theme] of [[1280, "light"], [390, "dark"]]) {
  test(`DataTable candidate at ${width}px in ${theme} mode`, async () => {
    const browser = await chromium.launch({ executablePath: process.env.GALLERY_CHROME_BIN });
    try {
      const page = await browser.newPage({ viewport: { width, height: 900 }, colorScheme: theme });
      const errors = [];
      page.on("pageerror", (error) => errors.push(error.message));
      page.setDefaultTimeout(5000);
      await page.goto(gallery.href);
      const demo = page.locator("#reui-data-table");
      const table = demo.getByRole("table", { name: "教学记录" });
      const area = demo.getByRole("region", { name: "教学记录 scroll area" });
      const visible = table.locator("tbody tr[data-index]");
      const first = table.getByRole("cell", { name: "R0001", exact: true });
      await first.waitFor();
      assert.equal(await table.getAttribute("aria-rowcount"), "1001");
      const mounted = await visible.count();
      assert.ok(mounted > 0 && mounted < 30, `Mounted ${mounted} of 1000 rows`);
      assert.equal(await page.locator(".gallery[data-prism-theme]").getAttribute("data-prism-theme"), theme);

      const x = async () => (await first.boundingBox()).x;
      const pinnedX = await x();
      await area.evaluate((element) => { element.scrollLeft = element.scrollWidth; });
      assert.ok(Math.abs(await x() - pinnedX) < 2);
      const pin = demo.getByRole("button", { name: "固定记录号" });
      await pin.click();
      assert.ok(await x() < pinnedX - 2);
      await pin.click();
      await area.evaluate((element) => { element.scrollLeft = 0; });

      const handle = demo.getByRole("separator", { name: "调整记录标题列宽" });
      await handle.focus();
      await page.keyboard.press("ArrowRight");
      assert.equal(await handle.getAttribute("aria-valuenow"), "336");
      await page.keyboard.press("Home");
      assert.equal(await handle.getAttribute("aria-valuenow"), "160");
      await demo.getByRole("button", { name: "恢复列宽" }).click();
      assert.equal(await handle.getAttribute("aria-valuenow"), "320");
      if (width === 1280) {
        await handle.scrollIntoViewIfNeeded();
        const bounds = await handle.boundingBox();
        const start = bounds.x + bounds.width / 2;
        const centerY = bounds.y + bounds.height / 2;
        await page.mouse.move(start, centerY);
        await page.mouse.down();
        await page.mouse.move(start + 50, centerY, { steps: 4 });
        await page.mouse.up();
        assert.ok(Number(await handle.getAttribute("aria-valuenow")) > 345);
      }

      const edit = demo.getByRole("button", { name: "编辑 R0001 备注" });
      const input = demo.getByRole("textbox", { name: "R0001 备注" });
      await edit.click();
      await input.fill("草稿保留");
      await area.evaluate((element) => { element.scrollTop = element.scrollHeight; });
      await table.getByRole("cell", { name: "R1000", exact: true }).waitFor();
      await input.waitFor({ state: "detached" });
      await area.evaluate((element) => { element.scrollTop = 0; });
      await input.waitFor();
      assert.equal(await input.inputValue(), "草稿保留");
      await input.press("Escape");
      await table.getByRole("row", { name: /^R0001 / }).getByText("待核对教学目标", { exact: true }).waitFor();
      await edit.click();
      await input.fill("确认记录");
      await input.press("Enter");
      await demo.getByRole("status").getByText("已保存 R0001 的备注。", { exact: true }).waitFor();
      await page.waitForFunction(() => document.activeElement?.getAttribute("aria-label") === "编辑 R0001 备注");
      const docFits = await page.evaluate(() => document.documentElement.scrollWidth <= document.documentElement.clientWidth + 1);
      assert.equal(docFits, true);
      assert.deepEqual(errors, []);
    } finally {
      await browser.close();
    }
  });
}
