import assert from "node:assert/strict";
import { createRequire } from "node:module";
import { after, before, test } from "node:test";

const { chromium } = createRequire(import.meta.url)("playwright-core");
const base = process.env.GALLERY_URL ?? "http://127.0.0.1:5285/";
let browser;
before(async () => { browser = await chromium.launch({ executablePath: process.env.GALLERY_CHROME_BIN }); });
after(async () => { await browser?.close(); });

async function openPage(t, options = {}) {
  const page = await browser.newPage({ viewport: { width: 1440, height: 900 }, reducedMotion: "reduce", ...options });
  const errors = [];
  page.setDefaultTimeout(7000);
  page.on("pageerror", error => errors.push(error.message));
  t.after(async () => { await page.close(); assert.deepEqual(errors, []); });
  return page;
}

test("the Agent catalog opens number 77 directly and keeps Pack E deep links working", async (t) => {
  const page = await openPage(t);
  const id = "ai-inline-citation";
  const stage = page.locator(`[data-stage-id="${id}"]`);
  const packE = page.getByRole("button", { name: "课堂练习固定版 · V1", exact: true });

  await page.goto(new URL("?view=library&group=agent", base).href);
  const cards = page.locator("[data-library-group=agent] [data-library-card]");
  await cards.nth(3).waitFor();
  assert.equal(await cards.count(), 4);
  assert.equal(await cards.nth(3).getAttribute("data-library-card"), id);
  await cards.nth(3).click();
  await stage.locator('[data-stage-state="readable"]').waitFor();
  assert.equal(new URL(page.url()).searchParams.get("demo"), "agent");
  assert.equal(await stage.locator("iframe").count(), 0);

  await page.getByRole("button", { name: "检定面板", exact: true }).click();
  await page.getByRole("tab", { name: "公开 API 与来源" }).click();
  const details = page.locator("[data-specimen-docs] [role=tabpanel]:visible");
  await details.getByText("EvidencePopover", { exact: true }).waitFor();
  await details.getByText("agent-evidence-specimen.tsx", { exact: true }).waitFor();
  const compatibility = details.getByRole("link", { name: "Pack E · InlineCitation 兼容夹具" });
  assert.equal(new URL(await compatibility.getAttribute("href"), base).searchParams.get("component"), id);
  await compatibility.click();
  await packE.waitFor();

  await page.goto(new URL(`?view=specimen#${id}`, base).href);
  await stage.locator('[data-stage-state="readable"]').waitFor();
  assert.equal(await page.locator(`[data-specimen-id="${id}"] iframe`).count(), 0);
  await page.locator('[data-preset="split"]').click();
  await stage.locator('[data-mode="split"] [role="tabpanel"][data-evidence-page="3"]').waitFor();
  await page.goto(new URL(`preview/${id}`, base).href);
  await packE.waitFor();
  for (const query of ["", "?demo=agent&gallery-host=flow", "?demo=agent&gallery-host=library"]) {
    await page.goto(new URL(`embedded/${id}${query}`, base).href);
    await packE.waitFor();
    assert.equal(await stage.count(), 0);
  }
  await page.goto(new URL(`embedded/${id}?demo=agent`, base).href);
  await stage.locator('[data-stage-state="readable"]').waitFor();

  await page.goto(new URL("?view=overview", base).href);
  const rows = page.locator("[data-specimen-index] tbody tr");
  const row = page.locator(`[data-specimen-index] tr[data-specimen-id="${id}"]`);
  await row.waitFor();
  assert.equal(await rows.count(), 97);
  assert.equal(await row.count(), 1);
  assert.equal((await row.getByRole("cell").first().textContent())?.trim(), "77");
  await row.getByRole("link").click();
  await stage.locator('[data-stage-state="readable"]').waitFor();
  await page.locator('[data-preset="revoked"]').click();
  await stage.locator('[data-stage-state="revoked"]').waitFor();
  const preview = page.getByRole("link", { name: "独立预览", exact: true });
  const url = new URL(await preview.getAttribute("href"), base);
  assert.equal(url.pathname, `/preview/${id}`);
  assert.equal(url.searchParams.get("demo"), "agent");
  assert.equal(url.searchParams.get("state"), "revoked");
  await page.goto(url.href);
  await stage.locator('[data-stage-state="revoked"]').waitFor();
  const settings = page.getByRole("button", { name: "预览设置", exact: true });
  const presets = page.getByRole("group", { name: "场景预设", exact: true });
  await presets.waitFor({ state: "hidden" });
  await settings.press("Enter");
  await presets.getByRole("button", { name: "可读", exact: true }).press("Enter");
  await stage.locator('[data-stage-state="readable"]').waitFor();
  await page.keyboard.press("Escape");
  await presets.waitFor({ state: "hidden" });
  await settings.and(page.locator(":focus")).waitFor();

  const canvas = page.locator('[data-stage-scene="ai-inline-citation"][data-stage-background="clean"]');
  const draft = canvas.getByRole("textbox", { name: "后续跟进草稿", exact: true });
  await draft.focus();
  await draft.and(page.locator(":focus")).waitFor();
  const focusRing = await draft.evaluate((input) => {
    const field = input.closest('[data-slot="field"]');
    const { outlineStyle, outlineWidth, outlineOffset } = getComputedStyle(field);
    const width = parseFloat(outlineWidth);
    const bottom = field.getBoundingClientRect().bottom + width + parseFloat(outlineOffset);
    const clipEdges = [{ owner: "viewport", bottom: document.documentElement.clientHeight }];
    for (let parent = field.parentElement; parent; parent = parent.parentElement) {
      const { display, overflowY } = getComputedStyle(parent);
      if (display === "contents" || display === "inline" || !/^(hidden|clip|auto|scroll)$/.test(overflowY)) continue;
      clipEdges.push({
        owner: parent.getAttribute("data-slot") ?? parent.className ?? parent.tagName,
        bottom: parent.getBoundingClientRect().top + parent.clientTop + parent.clientHeight,
      });
    }
    return { outlineStyle, width, bottom, clipEdges };
  });
  assert.ok(focusRing.width > 0 && !["none", "hidden"].includes(focusRing.outlineStyle), "The focused draft needs a visible outline");
  assert.ok(focusRing.clipEdges.every(({ bottom }) => focusRing.bottom <= bottom + 0.5),
    "The focused draft outline is clipped at the bottom: " + JSON.stringify(focusRing));

  await page.getByRole("link", { name: "返回样例详情", exact: true }).click();
  await stage.locator('[data-stage-state="readable"]').waitFor();
  assert.equal(new URL(page.url()).searchParams.get("demo"), "agent");
  assert.equal(new URL(page.url()).hash, "#" + id);
});

