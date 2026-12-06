import assert from "node:assert/strict";
import { createRequire } from "node:module";
import { after, before, test } from "node:test";

const { chromium } = createRequire(import.meta.url)("playwright-core");
const base = process.env.GALLERY_URL ?? "http://127.0.0.1:5285/";
let browser;

before(async () => {
  browser = await chromium.launch({ executablePath: process.env.GALLERY_CHROME_BIN });
});
after(async () => { await browser?.close(); });

async function withSpecimen(id, preset, run) {
  const page = await browser.newPage({ viewport: { width: 1440, height: 960 }, reducedMotion: "reduce" });
  page.setDefaultTimeout(8000);
  try {
    if (id === "grading-monitor") {
      // Keep the real UI clock and capture transient progress values as they render.
      await page.addInitScript(() => {
        const history = [];
        window.galleryScanProgressHistory = history;
        const labels = ["答卷扫描进度", "完整答卷的试卷解析进度", "可批答卷的批阅进度"];
        new MutationObserver(() => {
          const monitor = document.querySelector('[data-scan-view="monitor"]');
          const bars = labels.map((label) => monitor?.querySelector(`[role="progressbar"][aria-label="${label}"]`));
          if (bars.some((bar) => !bar)) return;
          const reading = bars.flatMap((bar) => [Number(bar.getAttribute("aria-valuenow")), Number(bar.getAttribute("aria-valuemax"))]);
          if (!history.at(-1)?.every((number, index) => number === reading[index])) history.push(reading);
        }).observe(document, { subtree: true, childList: true, attributes: true, attributeFilter: ["aria-valuenow", "aria-valuemax"] });
      });
    }
    await page.goto(new URL(`?view=specimen&state=${preset}#${id}`, base).href);
    await page.getByRole("group", { name: "预览画布工具栏" }).waitFor();
    const scene = page.locator(`[data-scan-preset="${preset}"]`);
    await scene.waitFor();
    await run(page, scene);
  } finally {
    await page.close();
  }
}

const button = (scope, name) => scope.getByRole("button", { name, exact: true });
const student = (scope, seat) => scope.locator(`[data-scan-student="${seat}"]`);
const monitor = (scope) => scope.getByRole("region", { name: "任务监控", exact: true });
const row = (scope, name) => scope.getByRole("group", { name, exact: true, includeHidden: true });
const roster = (scope) => scope.getByRole("list", { name: "按座号排列的学生答卷", exact: true });
const focus = (page) => page.locator(":focus");
const progress = (scope, name) => scope.getByRole("progressbar", { name, exact: true, includeHidden: true });
const received = (scope) => progress(scope, "答卷扫描进度");
const parsed = (scope) => progress(scope, "完整答卷的试卷解析进度");
const grading = (scope) => progress(scope, "可批答卷的批阅进度");

async function expectProgress(bar, value, total, timeout) {
  const readout = bar.locator(`xpath=self::*[@aria-valuenow='${value}' and @aria-valuemax='${total}']`);
  await readout.waitFor({ state: "attached", timeout });
}

async function scanImage(image) {
  await image.waitFor();
  return image.evaluate(async (element) => {
    await element.decode();
    return {
      source: element.currentSrc,
      size: [element.naturalWidth, element.naturalHeight],
      paperTheme: element.closest("[data-ole-context]")?.getAttribute("data-ole-context"),
    };
  });
}

function cardPositions(list) {
  return list.evaluate((element) => {
    const grid = element.getBoundingClientRect();
    return [...element.children].map((item) => {
      const card = item.getBoundingClientRect();
      return [item.dataset.scanStudent, ...[card.x - grid.x, card.y - grid.y, card.width, card.height].map(Math.round)];
    });
  });
}

