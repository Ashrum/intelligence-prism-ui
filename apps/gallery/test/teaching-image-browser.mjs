import assert from "node:assert/strict";
import { createRequire } from "node:module";
import { after, before, test } from "node:test";

const { chromium } = createRequire(import.meta.url)("playwright-core");
const base = process.env.GALLERY_URL ?? "http://127.0.0.1:5285/";
const basic = "基础版";
const enhanced = "角度标注版";
const button = (scope, name) => scope.getByRole("button", { name, exact: true });
const progress = (scope, name) => scope.getByRole("progressbar", { name, exact: true });
const scene = page => page.locator("[data-teacher-image-specimen]");
const stage = (scope, value) => scope.and(scope.page().locator('[data-teacher-image-stage="' + value + '"]'));
const viewport = scope => scope.locator("[data-synthesis-viewport]");
const preview = (scope, version) => scope.locator('[data-synthesis-viewport][data-preview-version="' + version + '"]');
const matrix = scope => scope.locator("[data-teaching-optical-matrix]");
const image = scope => viewport(scope).getByRole("img");
const isEnhancedImage = url => /\/teacher-image-refraction-angles[^/]*\.svg$/.test(url.pathname);
let browser;

before(async () => { browser = await chromium.launch({ executablePath: process.env.GALLERY_CHROME_BIN }); });
after(async () => { await browser?.close(); });

async function withPage(run, options = {}) {
  const page = await browser.newPage({ viewport: { width: 1440, height: 960 }, ...options });
  page.setDefaultTimeout(12000);
  const errors = [];
  page.on("pageerror", error => errors.push(error.message));
  try {
    await run(page);
    assert.deepEqual(errors, []);
  } finally {
    await page.close();
  }
}

async function open(page, preset) {
  await page.goto(new URL("?view=specimen&group=education&state=" + preset + "#teaching-image", base).href);
  const scope = scene(page);
  await scope.and(page.locator('[data-teacher-image-specimen="' + preset + '"]')).waitFor();
  await page.evaluate(() => document.fonts.ready.then(() => undefined));
  return scope;
}

async function versions(scope, current, candidate) {
  assert.equal(await scope.getAttribute("data-teacher-image-current"), current);
  assert.equal(await scope.getAttribute("data-teacher-image-candidate"), candidate);
}

async function decodedSource(img) {
  return img.evaluate(async element => {
    await element.decode();
    return [element.naturalWidth, element.naturalHeight, element.currentSrc];
  }).then(([width, height, src]) => {
    assert.deepEqual([width, height], [680, 425]);
    return src;
  });
}

function viewportBounds(scope) {
  return viewport(scope).evaluate(element => {
    const { x, y, width, height } = element.getBoundingClientRect();
    return [x + scrollX, y + scrollY, width, height];
  });
}

async function advanceSynthesis(page, scope) {
  await stage(scope, "generating").waitFor();
  // Wait for the real interval to start before advancing it once. SVG decoding,
  // display transitions and focus restoration still run in the browser.
  await matrix(scope).and(page.locator('[data-progress]:not([data-progress="0"])')).waitFor();
  await page.clock.fastForward(8000);
}

async function holdOneDecode(page, fileStem) {
  await page.addInitScript(stem => {
    const decode = HTMLImageElement.prototype.decode;
    let resolveGate;
    const gate = new Promise(resolve => { resolveGate = resolve; });
    const latch = { entered: false, released: false, release: () => resolveGate() };
    window.teachingImageDecodeLatch = latch;
    HTMLImageElement.prototype.decode = function () {
      if (latch.entered || this.isConnected || !this.src.includes(stem)) return decode.call(this);
      latch.entered = true;
      return decode.call(this).then(async () => {
        await gate;
        latch.released = true;
      });
    };
  }, fileStem);
}

async function releaseDecode(page) {
  await page.evaluate(() => window.teachingImageDecodeLatch.release());
  await page.waitForFunction(() => window.teachingImageDecodeLatch.released);
  // Let the stale continuation run and any resulting React commit reach the DOM.
  await page.evaluate(() => new Promise(resolve => requestAnimationFrame(() => requestAnimationFrame(resolve))));
}

