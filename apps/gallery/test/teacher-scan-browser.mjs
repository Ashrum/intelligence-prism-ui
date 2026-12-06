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

const classroomReceipt = (scene) => progress(scene, "班级收卷进度");
const receiptWindow = (card) => card.locator("[data-receipt-window]");
const receiptFilter = (scene, name) => button(scene.getByRole("group", { name: "筛选学生答卷", exact: true }), name);
const decodedOriginal = (dialog, name) => dialog.locator("[data-evidence-ready]").getByRole("img", { name });

async function openCardTaskProgress(scene) {
  const toggle = button(scene, "任务进度");
  assert.equal(await toggle.getAttribute("aria-expanded"), "false");
  assert.equal(await scene.getByRole("progressbar").count(), 1);
  await toggle.press("Enter");
  assert.equal(await toggle.getAttribute("aria-expanded"), "true");
  await scene.getByRole("progressbar", { name: "可批答卷的批阅进度", exact: true }).waitFor();
  return toggle;
}

test("#95 fills the original seat on each receipt and pauses without counting another paper", async () => {
  await withSpecimen("student-scan", "scanning", async (page, scene) => {
    const list = roster(scene);
    const six = student(scene, "06");
    const five = student(scene, "05");
    const seven = student(scene, "07");
    const sixWindow = receiptWindow(six);
    await five.waitFor();
    await page.evaluate(async () => { await document.fonts.ready; });
    const before = await cardPositions(list);
    const originalNodes = await list.evaluateHandle((element) => [...element.children]);
    assert.deepEqual(before.map(([seat]) => seat), Array.from({ length: 12 }, (_, i) => String(i + 1).padStart(2, "0")));
    await expectProgress(classroomReceipt(scene), 4, 12);
    await sixWindow.locator('[data-optical-matrix="micro"][data-phase="waiting"]').waitFor();
    const originalWindow = await sixWindow.elementHandle();
    assert.equal(await six.locator("img").count(), 0);
    assert.equal(await six.getByRole("button").count(), 0);

    const startedAt = await page.evaluate(() => performance.now());
    await button(scene, "开始模拟扫描").press("Enter");
    await button(scene, "暂停模拟扫描").waitFor();
    await sixWindow.locator('[data-optical-matrix="micro"][data-phase="scanning"]').waitFor();
    assert.equal(await classroomReceipt(scene).getAttribute("aria-valuenow"), "4");
    assert.equal(await six.getAttribute("data-receipt"), "waiting");

    // Let a real feed advance before pausing. The combined elapsed time crosses
    // one full feed, so a timer that kept running in pause would count a paper.
    await page.waitForTimeout(1250);
    await button(scene, "暂停模拟扫描").press("Space");
    await button(scene, "继续模拟扫描").waitFor();
    await six.locator("xpath=self::*[@data-scan-paused]").waitFor();
    const pausedAt = await page.evaluate(() => performance.now());
    await page.waitForTimeout(2100);
    assert.equal(await classroomReceipt(scene).getAttribute("aria-valuenow"), "4");
    assert.equal(await sixWindow.getAttribute("data-window-state"), "scanning");

    const resumedAt = await page.evaluate(() => performance.now());
    await button(scene, "继续模拟扫描").press("Enter");
    await expectProgress(classroomReceipt(scene), 5, 12, 2850);
    const receivedAt = await page.evaluate(() => performance.now());
    assert.ok(pausedAt - startedAt + receivedAt - resumedAt >= 2850, "the visible feed needs a full scan cycle");
    await button(scene, "暂停模拟扫描").press("Space");
    await button(scene, "继续模拟扫描").waitFor();
    await six.getByRole("button", { name: /查看答卷/ }).waitFor();
    assert.equal(await five.getAttribute("data-receipt"), "waiting");
    assert.equal(await seven.getAttribute("data-receipt"), "waiting");
    assert.equal(await list.evaluate((element, originals) => [...element.children].every((item, i) => item === originals[i]), originalNodes), true);
    assert.deepEqual(await cardPositions(list), before);
    assert.equal(await sixWindow.evaluate((element, original) => element === original, originalWindow), true);
    const originalPaper = sixWindow.locator("img[data-image-ready]");
    const face = await scanImage(originalPaper);
    assert.deepEqual(face.size, [1240, 1754]);
    assert.match(new URL(face.source).pathname, /student-06-front[^/]*\.jpg$/);
    assert.equal(await originalPaper.evaluate((image) => {
      const style = getComputedStyle(image);
      return matchMedia("(prefers-reduced-motion: reduce)").matches && style.transitionDuration === "0s" && style.animationName === "none";
    }), true);

    const taskToggle = await openCardTaskProgress(scene);
    await button(scene, "开始模拟批阅").press("Enter");
    await expectProgress(grading(scene), 1, 5);
    assert.equal(await classroomReceipt(scene).getAttribute("aria-valuenow"), "5");
    assert.equal(await five.getAttribute("data-receipt"), "waiting");
    await button(scene, "查看进度").waitFor();
    await taskToggle.press("Enter");
    assert.equal(await taskToggle.getAttribute("aria-expanded"), "false");
    await scene.getByRole("progressbar", { name: "可批答卷的批阅进度", exact: true }).waitFor({ state: "hidden" });
    assert.equal(await scene.getByRole("progressbar").count(), 1);

    await button(scene, "继续模拟扫描").press("Enter");
    await button(scene, "暂停模拟扫描").waitFor();
    assert.equal(await classroomReceipt(scene).getAttribute("aria-valuenow"), "5");
    await five.getByText("缺背面", { exact: true }).waitFor();
    await expectProgress(classroomReceipt(scene), 6, 12);
    assert.equal(await seven.getAttribute("data-receipt"), "waiting");
    assert.equal(await list.evaluate((element, originals) => [...element.children].every((item, i) => item === originals[i]), originalNodes), true);
    assert.deepEqual(await cardPositions(list), before);
    await originalNodes.dispose();
    await originalWindow?.dispose();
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
    await expectProgress(classroomReceipt(scene), 8, 12);
    await openCardTaskProgress(scene);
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
    const front = await scanImage(decodedOriginal(fivePaper, "陈向宁的答卷正面"));
    assert.equal(front.paperTheme, "paperForcedLight");
    await button(fivePaper, "模拟补扫背面").press("Enter");
    const back = await scanImage(decodedOriginal(fivePaper, /陈向宁的答卷背面/));
    assert.deepEqual(back.size, [1240, 1754]);
    assert.notEqual(back.source, front.source);
    assert.equal(await classroomReceipt(scene).getAttribute("aria-valuenow"), "8");
    assert.equal(await five.getAttribute("data-receipt"), "missing-back");
    assert.equal(await grading(scene).getAttribute("aria-valuemax"), "6");
    await intake.getByText(/15 页/).waitFor({ state: "attached" });

    await button(fivePaper, "确认背面并补齐").press("Enter");
    await fivePaper.getByText(/已补齐背面/).waitFor();
    await expectProgress(classroomReceipt(scene), 8, 12);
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

    await receiptFilter(scene, "待收").press("Enter");
    assert.deepEqual((await cardPositions(roster(scene))).map(([seat]) => seat), ["08", "10", "11", "12"]);
    await receiptFilter(scene, "待核对").press("Enter");
    assert.deepEqual((await cardPositions(roster(scene))).map(([seat]) => seat), ["07"]);
    await sevenReview.press("Enter");
    await sevenPaper.getByText(/第 8 题候选识别为 C/).waitFor();
    assert.equal(await button(sevenPaper, "确认原卷圈选 B").count(), 0);
    await button(sevenPaper, "定位第 8 题").press("Enter");
    const evidence = await scanImage(decodedOriginal(sevenPaper, /第 8 题.*原卷手写圈选 B/));
    assert.deepEqual(evidence.size, [1240, 1754]);
    assert.equal(evidence.paperTheme, "paperForcedLight");
    assert.equal(await grading(scene).getAttribute("aria-valuemax"), "7");
    await button(sevenPaper, "确认原卷圈选 B").press("Enter");
    await sevenPaper.getByText(/已按原卷更正为 B/).waitFor();
    await expectProgress(grading(scene), 0, 8);
    await expectProgress(classroomReceipt(scene), 8, 12);
    await button(sevenPaper, "关闭扫描详情").press("Escape");
    await sevenPaper.waitFor({ state: "hidden" });
    await receiptFilter(scene, "待核对").and(focus(page)).waitFor();
    assert.equal(await seven.count(), 0);
    await receiptFilter(scene, "全部").press("Enter");
    await seven.getByText("已收齐", { exact: true }).waitFor();
  });
});