test("#95 fills the original seat on each receipt and pauses without counting another paper", async () => {
  await withSpecimen("student-scan", "scanning", async (page, scene) => {
    const list = roster(scene);
    const six = student(scene, "06");
    const five = student(scene, "05");
    const seven = student(scene, "07");
    await five.waitFor();
    await page.evaluate(async () => { await document.fonts.ready; });
    const before = await cardPositions(list);
    const originalNodes = await list.evaluateHandle((element) => [...element.children]);
    assert.deepEqual(before.map(([seat]) => seat), Array.from({ length: 12 }, (_, i) => String(i + 1).padStart(2, "0")));
    await expectProgress(received(scene), 4, 12);
    assert.equal(await six.locator("img").count(), 0);

    await button(scene, "开始模拟扫描").press("Enter");
    await button(scene, "暂停模拟扫描").waitFor();
    assert.equal(await received(scene).getAttribute("aria-valuenow"), "4");
    assert.equal(await six.getAttribute("data-receipt"), "waiting");

    await expectProgress(received(scene), 5, 12);
    await button(scene, "暂停模拟扫描").press("Space");
    await button(scene, "继续模拟扫描").waitFor();
    await six.getByRole("button", { name: /查看答卷/ }).waitFor();
    assert.equal(await five.getAttribute("data-receipt"), "waiting");
    assert.equal(await seven.getAttribute("data-receipt"), "waiting");
    assert.equal(await list.evaluate((element, originals) => [...element.children].every((item, i) => item === originals[i]), originalNodes), true);
    assert.deepEqual(await cardPositions(list), before);
    assert.deepEqual((await scanImage(six.locator("img"))).size, [1240, 1754]);
    assert.equal(await six.locator("img").evaluate((image) => {
      const style = getComputedStyle(image);
      return matchMedia("(prefers-reduced-motion: reduce)").matches && style.transitionDuration === "0s" && style.animationName === "none";
    }), true);

    await button(scene, "开始模拟批阅").press("Enter");
    await expectProgress(grading(scene), 1, 5);
    assert.equal(await received(scene).getAttribute("aria-valuenow"), "5");
    assert.equal(await five.getAttribute("data-receipt"), "waiting");

    await button(scene, "继续模拟扫描").press("Enter");
    await button(scene, "暂停模拟扫描").waitFor();
    assert.equal(await received(scene).getAttribute("aria-valuenow"), "5");
    await five.getByText("缺背面", { exact: true }).waitFor();
    await expectProgress(received(scene), 6, 12);
    assert.equal(await seven.getAttribute("data-receipt"), "waiting");
    assert.equal(await list.evaluate((element, originals) => [...element.children].every((item, i) => item === originals[i]), originalNodes), true);
    assert.deepEqual(await cardPositions(list), before);
    await originalNodes.dispose();
  });
});

