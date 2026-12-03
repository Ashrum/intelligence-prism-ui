import assert from "node:assert/strict";
import { openPresetControls } from "./preset-controls.mjs";
import { createRequire } from "node:module";
import { test } from "node:test";

const { chromium } = createRequire(import.meta.url)("playwright-core");
const base = process.env.GALLERY_URL ?? "http://127.0.0.1:5188/";
const start = Date.UTC(2030, 1, 1);

async function open(browser, width, path) {
  const page = await browser.newPage({ viewport: { width, height: 900 }, reducedMotion: "reduce" });
  page.setDefaultTimeout(6000);
  await page.clock.install({ time: new Date(start) });
  await page.clock.pauseAt(new Date(start + 60000));
  await page.goto(new URL(path, base).href);
  return page;
}

function specimen(page, id) {
  const frame = page.locator(`#${id}`);
  const stage = frame.locator(':scope > [data-slot="stage"]');
  const header = frame.locator(':scope > [data-slot="showcase-header"]');
  const sandbox = frame.locator(':scope [data-slot="sandbox-controls"]');
  const status = stage.getByRole("status");
  return {
    frame, stage, header, sandbox, status,
    action: (name) => stage.getByRole("button", { name, exact: true }),
    mock: (name) => sandbox.getByRole("button", { name, exact: true }),
    reset: () => sandbox.getByRole("button", { name: "重置演示" }).press("Enter"),
  };
}

async function verifySlots(demo, mockCount) {
  const { frame, header, stage, sandbox } = demo;
  await stage.waitFor();
  await openPresetControls(frame);
  assert.equal(await header.count(), 1);
  assert.equal(await stage.count(), 1);
  assert.equal(await stage.locator('[data-role="sandbox-control"]').count(), 0);
  assert.equal(await sandbox.count(), 1);
  assert.equal(await sandbox.getByRole("button", { name: "重置演示" }).count(), 1);
  assert.equal(await sandbox.locator('[data-role="sandbox-control"]').filter({ hasNotText: "重置演示" }).count(), mockCount);
  const meta = frame.locator(':scope > details[data-slot="meta"]');
  assert.equal(await meta.count(), 1);
  assert.equal(await meta.getAttribute("open"), null);
}

async function chartSnapshot({ frame, sandbox, stage, status }) {
  const figure = stage.getByRole("figure", { name: "再考结果" });
  return {
    scenario: await sandbox.getByRole("combobox", { name: "样例场景" }).innerText(),
    outcome: await sandbox.getByRole("combobox", { name: "下次读取结果" }).innerText(),
    hatch: await sandbox.getByRole("switch", { name: "显示斜纹" }).getAttribute("aria-checked"),
    measure: await stage.getByRole("progressbar", { name: "AI 批阅进度" }).getAttribute("aria-valuetext"),
    scenarioMarker: await frame.locator(".foundation-data-examples").getAttribute("data-scenario"),
    caption: await figure.locator("figcaption").textContent(),
    readings: await figure.getByRole("listitem").allTextContents(),
    detailOpen: await figure.locator("details[open]").count(),
    skeletons: await figure.locator('[data-slot="skeleton"]').count(),
    busy: await figure.getAttribute("aria-busy"),
    status: await status.textContent(),
    actions: await actions(stage),
  };
}

async function queueSnapshot({ stage, status }) {
  const list = stage.getByRole("region", { name: "答卷清单" });
  return {
    rows: await list.getByRole("listitem").allTextContents(),
    progress: await stage.getByRole("progressbar").evaluateAll((elements) => elements.map((element) =>
      [element.getAttribute("aria-valuenow"), element.getAttribute("aria-valuemax")])),
    busy: await list.getAttribute("aria-busy"),
    status: await status.textContent(),
    actions: await actions(stage),
  };
}

function actions(stage) {
  return stage.getByRole("button").evaluateAll((buttons) => buttons.map((button) => ({
    text: button.textContent.trim(),
    busy: button.getAttribute("aria-busy"),
    disabled: button.disabled || button.getAttribute("aria-disabled") === "true",
  })));
}

