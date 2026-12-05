import assert from "node:assert/strict";
import { createRequire } from "node:module";
import { after, before, test } from "node:test";

const { chromium } = createRequire(import.meta.url)("playwright-core");
const base = process.env.GALLERY_URL ?? "http://127.0.0.1:5188/";
const componentsHref = "/components";
const directoryBreakpoint = 1280;
let browser;

before(async () => { browser = await chromium.launch({ executablePath: process.env.GALLERY_CHROME_BIN }); });
after(async () => { await browser?.close(); });

async function scenario(width, run, height = 900) {
  const page = await browser.newPage({ viewport: { width, height } });
  page.setDefaultTimeout(6000);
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

const sourceTargets = ".review-references a, .review-practice, .guide-sources > summary";

async function checkTargets(scope) {
  const sizes = await scope.locator(sourceTargets).evaluateAll((elements) => elements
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

test("overview has a closed semantic frame and accessible related components", async () => {
  for (const width of [1440, 390]) {
    await scenario(width, async (page) => {
      await open(page, "?view=overview");
      const table = page.getByRole("table", { name: "样例索引" });
      const frame = page.getByRole("region", { name: "样例索引表格区域" });
      const box = await frame.evaluate((node) => {
        const style = getComputedStyle(node);
        const probe = document.createElement("span");
        probe.style.backgroundColor = "var(--ole-surface-layer-0)";
        probe.style.display = "none";
        node.append(probe);
        const surface = getComputedStyle(probe).backgroundColor;
        probe.remove();
        return {
          borders: [style.borderTopWidth, style.borderRightWidth, style.borderBottomWidth, style.borderLeftWidth],
          radius: style.borderTopLeftRadius, xl: style.getPropertyValue("--ole-radius-lg"),
          overflow: [style.overflowX, style.overflowY], scrollWidth: node.scrollWidth - node.clientWidth,
          background: style.backgroundColor, surface,
        };
      });
      assert.deepEqual(box.borders, ["1px", "1px", "1px", "1px"]);
      assert.equal(box.radius, box.xl.trim());
      assert.deepEqual(box.overflow, ["hidden", "hidden"]);
      assert.equal(box.scrollWidth, 0);
      assert.equal(box.background, box.surface);

      const row = table.locator('tr[data-specimen-id="ai-teaching-input"]');
      const preview = row.locator(".gallery-overview-component-preview");
      if (width >= 768) {
        assert.deepEqual(await preview.evaluate((node) => {
          const style = getComputedStyle(node);
          return [style.whiteSpace, style.textOverflow, node.getClientRects().length];
        }), ["nowrap", "ellipsis", 1]);
      } else assert.equal(await preview.isVisible(), false);

      const trigger = row.getByRole("button", { name: /个关联组件$/ });
      await trigger.press("Enter");
      const popup = page.getByRole("dialog", { name: "关联组件" });
      await popup.getByText("Composer", { exact: true }).waitFor();
      await page.keyboard.press("Escape");
      await popup.waitFor({ state: "hidden" });
      assert.equal(await trigger.evaluate((node) => document.activeElement === node), true);
    });
  }
});

test("overview sidebar and select share the index categories and history", () => scenario(1440, async (page) => {
  await open(page, "?view=overview");
  const rows = page.locator("[data-specimen-index] tbody tr");
  const sidebar = page.getByRole("navigation", { name: "样例分类", exact: true });
  const select = page.getByRole("combobox", { name: "样例类别", exact: true });
  const selected = sidebar.locator('[aria-current="location"]');
  const categories = await sidebar.getByRole("link").locator("span:first-child").allTextContents();
  const counts = (await sidebar.locator(".gal-rail-count").allTextContents()).map(Number);
  const total = await rows.count();
  assert.ok(total > 0);
  assert.equal(counts[0], total);
  assert.equal(counts.slice(1).reduce((sum, count) => sum + count, 0), total);

  await selected.getByText("全部类别", { exact: true }).waitFor();
  await sidebar.getByRole("link", { name: /^会话与输入/ }).press("Enter");
  await select.getByText("会话与输入", { exact: true }).waitFor();
  const filteredUrl = new URL(page.url());
  assert.equal(filteredUrl.searchParams.get("view"), "overview");
  assert.equal(filteredUrl.searchParams.get("overview-category"), "conversation-and-input");
  assert.equal(await rows.count(), counts[categories.indexOf("会话与输入")]);
  assert.deepEqual([...new Set(await rows.locator(".gallery-overview-secondary").allTextContents())], ["会话与输入"]);

  await select.press("Enter");
  const all = page.getByRole("option", { name: "全部类别", exact: true });
  await all.waitFor();
  assert.deepEqual(await page.getByRole("option").allTextContents(), categories);
  await all.click();
  await selected.getByText("全部类别", { exact: true }).waitFor();
  assert.equal(new URL(page.url()).searchParams.has("overview-category"), false);
  assert.equal(await rows.count(), total);

  await page.goBack();
  await selected.getByText("会话与输入", { exact: true }).waitFor();
  await select.getByText("会话与输入", { exact: true }).waitFor();
  await page.goForward();
  await selected.getByText("全部类别", { exact: true }).waitFor();
  await select.getByText("全部类别", { exact: true }).waitFor();
}));

for (const width of [390, 1440]) {
  test(`Gallery index titles and source targets fit at ${width}px`, () => scenario(width, async (page) => {
    for (const href of [componentsHref, "?view=agent", "?view=review"]) {
      await open(page, href);
      const typography = await page.getByRole("heading", { level: 1 }).evaluate((heading) => {
        const { fontSize, lineHeight, fontWeight } = getComputedStyle(heading);
        return [fontSize, lineHeight, fontWeight];
      });
      assert.deepEqual(typography, ["24px", "32px", "600"]);
      const provenance = page.getByRole("button", { name: "版本与依据" });
      await provenance.press("Enter");
      const metadata = page.getByRole("dialog", { name: "版本与依据" });
      await metadata.getByRole("list", { name: "发布与业务准入依据" }).waitFor();
      await metadata.and(page.locator(":not([data-starting-style])")).waitFor();
      await checkTargets(metadata);
      await page.keyboard.press("Escape");
      await metadata.waitFor({ state: "hidden" });
      if (href !== componentsHref) await checkTargets(page);
      if (href === "?view=agent") {
        assert.equal(await page.locator(".guide-sources > summary").count(), 9);
        await page.locator(".guide-sources > summary").first().click({ position: { x: 12, y: 22 } });
        assert.equal(await page.locator(".guide-sources[open]").count(), 1);
        await checkTargets(page);
      }
      if (href === "?view=review") assert.equal(await page.locator(".review-example").count(), 65);
    }
  }));

  test(`returning to the directory focuses its search at ${width}px`, () => scenario(width, async (page) => {
    await open(page, "./#navigation-buttons");
    const back = page.getByRole("link", { name: "返回组件目录" });
    const search = page.getByRole("searchbox", { name: "查找组件、动作或场景" });
    const directoryTrigger = page.getByRole("button", { name: "组件目录", exact: true });
    for (let attempt = 0; attempt < 2; attempt++) {
      await back.focus();
      await page.keyboard.press("Enter");
      await page.waitForFunction(() => document.activeElement?.id === "component-directory-search");
      assert.equal(new URL(page.url()).hash, "#component-directory-search");
      if (width < directoryBreakpoint && attempt === 0) {
        await page.keyboard.press("Escape");
        await page.waitForFunction(() => document.activeElement?.getAttribute("aria-label") === "组件目录");
      }
    }
    await page.keyboard.type("Badge ai-suggested");
    assert.equal(await search.inputValue(), "Badge ai-suggested");
    await page.keyboard.press("Tab");
    assert.equal(await page.evaluate(() => document.activeElement?.textContent), "状态标签");
    if (width < directoryBreakpoint) {
      await page.keyboard.press("Enter");
      await page.getByRole("dialog", { name: "组件目录" }).waitFor({ state: "hidden" });
      assert.equal(new URL(page.url()).hash, "#status-labels");
      await page.waitForFunction(() => document.activeElement?.id === "status-labels");
      await directoryTrigger.press("Enter");
      await page.waitForFunction(() => document.activeElement?.id === "component-directory-search");
      assert.equal(await search.inputValue(), "Badge ai-suggested");
    }
  }));
}

for (const [width, height] of [
  [2560, 1080], [1920, 1080], [1440, 900], [directoryBreakpoint, 900], [directoryBreakpoint - 1, 900],
  [760, 900], [480, 844], [390, 844], [320, 844],
]) {
  test(`Gallery shell and main canvas reflow at ${width}×${height}`, () => scenario(width, async (page) => {
    for (const href of [componentsHref, "?view=agent", "?view=review"]) {
      await open(page, href);
      const main = page.getByRole("main");
      const topBar = page.locator('[data-slot="gallery-topbar"]');
      const current = topBar.locator('[aria-current="page"]');
      assert.equal(await current.getAttribute("href"), href === componentsHref ? href : `/${href}`);
      assert.equal((await topBar.boundingBox()).height, 52);
      assert.equal(await main.evaluate((element) => element.scrollWidth === element.clientWidth), true);
      assert.ok((await main.locator(".gallery-canvas").boundingBox()).width <= 1680);
      const rail = page.getByRole("navigation", { name: "组件目录", exact: true });
      const trigger = topBar.getByRole("button", { name: "组件目录", exact: true });
      if (href === componentsHref && width >= directoryBreakpoint) {
        const streamLeft = (await main.locator(".gallery-stream").boundingBox()).x;
        assert.equal(streamLeft - (await main.boundingBox()).x, 24);
        await rail.getByRole("searchbox").waitFor();
        assert.equal((await rail.boundingBox()).width, 240);
        assert.equal(await rail.getAttribute("hidden"), null);
        assert.equal(await trigger.count(), 0);
        await page.evaluate(() => document.fonts.ready.then(() => undefined));
        const wrapped = await rail.locator(".directory-group li > a").evaluateAll((links) => links.filter((link) => {
          const range = document.createRange();
          range.selectNodeContents(link);
          return new Set(Array.from(range.getClientRects(), ({ top }) => top)).size > 1;
        }).map((link) => link.textContent));
        assert.deepEqual(wrapped, []);
      } else {
        assert.equal(await rail.count(), 0);
        assert.equal(await trigger.count(), href === componentsHref ? 1 : 0);
      }
      if (href === componentsHref && width === directoryBreakpoint - 1) {
        const hiddenRail = page.locator('nav[aria-label="组件目录"][hidden]');
        assert.equal(await hiddenRail.count(), 1);
        assert.equal(await hiddenRail.isVisible(), false);
        await trigger.press("Enter");
        const drawer = page.getByRole("dialog", { name: "组件目录", exact: true });
        await drawer.getByRole("searchbox").waitFor();
        await page.waitForFunction(() => document.activeElement?.id === "component-directory-search");
        await page.keyboard.press("Escape");
        await drawer.waitFor({ state: "hidden" });
        await trigger.and(page.locator(":focus")).waitFor();
      }
    }
  }, height));
}

test("the directory searches both names and keeps the full title available", () => scenario(directoryBreakpoint, async (page) => {
  await open(page, componentsHref);
  const rail = page.getByRole("navigation", { name: "组件目录" });
  const search = rail.getByRole("searchbox");
  const shortLabel = "生成进度与审批";
  const fullLabel = "生成进度、停止与审批结果";
  for (const name of [shortLabel, fullLabel]) {
    await search.fill(name);
    assert.deepEqual(await rail.getByRole("link").allTextContents(), [shortLabel]);
  }
  const link = rail.getByRole("link", { name: shortLabel, exact: true });
  await search.focus();
  await page.keyboard.press("Tab");
  assert.ok(await link.evaluate((element) => document.activeElement === element));
  await page.getByRole("tooltip").filter({ hasText: fullLabel }).waitFor();
  const description = await link.evaluate((element) =>
    document.getElementById(element.getAttribute("aria-describedby"))?.textContent);
  assert.equal(description, fullLabel);
  const selectedHref = await link.getAttribute("href");
  await page.keyboard.press("Enter");
  await page.waitForURL(new URL(selectedHref, base).href);
}));

test("the expanded desktop directory follows the hash and groups can be disclosed", () => scenario(1440, async (page) => {
  await open(page, "/components#teacher-topbar");
  const rail = page.getByRole("navigation", { name: "组件目录", exact: true });
  const active = rail.getByRole("link", { name: "教师工作台顶栏", exact: true });
  const adjacent = rail.getByRole("link", { name: "导航按钮", exact: true });
  const group = rail.getByRole("button", { name: "导航与选择", exact: true });
  assert.equal(await rail.getByRole("button", { expanded: true }).count(), 1);
  assert.equal(await active.getAttribute("aria-current"), "location");
  assert.notEqual(await active.evaluate((link) => getComputedStyle(link).backgroundColor),
    await adjacent.evaluate((link) => getComputedStyle(link).backgroundColor));
  await group.press("Enter");
  assert.equal(await group.getAttribute("aria-expanded"), "false");
  await active.waitFor({ state: "hidden" });
  await group.press("Enter");
  await active.waitFor();

  await page.getByRole("button", { name: "折叠组件目录", exact: true }).press("Enter");
  await rail.waitFor({ state: "hidden" });
  await page.getByRole("button", { name: "展开组件目录", exact: true }).press("Enter");
  assert.equal((await rail.boundingBox()).width, 240);
  await rail.getByRole("link", { name: "导航按钮", exact: true }).press("Enter");
  assert.equal(new URL(page.url()).hash, "#navigation-buttons");
  await page.waitForFunction(() => document.activeElement?.id === "navigation-buttons");
  assert.equal(await adjacent.getAttribute("aria-current"), "location");
  assert.equal((await page.locator('[data-slot="gallery-topbar"]').boundingBox()).y, 0);
}));

test("search restores manually expanded groups without selecting a sample", () => scenario(1440, async (page) => {
  await open(page, "/components");
  const rail = page.getByRole("navigation", { name: "组件目录", exact: true });
  const conversation = rail.getByRole("button", { name: "会话与输入", exact: true });
  const navigation = rail.getByRole("button", { name: "导航与选择", exact: true });
  assert.equal(await conversation.getAttribute("aria-expanded"), "true");
  assert.equal(await rail.getByRole("button", { expanded: true }).count(), 1);
  await navigation.press("Enter");
  await conversation.press("Enter");
  const search = rail.getByRole("searchbox");
  await search.fill("会话与重试");
  await rail.getByRole("link", { name: "会话与重试", exact: true }).waitFor();
  await search.fill("");
  assert.equal(await conversation.getAttribute("aria-expanded"), "false");
  assert.equal(await navigation.getAttribute("aria-expanded"), "true");
  assert.equal(await rail.locator('[aria-current="location"]').count(), 0);
}));

test("the mobile drawer keeps the full title when using the short search term", () => scenario(390, async (page) => {
  await open(page, componentsHref);
  await page.getByRole("button", { name: "组件目录", exact: true }).press("Enter");
  const drawer = page.getByRole("dialog", { name: "组件目录" });
  await drawer.getByRole("searchbox").fill("生成进度与审批");
  const link = drawer.getByRole("link", { name: "生成进度、停止与审批结果", exact: true });
  await link.waitFor();
  assert.equal(await drawer.getByRole("link").count(), 1);
}));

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
