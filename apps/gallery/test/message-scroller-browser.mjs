import assert from "node:assert/strict";
import { createRequire } from "node:module";
import { test } from "node:test";

const { chromium } = createRequire(import.meta.url)("playwright-core");
const url = new URL("?component=ai-message-scroller", process.env.GALLERY_URL ?? "http://127.0.0.1:5188/");

function read(viewport) {
  return viewport.evaluate((element) => {
    const top = element.getBoundingClientRect().top;
    const rows = [...element.querySelectorAll("[data-message-id]")];
    const first = rows.find((row) => row.getBoundingClientRect().bottom > top);
    return {
      first: first.dataset.messageId, offset: first.getBoundingClientRect().top - top,
      last: rows.at(-1).dataset.messageId, count: rows.length,
      distance: element.scrollHeight - element.clientHeight - element.scrollTop,
    };
  });
}

function assertAnchor(before, after, readerDelta = 0) {
  assert.equal(after.first, before.first);
  assert.ok(Math.abs(after.offset - before.offset + readerDelta) <= 1,
    `expected offset ${before.offset - readerDelta}, got ${after.offset}`);
}

// PageUp and Home may scroll across multiple frames before a message arrives.
async function waitForScrollToSettle(viewport) {
  await viewport.evaluate((element) => new Promise((resolve) => {
    let top = element.scrollTop, stable = 0;
    function check() {
      stable = element.scrollTop === top ? stable + 1 : 0;
      top = element.scrollTop;
      if (stable >= 5) resolve();
      else requestAnimationFrame(check);
    }
    requestAnimationFrame(check);
  }));
}

for (const [width, height, theme] of [[1440, 900, "light"], [390, 844, "dark"]]) {
  test(`long conversation preserves reading, selection and keyboard focus at ${width}px`, async () => {
    const browser = await chromium.launch({ executablePath: process.env.GALLERY_CHROME_BIN });
    try {
      const page = await browser.newPage({ viewport: { width, height } });
      const errors = [];
      page.on("pageerror", (error) => errors.push(error.message));
      await page.addInitScript((value) => localStorage.setItem("ole-gallery-theme", value), theme);
      page.setDefaultTimeout(6000);
      await page.goto(url.href);
      const viewport = page.getByRole("region", { name: "对话消息" });
      const log = viewport.getByRole("log");
      const button = (name) => page.getByRole("button", { name, exact: true });
      const back = button("回到最新消息");
      const append = button("收到新消息");
      const grow = button("增长末行");
      const choose = async (label, value) => {
        await page.getByRole("combobox", { name: label }).click();
        await page.getByRole("option", { name: value, exact: true }).click();
      };
      // A background message update must leave the current text selection and focus alone.
      const deliver = (control) => control.evaluate((element) => element.click());
      await log.waitFor();
      const initial = await read(viewport);
      assert.ok(initial.count >= 19 && initial.distance <= 1);
      const text = await log.locator('[data-message-id="a-18"] p').evaluate(async (paragraph) => {
        const selection = document.getSelection();
        const changed = new Promise((resolve) => document.addEventListener("selectionchange", resolve, { once: true }));
        const range = document.createRange();
        range.selectNodeContents(paragraph);
        selection.removeAllRanges();
        selection.addRange(range);
        await changed;
        return selection.toString();
      });
      assert.ok(text);
      await deliver(grow);
      await back.waitFor();
      const growth = await read(viewport);
      assertAnchor(initial, growth);
      assert.equal(growth.last, initial.last);
      assert.equal(growth.count, initial.count);
      assert.ok(growth.distance > 8);
      await deliver(append);
      const received = await read(viewport);
      assertAnchor(growth, received);
      assert.notEqual(received.last, growth.last);
      assert.equal(received.count, growth.count + 1);
      assert.equal(await page.evaluate(() => document.getSelection().toString()), text);
      await back.focus();
      await page.keyboard.press("Enter");
      await back.waitFor({ state: "hidden" });
      assert.ok(await viewport.evaluate((element) => element === document.activeElement));
      await deliver(append);
      assert.ok((await read(viewport)).distance <= 1);

      for (const key of ["Home", "PageUp"]) {
        await viewport.press(key);
        await back.waitFor();
        await waitForScrollToSettle(viewport);
        const paused = await read(viewport);
        await deliver(append);
        await deliver(grow);
        assertAnchor(paused, await read(viewport));
        assert.ok(await viewport.evaluate((element) => element === document.activeElement));
        await viewport.press("End");
        await back.waitFor({ state: "hidden" });
        assert.ok((await read(viewport)).distance <= 1);
      }

      await choose("初始位置", "第 8 条锚点");
      const middle = await read(viewport);
      assert.equal(middle.first, "a-8");
      // Deliver the page of history after native scrollTop changes but before its scroll event.
      await viewport.evaluate((element) => {
        element.dispatchEvent(new WheelEvent("wheel", { bubbles: true, deltaY: -4 }));
        element.scrollTop -= 4;
        [...document.querySelectorAll("button")].find((node) => node.textContent.trim() === "前插历史").click();
      });
      await waitForScrollToSettle(viewport);
      const prepended = await read(viewport);
      assertAnchor(middle, prepended, -4);
      assert.equal(prepended.count, middle.count + 1);
      await button("前插历史").click();
      assertAnchor(prepended, await read(viewport));
      await viewport.hover();
      await page.mouse.wheel(0, 2400);
      await back.waitFor({ state: "hidden" });
      await deliver(append);
      assert.ok((await read(viewport)).distance <= 1);
      await choose("会话", "课堂导入");
      assert.equal((await read(viewport)).first, "b-8");
      assert.equal(await log.locator('[data-message-id^="a-"]').count(), 0);
      assert.ok(await page.evaluate(() => document.documentElement.scrollWidth <= window.innerWidth + 1));
      assert.deepEqual(errors, []);
    } finally {
      await browser.close();
    }
  });
}

