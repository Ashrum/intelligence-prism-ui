import assert from "node:assert/strict";
import { openPresetControls } from "./preset-controls.mjs";
import { execFileSync } from "node:child_process";
import { mkdirSync, readFileSync, writeFileSync } from "node:fs";
import { createRequire } from "node:module";
import { basename, join } from "node:path";
import { after, before, test } from "node:test";
import { fileURLToPath } from "node:url";

const { chromium } = createRequire(import.meta.url)("playwright-core");
const root = fileURLToPath(new URL("../../../", import.meta.url));
const base = new URL(process.env.GALLERY_URL ?? "http://127.0.0.1:5288/");
assert.ok(["127.0.0.1", "localhost", "[::1]"].includes(base.hostname));
const launch = { executablePath: process.env.GALLERY_CHROME_BIN };
const evidence = process.env.GALLERY_EVIDENCE_DIR;
const revision = execFileSync("git", ["rev-parse", "HEAD"], { cwd: root, encoding: "utf8" }).trim();
const lock = JSON.parse(readFileSync(join(root, "docs/legacy-anchors.lock.json")));
const titles = ["top-bar", "workbench-search", "controls", "data-textures", "loading-states", "foundations"];
let browser;

before(async () => { browser = await chromium.launch(launch); });
after(async () => { await browser?.close(); });

async function scenario(run, width = 1440, height = 900) {
  const page = await browser.newPage({ viewport: { width, height }, reducedMotion: "reduce" });
  page.setDefaultTimeout(6500);
  const errors = [];
  page.on("pageerror", (error) => errors.push(error.message));
  try {
    await run(page);
    assert.deepEqual(errors, [], "uncaught browser errors");
  } finally {
    await page.close();
  }
}

async function open(page, path, selector) {
  const url = new URL(path, base);
  // Same-document hash navigation has no HTTP response. Cold-load every tested URL.
  if (page.url() !== "about:blank") await page.goto("about:blank");
  const response = await page.goto(url.href);
  assert.equal(response.status(), 200, url.href);
  await page.locator(selector).first().waitFor();
  await page.evaluate(() => document.fonts.ready);
}

async function capture(page, name, { nativeViewport = false } = {}) {
  if (!evidence) return;
  mkdirSync(evidence, { recursive: true });
  let png;
  if (nativeViewport) {
    const session = await page.context().newCDPSession(page);
    try {
      const result = await session.send("Page.captureScreenshot", { format: "png", captureBeyondViewport: false });
      png = Buffer.from(result.data, "base64");
      assert.equal(png.readUInt32BE(16), 1280, "native compositor viewport in device pixels");
    } finally { await session.detach(); }
  } else {
    png = await page.screenshot({ animations: "disabled" });
  }
  const content = await page.evaluate(async (base64) => {
    const bytes = Uint8Array.from(atob(base64), (c) => c.charCodeAt(0));
    const bitmap = await createImageBitmap(new Blob([bytes], { type: "image/png" }));
    const canvas = new OffscreenCanvas(80, 60);
    const ctx = canvas.getContext("2d");
    ctx.drawImage(bitmap, 0, 0, 80, 60);
    bitmap.close();
    const pixels = new Uint32Array(ctx.getImageData(0, 0, 80, 60).data.buffer);
    return new Set(pixels).size;
  }, png.toString("base64"));
  assert.ok(content > 4, `${name} lacks rendered content (${content} sampled colors)`);
  writeFileSync(join(evidence, name + ".png"), png);
}

function frame(page, id) {
  return page.locator('[data-showcase-id="' + id + '"]');
}

