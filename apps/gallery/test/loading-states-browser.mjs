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
      const frame = page.locator("#loading-states");
      const demo = frame.locator('[data-slot="stage"]');
      const main = (name) => demo.getByRole("button", { name, exact: true });
      const progress = demo.getByRole("progressbar", { name: "批阅完成进度" });
      const track = demo.locator('[data-slot="progress-dot-track"]');
      const list = demo.getByRole("region", { name: "答卷清单" });
      const rows = list.getByRole("listitem");
      const rowGeometry = () => list.locator("li").evaluateAll((nodes) => nodes.map((node) => {
        const { x, y, width, height } = node.getBoundingClientRect();
        return { x, y: y - node.parentElement.getBoundingClientRect().top, width, height };
      }));
      const status = demo.getByRole("status");
      const matrix = status.locator('[data-slot="ai-motion-matrix"]');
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
      assert.equal(await progress.count(), 0);
      assert.equal(await track.count(), 0);
      assert.equal(await demo.getByText("批阅完成进度", { exact: true }).count(), 0);
      assert.equal(await status.count(), 1);
      assert.match(await status.innerText(), /份数待确认/);
      const skeleton = list.locator('[data-slot="skeleton"]').first();
      assert.equal(await matrix.getAttribute("data-state"), "retrieving");
      const skeletonGeometry = await rowGeometry();
      assert.ok(await skeleton.evaluate((el) => !!el.closest('[aria-hidden="true"]')));
      assert.equal(await skeleton.evaluate((node) => getComputedStyle(node).animationName === "none"), reducedMotion === "reduce");
      await main("暂停演练").press("Enter");
      await page.clock.runFor(3200);
      assert.equal(await progress.count(), 0);
      assert.equal(await track.count(), 0);
      await main("继续演练").press("Enter");
      await page.clock.runFor(2500);
      assert.equal(await list.getAttribute("aria-busy"), "false");
      assert.equal(await rows.count(), 4);
      assert.deepEqual(await rowGeometry(), skeletonGeometry);
      assert.equal(await matrix.count(), 0);
      assert.equal(await list.locator('[data-slot="skeleton"]').count(), 0);
      assert.equal(await progress.getAttribute("aria-valuemax"), "4");
      assert.equal(await progress.getAttribute("aria-valuenow"), "0");
      assert.equal(await progress.getAttribute("aria-valuetext"), "已完成 0 份，共 4 份");
      assert.equal(await track.evaluate((node) => getComputedStyle(node).borderWidth), "0px");
      assert.equal(await track.evaluate((node) => getComputedStyle(node).outlineStyle), "none");
      assert.equal(await track.getAttribute("data-mode"), "progress");
      assert.equal(await track.locator("canvas").count(), 1);
      assert.equal(await rows.filter({ hasText: "待批阅" }).count(), 4);
      assert.ok(await focused(main("开始批阅")));
      await main("开始批阅").press("Enter");
      assert.equal(await matrix.getAttribute("data-state"), "analyzing");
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
      assert.equal(await progress.getAttribute("aria-valuetext"), "已完成 4 份，共 4 份");
      assert.equal(await successful.count(), 4);
      assert.equal(await rows.filter({ hasText: "第 2 次" }).count(), 1);
      assert.ok(await focused(main("重新演练")));
      await main("重新演练").press("Enter");
      assert.equal(await rows.count(), 0);
      assert.equal(await progress.count(), 0);
      assert.equal(await track.count(), 0);
      assert.ok(await frame.evaluate((el) => el.scrollWidth <= el.clientWidth + 1));
      assert.deepEqual(errors, []);
    } finally { await browser.close(); }
  });

  test(`Gallery skeleton previews keep the loaded geometry at ${width}px`, async () => {
    const browser = await chromium.launch({ executablePath: process.env.GALLERY_CHROME_BIN });
    try {
      const page = await browser.newPage({ viewport: { width, height: 850 }, colorScheme, reducedMotion });
      const route = new URL(url);
      route.searchParams.set("view", "specimen");
      const scenarios = {
        resources: { slots: "li", showLoading: "演示读取", showReady: "显示结果" },
        conversation: { slots: '[data-slot="ai-message-body"]', showLoading: "加载占位", showReady: "加载完成" },
        artifact: { slots: '[data-slot="ai-stage-artifact-header"], [data-slot="ai-stage-artifact-body"], [data-slot="ai-stage-artifact-footer"]',
          showLoading: "加载占位", showReady: "加载完成" },
        question: { slots: '[data-slot="card-header"], [data-slot="card-panel"], li', showLoading: "加载占位", showReady: "加载完成" },
      };
      for (const [state, { slots, showLoading, showReady }] of Object.entries(scenarios)) {
        route.searchParams.set("state", state);
        await page.goto(route.href);
        const specimen = page.locator(`[data-skeleton-specimen="${state}"]`);
        await specimen.waitFor();
        await page.evaluate(() => document.fonts.ready);
        const geometry = () => specimen.locator(slots).evaluateAll((nodes) =>
          nodes.map((node) => node.getBoundingClientRect().toJSON()));
        const loading = specimen.getByRole("button", { name: showLoading, exact: true });
        const ready = specimen.getByRole("button", { name: showReady, exact: true });
        if (state === "resources") await loading.press("Enter");
        assert.ok(await specimen.locator('[data-slot="skeleton"]').count(), state);
        assert.equal(await specimen.locator('[aria-busy="true"]').count(), 1, state);
        const previous = await geometry();
        assert.ok(previous.length, state);
        await ready.press("Enter");
        assert.equal(await specimen.locator('[data-slot="skeleton"]').count(), 0, state);
        assert.deepEqual(await geometry(), previous, state);
        assert.ok(await specimen.evaluate((node) => node.scrollWidth <= node.clientWidth + 1), state);
      }
    } finally {
      await browser.close();
    }
  });
}

