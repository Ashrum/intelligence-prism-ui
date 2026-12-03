import assert from "node:assert/strict";
import { createRequire } from "node:module";
import { readFile } from "node:fs/promises";
import { after, before, test } from "node:test";

const { chromium } = createRequire(import.meta.url)("playwright-core");
const base = process.env.GALLERY_URL ?? "http://127.0.0.1:5190";
const manifest = JSON.parse(await readFile(new URL("../../../docs/legacy-anchors.lock.json", import.meta.url), "utf8"));
const allIds = manifest.assets.map(({ canonicalId }) => canonicalId).sort();
const cardSelector = "[data-library-card]";
let browser;

before(async () => {
  browser = await chromium.launch({ executablePath: process.env.GALLERY_CHROME_BIN });
});
after(async () => { await browser?.close(); });

async function renderCatalog(page, count) {
  const cards = page.locator(cardSelector);
  while (await cards.count() < count) {
    const currentCount = await cards.count();
    await cards.nth(currentCount - 1).scrollIntoViewIfNeeded();
    await page.waitForFunction(([selector, previous]) => document.querySelectorAll(selector).length > previous,
      [cardSelector, currentCount]);
  }
  return (await cards.evaluateAll((nodes) => nodes.map((node) => node.dataset.libraryCard))).sort();
}

test("Library keeps eight ready previews and activates the remaining catalog near the viewport", async () => {
  const page = await browser.newPage({ viewport: { width: 1440, height: 900 } });
  try {
    await page.goto(base);
    const cards = page.locator("[data-library-card]");
    await cards.nth(7).waitFor();
    assert.equal(await page.locator("[data-library-preview-ready]").count(), 8);
    assert.ok(await cards.count() < allIds.length);
    assert.equal(await page.locator("[data-library-stage-reused] .gallery-library-reused").count(), 0);

    assert.deepEqual(await renderCatalog(page, allIds.length), allIds);
    await cards.last().locator(".gallery-library-reused").waitFor();
    const mounted = await page.locator("[data-library-stage-reused] .gallery-library-reused").count();
    assert.ok(mounted > 0 && mounted < allIds.length - 8);
    await cards.first().scrollIntoViewIfNeeded();
    await cards.last().locator(".gallery-library-reused").waitFor({ state: "detached" });
  } finally {
    await page.close();
  }
});

