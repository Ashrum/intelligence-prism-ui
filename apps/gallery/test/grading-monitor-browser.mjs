import assert from "node:assert/strict";
import { createRequire } from "node:module";
import { before, after, test } from "node:test";

const { chromium } = createRequire(import.meta.url)("playwright-core");
const base = process.env.GALLERY_URL ?? "http://127.0.0.1:5285";
let browser;
before(async () => { browser = await chromium.launch({ executablePath: process.env.GALLERY_CHROME_BIN }); });
after(async () => browser?.close());

function textContrast(root) {
  const rgbCanvas = document.createElement("canvas").getContext("2d", { willReadFrequently: true });
  function rgba(color) {
    rgbCanvas.clearRect(0, 0, 1, 1); rgbCanvas.fillStyle = color; rgbCanvas.fillRect(0, 0, 1, 1);
    return Array.from(rgbCanvas.getImageData(0, 0, 1, 1).data);
  }
  const lum = color => color.slice(0, 3).map(v => v / 255).map(n => n <= .04045 ? n / 12.92 : ((n + .055) / 1.055) ** 2.4)
    .reduce((sum, v, i) => sum + v * [.2126, .7152, .0722][i], 0);
  function contrast(el) {
    const fg = rgba(getComputedStyle(el).color);
    for (let bgNode = el; bgNode; bgNode = bgNode.parentElement) {
      const bg = rgba(getComputedStyle(bgNode).backgroundColor);
      if (bg[3] !== 255) continue;
      const a = lum(fg), b = lum(bg);
      return (Math.max(a, b) + .05) / (Math.min(a, b) + .05);
    }
    throw Error("No opaque background: " + el.textContent);
  }
  const walker = document.createTreeWalker(root, NodeFilter.SHOW_TEXT);
  let min = Infinity;
  while (walker.nextNode()) {
    const text = walker.currentNode, el = text.parentElement;
    if (!text.textContent.trim() || !el || !el.getClientRects().length || el.closest(".sr-only, [hidden], button:disabled, [aria-disabled=true]")) continue;
    min = Math.min(min, contrast(el));
  }
  return min;
}

function readings(scene) {
  const rect = el => el.getBoundingClientRect();
  const axes = [...scene.querySelector(".scan-task-deck-scale").children].map(el => rect(el).x);
  const rgbCanvas = document.createElement("canvas").getContext("2d", { willReadFrequently: true });
  function rgba(color) {
    rgbCanvas.clearRect(0, 0, 1, 1); rgbCanvas.fillStyle = color; rgbCanvas.fillRect(0, 0, 1, 1);
    return Array.from(rgbCanvas.getImageData(0, 0, 1, 1).data);
  }
  // Inspect the actual painted pixels, not a claim in a data attribute.
  function magentaDotCount(canvas, button) {
    const ctx = canvas.getContext("2d"), box = rect(canvas), area = rect(button);
    const sx = canvas.width / box.width;
    const start = Math.round((area.x - box.x) * sx), end = Math.round((area.right - box.x) * sx);
    const { data, width: w, height: h } = ctx.getImageData(start, 0, end - start, canvas.height);
    const magenta = rgba(getComputedStyle(canvas).getPropertyValue("--ole-accent-magenta-ui"));
    const pixels = new Set();
    for (let i = 0; i < w * h; i++) {
      if ([0, 1, 2].every(k => Math.abs(data[i * 4 + k] - magenta[k]) <= 8) && data[i * 4 + 3] > 240) pixels.add(i);
    }
    let dots = 0;
    while (pixels.size) {
      const seed = pixels.values().next().value; pixels.delete(seed);
      const queue = [seed]; dots++;
      for (let ix = 0; ix < queue.length; ix++) {
        const p = queue[ix];
        for (const n of [p - w, p + w, ...(p % w ? [p - 1] : []), ...(p % w < w - 1 ? [p + 1] : [])])
          if (pixels.delete(n)) queue.push(n);
      }
    }
    return dots;
  }
  const rows = [...scene.querySelectorAll("[data-monitor-stage]")].map(row => {
    const canvas = row.querySelector("canvas"), box = rect(canvas);
    const buckets = [...row.querySelectorAll("button[data-scan-bucket]")];
    const actionBox = rect(row.querySelector(".scan-task-deck-actions"));
    const actions = [...row.querySelectorAll(".scan-task-deck-actions > button")].map(rect);
    return {
      ranges: buckets.map(btn => [+btn.dataset.bucketStart, +btn.dataset.bucketEnd]),
      dots: buckets.filter(btn => +btn.dataset.bucketIssues > 0).map(btn => [Number(btn.dataset.bucketIssues), magentaDotCount(canvas, btn)]),
      track: [box.x, box.y, box.width, box.height], geometry: buckets.map(btn => rect(btn).x),
      actionLine: actions.every(b => Math.abs(b.y + b.height / 2 - actionBox.y - actionBox.height / 2) < 1),
      actionOverflow: actions.some(b => b.x < rect(row).x || b.right > rect(row).right),
      max: +row.querySelector("[role=progressbar]").getAttribute("aria-valuemax"),
      ariaNested: !!row.querySelector('[role=progressbar] [data-scan-bucket]'),
    };
  });
  return { axes, rows, width: document.documentElement.clientWidth, overflow: document.documentElement.scrollWidth - document.documentElement.clientWidth };

}

