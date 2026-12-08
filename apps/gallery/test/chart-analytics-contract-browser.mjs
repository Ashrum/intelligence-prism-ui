import assert from "node:assert/strict";
import { createRequire } from "node:module";
import { extname, resolve, sep } from "node:path";
import { after, before, test } from "node:test";

const { chromium } = createRequire(import.meta.url)("playwright-core");
const builtGallery = resolve(import.meta.dirname, "../dist");
const base = process.env.GALLERY_URL ?? "http://chart-fixtures.test";
let browser;

before(async () => {
  browser = await chromium.launch({ executablePath: process.env.GALLERY_CHROME_BIN });
});
after(async () => {
  await browser?.close();
});

async function open(t, id, viewport, colorScheme, hasTouch = false) {
  const context = await browser.newContext({ viewport, colorScheme, hasTouch, serviceWorkers: "block" });
  t.after(() => context.close());
  if (!process.env.GALLERY_URL) {
    await context.route("**/*", async (route) => {
      const uri = new URL(route.request().url());
      if (uri.origin !== base) return route.abort();
      const path = decodeURIComponent(uri.pathname);
      const file = resolve(builtGallery, extname(path) ? "." + path : "index.html");
      if (!file.startsWith(builtGallery + sep)) return route.abort();
      try {
        await route.fulfill({ path: file });
      } catch {
        await route.fulfill({ status: 404, body: "Fixture asset unavailable" });
      }
    });
  }
  const page = await context.newPage();
  const pageErrors = [];
  page.on("pageerror", (error) => pageErrors.push(error.message));
  await page.addInitScript((theme) => localStorage.setItem("ole-gallery-theme", theme), colorScheme);
  await page.goto(new URL("/preview/" + id, base).href);
  const specimen = page.locator("[data-chart-" + id.replace("chart-", "").replace("kpi-strip", "kpi") + "-specimen]");
  await specimen.waitFor();
  t.after(() => assert.deepEqual(pageErrors, []));
  return { page, specimen };
}

async function readFont(locator) {
  const style = await locator.evaluate((element) => {
    const computed = getComputedStyle(element);
    return { family: computed.fontFamily, features: computed.fontFeatureSettings };
  });
  assert.match(style.family, /Geist Mono/);
  assert.match(style.features, /"tnum"/);
  assert.match(style.features, /"zero"/);
}

test("trend keyboard, mouse and native data table share a stable selection without filling gaps", async (t) => {
  const { page, specimen } = await open(t, "chart-trend", { width: 1440, height: 900 }, "light");
  const plot = specimen.locator('[data-slot="prism-area-line-chart"]');
  const point = (id) => plot.locator('[data-chart-category-id="' + id + '"]');
  const selection = () => plot.locator(':scope > [role="group"]').getAttribute("data-chart-selected-id");
  const tooltip = plot.locator('[data-slot="chart-reading-tooltip"]');

  await readFont(plot.locator("svg text").first());
  await readFont(specimen.locator('[data-slot="numeric-text"]').first());
  const path = await plot.locator('[data-chart-series-line="class2"]').getAttribute("d");
  assert.equal((path.match(/M /g) ?? []).length, 2);
  assert.equal(await plot.locator('[data-chart-reading="month-1"]').count(), 0);
  assert.ok(await plot.locator('[data-chart-special-point="linear"]').count() > 0);
  await point("month-1").hover();
  assert.equal(await tooltip.count(), 0);
  assert.match(await point("month-1").getAttribute("aria-label"), /暂无读数/);

  await point("week-1").focus();
  await page.keyboard.press("ArrowRight");
  assert.equal(await selection(), null);
  assert.ok(await point("week-2").evaluate((element) => element === document.activeElement));
  await page.keyboard.press("Enter");
  assert.equal(await selection(), "week-2");
  await page.keyboard.press("Enter");
  assert.equal(await selection(), null);
  await page.keyboard.press("End");
  await page.keyboard.press("Space");
  assert.equal(await selection(), "linear");
  assert.match(await point("linear").getAttribute("aria-label"), /不可比/);
  await point("week-1").hover();
  assert.equal(await selection(), "linear");
  await point("linear").press("Escape");

  await specimen.getByRole("button", { name: "查看数据", exact: true }).click();
  const table = specimen.getByRole("table", { name: "学情趋势与均分对比明细数据" });
  const missingRow = table.getByRole("row", { name: /月考一/ });
  assert.equal(await missingRow.getByText("缺失", { exact: true }).count(), 3);
  await table.getByRole("button", { name: "锁定 周练二", exact: true }).press("Space");
  assert.equal(await selection(), "week-2");
  assert.equal(await point("week-2").getAttribute("aria-pressed"), "true");
  await point("week-2").click();
  assert.equal(await selection(), null);

  await specimen.getByRole("button", { name: "优秀率", exact: true }).click();
  assert.ok(await plot.locator('[data-chart-reading="month-1"]').count() > 0);
  await point("month-1").hover();
  assert.match(await tooltip.innerText(), /\b0\b/);
});

