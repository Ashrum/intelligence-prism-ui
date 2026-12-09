import assert from "node:assert/strict";
import { createRequire } from "node:module";
import { after, before, test } from "node:test";

const { chromium } = createRequire(import.meta.url)("playwright-core");
const base = process.env.GALLERY_URL ?? "http://127.0.0.1:5188/";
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
  // Categories can overlap; every row is still represented by the all-category count.
  assert.ok(counts.slice(1).reduce((sum, count) => sum + count, 0) >= total);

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
  const sizeResult = page.locator(".review-example").filter({ hasText: "按钮与表单控件" });
  assert.equal(await sizeResult.count(), 1);
  assert.equal(await sizeResult.getAttribute("href"), "?controls=buttons#controls");
  await sizeResult.click();
  await page.getByRole("tab", { name: "Buttons", selected: true }).waitFor();
  await page.getByRole("button", { name: "Add · icon-xs" }).waitFor();
  await open(page, "?view=review&query=Badge+ai-suggested");
  assert.deepEqual(await page.locator(".review-example").allTextContents(), ["状态标签"]);
  await open(page, "?view=review&query=Button+ai-suggested");
  assert.equal(await page.locator(".review-example").count(), 0);
}));
