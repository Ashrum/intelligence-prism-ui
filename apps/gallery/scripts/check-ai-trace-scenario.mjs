// Runs only against an explicitly supplied Gallery preview. Uses the existing Gallery browser harness dependency.
import assert from "node:assert/strict";
import { createRequire } from "node:module";
import { join } from "node:path";

const { chromium } = createRequire(import.meta.url)("playwright-core");
const base = process.env.GALLERY_URL;
assert.ok(base, "Set GALLERY_URL to the candidate preview");
const browser = await chromium.launch({ executablePath: process.env.GALLERY_CHROME_BIN });
const slot = name => `[data-slot="${name}"]`;
const results = [];
const errors = [];
const rect = element => {
  const { x, y, width, height } = element.getBoundingClientRect();
  return { x, y: y + window.scrollY, width, height };
};
const geometry = locator => locator.evaluate(rect);
const scrollMetrics = locator => locator.evaluate(el => ({
  y: el.scrollTop, remaining: el.scrollHeight - el.clientHeight - el.scrollTop, height: el.clientHeight,
  fade: el.dataset.fade, mask: getComputedStyle(el).maskImage,
  tailInset: el.getBoundingClientRect().bottom - el.querySelector("li:last-child").getBoundingClientRect().bottom,
}));
const untilEnd = async (page, locator) => {
  await page.waitForFunction(node => node.dataset.fade === "top" && node.scrollHeight - node.clientHeight - node.scrollTop <= 1, await locator.elementHandle(), { timeout: 3500 }).catch(async err => { throw new Error(err.message + " " + JSON.stringify(await scrollMetrics(locator))); });
};

function contrastPair(el) {
  const canvas = document.createElement("canvas").getContext("2d", { willReadFrequently: true });
  function luminance(color) {
    canvas.clearRect(0, 0, 1, 1); canvas.fillStyle = color; canvas.fillRect(0, 0, 1, 1);
    const rgb = Array.from(canvas.getImageData(0, 0, 1, 1).data).slice(0, 3).map(byte => {
      const n = byte / 255; return n <= 0.04045 ? n / 12.92 : ((n + 0.055) / 1.055) ** 2.4;
    });
    return rgb[0] * 0.2126 + rgb[1] * 0.7152 + rgb[2] * 0.0722;
  }
  let p = el;
  while (p && getComputedStyle(p).backgroundColor === "rgba(0, 0, 0, 0)") p = p.parentElement;
  if (!p) throw new Error("No local surface for contrast");
  const fg = luminance(getComputedStyle(el).color), bg = luminance(getComputedStyle(p).backgroundColor);
  return (Math.max(fg, bg) + 0.05) / (Math.min(fg, bg) + 0.05);
}