test("#95 accepts a missing back only on confirmation and unlocks the original question after review", async () => {
  await withSpecimen("student-scan", "exception", async (page, scene) => {
    const five = student(scene, "05");
    const seven = student(scene, "07");
    const fiveReview = button(five, "核对卷面 · 陈向宁");
    const sevenReview = button(seven, "核对卷面 · 许知遥");
    const fivePaper = page.getByRole("dialog", { name: "陈向宁的答卷", exact: true });
    const sevenPaper = page.getByRole("dialog", { name: "许知遥的答卷", exact: true });
    const intake = row(scene, "收卷");
    await expectProgress(received(scene), 8, 12);
    await expectProgress(parsed(scene), 7, 7);
    await expectProgress(grading(scene), 0, 6);
    await intake.getByText(/15 页/).waitFor();

    await fiveReview.scrollIntoViewIfNeeded();
    const cardBeforeReview = await five.boundingBox();
    const trigger = await fiveReview.boundingBox();
    assert.ok(cardBeforeReview && trigger);
    assert.ok(trigger.width >= cardBeforeReview.width - 2 && trigger.height >= cardBeforeReview.height - 2,
      "the receipt opens from the whole student card");
    await fiveReview.press("Enter");
    await button(fivePaper, "关闭扫描详情").and(focus(page)).waitFor();
    assert.equal(await button(fivePaper, "背面").isDisabled(), true);
    const front = await scanImage(fivePaper.getByRole("img", { name: "陈向宁的答卷正面", exact: true }));
    assert.equal(front.paperTheme, "paperForcedLight");
    await button(fivePaper, "模拟补扫背面").press("Enter");
    const back = await scanImage(fivePaper.getByRole("img", { name: /陈向宁的答卷背面/ }));
    assert.deepEqual(back.size, [1240, 1754]);
    assert.notEqual(back.source, front.source);
    assert.equal(await received(scene).getAttribute("aria-valuenow"), "8");
    assert.equal(await five.getAttribute("data-receipt"), "missing-back");
    assert.equal(await grading(scene).getAttribute("aria-valuemax"), "6");
    await intake.getByText(/15 页/).waitFor({ state: "attached" });

    await button(fivePaper, "确认背面并补齐").press("Enter");
    await fivePaper.getByText(/已补齐背面/).waitFor();
    await expectProgress(received(scene), 8, 12);
    await intake.getByText(/16 页/).waitFor({ state: "attached" });
    await expectProgress(parsed(scene), 7, 8);
    await expectProgress(grading(scene), 0, 6);
    await expectProgress(parsed(scene), 8, 8);
    await expectProgress(grading(scene), 0, 7);
    await button(fivePaper, "关闭扫描详情").press("Escape");
    await fivePaper.waitFor({ state: "hidden" });
    await button(five, "查看答卷 · 陈向宁").and(focus(page)).waitFor();
    await five.getByText("2 页", { exact: true }).waitFor();
    assert.deepEqual(await five.boundingBox(), cardBeforeReview, "return to the same place in the roster");

    await sevenReview.press("Enter");
    await sevenPaper.getByText(/第 8 题候选识别为 C/).waitFor();
    assert.equal(await button(sevenPaper, "确认原卷圈选 B").count(), 0);
    await button(sevenPaper, "定位第 8 题").press("Enter");
    const evidence = await scanImage(sevenPaper.getByRole("img", { name: /第 8 题.*原卷手写圈选 B/ }));
    assert.deepEqual(evidence.size, [1240, 1754]);
    assert.equal(evidence.paperTheme, "paperForcedLight");
    assert.equal(await grading(scene).getAttribute("aria-valuemax"), "7");
    await button(sevenPaper, "确认原卷圈选 B").press("Enter");
    await sevenPaper.getByText(/已按原卷更正为 B/).waitFor();
    await expectProgress(grading(scene), 0, 8);
    await expectProgress(received(scene), 8, 12);
    await button(sevenPaper, "关闭扫描详情").press("Escape");
    await sevenPaper.waitFor({ state: "hidden" });
    await seven.getByText("已收齐", { exact: true }).waitFor();
  });
});

