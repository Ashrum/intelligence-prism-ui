import assert from "node:assert/strict";
import { createRequire } from "node:module";
const { chromium } = createRequire(import.meta.url)("playwright-core");
const base = process.env.GALLERY_URL;
assert.ok(base, "Set GALLERY_URL to the candidate specimen");
const browser = await chromium.launch({ executablePath: process.env.GALLERY_CHROME_BIN });
const errors = [];
let samples = 0;
function appearance(el) {
  const context = document.createElement("canvas").getContext("2d", { willReadFrequently: true });
  const luminance = color => {
    context.clearRect(0, 0, 1, 1); context.fillStyle = color; context.fillRect(0, 0, 1, 1);
    const values = [...context.getImageData(0, 0, 1, 1).data].slice(0, 3).map(byte => {
      const n = byte / 255; return n <= 0.04045 ? n / 12.92 : ((n + 0.055) / 1.055) ** 2.4;
    });
    return values[0] * 0.2126 + values[1] * 0.7152 + values[2] * 0.0722;
  };
  const css = getComputedStyle(el);
  const a = luminance(css.color), b = luminance(css.backgroundColor);
  return { contrast: (Math.max(a, b) + 0.05) / (Math.min(a, b) + 0.05), fg: css.color, bg: css.backgroundColor };
}
try {
  for (const width of [1440, 390]) for (const theme of ["light", "dark"]) {
    const page = await browser.newPage({ viewport: { width, height: width === 390 ? 811 : 900 }, colorScheme: theme, reducedMotion: "reduce" });
    page.setDefaultTimeout(5000);
    page.on("pageerror", e => errors.push(e.message));
    page.on("console", m => { if (m.type() === "error") errors.push(m.text()); });
    const stage = page.locator('[data-agent-experience="split-review"]');
    const pane = stage.locator('[data-slot="split-review-pane"]');
    const ui = stage.getByRole("group", { name: "审阅布局" });
    const surface = stage.getByRole("region", { name: "证据工作面" });
    const draft = stage.getByRole("textbox", { name: "后续跟进草稿" });
    for (const preset of ["split", "primary", "secondary", "revoked"]) {
      const url = new URL(base);
      url.search = new URLSearchParams({ view: "specimen", state: preset, "canvas-theme": theme });
      url.hash = "split-review-pane";
      assert.equal((await page.goto(url.href)).status(), 200);
      await stage.waitFor();
      assert.equal(await stage.evaluate(el => getComputedStyle(el).colorScheme), theme);
      const expected = preset === "split" ? (width === 390 ? "secondary-only" : "split") : preset === "secondary" ? "secondary-only" : "primary-only";
      await stage.locator(`[data-effective-mode="${expected}"]`).waitFor();
      assert.equal(await page.evaluate(() => document.documentElement.scrollWidth - innerWidth), 0);
      let metrics = {};
      if (preset === "split" && width === 1440) {
        const handle = pane.getByRole("separator");
        const bounds = await pane.boundingBox(), pos = await handle.boundingBox();
        const readout = stage.locator("[data-evidence-proportion]");
        const minimums = [];
        for (const side of ["primary", "secondary"]) {
          const grip = await handle.boundingBox();
          await page.mouse.move(grip.x + grip.width / 2, pos.y + pos.height / 2);
          await page.mouse.down();
          await page.mouse.move(side === "primary" ? bounds.x + 1 : bounds.x + bounds.width - 1, pos.y + pos.height / 2, { steps: 8 });
          const edge = pane.locator(`[data-slot="split-review-${side}"]`);
          const clamped = (await edge.boundingBox()).width;
          assert.ok(Math.abs(clamped - 300) < 1, side + " clamp: " + clamped);
          assert.doesNotMatch(await readout.innerText(), /50%/); // Must update before pointer release.
          minimums.push(clamped);
          await page.mouse.up();
          await stage.getByRole("button", { name: "恢复 50% 比例" }).click();
          await readout.filter({ hasText: "50%" }).waitFor();
        }
        const inline = stage.locator('[data-slot="ai-inline-citation"]').first();
        await inline.click();
        const selected = await inline.evaluate(appearance);
        await stage.getByRole("button", { name: "引用 1 个来源" }).click();
        const pill = stage.getByRole("region", { name: "来源" }).getByRole("button", { name: "第 3 页", exact: true });
        assert.deepEqual(await pill.evaluate(appearance), selected);
        assert.ok(selected.contrast >= 4.5);
        const standard = stage.getByRole("region", { name: "来源" }).getByRole("button", { name: "第 4 页", exact: true });
        const idle = await standard.evaluate(appearance); assert.ok(idle.contrast >= 4.5);
        await standard.click();
        await surface.locator('[data-evidence-page="4"]').waitFor();
        const tablist = surface.getByRole("tablist", { name: "工作面视图" });
        const rules = await tablist.locator('[data-slot="tab-indicator"]').evaluate(el => {
          const token = document.createElement("i"); el.appendChild(token); token.style.color = "var(--ole-accent-blue-ui)";
          const target = getComputedStyle(token).color; token.remove();
          return { actual: getComputedStyle(el).backgroundColor, target, height: el.getBoundingClientRect().height, baseline: getComputedStyle(el.closest('[role="tablist"]')).borderBottomWidth };
        });
        assert.equal(rules.actual, rules.target); assert.equal(rules.height, 2); assert.equal(rules.baseline, "0px");
        metrics = { clamp: minimums, reset: await readout.innerText(), citationAA: [idle.contrast, selected.contrast].map(n => +n.toFixed(2)), underline: rules.height };
      }
      if (preset === "primary") {
        const isolated = stage.locator("[data-source-inspector]");
        await isolated.locator("summary").click();
        assert.equal(await isolated.evaluate(el => !!el.closest('[data-slot="split-review-pane"]')), false);
        const log = isolated.getByRole("log");
        await log.getByRole("button", { name: "第 3 页" }).click();
        await isolated.getByText("已选第 3 页").waitFor();
        await isolated.getByRole("button", { name: "引用 1 个来源" }).click();
        const src = isolated.getByRole("region", { name: "来源" });
        await src.getByRole("button", { name: "第 4 页" }).click();
        await isolated.getByText("已选第 4 页").waitFor();
        const activePill = src.getByRole("button", { name: "第 4 页" });
        assert.equal(await activePill.getAttribute("aria-current"), "true");
        const contrast = await activePill.evaluate(appearance); assert.ok(contrast.contrast >= 4.5);
        assert.equal(await surface.count(), 0);
        await isolated.locator("summary").click();
        const mainCite = pane.locator('[data-slot="ai-inline-citation"]').first();
        const stale = await mainCite.elementHandle();
        await draft.fill("这段草稿应保留");
        await mainCite.click();
        await surface.locator('[data-evidence-page="3"]').waitFor();
        await surface.getByRole("tab", { name: "项目核对清单" }).click();
        await page.locator('[data-preset="revoked"]').click();
        await stage.getByRole("status").filter({ hasText: "来源访问已撤回" }).waitFor();
        await stale.evaluate(el => el.click()); // Removed trigger cannot revive revoked content.
        assert.equal(await surface.count(), 0);
        assert.equal(await stage.locator('[data-evidence-source], [data-slot="ai-sources-pill"], [data-slot="ai-inline-citation"]').count(), 0);
        assert.equal(await draft.inputValue(), "这段草稿应保留");
        metrics = { independentCallback: true, revoke: "cleared / draft retained", independentAA: +contrast.contrast.toFixed(2) };
      }
      if (preset === "secondary") {
        await surface.getByRole("tab", { name: "项目核对清单" }).click();
        await surface.getByRole("tab", { name: "原文" }).click();
        await surface.getByRole("button", { name: "关闭工作面" }).click();
        await draft.waitFor();
      }
      if (preset === "revoked") {
        assert.ok(await ui.getByRole("button", { name: "独占工作面" }).isDisabled());
        assert.equal(await surface.count(), 0);
      }
      console.log(JSON.stringify({ width, theme, preset, overflow: 0, ...metrics })); samples++;
    }
    await page.close();
  }
  assert.deepEqual(errors, []); assert.equal(samples, 16);
  console.log("PASS: 16/16; zero console/page errors");
} finally { await browser.close(); }
