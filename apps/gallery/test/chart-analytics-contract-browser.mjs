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
  const fontResponses = [];
  page.on("pageerror", (error) => pageErrors.push(error.message));
  page.on("response", (response) => {
    if (/Geist-Mono[^/]*\.woff2/i.test(new URL(response.url()).pathname)) {
      fontResponses.push({ url: response.url(), status: response.status() });
    }
  });
  await page.addInitScript((theme) => localStorage.setItem("ole-gallery-theme", theme), colorScheme);
  await page.goto(new URL("/preview/" + id, base).href);
  const specimen = page.locator("[data-chart-" + id.replace("chart-", "").replace("kpi-strip", "kpi") + "-specimen]");
  await specimen.waitFor();
  t.after(() => assert.deepEqual(pageErrors, []));
  return { page, specimen, context, fontResponses };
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
  const setWidth = (width) => grid.evaluate((element, next) => { element.style.inlineSize = next + "px"; }, width);
  const trackWidths = () => columns.evaluate((element) =>
    getComputedStyle(element).gridTemplateColumns.split(" ").map(Number.parseFloat).filter((width) => width > 0));
  for (const [width, count] of [[960, 4], [800, 3], [620, 2], [390, 1]]) {
    await setWidth(width);
    assert.equal((await trackWidths()).length, count);
  }

  await setWidth(960);
  for (const count of [3, 2]) {
    await columns.evaluate((element) => element.lastElementChild.remove());
    const tracks = await trackWidths();
    assert.equal(tracks.length, count);
    assert.ok(Math.abs(tracks.reduce((sum, width) => sum + width, 0) - (960 - 12 * (count - 1))) < 1);
  }
  await setWidth(390);
  const percentage = grid.locator('[data-slot="spark-stat-reading"]').nth(1);
  await readFont(percentage.locator('[data-slot="numeric-text"]'));
  const bounds = await percentage.evaluate((element) => {
    const [value, unit] = [...element.children].map((child) => child.getBoundingClientRect());
    return { valueBottom: value.bottom, unitTop: unit.top, unitLeft: unit.left, valueRight: value.right };
  });
  assert.ok(bounds.unitTop < bounds.valueBottom, "the percent unit stays on the value's line");
  assert.ok(bounds.unitLeft >= bounds.valueRight, "the unit does not overlap the value");
  assert.ok(await grid.evaluate((element) => element.scrollWidth === element.clientWidth));
});


async function platformFonts(context, page, selector) {
  const client = await context.newCDPSession(page);
  try {
    await client.send("DOM.enable");
    await client.send("CSS.enable");
    const { root } = await client.send("DOM.getDocument");
    const { nodeId } = await client.send("DOM.querySelector", { nodeId: root.nodeId, selector });
    assert.ok(nodeId, selector);
    return (await client.send("CSS.getPlatformFontsForNode", { nodeId })).fonts;
  } finally {
    await client.detach();
  }
}

async function centralInk(page, image) {
  return page.evaluate(async (encoded) => {
    const raster = new Image();
    raster.src = "data:image/png;base64," + encoded;
    await raster.decode();
    const canvas = document.createElement("canvas");
    canvas.width = raster.width;
    canvas.height = raster.height;
    const context = canvas.getContext("2d");
    context.drawImage(raster, 0, 0);
    const { data } = context.getImageData(0, 0, canvas.width, canvas.height);
    const background = data.slice(0, 3);
    const ink = [];
    for (let offset = 0; offset < data.length; offset += 4) {
      const difference = Math.abs(data[offset] - background[0]) + Math.abs(data[offset + 1] - background[1]) +
        Math.abs(data[offset + 2] - background[2]);
      if (difference < 180) continue;
      const pixel = offset / 4;
      ink.push([pixel % canvas.width, Math.floor(pixel / canvas.width)]);
    }
    const xs = ink.map(([x]) => x);
    const ys = ink.map(([, y]) => y);
    const xCenter = (Math.min(...xs) + Math.max(...xs)) / 2;
    const yCenter = (Math.min(...ys) + Math.max(...ys)) / 2;
    return ink.filter(([x, y]) => Math.abs(x - xCenter) <= 5 && Math.abs(y - yCenter) <= 5).length;
  }, image.toString("base64"));
}

for (const theme of ["light", "dark"]) {
  test("Geist Mono is downloaded, used and rasterizes a slashed zero in " + theme, async (t) => {
    const { page, specimen, context, fontResponses } = await open(t, "chart-trend", { width: 1440, height: 900 }, theme);
    await page.evaluate(async () => { await document.fonts.ready; });
    assert.ok(fontResponses.some(({ status }) => status === 200), "Geist Mono font asset was served");
    assert.ok(await page.evaluate(() => document.fonts.check('24px "Geist Mono"', "0")));
    const text = specimen.locator('[data-slot="prism-area-line-chart"] svg text').first();
    const numeric = specimen.locator('[data-slot="numeric-text"]').first();
    await readFont(text);
    await readFont(numeric);
    for (const [locator, id] of [[text, "chart-svg-font-proof"], [numeric, "chart-html-font-proof"]]) {
      await locator.evaluate((element, marker) => { element.id = marker; }, id);
      const fonts = await platformFonts(context, page, "#" + id);
      assert.ok(fonts.some((font) => font.isCustomFont && /Geist.*Mono/i.test(font.familyName) && font.glyphCount > 0), JSON.stringify(fonts));
    }

    await numeric.evaluate((element) => {
      const computed = getComputedStyle(element);
      const probe = document.createElement("span");
      probe.id = "chart-zero-raster-proof";
      probe.textContent = "0";
      Object.assign(probe.style, {
        position: "fixed", top: "100px", left: "100px", zIndex: "9999", display: "grid", placeItems: "center",
        width: "96px", height: "96px", fontFamily: computed.fontFamily, fontFeatureSettings: computed.fontFeatureSettings,
        fontVariantNumeric: computed.fontVariantNumeric, fontSize: "48px", lineHeight: "1",
        color: "var(--ole-text-primary)", background: "var(--ole-surface-layer-1)",
      });
      element.closest('[data-ole-context]')?.appendChild(probe);
      if (!probe.isConnected) document.body.appendChild(probe);
    });
    const probe = page.locator("#chart-zero-raster-proof");
    const slashed = await probe.screenshot({ scale: "css" });
    await probe.evaluate((element) => {
      element.style.fontVariantNumeric = "tabular-nums";
      element.style.fontFeatureSettings = '"tnum" 1, "ss09" 1';
    });
    const plain = await probe.screenshot({ scale: "css" });
    assert.notDeepEqual(slashed, plain);
    const [slashInk, plainInk] = await Promise.all([centralInk(page, slashed), centralInk(page, plain)]);
    assert.ok(slashInk > plainInk + 10, "slash adds center ink: " + slashInk + " vs " + plainInk);
    t.diagnostic(theme + " Geist Mono delivered and used for SVG and HTML; zero center ink " + slashInk + " vs " + plainInk);
  });
}
