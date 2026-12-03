import assert from "node:assert/strict";
import { openPresetControls } from "./preset-controls.mjs";
import { createRequire } from "node:module";
import { test } from "node:test";

const { chromium } = createRequire(import.meta.url)("playwright-core");
const gallery = new URL(process.env.GALLERY_URL ?? "http://127.0.0.1:5188/");
gallery.hash = "paper-sortable";
const original = ["axis", "rate", "proof", "range"];
const swapped = ["rate", "axis", "proof", "range"];

async function withDemo(config, run) {
  const browser = await chromium.launch({ executablePath: process.env.GALLERY_CHROME_BIN });
  try {
    const page = await browser.newPage(config);
    const errors = [];
    page.on("pageerror", (error) => errors.push(error.message));
    page.setDefaultTimeout(5500);
    await page.goto(gallery.href);
    const demo = page.locator("#paper-sortable");
    await openPresetControls(demo);
    const list = demo.getByRole("list", { name: "试卷题序" });
    await list.waitFor();
    await list.scrollIntoViewIfNeeded();
    const button = (name) => demo.getByRole("button", { name, exact: true });
    const order = () => list.getByRole("listitem").evaluateAll((rows) => rows.map((row) => row.dataset.itemId));
    await run({ page, demo, list, button, order });
    assert.deepEqual(errors, []);
  } finally { await browser.close(); }
}

async function center(locator) {
  const bounds = await locator.boundingBox();
  assert.ok(bounds);
  return { x: Math.round(bounds.x + bounds.width / 2), y: Math.round(bounds.y + bounds.height / 2) };
}

async function waitForKeyboardGeometry(page, demo, list, start) {
  await list.locator('[data-dragging="true"]').waitFor();
  await demo.getByText(`当前目标为第 ${start} 位。`, { exact: true }).waitFor({ state: "attached" });
  // KeyboardSensor attaches on a later task and sortable measures its targets on layout.
  await page.evaluate(() => new Promise(resolve => requestAnimationFrame(() => requestAnimationFrame(resolve))));
}

test("paper order commits once by button, keyboard or mouse, respects locked rows and discards cancelled or stale drags", async () => {
  await withDemo({ viewport: { width: 1280, height: 900 }, colorScheme: "light", reducedMotion: "reduce" }, async ({ page, demo, list, button, order }) => {
    const grip = button("拖动排序：判断函数图像的对称轴");
    const second = button("拖动排序：比较两条直线的变化率");
    const reset = button("恢复初始题序");
    await button("下移：判断函数图像的对称轴").click();
    assert.deepEqual(await order(), swapped);
    await grip.focus();
    await page.keyboard.press("Space");
    await waitForKeyboardGeometry(page, demo, list, 2);
    await page.keyboard.press("ArrowDown");
    await page.keyboard.press("Escape");
    await list.locator('[data-dragging="true"]').waitFor({ state: "detached" });
    assert.deepEqual(await order(), swapped);
    await page.keyboard.press("Enter");
    await waitForKeyboardGeometry(page, demo, list, 2);
    await page.keyboard.press("ArrowUp");
    await demo.getByText("当前目标为第 1 位。", { exact: true }).waitFor({ state: "attached" });
    await page.keyboard.press("Enter");
    await list.locator('[data-dragging="true"]').waitFor({ state: "detached" });
    assert.deepEqual(await order(), original);
    assert.equal(await grip.evaluate((el) => document.activeElement === el), true);
    assert.equal(await button("上移：判断函数图像的对称轴").isDisabled(), true);

    async function dragTo(target, during) {
      await grip.scrollIntoViewIfNeeded();
      const from = await center(grip);
      await page.mouse.move(from.x, from.y);
      await page.mouse.down();
      await page.mouse.move(from.x, from.y + 10, { steps: 4 });
      await list.locator('[data-dragging="true"]').waitFor();
      await page.mouse.move(target.x, target.y, { steps: 12 });
      if (during) await during();
      await page.mouse.up();
      await list.locator('[data-dragging="true"]').waitFor({ state: "detached" });
    }
    await dragTo(await center(second));
    assert.deepEqual(await order(), swapped);
    await reset.click({ delay: 80 });
    assert.deepEqual(await order(), original, "reset before outside drop");
    const bounds = await list.boundingBox();
    await dragTo({ x: bounds.x + bounds.width + 20, y: bounds.y + bounds.height / 2 });
    assert.deepEqual(await order(), original);
    await button("2 秒后模拟草稿同步").click({ delay: 80 });
    await dragTo(await center(second), () => demo.getByText("已收到新的草稿修订。", { exact: true }).waitFor());
    assert.deepEqual(await order(), original);
    await demo.getByText("列表已更新，请重新排序。", { exact: true }).waitFor({ state: "attached" });
    await button("锁定相似证明题").click({ delay: 80 });
    assert.equal(await button("上移：证明三角形相似").isDisabled(), true);
    assert.equal(await button("下移：比较两条直线的变化率").isDisabled(), true);
    await dragTo(await center(button("拖动排序：解释参数范围")));
    assert.deepEqual(await order(), original);
    await button("只读试卷").click({ delay: 80 });
    assert.equal(await list.getByRole("button").count(), await list.locator("button:disabled").count());
  });
});

