import assert from "node:assert/strict";
import { createRequire } from "node:module";
import { after, before, test } from "node:test";

const { chromium } = createRequire(import.meta.url)("playwright-core");
const base = process.env.GALLERY_URL ?? "http://127.0.0.1:5285/";
const seats = Array.from({ length: 12 }, (_, index) => String(index + 1).padStart(2, "0"));
const stageNames = ["收卷", "试卷解析", "AI 批阅"];
const progressNames = ["答卷扫描进度", "完整答卷的试卷解析进度", "可批答卷的批阅进度"];
let browser;

before(async () => {
  browser = await chromium.launch({ executablePath: process.env.GALLERY_CHROME_BIN });
});
after(async () => { await browser?.close(); });

const button = (scope, name) => scope.getByRole("button", { name, exact: true });
const scene = (page, id) => page.locator(`[data-stage-scene="${id}"] .teacher-scan-scene`);
const monitor = (scope) => scope.getByRole("region", { name: "任务监控", exact: true, includeHidden: true });
const roster = (scope) => scope.getByRole("list", { name: "按座号排列的学生答卷", exact: true, includeHidden: true });
const preview = (scope) => scope.locator("[data-scan-preview]");
const row = (scope, name) => scope.getByRole("group", { name, exact: true, includeHidden: true });
const student = (scope, seat) => scope.locator(`[data-scan-student="${seat}"]`);
const receiptWindow = (scope) => scope.locator("[data-receipt-window]");
const focus = (page) => page.locator(":focus");
const progress = (scope, name) => scope.getByRole("progressbar", { name, exact: true, includeHidden: true });
const received = (scope) => progress(scope, progressNames[0]);
const parsed = (scope) => progress(scope, progressNames[1]);
const grading = (scope) => progress(scope, progressNames[2]);
const currentSeats = (list) => list.locator("[data-scan-student]").evaluateAll(cards => cards.map(card => card.dataset.scanStudent));
const completedSeats = (scope) => row(scope, "AI 批阅").locator('[data-monitor-state="complete"][data-monitor-seat]')
  .evaluateAll(cells => cells.map(cell => cell.dataset.monitorSeat));

function observeReceiptMatrix() {
  const frames = new WeakMap();
  window.receiptMatrixFrames = frames;
  const originalClear = CanvasRenderingContext2D.prototype.clearRect;
  const originalArc = CanvasRenderingContext2D.prototype.arc;
  CanvasRenderingContext2D.prototype.clearRect = function (...args) {
    if (this.canvas.matches('[data-optical-matrix="micro"]') && this.canvas.closest('[data-scan-student="06"]')) {
      frames.set(this.canvas, { columns: new Set(), rows: new Set(), dots: new Set() });
    }
    return originalClear.apply(this, args);
  };
  CanvasRenderingContext2D.prototype.arc = function (x, y, ...args) {
    const frame = frames.get(this.canvas);
    if (frame) {
      frame.columns.add(x);
      frame.rows.add(y);
      frame.dots.add(`${x}:${y}`);
    }
    return originalArc.call(this, x, y, ...args);
  };
}

async function withSpecimen(id, preset, run) {
  const page = await browser.newPage({ viewport: { width: 1440, height: 960 }, reducedMotion: "reduce" });
  page.setDefaultTimeout(8000);
  try {
    if (id === "student-scan" && preset === "scanning") await page.addInitScript(observeReceiptMatrix);
    await page.goto(new URL(`?view=specimen&state=${preset}#${id}`, base).href);
    await page.getByRole("group", { name: "预览画布工具栏" }).waitFor();
    const content = scene(page, id);
    await monitor(content).waitFor();
    await page.evaluate(() => document.fonts.ready.then(() => undefined));
    assert.equal(await content.getAttribute("data-scan-preset"), preset);
    await run(page, content);
  } finally {
    await page.close();
  }
}

async function expectProgress(bar, value, total, timeout) {
  await bar.locator(`xpath=self::*[@aria-valuenow='${value}' and @aria-valuemax='${total}']`)
    .waitFor({ state: "attached", timeout });
}

async function scanImage(image, file, paper = false) {
  await image.waitFor();
  const result = await image.evaluate(async (element) => {
    await element.decode();
    return {
      source: element.currentSrc,
      size: [element.naturalWidth, element.naturalHeight],
      theme: element.closest("[data-ole-context]")?.getAttribute("data-ole-context"),
    };
  });
  const filename = new URL(result.source).pathname.split("/").at(-1);
  assert.ok(filename.startsWith(file) && filename.endsWith(".jpg"), result.source);
  assert.deepEqual(result.size, [1240, 1754]);
  if (paper) assert.equal(result.theme, "paperForcedLight");
  return result;
}

