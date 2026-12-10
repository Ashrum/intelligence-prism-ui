import assert from "node:assert/strict";
import { once } from "node:events";
import { mkdir, writeFile } from "node:fs/promises";
import { createRequire } from "node:module";
import { resolve } from "node:path";
import { after, before, test } from "node:test";
import { fileURLToPath } from "node:url";
import { preview } from "vite";

const { chromium } = createRequire(import.meta.url)("playwright-core");
const evidence = process.env.GALLERY_EVIDENCE_DIR;
const records = [];
let server, browser, base;
before(async () => {
  if (evidence) await mkdir(evidence, { recursive: true });
  server = await preview({ root: fileURLToPath(new URL("../", import.meta.url)), logLevel: "error",
    preview: { host: "127.0.0.1", port: 0, strictPort: true, open: false } });
  base = "http://127.0.0.1:" + server.httpServer.address().port;
  browser = await chromium.launch({ executablePath: process.env.GALLERY_CHROME_BIN });
});
after(async () => {
  try {
    if (evidence && browser) await writeFile(resolve(evidence, "browser.json"), JSON.stringify({ base, chrome: browser.version(), records }, null, 2) + "\n");
    await browser?.close();
  } finally {
    if (server) {
      const ended = once(server.httpServer, "close");
      await server.close();
      await ended;
      assert.equal(server.httpServer.listening, false);
    }
  }
});

const slot = (area, name) => area.locator('[data-slot="' + name + '"]');
const assertClose = (a, b, msg) => assert.ok(Math.abs(a - b) <= 0.51, msg + `: ${a} vs ${b}`);
async function box(locator) {
  const result = await locator.boundingBox();
  assert.ok(result, "Expected visible " + locator);
  return { ...result, cx: result.x + result.width / 2, cy: result.y + result.height / 2 };
}
async function expand(card, expanded) {
  const trigger = slot(card, "ai-trace-trigger").first();
  if (await trigger.getAttribute("aria-expanded") !== String(expanded)) await trigger.press("Enter");
  await trigger.and(card.locator('[aria-expanded="' + expanded + '"]')).waitFor();
}
async function alignment(card) {
  const heading = slot(card, "ai-tool-heading").first();
  const chevron = await box(slot(heading, "ai-tool-chevron"));
  const node = await box(slot(heading, "ai-tool-node"));
  const railLocator = slot(card, "ai-tool-detail-rail").first();
  if (await railLocator.isVisible()) assertClose(node.cx, (await box(railLocator)).cx, "Detail rail centered");
  return { arrowX: chevron.cx, nodeX: node.cx, nodeY: node.cy };
}