test("touch input reorders from the handle on a narrow dark Gallery", async () => {
  await withDemo({ viewport: { width: 390, height: 844 }, hasTouch: true, isMobile: true, colorScheme: "dark" }, async ({ page, list, button, order }) => {
    assert.equal(await page.locator(".gallery").first().getAttribute("data-prism-theme"), "dark");
    const first = button("拖动排序：判断函数图像的对称轴");
    const start = await center(first);
    const end = await center(button("拖动排序：比较两条直线的变化率"));
    const touch = await page.context().newCDPSession(page);
    const dispatch = (type, points) => touch.send("Input.dispatchTouchEvent", { type, touchPoints: points });
    await dispatch("touchStart", [start]);
    await dispatch("touchMove", [{ x: start.x, y: start.y + 14 }]);
    await list.locator('[data-dragging="true"]').waitFor();
    await dispatch("touchMove", [end]);
    await dispatch("touchEnd", []);
    await list.locator('[data-dragging="true"]').waitFor({ state: "detached" });
    assert.deepEqual(await order(), swapped);
    assert.equal(await page.evaluate(() => document.documentElement.scrollWidth <= document.documentElement.clientWidth + 1), true);
  });
});

test("the same paper draft supports spatial grid keys, cross-row moves, pointer placement and narrow reflow", async () => {
  await withDemo({ viewport: { width: 1280, height: 900 }, colorScheme: "dark", reducedMotion: "reduce" }, async ({ page, demo, list, button, order }) => {
    const grid = button("网格视图");
    const grip = button("拖动排序：判断函数图像的对称轴");
    await grid.click();
    assert.equal(await list.getAttribute("data-layout"), "grid");
    assert.equal(await grid.evaluate((el) => document.activeElement === el), true);
    const cells = list.getByRole("listitem");
    const first = await cells.nth(0).boundingBox();
    const second = await cells.nth(1).boundingBox();
    const third = await cells.nth(2).boundingBox();
    assert.ok(Math.abs(first.y - second.y) < 2 && second.x > first.x);
    assert.ok(Math.abs(first.x - third.x) < 2 && third.y > first.y);
    async function keyboardMove(key, position, expected) {
      const start = (await order()).indexOf("axis") + 1;
      await grip.focus();
      await page.keyboard.press("Space");
      await waitForKeyboardGeometry(page, demo, list, start);
      await page.keyboard.press(key);
      await demo.getByText(`当前目标为第 ${position} 位。`, { exact: true }).waitFor({ state: "attached" });
      await page.keyboard.press("Enter");
      await list.locator('[data-dragging="true"]').waitFor({ state: "detached" });
      assert.deepEqual(await order(), expected);
      assert.equal(await grip.evaluate((el) => document.activeElement === el), true);
    }
    await keyboardMove("ArrowRight", 2, swapped);
    await keyboardMove("ArrowDown", 4, ["rate", "proof", "range", "axis"]);
    await keyboardMove("ArrowLeft", 3, ["rate", "proof", "axis", "range"]);
    await keyboardMove("ArrowUp", 1, original);
    await button("后移：比较两条直线的变化率").click();
    assert.deepEqual(await order(), ["axis", "proof", "rate", "range"]);
    await grid.click();
    assert.equal(await list.getAttribute("data-layout"), "list");
    assert.deepEqual(await order(), ["axis", "proof", "rate", "range"]);
    await grid.click();
    const a = await center(grip);
    const b = await center(button("拖动排序：解释参数范围"));
    await page.mouse.move(a.x, a.y);
    await page.mouse.down();
    await page.mouse.move(a.x + 10, a.y, { steps: 3 });
    await list.locator('[data-dragging="true"]').waitFor();
    await page.mouse.move(b.x, b.y, { steps: 12 });
    await demo.getByText("当前目标为第 4 位。", { exact: true }).waitFor({ state: "attached" });
    await page.mouse.up();
    await list.locator('[data-dragging="true"]').waitFor({ state: "detached" });
    assert.deepEqual(await order(), ["proof", "rate", "range", "axis"]);
    await page.setViewportSize({ width: 390, height: 844 });
    const narrowFirst = await cells.nth(0).boundingBox();
    const narrowSecond = await cells.nth(1).boundingBox();
    assert.ok(Math.abs(narrowFirst.x - narrowSecond.x) < 2 && narrowSecond.y > narrowFirst.y);
    assert.equal(await page.evaluate(() => document.documentElement.scrollWidth <= document.documentElement.clientWidth + 1), true);
  });
});