function cardPositions(list) {
  return list.evaluate(element => {
    const grid = element.getBoundingClientRect();
    return [...element.children].map(card => {
      const box = card.getBoundingClientRect();
      const area = card.querySelector("[data-receipt-window]").getBoundingClientRect();
      return [card.dataset.scanStudent, ...[
        box.x - grid.x, box.y - grid.y, box.width, box.height,
        area.x - box.x, area.y - box.y, area.width, area.height,
      ].map(Math.round)];
    });
  });
}

async function deckSnapshot(deck) {
  const axis = await deck.locator("[data-monitor-axis-seat]").evaluateAll(cells => cells.map(cell => cell.dataset.monitorAxisSeat));
  assert.deepEqual(axis, seats);
  const rows = [];
  for (const [index, name] of stageNames.entries()) {
    const group = row(deck, name);
    const bar = progress(group, progressNames[index]);
    const cells = await group.locator("[data-monitor-seat]").evaluateAll(nodes => nodes.map(({ dataset }) =>
      [dataset.monitorSeat, dataset.monitorState, dataset.monitorFront, dataset.monitorBack]));
    assert.deepEqual(cells.map(cell => cell[0]), seats);
    rows.push({
      name,
      value: Number(await bar.getAttribute("aria-valuenow")),
      max: Number(await bar.getAttribute("aria-valuemax")),
      cells,
    });
  }
  return rows;
}

async function expectOwnership(page, id) {
  await page.waitForURL(url => url.hash === `#${id}`);
  const content = scene(page, id);
  const deck = monitor(content);
  await deck.waitFor({ state: "attached" });
  assert.equal(await deck.count(), 1);
  if (id === "grading-monitor") {
    assert.equal(await roster(content).count(), 0);
    assert.equal(await preview(content).count(), 0);
    return deck;
  }
  await roster(content).waitFor({ state: "attached" });
  await preview(content).waitFor({ state: "attached" });
  assert.equal(await roster(content).count(), 1);
  assert.equal(await preview(content).count(), 1);
  const rosterSection = content.locator(".scan-optical-roster");
  const boxes = await Promise.all([deck, rosterSection, preview(content)].map(locator => locator.boundingBox()));
  assert.ok(boxes.every(Boolean));
  const [top, list, paper] = boxes;
  assert.ok(top.y + top.height <= paper.y + 1 && top.y + top.height <= list.y + 1);
  assert.ok(Math.abs(paper.y - list.y) <= 2 && paper.x + paper.width <= list.x + 1, "the optical panel and roster share a desktop row");
  return deck;
}

test("#95 and #96 show the same complete task deck, with the optical workspace in #95", async () => {
  await withSpecimen("grading-monitor", "exception", async (page) => {
    const monitorOnly = await expectOwnership(page, "grading-monitor");
    const snapshot = await deckSnapshot(monitorOnly);
    assert.deepEqual(snapshot.map(({ value, max }) => [value, max]), [[12, 12], [11, 11], [10, 10]]);
    await row(monitorOnly, "收卷").getByText(/23 页/).waitFor();
    assert.deepEqual(await completedSeats(monitorOnly), seats.filter(seat => !["05", "07"].includes(seat)));

    await button(monitorOnly, "查看收卷").press("Enter");
    const workingDeck = await expectOwnership(page, "student-scan");
    assert.deepEqual(await deckSnapshot(workingDeck), snapshot);
    assert.deepEqual(await currentSeats(roster(scene(page, "student-scan"))), seats);
    await button(workingDeck, "查看收卷").press("Enter");
    await scene(page, "student-scan").getByRole("heading", { name: "八年级（2）班答卷", exact: true }).and(focus(page)).waitFor();
  });
});