try {
  for (const width of [1440, 390]) for (const theme of ["light", "dark"]) {
    const page = await browser.newPage({ viewport: { width, height: width === 390 ? 811 : 900 }, colorScheme: theme, reducedMotion: width === 390 && theme === "dark" ? "reduce" : "no-preference" });
    page.on("pageerror", e => errors.push(e.message));
    page.on("console", msg => { if (msg.type() === "error") errors.push(msg.text()); });
    for (const preset of ["running", "completed", "interrupted", "plan", "contained"]) {
      const url = new URL(base); url.search = new URLSearchParams({ view: "specimen", state: preset, "canvas-theme": theme }); url.hash = "ai-trace";
      const response = await page.goto(url.href);
      assert.equal(response.status(), 200);
      const stage = page.locator(`[data-trace-preset="${preset}"]`);
      const heading = stage.locator(slot("ai-trace-header")).first();
      const header = heading.locator(slot("ai-trace-trigger"));
      const footer = stage.getByRole("contentinfo", { name: "标本调试" }).or(stage.locator('footer[aria-label="标本调试"]'));
      const details = stage.locator(slot("ai-trace-details")).first();
      const advance = footer.getByRole("button", { name: "推进一步" });
      await header.waitFor();
      await stage.evaluate(e => e.ownerDocument.fonts.ready);
      assert.equal(await stage.evaluate(el => getComputedStyle(el).colorScheme), theme);
      assert.ok(await stage.locator('[data-user-bubble-tone="neutral"]').count() === 1);
      assert.equal(await footer.locator('xpath=ancestor::article').count(), 0, "demo buttons outside messages");
      assert.equal(await stage.locator('article button').filter({ hasText: /推进一步|完成分析|停止分析|重新运行|重新展开/ }).count(), 0);
      const bubble = stage.locator('[data-align="end"] [data-slot="ai-message-body"]');
      const bubbleAA = await bubble.evaluate(contrastPair);
      assert.ok(bubbleAA >= 4.5, `neutral bubble contrast ${bubbleAA}`);
      const before = await geometry(header);
      if (preset === "completed") {
        assert.equal(await header.getAttribute("aria-expanded"), "false");
        await footer.getByRole("button", { name: "重新展开" }).click();
      }
      await details.waitFor(); await page.waitForTimeout(230);
      const { axis, overflow, panel } = await stage.evaluate(el => {
        const heading = el.querySelector('[data-slot="ai-trace-header"]');
        const icon = heading.querySelector('[data-slot="ai-trace-icon"], :scope > span:first-child > svg').getBoundingClientRect();
        const d = el.querySelector('[data-slot="ai-trace-details"]');
        return { axis: Math.abs(icon.left + icon.width / 2 - d.getBoundingClientRect().left - parseFloat(getComputedStyle(d).borderLeftWidth) / 2),
          overflow: el.scrollWidth - el.clientWidth, panel: el.querySelector('[data-slot="ai-trace"]').dataset.variant };
      });
      assert.ok(axis <= 0.5 && overflow === 0 && panel === "subtle", JSON.stringify({ axis, overflow, panel }));
      const after = await geometry(header);
      const shift = Math.abs(after.y - before.y);
      assert.ok(shift <= 1, "opening must not move the trace header: " + shift);
      await page.mouse.move(0, 0);
      assert.equal(await header.evaluate(el => getComputedStyle(el).backgroundColor), "rgba(0, 0, 0, 0)");
      await header.hover();
      assert.notEqual(await header.evaluate(el => getComputedStyle(el).backgroundColor), "rgba(0, 0, 0, 0)");
      const metaAA = await heading.getByText(({running: "检索中", completed: "已完成", interrupted: "已中断", plan: "分析中", contained: "生成中"})[preset], {exact: true}).evaluate(contrastPair);
      assert.ok(metaAA >= 4.5, "hovered metadata contrast: " + metaAA);
      const record = { width, theme, preset, axis, shift, bubbleAA, metaAA };
      const capture = async () => {
        if (process.env.TRACE_SCREEN_DIR) await stage.screenshot({ path: join(process.env.TRACE_SCREEN_DIR, `trace-${width}-${theme}-${preset}.png`) });
      };
      if (preset !== "plan") await capture();
      if (preset === "running" || preset === "interrupted") {
        if (preset === "running") {
          await advance.click();
          await footer.getByRole("button", { name: "停止分析" }).click();
        }
        assert.match(await heading.innerText(), /停在第 2 步/);
        assert.equal(await details.locator("li").count(), 2);
        await header.click(); await header.click();
        assert.equal(await details.locator("li").count(), 2);
        await footer.getByRole("button", { name: "重新运行" }).click();
        await footer.getByRole("button", { name: "完成分析" }).click();
        await page.waitForFunction(h => h.getAttribute("aria-expanded") === "false", await header.elementHandle());
        await footer.getByRole("button", { name: "重新展开" }).click();
        assert.equal(await details.locator("li").count(), 3);
      } else if (preset === "plan") {
        const list = details.getByRole("tablist");
        const reasoning = list.getByRole("tab", { name: "执行摘要" });
        await details.getByText("核对评分点", { exact: true }).waitFor();
        await reasoning.focus(); await page.keyboard.press("ArrowRight"); await page.keyboard.press("Enter");
        const nodes = details.locator(slot("ai-trace-plan-step"));
        await nodes.first().waitFor();
        assert.deepEqual(await nodes.evaluateAll(all => all.map(n => n.dataset.state)), ["completed", "active", "pending"]);
        assert.equal(await nodes.nth(1).getAttribute("aria-current"), "step");
        record.doneIconContrast = await nodes.first().locator("svg").evaluate(contrastPair);
        assert.ok(record.doneIconContrast >= 3, "completed icon contrast " + record.doneIconContrast);
        await capture();
        const l = await geometry(list), d = await geometry(details);
        const line = list.locator(slot("tab-indicator"));
        const ink = await line.evaluate(el => getComputedStyle(el).backgroundColor);
        assert.ok(l.width >= d.width - 28, "continuous baseline");
        assert.ok(await list.evaluate(el => parseFloat(getComputedStyle(el).borderBottomWidth) >= 1));
        assert.equal(await line.evaluate(el => el.getBoundingClientRect().height), 2);
        assert.equal(await line.evaluate(el => {
          const probe = document.createElement("span"); probe.style.color = "var(--ole-accent-blue-ui)"; el.after(probe);
          const matches = getComputedStyle(probe).color === getComputedStyle(el).backgroundColor; probe.remove(); return matches;
        }), true, ink);
        await page.keyboard.press("ArrowLeft"); await page.keyboard.press("Enter");
        assert.equal(await reasoning.getAttribute("aria-selected"), "true");
      } else if (preset === "contained") {
        const port = stage.locator(slot("ai-trace-scrollport"));
        assert.equal(await heading.locator('[aria-live="polite"]').count(), 0);
        await untilEnd(page, port);
        const start = await scrollMetrics(port);
        assert.ok(start.fade === "top" && start.mask.includes("16px") && start.tailInset >= 7, JSON.stringify(start));
        assert.equal(await details.locator('li[aria-current="step"]').count(), 1);
        assert.notEqual(await details.locator("li").last().evaluate(el => getComputedStyle(el).color),
          await details.locator("li").first().evaluate(el => getComputedStyle(el).color));
        await advance.evaluate(el => el.click()); await details.locator("li").nth(7).waitFor(); await untilEnd(page, port);
        await port.scrollIntoViewIfNeeded(); await port.hover();
        const rectBefore = await geometry(port); const pageY = await page.evaluate(() => window.scrollY);
        await page.mouse.wheel(0, -45);
        await page.waitForFunction(el => el.dataset.fade === "both", await port.elementHandle());
        const paused = await scrollMetrics(port);
        // Observe a real timer-driven append (including reduced-motion coverage on narrow dark).
        await page.waitForFunction(node => node.querySelectorAll("li").length === 9, await port.elementHandle());
        await page.waitForTimeout(350);
        const grown = await scrollMetrics(port);
        assert.equal(grown.y, paused.y, "auto-follow stole reader position");
        assert.equal(await page.evaluate(() => window.scrollY), pageY, "outer page moved");
        assert.equal((await geometry(port)).y, rectBefore.y);
        await port.focus(); await page.keyboard.press("Home");
        await page.waitForFunction(el => el.dataset.fade === "bottom", await port.elementHandle());
        await page.keyboard.press("End"); await untilEnd(page, port);
        await advance.evaluate(el => el.click()); await details.locator("li").nth(9).waitFor(); await untilEnd(page, port);
        const end = await scrollMetrics(port); assert.ok(end.fade === "top" && end.tailInset >= 7);
        assert.equal(await details.locator("li").count(), 10);
        assert.equal(new Set(await details.locator("li").allTextContents()).size, 10);
        await footer.getByRole("button", { name: "完成分析" }).click();
        await footer.getByRole("button", { name: "重新展开" }).click();
        await footer.getByRole("button", { name: "重新运行" }).click();
        await page.waitForFunction(el => el.dataset.fade === "none", await port.elementHandle());
        assert.equal((await scrollMetrics(port)).mask, "none");
        Object.assign(record, { scrollHeight: start.height, detachedShift: grown.y - paused.y, endInset: end.tailInset });
      }
      results.push(record);
      console.log(JSON.stringify(record));
    }
    await page.close();
  }
  assert.deepEqual(errors, []);
  console.log("PASS", results.length, "preset/viewport/theme combinations; console/page errors:", errors.length);
} finally { await browser.close(); }