test("the split review specimen resizes, returns focus to its source, and clears on revocation", async (t) => {
  const page = await openPage(t);
  await page.goto(new URL("?view=specimen#split-review-pane", base).href);
  const stage = page.locator('[data-stage-id="split-review-pane"]');
  const pane = stage.locator('[data-slot="split-review-pane"]');
  const layout = stage.getByRole("group", { name: "审阅布局" });
  const width = stage.locator("[data-evidence-proportion]");
  const original = (number) => pane.locator(`[data-evidence-page="${number}"][data-evidence-version="1"]`);
  const work = stage.getByRole("region", { name: "证据工作面" });
  const draft = stage.getByRole("textbox", { name: "后续跟进草稿" });

  await original(3).waitFor();
  assert.equal(await pane.getAttribute("data-mode"), "split");
  const handle = pane.getByRole("separator", { name: "调整对话与原文宽度" });
  await width.filter({ hasText: /^工作面占比 50%$/ }).waitFor();
  await handle.press("ArrowLeft");
  await width.filter({ hasNotText: "50%" }).waitFor();
  await stage.getByRole("button", { name: "恢复 50% 比例" }).click();
  await width.filter({ hasText: /^工作面占比 50%$/ }).waitFor();
  const handleBox = await handle.boundingBox();
  assert.ok(handleBox);
  const centerX = handleBox.x + handleBox.width / 2;
  const centerY = handleBox.y + handleBox.height / 2;
  await page.mouse.move(centerX, centerY);
  await page.mouse.down();
  await page.mouse.move(centerX - 36, centerY, { steps: 6 });
  await width.filter({ hasNotText: "50%" }).waitFor();
  await page.mouse.up();
  await stage.getByRole("button", { name: "恢复 50% 比例" }).click();
  await width.filter({ hasText: /^工作面占比 50%$/ }).waitFor();
  await page.setViewportSize({ width: 1600, height: 900 });
  await width.filter({ hasNotText: "50%" }).waitFor();
  await stage.getByRole("button", { name: "恢复 50% 比例" }).click();
  await width.filter({ hasText: /^工作面占比 50%$/ }).waitFor();
  await layout.getByRole("button", { name: "独占工作面" }).click();
  assert.equal(await pane.getAttribute("data-mode"), "secondary");
  assert.ok(await pane.locator('[data-slot="split-review-primary"]').evaluate((element) => element.inert));
  await layout.getByRole("button", { name: "仅对话" }).click();
  await work.waitFor({ state: "detached" });

  await draft.fill("请核对附件恢复");
  const origin = stage.getByRole("region", { name: "来源" }).getByRole("button", { name: "第 4 页", exact: true });
  const precedingSource = stage.getByRole("region", { name: "来源" }).getByRole("button", { name: "第 3 页", exact: true });
  await precedingSource.focus();
  await page.keyboard.press("Tab");
  await origin.and(page.locator(":focus-visible")).waitFor();
  assert.equal(await origin.evaluate((element) => getComputedStyle(element).outlineWidth), "2px");
  await draft.click();
  await origin.click();
  assert.equal(await origin.evaluate((element) => element.matches(":focus-visible")), false);
  const popup = page.locator('[data-slot="ai-evidence-popover"]');
  await popup.getByRole("button", { name: "查看原文" }).click();
  await original(4).waitFor();
  assert.equal(await origin.getAttribute("aria-current"), "true");
  await page.keyboard.press("Escape");
  await origin.and(page.locator(":focus")).waitFor();
  assert.equal(await origin.getAttribute("aria-current"), null);

  await layout.getByRole("button", { name: "并排", exact: true }).click();
  await original(4).waitFor();
  await work.getByRole("button", { name: "关闭工作面" }).click();
  await layout.getByRole("button", { name: "并排", exact: true }).and(page.locator(":focus")).waitFor();

  await origin.press("Enter");
  await popup.getByRole("button", { name: "查看原文" }).press("Enter");
  await work.getByRole("tab", { name: "项目核对清单" }).click();
  await work.getByRole("tab", { name: /^V1 草稿/ }).click();
  await page.locator('[data-preset="revoked"]').click();
  const status = stage.getByRole("status").filter({ hasText: "来源访问已撤回" });
  await status.and(page.locator(":focus")).waitFor();
  assert.equal(await work.count(), 0);
  assert.equal(await origin.count(), 0);
  assert.equal(await popup.count(), 0);
  assert.equal(await draft.inputValue(), "请核对附件恢复");

  await page.setViewportSize({ width: 390, height: 844 });
  await page.goto(new URL("/preview/split-review-pane", base).href);
  await original(3).waitFor();
  assert.equal(await pane.getAttribute("data-mode"), "secondary");
  await work.getByRole("button", { name: "关闭工作面" }).click();
  await draft.waitFor();
  assert.equal(await page.evaluate(() => document.documentElement.scrollWidth - innerWidth), 0);

  await page.goto(new URL("?component=split-review-pane", base).href);
  await page.getByRole("button", { name: "右侧", exact: true }).waitFor();
  assert.equal(await stage.count(), 0);
});