test("#95 retains the original seat and the teacher's locked side as another paper arrives", async () => {
  await withSpecimen("student-scan", "scanning", async (page, content) => {
    const deck = await expectOwnership(page, "student-scan");
    const list = roster(content);
    const paper = preview(content);
    const second = student(list, "02").getByRole("button");
    const six = student(list, "06");
    const thumbnail = receiptWindow(six);
    const queued = content.locator('[data-scan-filter="queued"]');
    const all = content.locator('[data-scan-filter="all"]');
    assert.deepEqual(await currentSeats(list), seats);
    await queued.press("Enter");
    assert.deepEqual(await currentSeats(list), seats.slice(4));
    await all.press("Enter");
    assert.deepEqual(await currentSeats(list), seats);

    await second.press("Enter");
    await content.locator('[data-scan-preview-seat="02"][data-manual-selection]').waitFor();
    await button(paper, "原卷").press("Enter");
    await button(paper, "P2 背面").press("Enter");
    const back = await scanImage(paper.getByRole("img", { name: "周以安的答卷背面", exact: true }), "student-02-back", true);
    await expectProgress(received(deck), 4, 12);
    const waitingMatrix = thumbnail.locator('[data-optical-matrix="micro"][data-phase="waiting"]');
    await waitingMatrix.waitFor();
    assert.deepEqual(await waitingMatrix.evaluate(canvas => {
      const frame = window.receiptMatrixFrames.get(canvas);
      return frame && [frame.columns.size, frame.rows.size, frame.dots.size];
    }), [5, 7, 35]);
    assert.equal(await thumbnail.locator("img").count(), 0);
    const layout = await cardPositions(list);
    const cardNodes = await list.evaluateHandle(element => [...element.children]);
    const originalWindow = await thumbnail.elementHandle();
    try {
      await button(deck, "开始模拟扫描").press("Enter");
      await thumbnail.locator('[data-optical-matrix="micro"][data-phase="scanning"]').waitFor();
      assert.equal(await six.getAttribute("data-receipt"), "waiting");
      await page.waitForTimeout(1250);
      await button(deck, "暂停模拟扫描").press("Enter");
      await button(deck, "继续模拟扫描").waitFor();
      await page.waitForTimeout(2100);
      await expectProgress(received(deck), 4, 12);
      await button(deck, "继续模拟扫描").press("Enter");
      await expectProgress(received(deck), 5, 12, 2850);
      await button(deck, "暂停模拟扫描").press("Enter");

      await scanImage(thumbnail.locator("img[data-image-ready]"), "student-06-front");
      assert.equal(await thumbnail.evaluate((node, original) => node === original, originalWindow), true);
      assert.equal(await list.evaluate((element, originals) =>
        [...element.children].every((item, index) => item === originals[index]), cardNodes), true);
      assert.deepEqual(await cardPositions(list), layout);
      assert.equal(await second.getAttribute("aria-pressed"), "true");
      assert.equal((await scanImage(paper.getByRole("img", { name: "周以安的答卷背面", exact: true }), "student-02-back", true)).source, back.source);
      await button(paper, "P1 正面").press("Enter");
      const front = await scanImage(paper.getByRole("img", { name: "周以安的答卷正面", exact: true }), "student-02-front", true);
      assert.notEqual(front.source, back.source);
      await button(paper, "光学点阵").press("Enter");
      await paper.locator('canvas[data-optical-matrix="hero"]').waitFor();
      await button(content, "恢复跟随").press("Enter");
      await content.locator('[data-scan-preview-seat="02"]').waitFor({ state: "detached" });
    } finally {
      await cardNodes.dispose();
      await originalWindow.dispose();
    }
  });
});

test("#96 keeps task actions and preserves the paused class and completed grading across views", async () => {
  await withSpecimen("grading-monitor", "concurrent", async (page) => {
    const deck = await expectOwnership(page, "grading-monitor");
    await row(deck, "收卷").getByText("正在扫描", { exact: true }).waitFor();
    await row(deck, "AI 批阅").getByText("正在批阅", { exact: true }).waitFor();
    await expectProgress(grading(deck), 4, 6);
    await button(deck, "暂停模拟扫描").press("Enter");
    await button(deck, "继续模拟扫描").waitFor();
    const pausedAt = await received(deck).getAttribute("aria-valuenow");
    const graded = await completedSeats(deck);
    assert.ok(graded.length >= 4);

    const others = button(deck, "另有 2 项");
    await others.press("Enter");
    const otherTasks = page.getByText("其他扫描任务", { exact: true });
    await otherTasks.waitFor();
    await page.getByText("整式乘法课堂练习", { exact: true }).waitFor();
    await page.getByText("三角形内角和随堂练习", { exact: true }).waitFor();
    await page.keyboard.press("Escape");
    await otherTasks.waitFor({ state: "hidden" });
    await others.and(focus(page)).waitFor();

    await button(deck, "查看收卷").press("Enter");
    const workingDeck = await expectOwnership(page, "student-scan");
    await button(workingDeck, "继续模拟扫描").waitFor();
    await expectProgress(received(workingDeck), pausedAt, 12);
    const gradedInWorkspace = await completedSeats(workingDeck);
    assert.ok(graded.every(seat => gradedInWorkspace.includes(seat)));
    await page.goBack();
    const returned = await expectOwnership(page, "grading-monitor");
    await button(returned, "继续模拟扫描").waitFor();
    await expectProgress(received(returned), pausedAt, 12);
    const gradedAfterBack = await completedSeats(returned);
    assert.ok(gradedInWorkspace.every(seat => gradedAfterBack.includes(seat)));

    const gradingAction = button(row(returned, "AI 批阅"), "查看进度");
    const details = page.getByRole("dialog", { name: "AI 批阅进度", exact: true });
    await gradingAction.press("Enter");
    await button(details, "关闭扫描详情").and(focus(page)).waitFor();
    assert.equal(new URL(page.url()).hash, "#grading-monitor");
    const records = details.getByRole("list", { name: "已收答卷的批阅状态", exact: true });
    assert.equal(await records.getByRole("listitem").count(), Number(pausedAt));
    assert.ok(await records.getByText("已批阅", { exact: true }).count() >= gradedAfterBack.length);
    await page.keyboard.press("Escape");
    await details.waitFor({ state: "hidden" });
    await gradingAction.and(focus(page)).waitFor();
  });
});