function focused(locator) {
  return locator.evaluate((element) => document.activeElement === element);
}

async function choose(page, { sandbox }, label, value) {
  await sandbox.getByRole("combobox", { name: label }).press("Enter");
  await page.clock.runFor(100);
  await page.getByRole("option", { name: value, exact: true }).press("Enter");
  await page.clock.runFor(100);
}

async function trackReceipts(page) {
  await page.evaluate(() => {
    const setTimer = window.setTimeout.bind(window);
    const clearTimer = window.clearTimeout.bind(window);
    const receipts = [];
    const pending = new Map();
    window.setTimeout = (callback, delay, ...args) => {
      if (typeof callback !== "function" || ![600, 1500, 1800, 2400].includes(delay)) {
        return setTimer(callback, delay, ...args);
      }
      const receipt = { delay, cancelled: false, delivered: false, replay: () => callback(...args) };
      receipts.push(receipt);
      const timer = setTimer(() => {
        pending.delete(timer);
        receipt.delivered = true;
        receipt.replay();
      }, delay);
      pending.set(timer, receipt);
      return timer;
    };
    window.clearTimeout = (timer) => {
      const receipt = pending.get(timer);
      if (receipt) receipt.cancelled = true;
      pending.delete(timer);
      clearTimer(timer);
    };
    window.harnessReceipts = receipts;
  });
}

function latestReceipt(page, delay) {
  return page.evaluate((ms) => window.harnessReceipts.findLastIndex((receipt) => receipt.delay === ms), delay);
}

async function assertCancelled(page, index) {
  assert.ok(index >= 0, "a pending receipt was captured");
  assert.deepEqual(await page.evaluate((id) => {
    const { cancelled, delivered } = window.harnessReceipts[id];
    return { cancelled, delivered };
  }, index), { cancelled: true, delivered: false });
}

async function replayLate(page, demo, index) {
  await assertCancelled(page, index);
  await demo.status.evaluate((status, id) => {
    window.lateAnnouncements = [];
    window.lateObserver = new MutationObserver(() => window.lateAnnouncements.push(status.textContent));
    window.lateObserver.observe(status, { childList: true, characterData: true, subtree: true });
    window.harnessReceipts[id].replay();
  }, index);
  await page.clock.runFor(100);
  assert.deepEqual(await page.evaluate(() => {
    window.lateObserver.disconnect();
    return window.lateAnnouncements;
  }), []);
}

async function readQueue(page, queue) {
  await queue.action("读取批阅队列").press("Enter");
  await page.clock.runFor(2500);
  await queue.action("开始批阅").waitFor();
}