test("#96 shows three independent stages, links to the right evidence and retains completed grading", async () => {
  await withSpecimen("grading-monitor", "concurrent", async (page, scene) => {
    const top = monitor(scene);
    const intake = row(top, "收卷");
    const parsing = row(top, "试卷解析");
    const marking = row(top, "AI 批阅");
    const viewRoster = button(intake, "查看收卷");
    const viewMarking = button(marking, "查看进度");
    const fivePaper = page.getByRole("dialog", { name: "陈向宁的答卷", exact: true });
    const sevenPaper = page.getByRole("dialog", { name: "许知遥的答卷", exact: true });
    const markingDetails = page.getByRole("dialog", { name: "AI 批阅进度", exact: true });

    await intake.getByText("正在扫描", { exact: true }).waitFor();
    await parsing.getByText("识别待核对", { exact: true }).waitFor();
    await marking.getByText("正在批阅", { exact: true }).waitFor();
    assert.deepEqual(await top.getByRole("group").evaluateAll((groups) => groups.map((group) => group.getAttribute("aria-label"))),
      ["收卷", "试卷解析", "AI 批阅"]);
    assert.equal(await roster(scene).count(), 0);

    await page.waitForFunction(() => window.galleryScanProgressHistory.some((reading) =>
      reading[0] < 12 && reading[2] >= 8 && reading[4] > 3 && reading[5] >= 7));
    const history = await page.evaluate(() => window.galleryScanProgressHistory);
    assert.deepEqual(history[0], [8, 12, 7, 7, 3, 6]);
    assert.ok(history.some(([received, , parsed, parseTotal, graded, gradeTotal]) =>
      received === 9 && parsed === 7 && parseTotal === 8 && graded >= 3 && gradeTotal === 6),
    "A real receipt should raise the scan count and enter parsing before scoring eligibility changes");

    await button(top, "暂停模拟扫描").press("Enter");
    await button(top, "继续模拟扫描").waitFor();
    const pausedAt = await received(intake).getAttribute("aria-valuenow");

    await button(intake, "另有 2 项").press("Enter");
    const parallelTasks = page.getByText("其他扫描任务", { exact: true });
    await parallelTasks.waitFor();
    await page.getByText("整式乘法课堂练习", { exact: true }).waitFor();
    await page.getByText("三角形内角和随堂练习", { exact: true }).waitFor();
    assert.equal(await received(intake).getAttribute("aria-valuenow"), pausedAt);
    await page.keyboard.press("Escape");
    await parallelTasks.waitFor({ state: "hidden" });

    await viewRoster.press("Enter");
    await scene.getByRole("heading", { name: "八年级（2）班答卷", exact: true }).and(focus(page)).waitFor();
    assert.equal(await roster(scene).getByRole("listitem").count(), 12);
    await button(intake, "核对缺背面").press("Enter");
    await fivePaper.getByText(/只收到了正面/).waitFor();
    await button(fivePaper, "模拟补扫背面").press("Enter");
    await button(fivePaper, "确认背面并补齐").press("Enter");
    await fivePaper.getByText(/已补齐背面/).waitFor();
    await button(fivePaper, "关闭扫描详情").press("Escape");
    await fivePaper.waitFor({ state: "hidden" });
    await viewRoster.and(focus(page)).waitFor();

    await button(parsing, "核对第 8 题").press("Enter");
    await sevenPaper.getByRole("img", { name: /第 8 题.*原卷手写圈选 B/ }).waitFor();
    await button(sevenPaper, "确认原卷圈选 B").press("Enter");
    await sevenPaper.getByText(/已按原卷更正为 B/).waitFor();
    await button(sevenPaper, "关闭扫描详情").press("Escape");
    await sevenPaper.waitFor({ state: "hidden" });
    await viewRoster.and(focus(page)).waitFor();

    await button(top, "继续模拟扫描").press("Enter");
    await expectProgress(received(intake), 12, 12);
    await expectProgress(parsed(parsing), 12, 12);
    await intake.getByText("收卷完成", { exact: true }).waitFor();
    await intake.getByText(/24 页.*待收 0 人/).waitFor();
    assert.ok(await button(top, "模拟扫描已结束").isDisabled());

    await expectProgress(grading(marking), 12, 12, 30_000);
    await marking.getByText("批阅完成", { exact: true }).waitFor();

    await viewMarking.press("Enter");
    await button(markingDetails, "关闭扫描详情").and(focus(page)).waitFor();
    await expectProgress(grading(markingDetails), 12, 12);
    const records = markingDetails.getByRole("list", { name: "已收答卷的批阅状态", exact: true }).getByRole("listitem");
    assert.equal(await records.count(), 12);
    assert.equal(await records.getByText("已批阅", { exact: true }).count(), 12);
    await records.filter({ hasText: "陈向宁" }).getByText("已批阅", { exact: true }).waitFor();
    await records.filter({ hasText: "许知遥" }).getByText("已批阅", { exact: true }).waitFor();
    await button(markingDetails, "关闭扫描详情").press("Escape");
    await markingDetails.waitFor({ state: "hidden" });
    await viewMarking.and(focus(page)).waitFor();
  });
});