async function fetchResource(page, value, mime) {
  const url = new URL(value, base);
  assert.equal(url.origin, base.origin);
  assert.doesNotMatch(url.pathname, /^\/(preview|components)\//);
  const response = await page.request.get(url.href);
  assert.equal(response.status(), 200, url.href);
  assert.match(response.headers()["content-type"] ?? "", mime, url.href);
  return response.body();
}

async function sourceLink(page, id) {
  const meta = frame(page, id).locator('details[data-slot="meta"]');
  if (!(await meta.evaluate((node) => node.open))) await meta.locator("summary").click();
  const sample = lock.assets.find((entry) => entry.canonicalId === id).source.sample.path;
  const path = "/sources/" + revision + "/" + sample + ".txt";
  const link = meta.locator('a[href="' + path + '"]');
  await link.first().waitFor();
  const url = await link.first().evaluate((a) => a.href);
  const bytes = await fetchResource(page, url, /^text\/plain\b/i);
  assert.deepEqual(bytes, execFileSync("git", ["show", revision + ":" + sample], { cwd: root }));
  return url;
}

test("G1 production entry points, reload, module/font/license bytes and deep-linked sources", () => scenario(async (page) => {
  let homeSource;
  for (const route of ["/#teacher-topbar", "/components", "/preview/top-bar"]) {
    const target = route.includes("/preview/") ? '[data-slot="gallery-preview"]' : "#gallery-main";
    await open(page, route, target);
    await page.reload();
    await page.locator(target).waitFor();
    const resources = await page.evaluate(async () => {
      await Promise.all([document.fonts.load('16px Geist'), document.fonts.load('16px "Geist Mono"')]);
      return performance.getEntriesByType("resource").map((entry) => entry.name);
    });
    for (const [ext, mime] of [[/\.js$/, /javascript/], [/\.css$/, /text\/css/], [/\.woff2$/, /(?:font\/woff2|application\/font-woff)/]]) {
      const matched = resources.filter((url) => ext.test(url));
      assert.ok(matched.length >= (ext.source.includes("woff2") ? 2 : 1), "missing build resource " + ext);
      for (const url of new Set(matched)) {
        const contents = await fetchResource(page, url, mime);
        const pathname = new URL(url).pathname;
        assert.match(pathname, /^\/assets\//);
        assert.deepEqual(contents, readFileSync(join(root, "apps/gallery/dist/assets", basename(pathname))));
      }
    }
    const source = await sourceLink(page, "top-bar");
    if (homeSource) assert.equal(source, homeSource);
    else homeSource = source;
    if (!route.includes("/preview/")) {
      await page.getByRole("button", { name: "版本与依据" }).click();
      const href = await page.getByRole("link", { name: "Geist 字体许可" }).getAttribute("href");
      assert.match((await fetchResource(page, href, /^text\/plain/)).toString(), /SIL OPEN FONT LICENSE/i);
    } else {
      await page.getByRole("link", { name: "返回组件 Gallery" }).first().click();
      await page.locator("#gallery-main #teacher-topbar").waitFor();
    }
  }
  await open(page, "/preview/no-such-specimen", '[data-slot="gallery-preview-error"]');
  await page.getByRole("heading", { name: "找不到预览" }).and(page.locator(":focus")).waitFor();
  await page.getByRole("link", { name: "返回组件 Gallery" }).click();
  await page.locator("#gallery-main").waitFor();
}));

test("G1 frozen routes resolve to live targets and every pilot preview has a single active stage", () => scenario(async (page) => {
  for (const asset of lock.assets) {
    await open(page, asset.legacyUrl, asset.expected.selector);
    const sample = page.locator(asset.expected.selector);
    assert.equal(await sample.count(), 1, asset.legacyUrl);
  }
  for (const compat of lock.compatibility) {
    await open(page, compat.legacyUrl, compat.selector || ".review-index");
  }
  for (const id of titles) {
    await open(page, "/preview/" + id, '[data-slot="gallery-preview"]');
    assert.equal(await frame(page, id).count(), 1, id);
    assert.equal(await page.locator('[data-slot="stage"]').count(), 1, id);
    assert.equal(await page.locator("#component-directory-search").count(), 0, id);
    await page.reload();
    await frame(page, id).locator('[data-slot="stage"]').waitFor();
    if (id === "data-textures") await frame(page, id).getByText("再考结果 · 30 项次", { exact: true }).waitFor();
    await capture(page, "preview-" + id);
  }
}));

test("G1 image and video are decoded in the original standalone host and on cold preview", () => scenario(async (page) => {
  for (const path of ["/?fixture=ai-original-attachment", "/preview/ai-original-attachment"]) {
    await open(page, path, 'main[data-gallery-example="ai-original-attachment"]');
    await page.reload();
    await page.getByRole("button", { name: "坐标图像.png", exact: true }).click();
    const img = page.getByAltText("坐标平面上的上升直线经过 A、B、C 三点");
    await img.waitFor();
    await img.evaluate(async (node) => { await node.decode(); if (!node.naturalWidth) throw Error("Image did not decode"); });
    const imageURL = await img.getAttribute("src");
    const imageBytes = imageURL.startsWith("data:") ? (assert.match(imageURL, /^data:image\/png;base64,/), Buffer.from(imageURL.split(",")[1], "base64")) : await fetchResource(page, imageURL, /^image\/png/);
    assert.deepEqual(imageBytes, readFileSync(join(root, "apps/gallery/src/fixtures/coordinate-example.png")));
    await page.getByRole("button", { name: "回到原消息", exact: true }).click();
    await page.getByRole("button", { name: "点沿函数图像移动.webm", exact: true }).click();
    const video = page.locator("video");
    await video.evaluate(async (node) => { node.muted = true; await node.play(); });
    await page.waitForFunction(() => document.querySelector("video")?.currentTime > 0);
    const url = await video.getAttribute("src");
    assert.deepEqual(await fetchResource(page, url, /^video\/webm/), readFileSync(join(root, "apps/gallery/src/fixtures/coordinate-example.webm")));
  }
}, 390, 844));

async function checkWidths(page) {
  const permits = lock.assets.flatMap(({ id, overflow }) => (overflow || []).map((exception) => ({ ...exception, id })));
  const data = await page.evaluate((permits) => {
    const metrics = (node) => [node.clientWidth, node.scrollWidth];
    const overflows = [];
    const root = document.documentElement;
    const main = document.querySelector("#gallery-main");
    const seen = new Set();
    for (const node of document.querySelectorAll("#gallery-main, .demo-section, [data-showcase-id], [data-slot=stage], .demo-canvas, .demo-canvas *, [data-slot=stage] *")) {
      if (seen.has(node) || !node.clientWidth || node.scrollWidth <= node.clientWidth + 1) continue;
      seen.add(node);
      const outer = node.matches("#gallery-main,.demo-section,[data-showcase-id],[data-slot=stage],.demo-canvas");
      if (!outer && (!["auto", "scroll"].includes(getComputedStyle(node).overflowX) || node.matches("input,textarea,select"))) continue;
      const permit = permits.find((permit) => node.matches(permit.selector) && node.closest('[id="' + permit.id + '"],[data-gallery-example="' + permit.id + '"]'));
      if (permit && !outer) {
        const parent = node.closest(".demo-section,[data-showcase-id],main");
        const rect = node.getBoundingClientRect();
        const bounds = parent.getBoundingClientRect();
        if (rect.left >= bounds.left - 1 && rect.right <= bounds.right + 1) continue;
      }
      overflows.push({ tag: node.tagName, id: node.id, cls: node.className, slot: node.dataset.slot, box: metrics(node) });
    }
    return { root: metrics(root), main: metrics(main), viewport: innerWidth, overflows };
  }, permits);
  assert.ok(data.root[1] <= data.root[0], JSON.stringify(data));
  assert.deepEqual(data.overflows, [], JSON.stringify(data));
  return data;
}

async function mobileActions(page) {
  const trigger = page.getByRole("button", { name: "组件目录", exact: true });
  await trigger.click();
  const drawer = page.getByRole("dialog", { name: "组件目录" });
  await drawer.getByRole("searchbox").waitFor();
  await page.keyboard.press("Escape");
  await trigger.and(page.locator(":focus")).waitFor();
  const top = frame(page, "top-bar").locator('[data-slot="stage"]');
  await top.getByRole("button", { name: "打开工作台导航" }).click();
  await page.getByRole("dialog").getByRole("link", { name: /智能批阅/ }).waitFor();
  await page.keyboard.press("Escape");
  await top.getByRole("button", { name: /通知/ }).click();
  await page.getByText("最近通知", { exact: true }).waitFor();
  await page.keyboard.press("Escape");
  const search = top.locator("[data-teacher-topbar-search]");
  await search.press("Control+k");
  await page.getByRole("dialog", { name: "搜索工作台页面" }).waitFor();
  await page.keyboard.press("Escape");
  await search.and(page.locator(":focus")).waitFor();
}

async function reflowedActions(page) {
  const tabs = page.locator("#tabs");
  await tabs.getByRole("tab", { name: "全部记录", exact: true }).press("ArrowRight");
  const pending = tabs.getByRole("tab", { name: "待我处理", exact: true, selected: true });
  await pending.and(page.locator(":focus")).waitFor();
  await tabs.getByRole("tabpanel").getByText("有 3 份答卷待复核。", { exact: true }).waitFor();
  await pending.press("ArrowRight");
  await tabs.getByRole("tab", { name: "本学期已完成", exact: true, selected: true }).and(page.locator(":focus")).waitFor();
  await tabs.getByRole("tabpanel").getByText("本学期已完成 12 次批阅。", { exact: true }).waitFor();

  const data = page.locator("#data");
  await data.getByRole("button", { name: "Expand filters", exact: true }).press("Enter");
  await data.getByRole("button", { name: "In review 1", exact: true }).press("Enter");
  await data.getByRole("table").getByRole("row", { name: /States of matter/ }).waitFor();
  const chip = data.getByRole("button", { name: "Remove status filter: In review", exact: true });
  await chip.waitFor();
  await checkWidths(page);
  await chip.press("Enter");
  await chip.waitFor({ state: "hidden" });
  const collapse = data.getByRole("button", { name: "Collapse filters", exact: true });
  await collapse.and(page.locator(":focus")).waitFor();
  await collapse.press("Enter");
}

test("G2 actual canvas budget, desktop collapse, group state and narrow reflow", async () => {
  for (const [width, height] of [[1440, 900], [1920, 1080], [390, 844], [320, 820]]) {
    await scenario(async (page) => {
      await open(page, "/components", "#gallery-main");
      const shell = page.locator('[data-slot="gallery-topbar"]');
      assert.equal(Math.round((await shell.boundingBox()).height), 52);
      const budgets = await checkWidths(page);
      if (width >= 1440) {
        const rail = page.getByRole("navigation", { name: "组件目录", exact: true });
        assert.equal(Math.round((await rail.boundingBox()).width), 240);
        if (width === 1440) assert.ok(budgets.main[0] >= 1160, "main " + budgets.main[0]);
        const stage = frame(page, "top-bar").locator('[data-slot="stage"]');
        const net = await stage.evaluate((node) => node.clientWidth - parseFloat(getComputedStyle(node).paddingLeft) - parseFloat(getComputedStyle(node).paddingRight));
        assert.ok(net >= 1120, "teacher stage " + net);
        console.log(JSON.stringify({ gate: "G2", viewport: [width, height], rail: 240, main: budgets.main[0], stageNet: net }));
        const rows = await rail.locator("li a").evaluateAll((items) => items.filter((item) => item.checkVisibility()).map((item) => {
          const range = document.createRange(); range.selectNodeContents(item);
          return [item.textContent, new Set([...range.getClientRects()].filter((r) => r.width).map((r) => Math.round(r.top))).size];
        }));
        const firstGroup = lock.groups.find(({ id }) => id === "conversation-and-input");
        assert.equal(rows.length, firstGroup.count);
        assert.equal(await rail.locator("li a").count(), lock.assets.length);
        assert.deepEqual(rows.filter(([, lines]) => lines !== 1), []);
        const nav = stage.getByRole("navigation", { name: "教师工作台一级导航" });
        const positions = await nav.getByRole("link").evaluateAll((links) => links.map((a) => Math.round(a.getBoundingClientRect().top)));
        assert.equal(positions.length, 4);
        assert.equal(new Set(positions).size, 1);
        const group = rail.locator("button[aria-expanded]").first();
        await group.click(); assert.equal(await group.getAttribute("aria-expanded"), "false");
        await group.click(); assert.equal(await group.getAttribute("aria-expanded"), "true");
      } else {
        await mobileActions(page);
      }
      await capture(page, "gallery-" + width + "-light");
      if (width < 1440) await reflowedActions(page);
      if (width >= 1440) {
        if (width === 1920) {
          await page.getByRole("combobox", { name: /主题|Theme/i }).first().click();
          await page.getByRole("option", { name: "Dark", exact: true }).click();
          await page.waitForFunction(() => document.documentElement.dataset.oleContext === "dark");
          await checkWidths(page); await capture(page, "gallery-1920-dark");
          await page.getByRole("combobox", { name: /主题|Theme/i }).first().click();
          await page.getByRole("option", { name: "Light", exact: true }).click();
        }
        await page.getByRole("button", { name: "折叠组件目录" }).click();
        await page.getByRole("button", { name: "展开组件目录" }).waitFor();
        const full = await checkWidths(page);
        assert.ok(full.main[0] > budgets.main[0] + 150);
        await capture(page, "gallery-" + width + "-collapsed");
      }
    }, width, height);
  }
});

test("G2 native Chrome 400% zoom at 1280px and focus return with the narrow layout", async () => {
  const context = await chromium.launchPersistentContext("", {
    ...launch, headless: false, viewport: null, reducedMotion: "reduce",
    args: ["--window-size=1280,900", "--window-position=-2000,0", "--force-device-scale-factor=1", "--disable-backgrounding-occluded-windows", "--disable-features=CalculateNativeWinOcclusion"],
  });
  try {
    const page = context.pages()[0];
    const settings = await context.newPage();
    await settings.goto("chrome://settings/appearance");
    const zoom = settings.locator("select#zoomLevel");
    await open(page, "/components", "#gallery-main");
    const original = await zoom.inputValue();
    try {
      await zoom.selectOption("1");
      await page.waitForFunction(() => devicePixelRatio === 1 && innerWidth === 1280);
      await zoom.selectOption("4");
      await page.bringToFront();
      await page.waitForFunction(() => devicePixelRatio === 4 && innerWidth === 320);
      await page.getByRole("button", { name: "组件目录", exact: true }).waitFor();
      await page.evaluate(() => new Promise((resolve) => requestAnimationFrame(() => requestAnimationFrame(resolve))));
      const geometry = await checkWidths(page);
      console.log(JSON.stringify({ gate: "G2-native", outerWidth: 1280, zoom: await zoom.inputValue(), innerWidth: geometry.viewport, main: geometry.main }));
      await mobileActions(page);
      await page.evaluate(() => window.scrollTo({ top: 0, behavior: "instant" }));
      await capture(page, "native-Chrome-1280-400", { nativeViewport: true });
      await reflowedActions(page);
    } finally {
      await zoom.selectOption(original);
      await page.waitForFunction(() => window.innerWidth === 1280 && devicePixelRatio === 1);
    }
  } finally {
    await context.close();
  }
});

test("G4 scoped Ctrl/Meta+K, modal priority, keyboard selection, return focus and independent preview", () => scenario(async (page) => {
  await open(page, "/components", "#gallery-main");
  for (const key of ["Control+k", "Meta+k"]) {
    await page.locator("#gallery-main").focus();
    await page.keyboard.press(key);
    await page.locator("#component-directory-search:focus").waitFor();
    for (const id of ["top-bar", "workbench-search"]) {
      const trigger = frame(page, id).locator("[data-teacher-topbar-search]");
      await trigger.press(key);
      const dialog = page.getByRole("dialog", { name: "搜索工作台页面" });
      await dialog.waitFor();
      assert.equal(await page.getByRole("dialog").count(), 1);
      await dialog.getByRole("combobox").fill("教学");
      await page.keyboard.press(key);
      assert.equal(await page.getByRole("dialog").count(), 1);
      await page.keyboard.press("Escape");
      await trigger.and(page.locator(":focus")).waitFor();
    }
  }
  for (const [id, label, area] of [["top-bar", "教学资源", "resources"], ["workbench-search", "学情分析", "analytics"]]) {
    await page.locator("#gallery-main").focus();
    await page.keyboard.press("Control+k");
    await page.locator("#component-directory-search:focus").waitFor();
    const trigger = frame(page, id).locator("[data-teacher-topbar-search]");
    await trigger.press("Control+k");
    const dialog = page.getByRole("dialog", { name: "搜索工作台页面" });
    await dialog.getByRole("combobox").fill(label);
    await page.keyboard.press("ArrowDown");
    await page.keyboard.press("Enter");
    await page.waitForURL((url) => url.hash === "#teacher-topbar" && url.searchParams.get("teacher-area") === area);
    await frame(page, "top-bar").locator(`[aria-current="page"] [data-teacher-area-icon="${area}"]`).waitFor();
    await trigger.and(page.locator(":focus")).waitFor();
  }
  await page.goBack();
  await page.locator("#component-directory-search:focus").waitFor();
  await page.goForward();
  await page.locator("#teacher-topbar:focus").waitFor();
  const bell = frame(page, "top-bar").getByRole("button", { name: /通知/ });
  await bell.click();
  await page.getByText("最近通知", { exact: true }).waitFor();
  const read = page.getByRole("button", { name: "全部标为已读" });
  await read.press("Control+k");
  await page.getByRole("dialog", { name: "搜索工作台页面" }).waitFor();
  assert.equal(await page.locator("#component-directory-search:focus").count(), 0);
  await page.keyboard.press("Escape");
  await open(page, "/preview/top-bar", '[data-slot="gallery-preview"]');
  await page.keyboard.press("Control+k");
  await page.getByRole("dialog", { name: "搜索工作台页面" }).waitFor();
  assert.equal(await page.locator("#component-directory-search").count(), 0);
  await page.keyboard.press("Escape");
}));

test("G3 pilot slots, reset controls and actual link destinations", () => scenario(async (page) => {
  await open(page, "/components", "#gallery-main");
  for (const id of titles) {
    const item = frame(page, id);
    assert.equal(await item.count(), 1, id);
    await item.locator('[data-slot="stage"]').waitFor();
    assert.equal(await item.locator('[data-slot="stage"] [data-role="sandbox-control"]').count(), 0, id);
    assert.equal(await item.locator("details[data-slot=meta][open]").count(), 0, id);
    const link = item.locator('a[href^="/preview/"]').first();
    assert.equal(new URL(await link.getAttribute("href"), base).pathname, "/preview/" + id);
  }
}));


test("G3 resetting teacher navigation restores the initial status and unread notices, preserving an adjacent draft", () => scenario(async (page) => {
  await open(page, "/components", "#teacher-topbar");
  const top = frame(page, "top-bar");
  const stage = top.locator('[data-slot="stage"]');
  const draft = page.locator("#inline-submission input").first();
  await openPresetControls(top);
  await draft.fill("邻卡草稿 · Phase 1");
  await top.scrollIntoViewIfNeeded();
  await stage.getByRole("button", { name: "通知，有未读" }).waitFor();
  // A streamed Stage can have a layout box before the browser renders its text.
  const rendered = await page.waitForFunction((element) => {
    if (!element.checkVisibility({ contentVisibilityAuto: true })) return false;
    const text = element.innerText;
    return text.includes("教师工作台") ? text : false;
  }, await stage.elementHandle(), { timeout: 6500 });
  const initial = await rendered.jsonValue();
  await rendered.dispose();
  assert.match(initial, /教师工作台/);
  for (let iteration = 0; iteration < 2; iteration++) {
    await stage.locator('[aria-label="待我处理"]').click();
    await stage.getByRole("button", { name: "通知，有未读" }).click();
    await page.getByRole("button", { name: "全部标为已读" }).click();
    await stage.getByRole("button", { name: "通知", exact: true }).waitFor();
    await top.getByRole("button", { name: "重置演示", exact: true }).click();
    await stage.getByRole("button", { name: "通知，有未读" }).waitFor();
    assert.equal(await stage.innerText(), initial);
    assert.equal(await draft.inputValue(), "邻卡草稿 · Phase 1");
    assert.ok(await top.evaluate((node) => node.contains(document.activeElement)));
  }
}));

test("G1/G2 native split and focus hosts retain their real layout and controls on deep links", () => scenario(async (page) => {
  for (const pathname of ["/?fixture=split", "/preview/split"]) {
    const host = '.layout-fixture[data-fixture="split"]';
    await open(page, pathname, host);
    await page.reload();
    await page.waitForFunction(() => parseInt(document.querySelector(".layout-fixture output")?.textContent ?? "0", 10) >= 1120);
    await page.getByRole("button", { name: "760", exact: true }).click();
    await page.waitForFunction(() => document.querySelector(".layout-fixture output")?.textContent.trim() === "760 px");
    await page.getByRole("button", { name: "自动", exact: true }).click();
  }
  await open(page, "/preview/focus", '.layout-fixture[data-fixture="focus"]');
  await page.reload();
  await page.locator("article[data-ole-context=paperForcedLight]").first().waitFor();
}));


test("G1 link and copy actions keep the requested pilot parameters and open a separate preview", () => scenario(async (page) => {
  // Observe the copy payload without changing the operator's system clipboard.
  await page.addInitScript(() => {
    Object.defineProperty(navigator, "clipboard", { configurable: true, value: {
      async writeText(value) { window.galleryCopiedURL = value; },
    } });
  });
  await open(page, "/?teacher-area=resources#teacher-topbar", "#teacher-topbar");
  const top = frame(page, "top-bar");
  const preview = top.getByRole("link", { name: "独立预览" });
  const expected = new URL("/preview/top-bar?teacher-area=resources", base).href;
  assert.equal(await preview.evaluate((element) => element.href), expected);
  await top.getByRole("button", { name: "复制预览 URL" }).click();
  assert.equal(await page.evaluate(() => window.galleryCopiedURL), expected);
  const opened = page.context().waitForEvent("page");
  await preview.click();
  const tab = await opened;
  try {
    await tab.waitForURL(expected);
    await frame(tab, "top-bar").locator('[aria-current="page"] [data-teacher-area-icon="resources"]').waitFor();
    assert.equal(await tab.evaluate(() => window.opener === null), true);
  } finally { await tab.close(); }
}));
