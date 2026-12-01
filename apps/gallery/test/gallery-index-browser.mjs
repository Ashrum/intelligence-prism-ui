import assert from "node:assert/strict";
import { createRequire } from "node:module";
import { after, before, test } from "node:test";

const { chromium } = createRequire(import.meta.url)("playwright-core");
const base = process.env.GALLERY_URL ?? "http://127.0.0.1:5188/";
let browser;

before(async () => { browser = await chromium.launch({ executablePath: process.env.GALLERY_CHROME_BIN }); });
after(async () => { await browser?.close(); });

async function scenario(width, run) {
  const page = await browser.newPage({ viewport: { width, height: 900 } });
  try {
    await run(page);
    assert.equal(await page.evaluate(() => document.documentElement.scrollWidth > window.innerWidth), false);
  } finally {
    await page.close();
  }
}

async function open(page, href) {
  await page.goto(new URL(href, base).href);
  await page.getByRole("heading", { level: 1 }).first().waitFor();
}

const sourceTargets = ".gallery-provenance a, .review-references a, .review-practice, .guide-sources > summary";

async function checkTargets(page) {
  const sizes = await page.locator(sourceTargets).evaluateAll((elements) => elements
    .filter((element) => element.checkVisibility())
    .map((element) => {
      const { width, height } = element.getBoundingClientRect();
      return { label: element.textContent, width, height };
    }));
  assert.ok(sizes.length);
  for (const { label, width, height } of sizes) {
    assert.ok(width >= 24 && height >= 24, `${label}: ${width}x${height}`);
  }
}

for (const width of [390, 1440]) {
  test(`Gallery index titles and source targets fit at ${width}px`, () => scenario(width, async (page) => {
    for (const href of ["./", "?view=agent", "?view=review"]) {
      await open(page, href);
      const typography = await page.getByRole("heading", { level: 1 }).evaluate((heading) => {
        const { fontSize, lineHeight, fontWeight } = getComputedStyle(heading);
        return [fontSize, lineHeight, fontWeight];
      });
      assert.deepEqual(typography, ["26px", "36px", "600"]);
      await checkTargets(page);
      if (href === "?view=agent") {
        assert.equal(await page.locator(".guide-sources > summary").count(), 9);
        await page.locator(".guide-sources > summary").first().click({ position: { x: 12, y: 22 } });
        assert.equal(await page.locator(".guide-sources[open]").count(), 1);
        await checkTargets(page);
      }
      if (href === "?view=review") assert.equal(await page.locator(".review-example").count(), 63);
    }
  }));

  test(`returning to the directory focuses its search at ${width}px`, () => scenario(width, async (page) => {
    await open(page, "./#navigation-buttons");
    const back = page.getByRole("link", { name: "返回组件目录" });
    const search = page.getByRole("searchbox", { name: "查找组件、动作或场景" });
    for (let attempt = 0; attempt < 2; attempt++) {
      await back.focus();
      await page.keyboard.press("Enter");
      await page.waitForFunction(() => document.activeElement?.id === "component-directory-search");
      assert.equal(new URL(page.url()).hash, "#component-directory-search");
    }
    await page.keyboard.type("Badge ai-suggested");
    assert.equal(await search.inputValue(), "Badge ai-suggested");
    await page.keyboard.press("Tab");
    assert.equal(await page.evaluate(() => document.activeElement?.textContent), "状态标签");
  }));
}

test("wrapped source text and its surrounding visual area are inside one clickable link", () => scenario(320, async (page) => {
  await open(page, "?view=review&query=Agent+组件");
  const source = page.locator(".review-references a").filter({ hasText: "react-resizable-panels" }).first();
  await source.scrollIntoViewIfNeeded();
  const [lines, pointerHitsLink] = await source.evaluate((link) => {
    const text = document.createRange();
    text.selectNodeContents(link);
    const bounds = link.getBoundingClientRect();
    return [text.getClientRects().length, link.contains(document.elementFromPoint(bounds.right - 1, bounds.bottom - 1))];
  });
  assert.ok(lines > 1);
  assert.equal(pointerHitsLink, true);
}));

test("variant and size searches open the live example with the right control visible", () => scenario(390, async (page) => {
  await open(page, "?view=review&query=Button+icon-xs");
  const sizeResult = page.locator(".review-example");
  assert.equal(await sizeResult.count(), 1);
  assert.equal(await sizeResult.getAttribute("href"), "?controls=buttons#controls");
  await sizeResult.click();
  await page.getByRole("tab", { name: "Buttons", selected: true }).waitFor();
  await page.getByRole("button", { name: "Add · icon-xs" }).waitFor();
  await open(page, "?view=review&query=Badge+ai-suggested");
  assert.deepEqual(await page.locator(".review-example").allTextContents(), ["状态标签", "AiStateChip"]);
  await open(page, "?view=review&query=Button+ai-suggested");
  assert.equal(await page.locator(".review-example").count(), 0);
}));
