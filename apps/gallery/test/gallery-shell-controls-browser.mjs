import assert from "node:assert/strict";
import { createRequire } from "node:module";
import { after, before, test } from "node:test";

const { chromium } = createRequire(import.meta.url)("playwright-core");
const base = process.env.GALLERY_URL ?? "http://127.0.0.1:5285/";
let browser;
before(async () => { browser = await chromium.launch({ executablePath: process.env.GALLERY_CHROME_BIN }); });
after(async () => { await browser?.close(); });

async function openPage(t) {
  const page = await browser.newPage({ viewport: { width: 1440, height: 900 }, reducedMotion: "reduce" });
  const errors = [];
  page.setDefaultTimeout(7000);
  page.on("pageerror", error => errors.push(error.message));
  t.after(async () => { await page.close(); assert.deepEqual(errors, []); });
  return page;
}

test("a cold specimen loads below its live canvas toolbar and a warm revisit renders directly", async (t) => {
  const page = await openPage(t);
  const gate = Promise.withResolvers();
  let requested = false;
  // Hold the real scene module in either a Vite dev server or the production preview.
  await page.route(/\/(?:assets\/skeleton-specimen-[^/]+\.js|src\/skeleton-specimen\.tsx)(?:\?|$)/, async route => {
    requested = true;
    await gate.promise;
    await route.continue();
  });
  try {
    await page.goto(new URL("?view=library&group=component", base).href);
    const card = page.locator("[data-library-card=loading-states]");
    await card.click();
    const toolbar = page.locator("[data-specimen-toolbar]");
    const pending = page.locator("[data-stage-id=loading-states] [data-gallery-loading]");
    await pending.waitFor();
    assert.equal(requested, true);
    assert.equal(await pending.getAttribute("role"), "status");
    assert.equal(await pending.locator("[data-slot=skeleton]").first().evaluate(node => getComputedStyle(node).animationName), "none");
    await toolbar.locator("[data-preset=queue]").click();
    assert.equal(await pending.isVisible(), true);
    gate.resolve();
    await page.locator('[data-skeleton-specimen="queue"]').waitFor();
    assert.equal(await pending.count(), 0);
    await page.getByRole("navigation", { name: "精选分类" }).getByRole("link", { name: /基础组件/ }).click();
    await card.waitFor();
    await page.evaluate(() => {
      window.galleryPendingOnRevisit = false;
      new MutationObserver(records => {
        for (const record of records) {
          for (const node of record.addedNodes) {
            if (node instanceof Element && (node.matches("[data-gallery-loading]") || node.querySelector("[data-gallery-loading]"))) {
              window.galleryPendingOnRevisit = true;
            }
          }
        }
      }).observe(document.querySelector("main"), { childList: true, subtree: true });
    });
    await card.click();
    await page.locator("[data-skeleton-specimen]").waitFor();
    assert.equal(await page.evaluate(() => window.galleryPendingOnRevisit), false);
  } finally {
    gate.resolve();
  }
});

test("inspector tabs use the keyboard and Back restores the originating catalog row and reading position", async (t) => {
  const page = await openPage(t);
  await page.goto(new URL("?view=overview", base).href);
  const row = page.locator('tr[data-specimen-id="loading-states"] .gallery-overview-link');
  const position = await row.evaluate(link => {
    link.scrollIntoView({ block: "center", behavior: "instant" });
    link.focus({ preventScroll: true });
    return link.getBoundingClientRect().top;
  });
  await row.press("Enter");
  const inspectorButton = page.locator("[data-specimen-toolbar]").getByRole("button", { name: "检定面板", exact: true });
  assert.equal(await inspectorButton.getAttribute("data-slot"), "button");
  await inspectorButton.press("Enter");
  const list = page.getByRole("tablist", { name: "单品资料" });
  const usage = list.getByRole("tab", { name: "使用方式" });
  await usage.focus();
  await page.keyboard.press("ArrowRight");
  await page.keyboard.press("Enter");
  const sources = list.getByRole("tab", { name: "公开 API 与来源" });
  assert.equal(await sources.getAttribute("aria-selected"), "true");
  const panelId = await sources.getAttribute("aria-controls");
  assert.ok(await page.evaluate(id => document.getElementById(id)?.checkVisibility(), panelId));
  await page.getByRole("button", { name: "收起检定面板" }).press("Enter");
  assert.equal(await inspectorButton.evaluate(node => node === document.activeElement), true);
  await page.goBack();
  await row.and(page.locator(":focus")).waitFor();
  const restored = await row.evaluate(link => link.getBoundingClientRect().top);
  assert.ok(Math.abs(restored - position) <= 2, `original y ${position}, restored y ${restored}`);
});

test("a media card remains a working link before its near-viewport preview loads", async (t) => {
  const page = await openPage(t);
  const gate = Promise.withResolvers();
  let requests = 0;
  await page.route(/\/(?:assets\/scan-optical-workspace-[^/]+\.js|src\/scan-optical-workspace\.tsx)(?:\?|$)/, async route => {
    requests++;
    await gate.promise;
    await route.continue();
  });
  try {
    await page.goto(new URL("?view=library", base).href);
    const card = page.locator("[data-library-card=student-scan]");
    const stage = card.locator("[data-library-stage]");
    assert.match(await card.getAttribute("href"), /#student-scan$/);
    assert.equal(await stage.getAttribute("data-library-preview-ready"), null);
    assert.equal(requests, 0);
    const request = page.waitForRequest(url => url.url().includes("scan-optical-workspace") && url.resourceType() === "script");
    await card.scrollIntoViewIfNeeded();
    await request;
    await stage.locator("[data-slot=skeleton]").first().waitFor();
    const height = (await stage.boundingBox()).height;
    gate.resolve();
    await card.locator("[data-library-preview-ready] [data-receipt-miniature]").waitFor();
    assert.ok(Math.abs((await stage.boundingBox()).height - height) <= 2);
    assert.equal(requests, 1);
  } finally {
    gate.resolve();
  }
});