for (const width of [1440, 390]) for (const theme of ["light", "dark"]) {
  test(`#51 ${width}px / ${theme}: four presets, disclosure, copy, retry and chain geometry`, async () => {
    const context = await browser.newContext({ viewport: { width, height: width === 390 ? 811 : 900 },
      colorScheme: theme, permissions: ["clipboard-read", "clipboard-write"], reducedMotion: "reduce" });
    const page = await context.newPage();
    page.setDefaultTimeout(6500);
    const errors = [];
    page.on("pageerror", err => errors.push(err.message));
    page.on("console", entry => { if (entry.type() === "error") errors.push(entry.text()); });
    let reference;
    try {
      for (const preset of ["running", "complete", "failed", "chain"]) {
        const path = "/preview/ai-tool?state=" + preset + "&canvas-theme=" + theme;
        assert.equal((await page.goto(base + path)).status(), 200);
        const stage = page.locator("[data-stage-specimen]").first();
        const card = slot(stage, "ai-tool-call-card").first();
        await card.waitFor();
        await page.evaluate(() => document.fonts.ready.then(() => {}));
        assert.equal(await card.evaluate(n => n.closest("[data-ole-context]").dataset.oleContext), theme);
        const bind = await page.locator("[data-gallery-ui-version]").first().evaluate(n =>
          ({ sha: n.dataset.galleryRevision, kind: n.dataset.galleryRevisionKind, version: n.dataset.galleryUiVersion }));
        if (process.env.GALLERY_EXPECTED_COMMIT) {
          assert.equal(bind.sha, process.env.GALLERY_EXPECTED_COMMIT); assert.equal(bind.kind, "source");
        }
        assert.equal(bind.version, "0.9.10");
        const key = `${width}-${theme}-${preset}`;
        const capture = async suffix => {
          if (evidence) await stage.screenshot({ path: resolve(evidence, key + suffix + ".png"), animations: "disabled" });
        };
        const initial = await alignment(card);
        reference ??= initial.arrowX;
        assertClose(initial.arrowX, reference, "Trailing chevron across all presets");
        await capture("");
        const toggle = stage.getByRole("switch", { name: "卡片显示" });
        await toggle.click();
        assert.equal(await toggle.getAttribute("aria-checked"), "true");
        assert.equal(await slot(card, "ai-trace").getAttribute("data-variant"), "card");
        assertClose((await alignment(card)).arrowX, reference, "Card style does not displace chevron");
        await toggle.click();
        if (preset === "running") {
          await slot(card, "ai-motion-matrix").waitFor();
          assert.equal(await slot(card, "ai-trace-trigger").getAttribute("aria-expanded"), "true");
          await stage.getByRole("button", { name: "接收剩余输入" }).click();
          await card.getByText("输出 · 接收中", { exact: true }).waitFor();
          assertClose((await alignment(card)).arrowX, reference, "Receiving -> running");
          await stage.getByRole("button", { name: "接收完整输出" }).click();
          await slot(card, "ai-trace-trigger").and(card.locator('[aria-expanded="false"]')).waitFor();
          assertClose((await alignment(card)).arrowX, reference, "Running -> complete");
        } else if (preset === "complete") {
          assert.equal(await slot(card, "ai-trace-trigger").getAttribute("aria-expanded"), "false");
          assert.equal(await slot(card, "ai-motion-matrix").count(), 0);
          await card.locator("svg.lucide-check").waitFor();
          await expand(card, true);
          await card.getByText("28 份", { exact: true }).first().waitFor();
          const payload = slot(card, "ai-tool-payload").filter({ has: card.page().getByRole("button", { name: "输出原始数据", exact: true }) });
          await payload.getByRole("button", { name: "输出原始数据", exact: true }).click();
          assert.equal(await payload.locator("pre").innerText(), JSON.stringify({ received: 28, scored: 28, scorePoints: 3 }, null, 2));
          assert.equal(await payload.locator("pre").evaluate(n => getComputedStyle(n).whiteSpace), "pre-wrap");
          await payload.getByRole("button", { name: "复制输出原始数据" }).click();
          await payload.getByText("已复制", { exact: true }).waitFor();
          assert.deepEqual(JSON.parse(await page.evaluate(() => navigator.clipboard.readText())), { received: 28, scored: 28, scorePoints: 3 });
          await capture("-raw");
          await payload.getByRole("button", { name: "输出原始数据", exact: true }).click();
          assert.equal(await card.locator("pre").count(), 0);
        } else if (preset === "failed") {
          const heading = slot(card, "ai-tool-heading");
          const retry = heading.getByRole("button", { name: "重试", exact: true });
          await heading.locator("svg.lucide-circle-alert").waitFor();
          assert.ok((await box(retry)).x > (await box(heading.getByText("失败", { exact: true }))).cx);
          assert.ok((await box(retry)).cx < initial.arrowX);
          const failure = slot(card, "ai-tool-failure");
          await failure.getByText("读取超时，未取得作答数据。").waitFor();
          await failure.getByRole("button", { name: "重试" }).press("Enter");
          await card.and(stage.locator('[data-state="running"]')).waitFor();
          await slot(card, "ai-trace-trigger").and(page.locator(":focus")).waitFor();
          assertClose((await alignment(card)).arrowX, reference, "Failure -> retry");
          await card.and(stage.locator('[data-state="output-available"]')).waitFor();
          assert.equal(await card.getByRole("button", { name: "重试" }).count(), 0);
          assertClose((await alignment(card)).arrowX, reference, "Retry -> complete");
        } else {
          const chain = slot(stage, "ai-tool-chain");
          const timeline = slot(chain, "ai-tool-chain-timeline");
          const items = timeline.getByRole("listitem");
          assert.equal(await items.count(), 2);
          for (const i of [0, 1]) {
            const step = items.nth(i);
            await expand(step, true);
            await slot(step, "ai-tool-heading").hover();
            assertClose((await alignment(step)).nodeX, (await box(slot(step, "ai-tool-chain-rail"))).cx, "Chain rail centered");
          }
          const start = await box(slot(items.nth(0), "ai-tool-chain-rail"));
          const next = await box(slot(items.nth(1), "ai-tool-chain-rail"));
          assertClose(start.y + start.height, next.y, "Continuous rail between steps");
          await stage.getByRole("button", { name: "完成归类" }).click();
          await chain.getByRole("button", { name: "已完成 2 步" }).waitFor();
          assert.equal(await timeline.count(), 0);
          assertClose((await alignment(chain)).arrowX, reference, "Aggregate matches step arrow");
          await capture("-rollup");
          await expand(chain, true);
          await expand(items.nth(0), true);
          assertClose((await alignment(items.nth(0))).arrowX, reference, "Reopened step matches aggregate arrow");
          assert.equal(await slot(items.nth(1), "ai-trace-trigger").getAttribute("aria-expanded"), "false");
          await expand(items.nth(1), true);
          assert.equal(await slot(items.nth(0), "ai-trace-trigger").getAttribute("aria-expanded"), "true");
          await capture("-timeline");
          await expand(chain, false);
        }
        assert.equal(await stage.evaluate(n => n.scrollWidth > n.clientWidth), false);
        assert.equal(await page.evaluate(() => document.documentElement.scrollWidth > document.documentElement.clientWidth), false);
        assert.deepEqual(errors, []);
        records.push({ key, path, ...bind, ...initial, errors: [...errors] });
      }
    } finally { await context.close(); }
  });
}