for (const width of [1440, 390]) {
  test(`G3 chart and queue isolate resets, late receipts and a neighboring draft at ${width}px`, async () => {
    const browser = await chromium.launch({ executablePath: process.env.GALLERY_CHROME_BIN });
    try {
      const page = await open(browser, width, "/components#data-textures");
      const errors = [];
      page.on("pageerror", (error) => errors.push(error.message));
      const chart = specimen(page, "data-textures");
      const queue = specimen(page, "loading-states");
      await verifySlots(chart, 5);
      await verifySlots(queue, 0);
      const figure = chart.stage.getByRole("figure", { name: "再考结果" });
      const chartBox = await chart.stage.locator(".foundation-data-examples").boundingBox();
      if (width === 1440) assert.ok(chartBox.width >= 480 && chartBox.width <= 560);
      assert.ok(await chart.frame.evaluate((frame) => frame.scrollWidth <= frame.clientWidth + 1));

      const chartHref = await chart.header.getByRole("link", { name: "独立预览" }).getAttribute("href");
      const queueHref = await queue.header.getByRole("link", { name: "独立预览" }).getAttribute("href");
      assert.equal(chartHref, "/preview/data-textures");
      assert.equal(queueHref, "/preview/loading-states");
      const freshChart = await open(browser, width, chartHref);
      const freshQueue = await open(browser, width, queueHref);
      const standaloneChart = specimen(freshChart, "data-textures");
      const standaloneQueue = specimen(freshQueue, "loading-states");
      await verifySlots(standaloneChart, 5);
      await verifySlots(standaloneQueue, 0);
      const initialChart = await chartSnapshot(standaloneChart);
      const initialQueue = await queueSnapshot(standaloneQueue);
      await freshChart.clock.runFor(1600);
      assert.deepEqual((await chartSnapshot(standaloneChart)).readings, ["已补回 24", "未补回 6"]);
      await readQueue(freshQueue, standaloneQueue);
      assert.equal((await queueSnapshot(standaloneQueue)).rows.length, 4);
      await freshChart.close();
      await freshQueue.close();

      const title = page.locator("#inline-submission").getByRole("textbox", { name: "作业标题" });
      await title.fill("邻卡草稿应在试点复位后保留");
      await page.clock.runFor(1600);
      await trackReceipts(page);

      for (const outcome of ["首次失败，重试成功", "两类计数均为零"]) {
        await choose(page, chart, "样例场景", "接近完成");
        await chart.sandbox.getByRole("switch", { name: "显示斜纹" }).press("Space");
        await choose(page, chart, "下次读取结果", outcome);
        await figure.getByText("查看数据", { exact: true }).press("Enter");
        await chart.mock("刷新结果").press("Enter");
        const old = await latestReceipt(page, 1500);
        assert.equal((await chartSnapshot(chart)).measure, "已批阅 99 份，共 100 份");
        assert.match(await chart.status.textContent(), /保留上次读数/);
        await page.clock.runFor(400);

        await chart.reset();
        assert.deepEqual(await chartSnapshot(chart), initialChart);
        assert.ok(await focused(figure));
        await page.clock.runFor(1200);
        await assertCancelled(page, old);
        assert.deepEqual(await chartSnapshot(chart), initialChart);
        await page.clock.runFor(400);
        const updated = await chartSnapshot(chart);
        assert.deepEqual(updated.readings, ["已补回 24", "未补回 6"]);
        assert.ok(await focused(figure));
        await title.focus();
        await replayLate(page, chart, old);
        assert.deepEqual(await chartSnapshot(chart), updated);
        assert.ok(await focused(title));
        assert.equal(await title.inputValue(), "邻卡草稿应在试点复位后保留");
      }

      await queue.action("读取批阅队列").press("Enter");
      let old = await latestReceipt(page, 2400);
      await page.clock.runFor(500);
      for (const oldDeadline of [2400, 600]) {
        await queue.reset();
        assert.deepEqual(await queueSnapshot(queue), initialQueue);
        assert.ok(await focused(queue.action("读取批阅队列")));
        await page.clock.runFor(oldDeadline + 100);
        await assertCancelled(page, old);
        assert.deepEqual(await queueSnapshot(queue), initialQueue);
        assert.ok(await focused(queue.action("读取批阅队列")));
        await readQueue(page, queue);
        await queue.action("开始批阅").press("Enter");
        await page.clock.runFor(1850);
        const updated = await queueSnapshot(queue);
        assert.deepEqual(updated.progress, [["1", "4"]]);
        assert.equal(updated.rows.filter((row) => row.includes("已完成")).length, 1);
        await title.focus();
        await replayLate(page, queue, old);
        assert.deepEqual(await queueSnapshot(queue), updated);
        assert.ok(await focused(title));
        assert.equal(await title.inputValue(), "邻卡草稿应在试点复位后保留");
        if (oldDeadline === 2400) {
          await queue.action("取消批阅").press("Enter");
          assert.match(await queue.status.textContent(), /等待取消回执/);
          old = await latestReceipt(page, 600);
        }
      }
      assert.deepEqual(errors, []);
    } finally {
      await browser.close();
    }
  });
}