test("the two Library groups contain the locked catalog exactly once", async () => {
  const page = await browser.newPage({ viewport: { width: 1440, height: 900 } });
  try {
    await page.goto(base);
    const categories = page.getByRole("group", { name: "组件类别" });
    assert.deepEqual(await categories.getByRole("button").allTextContents(), ["全部", "Agent 与工作台", "基础与视觉"]);

    const agentGroupIds = new Set([
      "conversation-and-input", "messages-and-approval", "questions-and-work-surface", "agent-components", "workbench-fixtures",
    ]);
    const agentIds = manifest.assets.filter(({ group }) => agentGroupIds.has(group)).map(({ canonicalId }) => canonicalId).sort();
    const foundationIds = allIds.filter((id) => !agentIds.includes(id));

    await categories.getByRole("button", { name: "Agent 与工作台" }).press("Enter");
    await page.waitForURL(/view=library#library-agent-workbench$/);
    assert.deepEqual(await renderCatalog(page, agentIds.length), agentIds);
    await categories.getByRole("button", { name: "基础与视觉" }).press("Enter");
    await page.waitForURL(/view=library#library-foundations-visual$/);
    assert.deepEqual(await renderCatalog(page, foundationIds.length), foundationIds);
  } finally {
    await page.close();
  }
});

test("a cold Library frame paints the dark preview body and retains its controls", async () => {
  const page = await browser.newPage({ viewport: { width: 390, height: 844 }, colorScheme: "dark" });
  try {
    await page.goto(new URL("?view=library#review-category-0", base).href);
    const card = page.locator('[data-library-card="ai-conversation-directory"]');
    await card.scrollIntoViewIfNeeded();
    const host = card.locator("iframe");
    const frame = host.contentFrame();
    const documentSurface = frame.locator('[data-gallery-library-preview][data-ole-context="dark"]');
    const fixture = documentSurface.locator("[data-embedded-fixture]");
    await fixture.waitFor();
    assert.equal(new URL(await host.getAttribute("src"), base).searchParams.get("gallery-host"), "library");
    assert.equal(await documentSurface.getAttribute("data-specimen-embedded"), null);
    const background = (node) => getComputedStyle(node).backgroundColor;
    const hostColor = await host.evaluate(background);
    assert.equal(await documentSurface.evaluate(background), hostColor);
    assert.equal(await fixture.evaluate(background), hostColor);
    assert.notEqual(await card.locator("[data-library-stage]").evaluate(background), hostColor);
    const overflow = (element) => element.scrollWidth - element.clientWidth;
    assert.equal(await page.locator("html").evaluate(overflow), 0);
    assert.equal(await frame.locator("html").evaluate(overflow), 0);

    await frame.getByRole("button", { name: "打开会话目录" }).click();
    await frame.getByRole("dialog", { name: "会话目录", exact: true }).waitFor();
    await frame.getByRole("button", { name: "关闭会话目录" }).click();
    await frame.getByRole("dialog", { name: "会话目录", exact: true }).waitFor({ state: "hidden" });
  } finally {
    await page.close();
  }
});

test("Library teaching, PaperStage and navigation use real controls at desktop and mobile widths", async () => {
  for (const width of [1920, 390]) {
    const page = await browser.newPage({ viewport: { width, height: width > 390 ? 1080 : 844 }, colorScheme: "dark" });
    try {
      await page.goto(base);
      const categories = page.getByRole("group", { name: "组件类别" });
      const grid = page.locator("[data-library-grid]");
      const teaching = grid.locator('[data-library-card="ai-teaching-input"]');
      const paper = grid.locator('[data-library-card="focus"]');
      await teaching.waitFor();
      assert.equal(await page.evaluate(() => document.documentElement.scrollWidth - document.documentElement.clientWidth), 0);
      assert.equal(await grid.evaluate((node) => getComputedStyle(node).gridTemplateColumns.split(" ").length), width > 390 ? 2 : 1);
      const chipPositions = await categories.getByRole("button").evaluateAll((buttons) =>
        buttons.map((button) => Math.round(button.getBoundingClientRect().top)));
      assert.equal(chipPositions.length, 3);
      assert.equal(new Set(chipPositions).size, 1);
      const sheet = paper.locator('[data-ole-context="paperForcedLight"] .gallery-library-paper-sheet');
      assert.ok(await sheet.count());
      assert.equal(await page.locator("html").getAttribute("data-ole-context"), "dark");
      const paperContrast = await sheet.evaluate((node) => {
        const context = document.createElement("canvas").getContext("2d");
        function luminance(color) {
          context.fillStyle = color;
          context.fillRect(0, 0, 1, 1);
          const [r, g, b] = [...context.getImageData(0, 0, 1, 1).data].slice(0, 3).map((channel) => {
            const srgb = channel / 255;
            return srgb <= 0.04045 ? srgb / 12.92 : ((srgb + 0.055) / 1.055) ** 2.4;
          });
          return r * 0.2126 + g * 0.7152 + b * 0.0722;
        }
        const background = luminance(getComputedStyle(node).backgroundColor);
        return Math.min(...[...node.querySelectorAll("h3, p")].map((text) => {
          const foreground = luminance(getComputedStyle(text).color);
          return (Math.max(background, foreground) + 0.05) / (Math.min(background, foreground) + 0.05);
        }));
      });
      assert.ok(paperContrast >= 4.5, `Dark shell paper contrast was ${paperContrast.toFixed(2)}:1`);
      if (width > 390) {
        assert.equal((await paper.boundingBox()).width, (await grid.boundingBox()).width);
        const seams = await grid.locator("[data-library-stage]").evaluateAll((nodes) =>
          nodes.slice(0, 2).map((node) => node.getBoundingClientRect().bottom));
        assert.ok(Math.abs(seams[0] - seams[1]) < 1);
      }
      assert.match(await paper.getByRole("link").getAttribute("href"), /view=specimen#focus$/);

      const editor = teaching.getByRole("textbox", { name: "教学消息" });
      await editor.fill("给出两道读图题");
      await teaching.getByRole("button", { name: "发送", exact: true }).click();
      await teaching.getByRole("status").getByText("已发送").waitFor();
      await teaching.getByRole("link", { name: "展开样例：教学输入与草稿" }).click();
      await page.waitForURL(/view=specimen#ai-teaching-input$/);
      const specimen = page.locator('main[data-gallery-view="specimen"]');
      await specimen.getByRole("tab", { name: "公开 API 与来源" }).click();
      await specimen.getByRole("tabpanel").getByText("Composer", { exact: true }).first().waitFor();
      await page.goBack();
      await page.locator('main[data-gallery-view="library"]:focus').waitFor();
      const agent = categories.getByRole("button", { name: "Agent 与工作台" });
      await agent.press("Enter");
      await page.waitForURL(/view=library#library-agent-workbench$/);
      assert.equal(await agent.getAttribute("aria-pressed"), "true");
      await page.waitForFunction(() => document.activeElement?.matches('[data-slot="toggle"][aria-pressed="true"]') &&
        document.activeElement.textContent?.trim() === "Agent 与工作台");

      await page.goto(new URL("?view=library#review-category-1", base).href);
      await page.locator("#review-category-1:focus").waitFor();
      await page.locator('[data-library-card="ai-external-link"]').waitFor();
      assert.equal(await grid.locator("[data-library-card]").count(), 3);
      assert.equal(await agent.getAttribute("aria-pressed"), "true");
      await page.locator('[data-library-card="ai-external-link"]').getByRole("link").click();
      await page.waitForURL(/view=specimen#ai-external-link$/);
      await page.goBack();
      await page.waitForURL(/view=library#review-category-1$/);
      assert.equal(await grid.locator("[data-library-card]").count(), 3);

      await page.goto(new URL("?view=library#library-basic-controls", base).href);
      await page.locator("#library-basic-controls:focus").waitFor();
      const foundations = categories.getByRole("button", { name: "基础与视觉" });
      assert.equal(await foundations.getAttribute("aria-pressed"), "true");
      assert.equal(await grid.locator("[data-library-card]").count(), 8);
      await foundations.press("Enter");
      await page.waitForURL(/view=library#library-foundations-visual$/);
    } finally {
      await page.close();
    }
  }
});