for (const width of [1440, 390]) for (const theme of ["light", "dark"]) {
  for (const state of ["concurrent", "exception", "scanning", "complete"]) {
    test(`grading monitor: ${width} ${theme} ${state} × 12 / 48 / 320`, async () => {
      const page = await browser.newPage({ viewport: { width, height: width === 390 ? 811 : 900 }, reducedMotion: "reduce", colorScheme: theme });
      page.setDefaultTimeout(4500);
      const errors = [];
      page.on("pageerror", err => errors.push(err.message));
      page.on("console", msg => { if (msg.type() === "error") errors.push(msg.text()); });
      try {
        await page.goto(new URL(`/preview/grading-monitor?state=${state}&canvas-theme=${theme}`, base).href);
        const scene = page.locator(`[data-scan-view="monitor"][data-scan-preset="${state}"]`);
        await scene.waitFor(); await page.evaluate(() => document.fonts.ready);
        await page.locator(`html[data-ole-context="${theme}"]`).waitFor();
        const labels = ["12 份", "48 份（整班）", "320 份（年级）"];
        for (const [i, total] of [12, 48, 320].entries()) {
          await scene.getByRole("button", { name: labels[i], exact: true }).click();
          if (state === "concurrent") await scene.getByRole("button", { name: "暂停模拟流水线" }).click();
          const receipt = scene.locator('[data-monitor-stage="receipt"]');
          await receipt.locator(`button[data-bucket-end="${total}"]`).waitFor();
          await page.evaluate(() => new Promise(res => requestAnimationFrame(() => requestAnimationFrame(res))));
          const m = await scene.evaluate(readings);
          const contrast = await scene.evaluate(textContrast);
          assert.equal(m.overflow, 0); assert.ok(contrast >= 4.5, `text contrast ${contrast}`);
          const grain = scene.locator(".scan-task-deck-unit");
          if (total === 12) assert.equal(await grain.count(), 0);
          else assert.equal(await grain.textContent(), total === 48 ? "每格 4 份" : "每格 ≈ 27 份");
          for (const r of m.rows) {
            assert.ok(!r.ariaNested && r.actionLine && !r.actionOverflow, JSON.stringify(r));
            assert.equal(r.max, total);
            assert.deepEqual(r.ranges, Array.from({ length: 12 }, (_, i) => [Math.floor(total * i / 12) + 1, Math.floor(total * (i + 1) / 12)]));
            for (const [i, tick] of m.axes.entries()) {
              const edge = i < 4 ? r.geometry[i * 3] : r.track[0] + r.track[2];
              assert.ok(Math.abs(tick - edge) < .5, `tick ${i} ${tick} vs ${edge}`);
            }
            for (const [n, dots] of r.dots) assert.ok(n >= 1 && dots >= 2, JSON.stringify(r));
          }
          if (state === "exception" && total === 320)
            assert.deepEqual(m.rows.map(r => r.dots), [[[1, 2]], [], []]);
          const card = scene.locator(".scan-task-deck");
          const stable = () => card.evaluate(el => [...el.querySelectorAll("[data-monitor-stage],[data-monitor-flow]")].map(n => {
            const b = n.getBoundingClientRect(); return [b.x + scrollX, b.y + scrollY, b.width, b.height];
          }));
          const button = receipt.locator(state === "exception" ? '[data-bucket-issues="1"]' : '[data-scan-bucket="12"]');
          const expected = await button.getAttribute("aria-label");
          if (total === 48) {
            const first = receipt.locator('[data-scan-bucket="1"]');
            await first.focus(); await page.keyboard.press("ArrowRight");
            assert.equal(await page.locator(":focus").getAttribute("data-scan-bucket"), "2");
            await page.keyboard.press("End");
            assert.equal(await page.locator(":focus").getAttribute("data-scan-bucket"), "12");
          }
          await button.scrollIntoViewIfNeeded(); const origin = await stable();
          if (total === 12) await button.hover(); else if (total === 48) await button.press("Enter"); else await button.click();
          const popup = page.locator('[data-slot="popover-popup"].scan-bucket-popup');
          await popup.waitFor();
          assert.ok(await popup.evaluate(textContrast) >= 4.5);
          assert.ok(expected.includes(await popup.locator('[data-slot="popover-title"]').innerText()));
          assert.ok(expected.includes(await popup.locator("p").innerText()));
          assert.deepEqual(await stable(), origin);
          await page.keyboard.press("Escape"); await popup.waitFor({ state: "hidden" });
          const other = scene.locator("[data-scan-more]");
          await other.scrollIntoViewIfNeeded(); const before = await stable(); await other.click();
          const title = page.getByRole("heading", { name: "其他扫描任务" });
          await title.waitFor();
          const otherPopup = page.locator('[data-slot="popover-popup"]').filter({ has: title });
          assert.ok(await otherPopup.evaluate(textContrast) >= 4.5);
          assert.ok(await title.evaluate(el => parseFloat(getComputedStyle(el).fontSize)) <= 14);
          assert.deepEqual(await stable(), before);
          await page.keyboard.press("Escape");
          console.log(`${width} ${theme} ${state} N=${total}: contrast=${contrast.toFixed(2)}, overflow=0px, popover drift=0px; issues/counts painted=${JSON.stringify(m.rows.map(r => r.dots))}`);
        }
        assert.deepEqual(errors, []);
      } finally { await page.close(); }
    });
  }
}