test("first generation runs the four optical acts and reveals the decoded SVG in place before adoption", () =>
  withPage(async page => {
    const scope = await open(page, "create");
    await stage(scope, "idle").waitFor();
    await versions(scope, null, null);
    assert.equal(await image(scope).count(), 0);
    const before = await viewportBounds(scope);

    await button(scope, "生成配图").click();
    const chamber = viewport(scope).locator('[data-teaching-optical-matrix="hero"]');
    for (const act of ["medium", "normal", "rays", "reveal"]) {
      await chamber.and(page.locator('[data-mode="synthesizing"][data-act="' + act + '"]')).waitFor();
      assert.equal(await matrix(scope).count(), 1);
    }

    await stage(scope, "ready").waitFor();
    await preview(scope, "basic").waitFor();
    await versions(scope, null, basic);
    assert.match(await decodedSource(image(scope)), /teacher-image-refraction-basic/);
    assert.equal(await chamber.count(), 0);
    const after = await viewportBounds(scope);
    assert.ok(after.every((value, index) => Math.abs(value - before[index]) <= 1));

    await button(scope, "采用配图").click();
    await stage(scope, "applied").waitFor();
    await versions(scope, basic, null);
  }));

test("background enhancement keeps the original zoomable and ignores the decoded result after cancellation", () =>
  withPage(async page => {
    await holdOneDecode(page, "teacher-image-refraction-angles");
    await page.clock.install();
    const scope = await open(page, "regenerate");
    const original = await decodedSource(image(scope));
    await button(scope, "生成进阶版").click();
    await scope.locator('[data-teaching-optical-matrix="compact"][data-mode="upgrading"]').waitFor();
    await progress(scope, "精绘光路进度").waitFor();
    await versions(scope, basic, null);
    await advanceSynthesis(page, scope);
    await stage(scope, "decoding").waitFor();
    await page.waitForFunction(() => window.teachingImageDecodeLatch.entered);

    const zoom = button(scope, "放大预览");
    await zoom.press("Enter");
    const dialog = page.getByRole("dialog", { name: "光从空气射入玻璃", exact: true });
    await dialog.waitFor();
    assert.equal(await decodedSource(dialog.getByRole("img")), original);
    for (const level of [150, 200, 100]) {
      await button(dialog, level + "%").click();
      await dialog.locator('[data-synthesis-zoom="' + level + '"]').waitFor();
    }
    await page.keyboard.press("Escape");
    await dialog.waitFor({ state: "hidden" });
    await zoom.and(page.locator(":focus")).waitFor();

    await button(scope, "取消生成").click();
    await stage(scope, "retained").waitFor();
    await releaseDecode(page);
    await versions(scope, basic, null);
    assert.equal(await stage(scope, "retained").count(), 1);
    assert.equal(await decodedSource(image(scope)), original);
    assert.equal(await matrix(scope).count(), 0);

    await button(scope, "生成进阶版").click();
    await advanceSynthesis(page, scope);
    await stage(scope, "ready").waitFor();
    await versions(scope, basic, enhanced);
    assert.match(await decodedSource(image(scope)), /teacher-image-refraction-angles/);
  }, { reducedMotion: "reduce" }));