async function assertPreviewSettingsFit(popup, width) {
  const geometry = await popup.evaluate(async (node) => {
    await new Promise((painted) => requestAnimationFrame(() => requestAnimationFrame(painted)));
    const box = (element) => element.getBoundingClientRect().toJSON();
    const viewport = node.querySelector('[data-slot="popover-viewport"]');
    const controls = Array.from(node.querySelectorAll('button, [role="combobox"]'))
      .filter((element) => element.checkVisibility())
      .map((element) => ({
        name: element.getAttribute("aria-label") ?? element.textContent.trim(),
        ...box(element),
      }));
    const { clientWidth, clientHeight, scrollWidth } = document.documentElement;
    return { clientWidth, clientHeight, scrollWidth, popup: box(node), viewport: box(viewport), controls };
  });
  const { clientWidth, clientHeight, scrollWidth, viewport, controls } = geometry;
  assert.equal(clientWidth, width);
  assert.ok(scrollWidth <= width + 1, "Preview settings caused horizontal page overflow: " + JSON.stringify(geometry));
  const fits = (box, clip) => box.width > 0 && box.height > 0 && box.left >= clip.left - 1 && box.top >= clip.top - 1
    && box.right <= clip.right + 1 && box.bottom <= clip.bottom + 1;
  const screen = { left: 0, top: 0, right: clientWidth, bottom: clientHeight };
  assert.ok(fits(geometry.popup, screen), "Preview settings popup is outside the screen: " + JSON.stringify(geometry.popup));
  assert.ok(fits(viewport, geometry.popup), "Preview settings content is outside the popup: " + JSON.stringify(viewport));
  assert.ok(controls.length > 0, "The settings popup has no measurable controls");
  for (const control of controls) {
    assert.ok(fits(control, viewport) && fits(control, screen), "Clipped preview setting: " + JSON.stringify(control));
  }
}

for (const width of [390, 320]) {
  test("Agent standalone preview settings fit at " + width + "px and respond to touch", async (t) => {
    const page = await openPage(t, { viewport: { width, height: 844 }, hasTouch: true });
    await page.goto(new URL("preview/ai-inline-citation?demo=agent&state=revoked", base).href);
    const stage = page.locator('[data-stage-id="ai-inline-citation"]');
    const readable = stage.locator('[data-stage-state="readable"]');
    const revoked = stage.locator('[data-stage-state="revoked"]');
    await revoked.getByText("来源访问已撤回", { exact: true }).waitFor();

    const settings = page.getByRole("button", { name: "预览设置", exact: true });
    const popup = page.getByRole("dialog", { name: "预览设置", exact: true });
    const presets = popup.getByRole("group", { name: "场景预设", exact: true });
    await popup.waitFor({ state: "hidden" });
    await settings.tap();
    await popup.waitFor();
    await assertPreviewSettingsFit(popup, width);

    await presets.getByRole("button", { name: "可读", exact: true }).tap();
    await readable.getByRole("region", { name: "来源", exact: true }).waitFor();
    await assertPreviewSettingsFit(popup, width);

    await presets.getByRole("button", { name: "访问已撤回", exact: true }).tap();
    await revoked.getByText("来源访问已撤回", { exact: true }).waitFor();
    await stage.getByRole("region", { name: "来源", exact: true }).waitFor({ state: "hidden" });
    const pageOverflow = await page.evaluate(() => document.documentElement.scrollWidth - document.documentElement.clientWidth);
    assert.ok(pageOverflow <= 1, "The standalone preview overflowed after access changed");
  });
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