for (const width of [1440, 390]) for (const theme of ["light", "dark"]) {
  test(`#48: streamed tail, reading anchor and sticky follow at ${width}px/${theme}`, async () => {
    const browser = await chromium.launch({ executablePath: process.env.GALLERY_CHROME_BIN });
    try {
      const page = await browser.newPage({ viewport: { width, height: width === 390 ? 811 : 900 } });
      page.setDefaultTimeout(6000);
      const errors = [];
      page.on("pageerror", err => errors.push(err.message));
      page.on("console", msg => { if (msg.type() === "error") errors.push(msg.text()); });
      const route = state => new URL(`/preview/ai-message-scroller?canvas-theme=${theme}&state=${state}`, url).href;
      await page.goto(route("conversation"));
      const stage = page.locator('[data-stage-specimen][data-slot="ai-thread"]');
      const toolbar = stage.getByRole("group", { name: "对话滚动操作" });
      const viewport = stage.getByRole("region", { name: "对话消息" });
      const readout = toolbar.locator("[data-reading-report]");
      const pill = stage.getByRole("button", { name: /回到底部/ });
      const click = name => toolbar.getByRole("button", { name, exact: true }).click();
      const report = async (lock, unread) => {
        await readout.getByText("粘底：" + lock, { exact: true }).waitFor();
        await readout.getByText("未读 " + unread, { exact: true }).waitFor();
      };
      await report("开", 0);
      assert.equal(await stage.evaluate(el => el.closest("[data-ole-context]")?.dataset.oleContext), theme);
      const box = await viewport.boundingBox(), bar = await toolbar.boundingBox();
      assert.ok(box.y >= bar.y + bar.height + 4 && Math.abs(box.x - bar.x) < 12);
      const measure = await viewport.evaluate(el => {
        const items = [...el.querySelectorAll("[data-message-id]")].slice(0, 3).map(x=>x.getBoundingClientRect());
        return { within: items[1].top-items[0].bottom, between: items[2].top-items[1].bottom,
          overflow: document.documentElement.scrollWidth - document.documentElement.clientWidth };
      });
      assert.ok(measure.within >= 12 && measure.within <= 16 && measure.between >= 28 && measure.between <= 32);
      assert.equal(measure.overflow, 0);
      await viewport.evaluate(el => { el.scrollTop = el.scrollHeight - el.clientHeight - 48; });
      await readout.getByText("距底 48 px", { exact: true }).waitFor();
      await report("开", 0);
      await click("追加消息");
      assert.ok((await read(viewport)).distance <= 1);
      await viewport.evaluate(el => { el.scrollTop = el.scrollHeight - el.clientHeight - 49; });
      await report("关", 0);
      await pill.waitFor();
      await viewport.hover();
      await page.mouse.wheel(0, -300);
      await waitForScrollToSettle(viewport);
      let paused = await read(viewport);
      assert.ok(paused.distance > 49 && paused.count >= 36);
      const headerY = await toolbar.boundingBox();
      assert.ok(Math.abs(bar.y - headerY.y) < 1);
      const p = await pill.boundingBox(), v = await viewport.boundingBox();
      assert.ok(Math.abs((p.x + p.width/2) - (v.x+v.width/2)) < 4 && p.y + p.height <= v.y+v.height);
      await click("载入历史");
      const prepended = await read(viewport);
      assert.equal(prepended.count, paused.count + 6);
      assertAnchor(paused, prepended);
      await report("关", 0);
      for (let i = 0; i < 10; i++) await click("载入历史");
      const long = await read(viewport);
      assert.ok(long.count >= 100);
      assertAnchor(paused, long);
      const barPainted = await toolbar.evaluate(el => {
        const r = el.getBoundingClientRect();
        return el.contains(document.elementFromPoint(r.left + r.width/2, r.bottom-2));
      });
      assert.ok(barPainted, "toolbar owns its own painted band, even when the log has over 100 messages");
      await click("流式增长");
      await report("关", 1);
      assertAnchor(paused, await read(viewport));
      const active = viewport.locator('[data-stream-tail="active"]');
      const message = viewport.locator("[data-message-id]").last();
      await active.waitFor();
      // Inspect the painted row on *every frame*, including intermediate reflows and final collapse.
      const paint = message.evaluate(el => new Promise(resolve => {
        const started = performance.now(), frames = new Set(), problems = [];
        const startTop = el.parentElement.closest('[data-slot="message-scroller-viewport"]').scrollTop;
        function frame() {
          const body = el.querySelector("[data-stream-text]"), tail = el.querySelector("[data-stream-tail]");
          if (body) frames.add(body.children.length);
          if (tail && body && (tail.previousElementSibling !== body || tail.getBoundingClientRect().top < body.getBoundingClientRect().bottom - 0.5)) problems.push("tail precedes body");
          if (el.parentElement.closest('[data-slot="message-scroller-viewport"]').scrollTop !== startTop) problems.push("reader stolen");
          if (performance.now() - started > 5500 || !tail) resolve({ problems: [...new Set(problems)], frames: [...frames] });
          else requestAnimationFrame(frame);
        }
        requestAnimationFrame(frame);
      }));
      const painted = await paint;
      assert.deepEqual(painted.problems, []);
      assert.deepEqual(painted.frames, [1,2,3,4]);
      assert.equal(await message.locator("[data-renderer=temml] math").count(), 3);
      await report("关", 1);
      assertAnchor(paused, await read(viewport));
      await click("追加消息");
      await report("关", 2);
      await click("载入历史");
      await report("关", 2);
      assertAnchor(paused, await read(viewport));
      await pill.click();
      await pill.waitFor({ state: "hidden" });
      await report("开", 0);
      assert.ok((await read(viewport)).distance <= 1);
      // Unlock *after* a stream starts: same message growth is still one unread, not one per chunk.
      await click("流式增长");
      await viewport.hover();
      await page.mouse.wheel(0, -320);
      await report("关", 0);
      await report("关", 1);
      await pill.getByText("正在输出 · 回到底部", { exact: false }).waitFor();
      await page.emulateMedia({ reducedMotion: "reduce" });
      await pill.click();
      assert.ok((await read(viewport)).distance <= 1);
      await report("开", 0);
      await active.waitFor({ state: "hidden" });
      assert.ok((await read(viewport)).distance <= 1);
      await page.goto(route("empty"));
      await stage.getByRole("button", { name: "设计一项随堂检测" }).click();
      await active.waitFor();
      assert.equal(await viewport.locator("[data-message-id]").count(), 2);
      await active.waitFor({ state: "hidden" });
      assert.equal(await viewport.locator("[data-message-id]").last().locator("math").count(), 3);
      assert.ok((await read(viewport)).distance <= 1);
      await page.goto(route("streaming"));
      await active.waitFor();
      const pinned = await viewport.evaluate(el => new Promise(resolve => {
        const distances = [], limit = performance.now() + 5500;
        function next() {
          distances.push(el.scrollHeight - el.clientHeight - el.scrollTop);
          if (performance.now() > limit || !el.querySelector("[data-stream-tail]")) resolve(Math.max(...distances));
          else requestAnimationFrame(next);
        }
        requestAnimationFrame(next);
      }));
      assert.ok(pinned <= 1, `stream drifted ${pinned}px`);
      assert.deepEqual(errors, []);
      console.log({ width, theme, longRows: long.count, pinnedMaxPx: pinned, headerGap: box.y-bar.y-bar.height, ...measure, prependDrift: prepended.offset-paused.offset,
        tailParagraphs: painted.frames, remainingDistance: (await read(viewport)).distance, errors: errors.length });
    } finally { await browser.close(); }
  });
}