test("#96 shows three independent stages, links to the right evidence and retains completed grading", async () => {
  await withSpecimen("grading-monitor", "concurrent", async (page, scene) => {
    const top = monitor(scene);
    const intake = row(top, "收卷");
    const parsing = row(top, "试卷解析");
    const marking = row(top, "AI 批阅");
    const viewRoster = button(top, "查看收卷");
    const viewMarking = button(marking, "查看进度");
    const fivePaper = top.locator('[data-scan-task-review][data-review-issue="missing-back"]');
    const sevenPaper = top.locator('[data-scan-task-review][data-review-issue="parse-issue"]');
    const markingDetails = page.getByRole("dialog", { name: "AI 批阅进度", exact: true });

    await intake.getByText("正在扫描", { exact: true }).waitFor();
    await parsing.getByText("识别待核对", { exact: true }).waitFor();
    await marking.getByText("正在批阅", { exact: true }).waitFor();
    const stageNames = ["收卷", "试卷解析", "AI 批阅"];
    assert.deepEqual(await top.getByRole("group").evaluateAll((groups, names) =>
      groups.map((group) => group.getAttribute("aria-label")).filter((label) => names.includes(label)), stageNames), stageNames);
    await roster(scene).waitFor();
    await scene.locator("[data-scan-preview]").waitFor();
    assert.equal(await roster(scene).getByRole("listitem").count(), 12);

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

    const otherTasks = button(top, "另有 2 项");
    await otherTasks.press("Enter");
    const parallelTasks = page.getByText("其他扫描任务", { exact: true });
    await parallelTasks.waitFor();
    await page.getByText("整式乘法课堂练习", { exact: true }).waitFor();
    await page.getByText("三角形内角和随堂练习", { exact: true }).waitFor();
    assert.equal(await received(intake).getAttribute("aria-valuenow"), pausedAt);
    await page.keyboard.press("Escape");
    await parallelTasks.waitFor({ state: "hidden" });
    await otherTasks.and(focus(page)).waitFor();

    await viewRoster.press("Enter");
    await scene.getByRole("heading", { name: "八年级（2）班答卷", exact: true }).and(focus(page)).waitFor();
    assert.equal(await roster(scene).getByRole("listitem").count(), 12);
    const reviewBack = button(intake, "核对缺背面");
    await reviewBack.press("Enter");
    await fivePaper.getByRole("heading", { name: "05 陈向宁 · 缺背面", exact: true }).and(focus(page)).waitFor();
    assert.equal(await page.getByRole("dialog").count(), 0);
    const front = await scanImage(fivePaper.locator('[data-review-evidence="front"] img'));
    assert.match(front.source, /student-05-front/);
    assert.equal(await fivePaper.locator('[data-review-evidence="back"] img').count(), 0);
    await button(fivePaper, "模拟补扫背面").press("Enter");
    const back = await scanImage(fivePaper.locator('[data-review-evidence="back"] img'));
    assert.match(back.source, /student-05-back/);
    assert.deepEqual(back.size, [1240, 1754]);
    assert.equal(await student(scene, "05").getAttribute("data-receipt"), "missing-back");
    await button(fivePaper, "确认背面并补齐").press("Enter");
    await fivePaper.locator("xpath=self::*[@data-review-complete]").waitFor();
    assert.equal(await student(scene, "05").getAttribute("data-receipt"), "complete");
    await button(fivePaper, "关闭").press("Enter");
    await fivePaper.waitFor({ state: "hidden" });
    await viewRoster.and(focus(page)).waitFor();

    const reviewQuestion = button(parsing, "核对第 8 题");
    await reviewQuestion.press("Enter");
    await sevenPaper.getByRole("heading", { name: "07 许知遥 · 第 8 题待核对", exact: true }).and(focus(page)).waitFor();
    const question = await scanImage(sevenPaper.locator('[data-review-evidence="question"] img'));
    assert.match(question.source, /student-07-front/);
    await sevenPaper.getByText("P1 · 第 8 题 · 原卷圈选 B", { exact: true }).waitFor();
    await button(sevenPaper, "确认原卷圈选 B").press("Enter");
    await sevenPaper.locator("xpath=self::*[@data-review-complete]").waitFor();
    assert.equal(await student(scene, "07").getAttribute("data-parse"), "ready");
    await page.keyboard.press("Escape");
    await sevenPaper.waitFor({ state: "hidden" });
    await viewRoster.and(focus(page)).waitFor();

    await button(top, "继续模拟扫描").press("Enter");
    const remainingReceipts = 12 - Number(pausedAt);
    // Each remaining optical scan has its own 3.2-second feed window.
    await expectProgress(received(intake), 12, 12, remainingReceipts * 3_200 + 3_000);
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

test("#96 replaces the same waiting card with a scan without overriding a teacher's selection", async () => {
  await withSpecimen("grading-monitor", "scanning", async (page, scene) => {
    const list = roster(scene);
    const preview = scene.locator("[data-scan-preview]");
    const second = student(list, "02").getByRole("button");
    const six = student(list, "06");
    await list.waitFor();
    await page.evaluate(() => document.fonts.ready.then(() => undefined));

    const visibleSeats = () => list.getByRole("listitem").evaluateAll(items => items.map(item => item.dataset.scanStudent));
    const seats = Array.from({ length: 12 }, (_, index) => String(index + 1).padStart(2, "0"));
    assert.deepEqual(await visibleSeats(), seats);
    await scene.locator('[data-scan-filter="queued"]').press("Enter");
    assert.deepEqual(await visibleSeats(), seats.slice(4));
    await scene.locator('[data-scan-filter="all"]').press("Enter");
    assert.deepEqual(await visibleSeats(), seats);

    await second.press("Enter");
    await scene.locator('[data-scan-preview-seat="02"]').waitFor();
    assert.equal(await second.getAttribute("aria-pressed"), "true");
    await button(preview, "原卷").press("Enter");
    await button(preview, "P2 背面").press("Enter");
    const back = await scanImage(preview.getByRole("img", { name: "周以安的答卷背面", exact: true }));
    assert.deepEqual(back.size, [1240, 1754]);
    assert.equal(back.paperTheme, "paperForcedLight");
    assert.equal(await six.locator("img").count(), 0);
    await six.locator('canvas[data-optical-matrix="micro"]').waitFor();
    const positionsBefore = await cardPositions(list);
    const cardsBefore = await list.evaluateHandle(element => [...element.children]);
    try {
      await button(scene, "开始模拟扫描").press("Enter");
      await expectProgress(received(scene), 5, 12);
      await button(scene, "暂停模拟扫描").press("Enter");
      const photo = await scanImage(six.locator("img"));
      assert.deepEqual(photo.size, [1240, 1754]);
      assert.match(photo.source, /student-06-front/);
      assert.equal(await list.evaluate((element, originals) =>
        [...element.children].every((item, index) => item === originals[index]), cardsBefore), true);
      assert.deepEqual(await cardPositions(list), positionsBefore);
      assert.equal(await second.getAttribute("aria-pressed"), "true");
      assert.equal((await scanImage(preview.getByRole("img", { name: "周以安的答卷背面", exact: true }))).source, back.source);
      assert.equal(await scene.locator('[data-scan-preview-seat="02"]').count(), 1);
      await button(preview, "P1 正面").press("Enter");
      const front = await scanImage(preview.getByRole("img", { name: "周以安的答卷正面", exact: true }));
      assert.notEqual(front.source, back.source);
      await button(preview, "光学点阵").press("Enter");
      await preview.locator('canvas[data-optical-matrix="hero"]').waitFor();
      await button(scene, "恢复跟随").press("Enter");
      await scene.locator('[data-scan-preview-seat="02"]').waitFor({ state: "detached" });
    } finally {
      await cardsBefore.dispose();
    }
  });
});