test("touch can lock and clear a trend reading at narrow dark viewport", async (t) => {
  const { specimen } = await open(t, "chart-trend", { width: 390, height: 844 }, "dark", true);
  const plot = specimen.locator('[data-slot="prism-area-line-chart"]');
  const point = plot.locator('[data-chart-category-id="week-2"]');
  await point.tap();
  assert.equal(await point.getAttribute("aria-pressed"), "true");
  await specimen.getByRole("button", { name: "解除测次锁定", exact: true }).tap();
  assert.equal(await point.getAttribute("aria-pressed"), "false");
  assert.ok(await point.evaluate((element) => element.getBoundingClientRect().width >= 24));
  await readFont(plot.locator("svg text").first());
});

test("heatmap roves into missing cells and demonstrates supplied thresholds and evidence boundaries", async (t) => {
  const { page, specimen } = await open(t, "chart-mastery", { width: 1440, height: 900 }, "dark");
  const grid = specimen.getByRole("grid");
  const point = (position) => grid.locator('[data-heatmap-position="' + position + '"]');
  assert.equal(await point("0-0").getAttribute("data-heatmap-band"), "熟练");
  await point("0-0").focus();
  assert.match(await specimen.locator('[data-slot="heatmap-cell-details"]').innerText(), /分母\s*40/);
  await page.keyboard.press("End");
  await page.keyboard.press("ArrowDown");
  await page.keyboard.press("ArrowDown");
  const missing = point("2-5");
  assert.ok(await missing.evaluate((element) => element === document.activeElement));
  assert.match(await missing.getAttribute("aria-label"), /缺失.*尚无完整记录/);
  await page.keyboard.press("Enter");
  assert.match(await specimen.getByRole("region", { name: "选中诊断资产下钻详情" }).innerText(), /记录缺失/);
});

test("dumbbell preserves the available endpoint and treats lower error rates as improvement", async (t) => {
  const { specimen } = await open(t, "chart-dumbbell", { width: 390, height: 844 }, "light");
  const chart = specimen.locator('[data-slot="prism-dumbbell-chart"]');
  const incomplete = chart.locator('[data-dumbbell-state="incomplete"]');
  assert.equal(await incomplete.locator('[data-slot="dumbbell-before"]').count(), 1);
  assert.equal(await incomplete.locator('[data-slot="dumbbell-after"]').count(), 0);
  assert.equal(await incomplete.locator('[data-slot="dumbbell-connection"]').count(), 0);
  await specimen.getByRole("button", { name: "错误率", exact: true }).click();
  const leading = chart.getByRole("listitem").first();
  assert.equal(await leading.getAttribute("data-dumbbell-state"), "improved");
  assert.match(await leading.innerText(), /-20\.8/);
  assert.match(await leading.innerText(), /改善/);
});

test("KPI columns follow the chart container at the same desktop viewport", async (t) => {
  const { specimen } = await open(t, "chart-kpi-strip", { width: 1920, height: 1080 }, "light");
  const grid = specimen.locator('[data-slot="prism-spark-stat-grid"]');
  const columns = grid.locator('[data-slot="prism-spark-stat-grid-columns"]');
  for (const [width, count] of [[960, 4], [620, 2], [390, 1]]) {
    await grid.evaluate((element, next) => { element.style.inlineSize = next + "px"; }, width);
    const trackCount = await columns.evaluate((element) => getComputedStyle(element).gridTemplateColumns.split(" ").length);
    assert.equal(trackCount, count);
  }
  await readFont(grid.locator('[data-slot="numeric-text"]').first());
});
