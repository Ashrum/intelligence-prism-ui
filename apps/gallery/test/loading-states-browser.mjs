import assert from "node:assert/strict";
import { createRequire } from "node:module";
import { test } from "node:test";

const { chromium } = createRequire(import.meta.url)("playwright-core");
const url = new URL(process.env.GALLERY_URL ?? "http://127.0.0.1:5188/");
url.hash = "loading-states";

for (const [width, colorScheme, reducedMotion] of [[1440, "light", "no-preference"], [390, "dark", "reduce"]]) {
  test(`批阅队列按回执推进，保留成功项与键盘焦点（${width}px）`, async () => {
    const browser = await chromium.launch({ executablePath: process.env.GALLERY_CHROME_BIN });
    try {
      const page = await browser.newPage({ viewport: { width, height: 850 }, colorScheme, reducedMotion });
      const start = Date.UTC(2030, 1, 1);
      const errors = [];
      page.on("pageerror", (error) => errors.push(error.message));
      await page.clock.install({ time: new Date(start) });
      await page.goto(url.href);
      const demo = page.locator("#loading-states");
      const main = (name) => demo.getByRole("button", { name, exact: true });
      const progress = demo.getByRole("progressbar", { name: "批阅完成进度" });
      const list = demo.getByRole("region", { name: "答卷清单" });
      const rows = list.getByRole("listitem");
      const status = demo.getByRole("status");
      const focused = (el) => el.evaluate((node) => document.activeElement === node);
      await main("读取批阅队列").waitFor();
      await page.clock.pauseAt(new Date(start + 60000));
      await main("读取批阅队列").press("Enter");
      const reading = main("正在读取队列");
      assert.ok(await focused(reading));
      assert.equal(await reading.getAttribute("aria-busy"), "true");
      await reading.press("Space");
      await reading.dispatchEvent("click");
      assert.equal(await list.getAttribute("aria-busy"), "true");
      assert.equal(await progress.getAttribute("aria-valuenow"), null);
      assert.equal(await status.count(), 1);
      assert.match(await status.innerText(), /份数待确认/);
      const skeleton = list.locator('[data-slot="skeleton"]').first();
      const spinner = reading.locator('[data-slot="button-loading-indicator"]');
      assert.ok(await skeleton.evaluate((el) => !!el.closest('[aria-hidden="true"]')));
      for (const el of [skeleton, spinner]) {
        assert.equal(await el.evaluate((node) => getComputedStyle(node).animationName === "none"), reducedMotion === "reduce");
      }
      await main("暂停演练").press("Enter");
      await page.clock.runFor(3200);
      assert.equal(await progress.getAttribute("aria-valuenow"), null);
      await main("继续演练").press("Enter");
      await page.clock.runFor(2500);
      assert.equal(await list.getAttribute("aria-busy"), "false");
      assert.equal(await rows.count(), 4);
      assert.equal(await list.locator('[data-slot="skeleton"]').count(), 0);
      assert.equal(await progress.getAttribute("aria-valuemax"), "4");
      for (const done of [1, 1, 2, 3]) {
        await page.clock.runFor(1800);
        assert.equal(await progress.getAttribute("aria-valuenow"), String(done));
      }
      assert.match(await status.innerText(), /3 份已完成，1 份失败/);
      assert.ok(await focused(main("只重试失败项")));
      const successful = rows.filter({ hasText: "已完成" });
      const firstPass = await successful.allTextContents();
      const failed = rows.filter({ hasText: "求交点" });
      assert.equal(firstPass.length, 3);
      await main("只重试失败项").press("Enter");
      await main("正在重试").press("Enter");
      assert.match(await failed.innerText(), /第 2 次/);
      assert.deepEqual(await successful.allTextContents(), firstPass);
      await page.clock.runFor(1900);
      assert.match(await status.innerText(), /4 份答卷已全部完成/);
      assert.equal(await progress.getAttribute("aria-valuenow"), "4");
      assert.equal(await successful.count(), 4);
      assert.equal(await rows.filter({ hasText: "第 2 次" }).count(), 1);
      assert.ok(await focused(main("重新演练")));
      await main("重新演练").press("Enter");
      assert.equal(await rows.count(), 0);
      assert.equal(await progress.getAttribute("aria-valuenow"), null);
      assert.ok(await demo.evaluate((el) => el.scrollWidth <= el.clientWidth + 1));
      assert.deepEqual(errors, []);
    } finally { await browser.close(); }
  });
}