test("cancelling waits for a receipt and resumes without replaying a completed row", async () => {
  const browser = await chromium.launch({ executablePath: process.env.GALLERY_CHROME_BIN });
  try {
    const page = await browser.newPage({ viewport: { width: 390, height: 844 }, reducedMotion: "reduce" });
    const start = Date.UTC(2030, 1, 1);
    await page.clock.install({ time: new Date(start) });
    await page.goto(url.href);
    const demo = page.locator('#loading-states [data-slot="stage"]');
    const button = (name) => demo.getByRole("button", { name, exact: true });
    const status = demo.getByRole("status");
    const progress = demo.getByRole("progressbar");
    const list = demo.getByRole("region", { name: "答卷清单" });
    await button("读取批阅队列").waitFor();
    await page.clock.pauseAt(new Date(start + 60000));

    await button("读取批阅队列").press("Enter");
    await button("取消批阅").press("Enter");
    assert.match(await status.innerText(), /等待取消回执/);
    assert.equal(await progress.count(), 0);
    assert.equal(await list.getAttribute("aria-busy"), "true");
    assert.ok(await list.locator('[data-slot="skeleton"]').count());
    await page.clock.runFor(600);
    assert.equal(await progress.count(), 0);
    assert.equal(await list.getAttribute("aria-busy"), "false");
    assert.equal(await list.locator('[data-slot="skeleton"]').count(), 0);
    const restart = button("重新读取队列");
    assert.ok(await restart.evaluate((element) => document.activeElement === element));

    await restart.press("Enter");
    await page.clock.runFor(2500);
    await button("开始批阅").press("Enter");
    await button("正在批阅").waitFor();
    await page.clock.runFor(1800);
    assert.equal(await progress.getAttribute("aria-valuenow"), "1");
    await button("取消批阅").press("Enter");
    const cancelling = button("正在取消");
    assert.equal(await cancelling.getAttribute("aria-busy"), "true");
    assert.ok(await cancelling.evaluate((element) => document.activeElement === element));
    await page.clock.runFor(600);
    assert.match(await status.innerText(), /已取消批阅，保留已完成的 1 份/);
    const resume = button("继续未完成项");
    assert.ok(await resume.evaluate((element) => document.activeElement === element));
    await page.clock.runFor(5400);
    assert.equal(await progress.getAttribute("aria-valuenow"), "1");
    await resume.press("Enter");
    for (const done of [1, 2, 3]) {
      await page.clock.runFor(1800);
      assert.equal(await progress.getAttribute("aria-valuenow"), String(done));
    }
    assert.match(await status.innerText(), /3 份已完成，1 份失败/);
    const firstRow = demo.getByRole("listitem").filter({ hasText: "读图" });
    assert.match(await firstRow.innerText(), /第 1 次/);

    await button("只重试失败项").press("Enter");
    await page.clock.runFor(1800);
    assert.equal(await progress.getAttribute("aria-valuenow"), "4");
    assert.match(await status.innerText(), /全部完成/);
  } finally {
    await browser.close();
  }
});
