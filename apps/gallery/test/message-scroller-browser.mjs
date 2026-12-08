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
      // Force a layout scroll clamp before ResizeObserver, as seen while the
      // body at the bottom changes height after the document font becomes ready.
      const clamp = await viewport.evaluate((element) => {
        const log = element.querySelector('[role="log"]');
        const padding = Number.parseFloat(getComputedStyle(log).paddingBottom);
        const top = element.scrollTop;
        log.style.paddingBottom = `${padding - 4}px`;
        const clamped = element.scrollTop;
        element.dispatchEvent(new Event("scroll"));
        return { top, clamped };
      });
      assert.ok(clamp.clamped < clamp.top);
      // Let ResizeObserver see the shortened content before restoring it.
      await waitForScrollToSettle(viewport);
      await viewport.evaluate((element) => element.querySelector('[role="log"]').style.removeProperty("padding-bottom"));
      await waitForScrollToSettle(viewport);
      assert.ok((await read(viewport)).distance <= 1);

      // Preserve a deliberate one-pixel movement, even below the end-button threshold.
      await viewport.evaluate((element) => {
        const log = element.querySelector('[role="log"]');
        const padding = Number.parseFloat(getComputedStyle(log).paddingBottom);
        element.scrollTop -= 1;
        element.dispatchEvent(new Event("scroll"));
        log.style.paddingBottom = `${padding + 16}px`;
      });
      await waitForScrollToSettle(viewport);
      assert.ok((await read(viewport)).distance > 8);
      await viewport.evaluate((element) => element.querySelector('[role="log"]').style.removeProperty("padding-bottom"));
      await viewport.press("End");
      await waitForScrollToSettle(viewport);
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