test("previewing either version leaves the adopted image intact until the teacher retains or adopts", () =>
  withPage(async page => {
    const scope = await open(page, "versions");
    await versions(scope, basic, enhanced);
    const switcher = scope.locator('[aria-label="配图版本切换"]');
    await preview(scope, "enhanced").waitFor();
    const candidate = await decodedSource(image(scope));
    await button(switcher, basic).press("Enter");
    await preview(scope, "basic").waitFor();
    assert.match(await decodedSource(image(scope)), /teacher-image-refraction-basic/);
    await versions(scope, basic, enhanced);
    assert.equal(await button(scope, "采用新图").count(), 0);

    await button(switcher, enhanced).press("Enter");
    await preview(scope, "enhanced").waitFor();
    assert.equal(await decodedSource(image(scope)), candidate);
    await button(scope, "保留原图").click();
    await stage(scope, "retained").waitFor();
    await preview(scope, "basic").waitFor();
    await versions(scope, basic, null);

    await page.reload();
    await stage(scope, "ready").waitFor();
    await button(scope, "采用新图").click();
    await stage(scope, "applied").waitFor();
    await preview(scope, "enhanced").waitFor();
    await versions(scope, enhanced, null);
    await button(switcher, basic).click();
    await preview(scope, "basic").waitFor();
    await versions(scope, enhanced, null);
    await button(scope, "使用此版本").click();
    await versions(scope, basic, null);
  }));

test("retry after a real SVG decode error preserves the original until an explicit adoption", () =>
  withPage(async page => {
    await page.addInitScript(() => localStorage.setItem("ole-gallery-theme", "dark"));
    await page.clock.install();
    const scope = await open(page, "retry");
    const original = await decodedSource(image(scope));
    let corruptResponses = 0;
    await page.route(isEnhancedImage, route => {
      corruptResponses += 1;
      return route.fulfill({ status: 200, contentType: "image/svg+xml",
        headers: { "cache-control": "no-store" }, body: "invalid image" });
    }, { times: 1 });

    await button(scope, "重试生成").click();
    await advanceSynthesis(page, scope);
    await scope.getByText("配图读取失败", { exact: true }).waitFor();
    assert.equal(corruptResponses, 1);
    await stage(scope, "failed").waitFor();
    await versions(scope, basic, null);
    assert.equal(await decodedSource(image(scope)), original);

    await button(scope, "重试生成").click();
    await advanceSynthesis(page, scope);
    await stage(scope, "ready").waitFor();
    await versions(scope, basic, enhanced);
    await button(scope, "采用新图").click();
    await stage(scope, "applied").waitFor();
    await versions(scope, enhanced, null);
    assert.equal(await image(scope).evaluate(img => img.closest("[data-ole-context]")?.dataset.oleContext), "paperForcedLight");
    assert.equal(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth + 1), true);
  }, { viewport: { width: 390, height: 844 }, colorScheme: "dark", reducedMotion: "reduce" }));

test("an anomalous ray is blocked and the correction produces an adoptable figure", () =>
  withPage(async page => {
    await page.clock.install();
    const scope = await open(page, "anomaly");
    await stage(scope, "failed").waitFor();
    await matrix(scope).and(page.locator('[data-mode="error"][data-act="error"]')).waitFor();
    await scope.getByText("折射光线未向法线偏折，已拦截异常配图。", { exact: true }).waitFor();
    assert.equal(await image(scope).count(), 0);

    await button(scope, "修正并重算").click();
    await advanceSynthesis(page, scope);
    await stage(scope, "ready").waitFor();
    await versions(scope, null, basic);
    assert.match(await decodedSource(image(scope)), /teacher-image-refraction-basic/);
  }, { reducedMotion: "reduce" }));

test("a late decode from the previous preset cannot overwrite the new preset", () =>
  withPage(async page => {
    await holdOneDecode(page, "teacher-image-refraction-basic");
    await page.clock.install();
    const scope = await open(page, "create");
    await button(scope, "生成配图").click();
    await advanceSynthesis(page, scope);
    await stage(scope, "decoding").waitFor();
    await page.waitForFunction(() => window.teachingImageDecodeLatch.entered);

    const toolbar = page.getByRole("group", { name: "预览画布工具栏" });
    await button(toolbar, "失败重试").click();
    await scope.and(page.locator('[data-teacher-image-specimen="retry"]')).waitFor();
    await stage(scope, "failed").waitFor();
    await releaseDecode(page);
    assert.equal(await stage(scope, "failed").count(), 1);
    await versions(scope, basic, null);
    assert.match(await decodedSource(image(scope)), /teacher-image-refraction-basic/);
    await button(scope, "重试生成").waitFor();
  }, { reducedMotion: "reduce" }));