test("#96 routes both review actions to the matching selected paper in #95", async () => {
  await withSpecimen("grading-monitor", "exception", async (page) => {
    const board = scene(page, "student-scan");
    const deck = await expectOwnership(page, "grading-monitor");
    await button(row(deck, "收卷"), "核对缺背面").press("Enter");
    const first = page.getByRole("dialog", { name: "陈向宁的答卷", exact: true });
    await first.waitFor();
    const workingDeck = await expectOwnership(page, "student-scan");
    await first.getByText(/05 号.*八年级（2）班/).waitFor();
    assert.equal(await preview(board).getAttribute("data-scan-preview-seat"), "05");
    assert.equal(await student(board, "05").getAttribute("data-receipt"), "missing-back");
    await expectProgress(received(workingDeck), 12, 12);
    await expectProgress(grading(workingDeck), 10, 10);
    assert.equal(await button(first, "背面").isDisabled(), true);
    await scanImage(first.locator("[data-evidence-ready]").getByRole("img", { name: "陈向宁的答卷正面", exact: true }), "student-05-front", true);
    await button(first, "模拟补扫背面").press("Enter");
    await scanImage(first.locator("[data-evidence-ready]").getByRole("img", { name: /陈向宁的答卷背面/ }), "student-05-back", true);
    assert.equal(await student(board, "05").getAttribute("data-receipt"), "missing-back");
    await row(workingDeck, "收卷").getByText(/23 页/).waitFor({ state: "attached" });
    await button(first, "确认背面并补齐").press("Enter");
    await first.getByText(/已补齐背面/).waitFor();
    await row(workingDeck, "收卷").getByText(/24 页/).waitFor({ state: "attached" });
    await expectProgress(parsed(workingDeck), 12, 12);
    await page.keyboard.press("Escape");
    await first.waitFor({ state: "hidden" });

    await page.goBack();
    const returned = await expectOwnership(page, "grading-monitor");
    assert.equal(await button(row(returned, "收卷"), "核对缺背面").count(), 0);
    await button(row(returned, "试卷解析"), "核对第 8 题").press("Enter");
    const second = page.getByRole("dialog", { name: "许知遥的答卷", exact: true });
    await second.waitFor();
    const reviewDeck = await expectOwnership(page, "student-scan");
    await second.getByText(/07 号.*八年级（2）班/).waitFor();
    assert.equal(await preview(board).getAttribute("data-scan-preview-seat"), "07");
    await expectProgress(received(reviewDeck), 12, 12);
    await second.getByText(/第 8 题候选识别为 C/).waitFor();
    const locate = button(second, "定位第 8 题");
    if (await locate.count()) await locate.press("Enter");
    await scanImage(second.locator("[data-evidence-ready]").getByRole("img", { name: /第 8 题.*原卷手写圈选 B/ }), "student-07-front", true);
    await button(second, "确认原卷圈选 B").press("Enter");
    await second.getByText(/已按原卷更正为 B/).waitFor();
    await page.keyboard.press("Escape");
    await second.waitFor({ state: "hidden" });
    await expectProgress(grading(reviewDeck), 12, 12, 12_000);
    await page.goBack();
    const completed = await expectOwnership(page, "grading-monitor");
    await expectProgress(grading(completed), 12, 12);
    assert.deepEqual(await completedSeats(completed), seats);
  });
});
