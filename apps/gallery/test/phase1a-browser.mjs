import assert from "node:assert/strict";
import { createHash } from "node:crypto";
import { execFileSync } from "node:child_process";
import { mkdir, readFile, writeFile } from "node:fs/promises";
import { createRequire } from "node:module";
import { resolve } from "node:path";
import { fileURLToPath } from "node:url";
import { after, before, test } from "node:test";
import { specimenProfiles } from "../src/specimen-profiles.ts";
import { agentEvidenceSpecimenId, isStageSpecimen, stageStates } from "../src/b-stage-routes.ts";
import { galleryNumbers } from "../src/gallery-numbering.ts";
import { openPresetControls } from "./preset-controls.mjs";
import { startPrivateAgentFixtures } from "./private-agent-fixtures.mjs";

const require = createRequire(import.meta.url);
const { chromium } = require("playwright-core");
const base = process.env.GALLERY_URL ?? "http://127.0.0.1:5190";
const output = process.env.GALLERY_DESIGNME_EVIDENCE_DIR ?? process.env.GALLERY_EVIDENCE_DIR;
const gallery = fileURLToPath(new URL("../", import.meta.url));
const sha = process.env.GALLERY_EXPECTED_COMMIT ?? execFileSync("git", ["rev-parse", "HEAD"], { cwd: gallery, encoding: "utf8" }).trim();
assert.match(sha, /^[0-9a-f]{40}$/);
const uiVersion = JSON.parse(execFileSync("git", ["show", `${sha}:packages/ui/package.json`], { cwd: gallery, encoding: "utf8" })).version;
const specimenCount = Object.keys(specimenProfiles).length;
const sizes = [[1920, 1080], [1440, 900], [390, 844]];
const themes = ["light", "dark"];
const results = [];
let browser;

before(async () => {
  if (output) await mkdir(output, { recursive: true });
  browser = await chromium.launch({ executablePath: process.env.GALLERY_CHROME_BIN });
});

async function settle(root) {
  await root.locator("body").evaluate(async () => {
    const nextPaint = () => new Promise((done) => requestAnimationFrame(done));
    // Chrome can replace a stylesheet's FontFace entries while applying a theme
    // or viewport change. Load the actual faces in the current document set.
    for (let attempt = 0; attempt < 5; attempt++) {
      const families = ["Geist", "Geist Mono"];
      const faceFor = (family) => [...document.fonts].find((face) => face.family.replaceAll('"', "") === family);
      const faces = families.map(faceFor);
      if (faces.every(Boolean)) await Promise.all(faces.map((face) => face.load()));
      await document.fonts.ready;
      await nextPaint();
      await nextPaint();
      if (families.every((family) => faceFor(family)?.status === "loaded")) return;
    }
    throw Error("Local Geist faces did not stabilize: " + JSON.stringify([...document.fonts].map((face) => [face.family, face.status])));
  });
}

function overflow(root) {
  return root.locator("html").evaluate((node) => Math.max(0, node.scrollWidth - node.clientWidth));
}

async function snapshot(page, filename) {
  await page.evaluate(() => {
    document.querySelector("#gallery-main")?.scrollTo({ top: 0, behavior: "instant" });
    window.scrollTo({ top: 0, behavior: "instant" });
  });
  if (!output) return;
  const bytes = await page.screenshot({ path: resolve(output, filename), animations: "disabled", caret: "hide" });
  return { filename, sha256: createHash("sha256").update(bytes).digest("hex") };
}

async function choose(page, label, option) {
  await page.getByRole("combobox", { name: label, exact: true }).click();
  await page.getByRole("option", { name: option, exact: true }).click();
}

async function checkOverviewPopupBounds(popup) {
  const geometry = await popup.evaluate(async (node) => {
    await new Promise((done) => requestAnimationFrame(() => requestAnimationFrame(done)));
    const bounds = (rect) => ({ left: rect.left, right: rect.right, top: rect.top, bottom: rect.bottom });
    const close = node.querySelector("button");
    const closeRect = close.getBoundingClientRect();
    const center = document.elementFromPoint(closeRect.x + closeRect.width / 2, closeRect.y + closeRect.height / 2);
    return { popup: bounds(node.getBoundingClientRect()), close: bounds(closeRect), viewport: [innerWidth, innerHeight],
      closeHit: close.contains(center), overflow: document.documentElement.scrollWidth - document.documentElement.clientWidth };
  });
  for (const rect of [geometry.popup, geometry.close]) {
    assert.ok(rect.left >= 0 && rect.top >= 0 && rect.right <= geometry.viewport[0] && rect.bottom <= geometry.viewport[1], JSON.stringify(geometry));
  }
  assert.ok(geometry.closeHit, JSON.stringify(geometry));
  assert.equal(geometry.overflow, 0);
}

async function checkCompactOverview(page, rows) {
  await page.evaluate(() => window.scrollTo({ top: 0, behavior: "instant" }));
  const density = await rows.evaluateAll((nodes) => {
    const top = document.querySelector('[data-slot="gallery-topbar"]').getBoundingClientRect().bottom;
    const bottom = document.documentElement.clientHeight;
    const boxes = nodes.map((node) => node.getBoundingClientRect());
    return { completeRows: boxes.filter((box) => box.top >= top && box.bottom <= bottom).length,
      tallestRowPx: Math.ceil(Math.max(...boxes.map((box) => box.height))) };
  });
  assert.ok(density.completeRows >= 7, JSON.stringify(density));
  assert.ok(density.tallestRowPx <= 112, JSON.stringify(density));
  assert.equal(await page.getByRole("region", { name: "样例索引表格区域" }).evaluate((node) => node.scrollWidth - node.clientWidth), 0);

  const first = rows.first();
  const firstId = await first.getAttribute("data-specimen-id");
  const metadata = first.locator(".gallery-overview-row-metadata");
  assert.deepEqual(await metadata.locator("dt").allTextContents(), ["类别", "调试", "验收"]);
  assert.deepEqual(await metadata.locator("dd").allTextContents(), ["会话与输入", "无", "待审"]);
  await first.getByRole("link").getByText(firstId, { exact: true }).waitFor();

  const popup = page.getByRole("dialog", { name: "关联组件" });
  const names = popup.getByRole("list", { name: "关联组件名单" });
  const trigger = first.getByRole("button", { name: /个关联组件$/ });
  await trigger.press("Enter");
  await names.waitFor();
  await checkOverviewPopupBounds(popup);
  assert.deepEqual(await names.locator("code").allTextContents(), specimenProfiles[firstId].components);
  assert.deepEqual(await names.locator("code").evaluateAll((nodes) => nodes.filter((node) => {
    const range = document.createRange();
    range.selectNodeContents(node);
    return range.getClientRects().length > 1;
  }).map((node) => node.textContent)), []);
  await page.keyboard.press("Escape");
  await popup.waitFor({ state: "hidden" });
  await trigger.and(page.locator(":focus")).waitFor();

  const controls = rows.filter({ has: page.getByRole("link").getByText("controls", { exact: true }) });
  await controls.getByRole("button", { name: /个关联组件$/ }).tap();
  await names.waitFor();
  await checkOverviewPopupBounds(popup);
  assert.deepEqual(await names.locator("code").allTextContents(), specimenProfiles.controls.components);
  assert.ok(await names.evaluate((node) => node.scrollHeight > node.clientHeight));
  await names.press("End");
  const nameList = await names.elementHandle();
  await page.waitForFunction((node) => node.scrollTop + node.clientHeight >= node.scrollHeight - 1, nameList);
  await popup.getByRole("button", { name: "关闭组件名单" }).tap();
  await popup.waitFor({ state: "hidden" });
  return density;
}

async function actualFonts(page) {
  const session = await page.context().newCDPSession(page);
  try {
    await session.send("DOM.enable");
    await session.send("CSS.enable");
    // CDP reports the painted Chinese and Latin faces for the visible caption and brand.
    await page.screenshot({ animations: "disabled" });
    const { root } = await session.send("DOM.getDocument");
    const families = new Set();
    for (const selector of ["#specimen-title", ".wordmark-label"]) {
      const { nodeId } = await session.send("DOM.querySelector", { nodeId: root.nodeId, selector });
      const { fonts } = await session.send("CSS.getPlatformFontsForNode", { nodeId });
      assert.ok(fonts.some((font) => font.glyphCount > 0), "No painted glyphs in " + selector);
      for (const font of fonts) if (font.glyphCount) families.add(font.postScriptName);
    }
    return [...families].sort();
  } finally {
    await session.detach();
  }
}

for (const [width, height] of sizes) for (const theme of themes) {
  test(`Phase 1A views, actions, provenance and keyboard at ${width}×${height} ${theme}`, async () => {
    const context = await browser.newContext({ viewport: { width, height }, deviceScaleFactor: 1, colorScheme: theme, hasTouch: width < 768,
      reducedMotion: "reduce", locale: "zh-CN", timezoneId: "Asia/Taipei", permissions: ["clipboard-read", "clipboard-write"] });
    try {
      await context.addInitScript((scheme) => {
        localStorage.setItem("ole-gallery-theme", scheme);
        document.addEventListener("DOMContentLoaded", () => {
          const style = document.createElement("style");
          style.textContent = "*, *::before, *::after { animation: none !important; transition: none !important; caret-color: transparent !important; }";
          document.head.append(style);
        }, { once: true });
      }, theme);
      const page = await context.newPage();
      page.setDefaultTimeout(6500);
      const errors = [];
      page.on("pageerror", (err) => errors.push(err.message));
      page.on("console", (message) => { if (message.type() === "error") errors.push(message.text()); });
      const response = await page.goto(base);
      assert.equal(response.status(), 200);
      const screenshots = [];
      const library = page.locator("main[data-gallery-view=library]");
      const grid = library.locator("[data-library-grid]");
      const teachingCard = grid.locator('[data-library-card="ai-teaching-input"]');
      await teachingCard.waitFor();
      await settle(page);
      const columns = await grid.evaluate((node) => getComputedStyle(node).gridTemplateColumns.split(" ").length);
      assert.equal(columns, width >= 1280 ? 2 : 1);
      assert.equal(await overflow(page), 0);
      assert.deepEqual(await library.getByRole("group", { name: "组件类别" }).getByRole("button").allTextContents(),
        ["全部", "Agent 与工作台", "基础与视觉"]);
      const firstScreenPreviews = await grid.locator("[data-library-preview-ready]").evaluateAll((stages) => {
        const visibleTop = document.querySelector('[data-slot="gallery-topbar"]').getBoundingClientRect().bottom;
        const visibleBottom = document.documentElement.clientHeight;
        return {
          mounted: stages.length,
          fullyVisible: stages.filter((stage) => {
            const bounds = stage.firstElementChild.getBoundingClientRect();
            return bounds.top >= visibleTop && bounds.bottom <= visibleBottom;
          }).length,
        };
      });
      assert.equal(firstScreenPreviews.mounted, 8);
      assert.equal(await grid.locator("iframe, [data-stage-id]").count(), 0);
      if ((width === 1920 && theme === "light") || (width === 1440 && theme === "dark")) {
        screenshots.push(await snapshot(page, `library-${width}x${height}-${theme}.png`));
      }
      await teachingCard.getByRole("link", { name: /^展开样例/ }).click();
      const main = page.locator("main[data-gallery-view=specimen]");
      const stage = main.locator("[data-specimen-stage]");
      const component = stage.locator('[data-stage-id="ai-teaching-input"]');
      const editor = component.getByRole("textbox", { name: "消息", exact: true });
      await editor.waitFor();
      await settle(page);
      const fonts = await actualFonts(page);
      assert.equal(await main.locator("[data-specimen-id]").getAttribute("data-specimen-id"), "ai-teaching-input");
      assert.equal(await component.getAttribute("data-stage-width"), "auto");
      assert.equal(await component.locator("[data-visual-scope=component]").count(), 1);
      assert.equal(await component.getByRole("heading", { level: 1 }).count(), 0);
      if ((width === 1920 && theme === "light") || (width === 1440 && theme === "dark") || (width === 390 && theme === "light")) {
        screenshots.push(await snapshot(page, `specimen-${width}x${height}-${theme}.png`));
      }
      const nav = page.getByRole("navigation", { name: "主导航", exact: true });
      const drawer = page.getByRole("dialog", { name: "组件目录", exact: true });
      const directoryTrigger = page.getByRole("button", { name: "组件目录", exact: true });
      if (width < 768) {
        await directoryTrigger.click();
        await drawer.waitFor();
        if (theme === "light") screenshots.push(await snapshot(page, "directory-390x844-light.png"));
      } else {
        assert.equal((await page.locator(".gallery-document-rail").boundingBox()).width, 240);
      }
      assert.deepEqual(await nav.getByRole("link").evaluateAll((links) => links.map((el) => el.getAttribute("aria-label") || el.textContent.trim())), ["画廊", "总览", "单品"]);
      const footer = page.locator("[data-gallery-status]:visible");
      assert.equal(await footer.getAttribute("data-gallery-revision"), sha);
      if (output) assert.equal(await footer.getAttribute("data-gallery-revision-kind"), "source");
      assert.ok((await footer.innerText()).includes(`${uiVersion} · ${sha.slice(0, 8)}`));
      await footer.getByRole("button", { name: "复制完整提交 SHA" }).press("Enter");
      assert.equal(await page.evaluate(() => navigator.clipboard.readText()), sha);
      if (width < 768) {
        await page.keyboard.press("Escape");
        await drawer.waitFor({ state: "hidden" });
        await directoryTrigger.and(page.locator(":focus")).waitFor();
      }
      assert.equal(await stage.locator("iframe").count(), 0);
      const caption = main.getByRole("heading", { level: 1 });
      const stageRect = await stage.boundingBox();
      assert.ok((await caption.boundingBox()).y < stageRect.y);
      const segments = stage.getByRole("group", { name: "场景预设", exact: true });
      assert.deepEqual(await segments.getByRole("button").allTextContents(), ["草稿", "附件失败", "生成中", "已发送"]);
      assert.equal(await segments.locator("svg").count(), 0);
      const tools = stage.getByRole("group", { name: "样例设置", exact: true });
      const previewLink = tools.getByRole("link", { name: "独立预览", exact: true });
      assert.equal(await main.locator('a[href^="/preview/ai-teaching-input"]').count(), 1);
      const href = await previewLink.getAttribute("href");
      assert.equal(new URL(href, base).pathname, "/preview/ai-teaching-input");
      if (theme === "light" && (width === 390 || width === 1440)) {
        const popupReady = page.waitForEvent("popup");
        await previewLink.press("Enter");
        const popup = await popupReady;
        await popup.locator('[data-stage-id="ai-teaching-input"]').getByRole("textbox", { name: "消息", exact: true }).waitFor();
        assert.equal(new URL(popup.url()).pathname, new URL(href, base).pathname);
        await popup.close();
      }
      const docs = main.locator("[data-specimen-docs]");
      const typography = await docs.locator(".specimen-metadata > div").first().evaluate((row) =>
        ["dt", "dd"].map((tag) => {
          const style = getComputedStyle(row.querySelector(tag));
          return [style.fontSize, style.fontWeight, style.color];
        }));
      assert.deepEqual(typography.map(([size, weight]) => [size, weight]), [["13px", "500"], ["13px", "400"]]);
      assert.notEqual(typography[0][2], typography[1][2]);
      const snippet = docs.locator('[role=tabpanel] pre').first();
      assert.equal(await snippet.locator(".specimen-code-text").evaluate((node) => getComputedStyle(node).fontSize), "12px");
      const docsTabs = docs.getByRole("tablist", { name: "单品资料", exact: true });
      assert.equal(await docsTabs.getByRole("tab", { name: "公开 API 与来源" }).evaluate((node) => getComputedStyle(node).fontWeight), "500");
      await main.getByRole("button", { name: "复制代码", exact: true }).first().click();
      const normalizeNewlines = (value) => value.replace(/\r\n/g, "\n").trim();
      assert.equal(normalizeNewlines(await page.evaluate(() => navigator.clipboard.readText())), normalizeNewlines(await snippet.innerText()));
      for (const next of [theme === "light" ? "dark" : "light", theme]) {
        await page.getByRole("button", { name: "切换主题" }).click();
        await page.locator('html[data-prism-theme="' + next + '"]').waitFor({ state: "attached" });
      }
      const projectAttachment = component.locator('[data-slot="attachment"]').getByText("项目材料.pdf", { exact: true });
      await projectAttachment.waitFor();
      if (width === 1440 && theme === "light") {
        const modes = component.getByRole("group", { name: "Agent 场景" });
        for (const mode of ["教学备课", "教研分析", "教务管理", "通用对话"]) {
          const toggle = modes.getByRole("button", { name: mode, exact: true });
          await toggle.click();
          assert.equal(await toggle.getAttribute("aria-pressed"), "true");
          assert.match(await editor.innerText(), /梳理这份项目材料的重点/);
          assert.ok(await projectAttachment.isVisible());
        }
      }
      await editor.fill("请按单元目标整理复习提纲。");
      await choose(page, "视口宽度", "720 px");
      await stage.locator('[data-stage-width="720"]').waitFor();
      assert.ok((await component.boundingBox()).width <= 720);
      await choose(page, "视口宽度", "跟随画布");
      assert.equal(await editor.innerText(), "请按单元目标整理复习提纲。");
      await segments.getByRole("button", { name: "附件失败", exact: true }).click();
      const onlyText = component.getByRole("button", { name: "忽略失败附件，仅发文本", exact: true });
      await onlyText.click();
      await component.getByRole("button", { name: "接收原提交回执", exact: true }).click();
      await component.getByText("收到提交回执，发送了 0 个附件", { exact: true }).waitFor();
      await component.getByRole("button", { name: "重投旧回执", exact: true }).click();
      await component.getByText("收到原提交回执，当前草稿保留", { exact: true }).waitFor();
      await segments.getByRole("button", { name: "生成中", exact: true }).click();
      await component.getByRole("button", { name: "停止生成", exact: true }).click();
      await component.getByText("收到停止回执", { exact: true }).waitFor();
      await segments.getByRole("button", { name: "已发送", exact: true }).click();
      await component.getByRole("button", { name: "编辑原消息", exact: true }).click();
      await component.getByText("原消息已另存为可编辑草稿", { exact: true }).waitFor();
      await segments.getByRole("button", { name: "草稿", exact: true }).click();
      await docsTabs.getByRole("tab", { name: "验收信息" }).click();
      const headingSizes = await caption.evaluate((element) => {
        const style = getComputedStyle(element);
        return [parseFloat(style.fontSize), parseFloat(style.getPropertyValue("--ole-typography-scale-page-title-font-size"))];
      });
      assert.equal(headingSizes[0], headingSizes[1]);
      assert.equal(await component.getByRole("combobox", { name: "提交回执条件" }).count(), 0);
      const outer = await overflow(page), inner = await component.evaluate((node) => node.scrollWidth - node.clientWidth);
      assert.deepEqual([outer, inner], [0, 0]);
      await editor.fill("待重置的草稿");
      await page.getByRole("button", { name: "重置", exact: true }).click();
      await editor.waitFor();
      assert.match(await editor.innerText(), /梳理这份项目材料的重点/);
      await projectAttachment.waitFor();
      await page.getByRole("tabpanel").getByRole("link", { name: "打开原样例" }).waitFor();
      if (width < 768) await directoryTrigger.click();
      await nav.getByRole("link", { name: "总览", exact: true }).click();
      const rows = page.locator("[data-specimen-index] tbody tr");
      await rows.first().waitFor();
      assert.equal(await rows.count(), specimenCount);
      assert.deepEqual(await rows.first().locator("td").first().evaluate((node) => {
        const style = getComputedStyle(node);
        return [parseFloat(style.paddingBlockStart), parseFloat(style.paddingBlockEnd)];
      }), [8, 8]);
      const ids = await rows.evaluateAll((nodes) => nodes.map((node) => node.dataset.specimenId));
      assert.equal(new Set(ids).size, specimenCount);
      assert.equal(await page.locator("main iframe").count(), 0);
      await settle(page);
      const overviewOverflow = await overflow(page);
      assert.equal(overviewOverflow, 0);
      if (width >= 768) assert.ok((await footer.boundingBox()).width <= 240);
      const overviewDensity = width < 768 ? await checkCompactOverview(page, rows) : undefined;
      if (width === 1920 && theme === "light") {
        await page.reload();
        await rows.first().waitFor();
        await settle(page);
        screenshots.push(await snapshot(page, `overview-${width}x${height}-${theme}.png`));
      }
      const debug = page.getByRole("group", { name: "内联调试筛选" });
      await debug.getByRole("button", { name: "含内联调试" }).click();
      assert.ok(await rows.count() < specimenCount && await rows.count() > 0);
      await debug.getByRole("button", { name: "全部", exact: true }).click();
      await choose(page, "样例类别", "会话与输入");
      assert.ok(await rows.count() < specimenCount && await rows.count() > 0);
      await page.goto(new URL("?view=overview", base).href);
      await rows.filter({ hasText: "ai-generation-approval" }).getByRole("link").click();
      const approval = page.locator('[data-specimen-id="ai-generation-approval"]');
      const approvalFrame = approval.locator("iframe").contentFrame();
      await approvalFrame.locator("[data-visual-scope=component]").waitFor();
      if (theme === "light" && (width === 390 || width === 1440)) {
        const approvalPreset = approval.locator("[data-specimen-stage]").getByRole("button", { name: "场景预置", exact: true });
        await approvalPreset.press("Enter");
        const approvalPanel = approvalFrame.getByRole("region", { name: "场景预置", exact: true });
        await approvalPanel.waitFor();
        await choose(approvalFrame, "审批回执条件", "无审批权限");
        await approvalFrame.getByText("本角色可以查看工具状态。", { exact: true }).waitFor();
        await approvalPanel.getByRole("button", { name: "关闭预置", exact: true }).press("Escape");
        await approvalPanel.waitFor({ state: "hidden" });
        await approvalPreset.and(page.locator(":focus")).waitFor();
        await approval.getByRole("tab", { name: "验收信息", exact: true }).click();
        assert.equal(await approval.getByRole("button", { name: "场景预置", exact: true }).count(), 1);
      }
      await page.goto(new URL("?view=audit", base).href);
      const audit = page.locator("main[data-gallery-view=audit] [data-showcase-id]");
      await audit.nth(ids.length - 1).waitFor({ state: "attached" });
      assert.deepEqual((await audit.evaluateAll((nodes) => nodes.map((node) => node.dataset.showcaseId))).sort(), ids.sort());
      const auditOverflow = await overflow(page);
      assert.equal(auditOverflow, 0);
      if (width >= 768) assert.ok((await footer.boundingBox()).width <= 240);
      assert.deepEqual(errors, []);
      results.push({ width, height, theme, fonts, headingSizes, firstScreenPreviews, outerOverflowPx: outer, iframeRootOverflowPx: inner,
        overviewOverflowPx: overviewOverflow, overviewDensity, auditOverflowPx: auditOverflow, consoleErrors: errors, http: response.status(), screenshots });
    } finally {
      await context.close();
    }
  });
}

test("the historical teaching fixture keeps the original reply and recovery flow", async () => {
  const privateFixtures = await startPrivateAgentFixtures();
  const context = await browser.newContext({ viewport: { width: 1440, height: 900 }, reducedMotion: "reduce" });
  try {
    for (const scenario of [{ condition: "未送达", action: "按原稿续发", outcome: "已按原稿续发并收到回执。" },
      { condition: "待回执", action: "确认收到回执", outcome: "已收到原提交回执。" }]) {
      const page = await context.newPage();
      try {
        await page.goto(privateFixtures.url("compat-input"));
        const fixture = page.locator('main[data-gallery-example="ai-teaching-input"]');
        await openPresetControls(fixture);
        await choose(page, "提交回执条件", scenario.condition);
        const editor = fixture.getByRole("textbox", { name: "消息", exact: true });
        await editor.fill("请按单元目标整理复习提纲。");
        await fixture.getByRole("button", { name: "发送", exact: true }).click();
        const receipt = fixture.getByRole("region", { name: "本地提交与回执", exact: true });
        await receipt.getByRole("button", { name: scenario.action, exact: true }).click();
        await receipt.getByText(scenario.outcome, { exact: true }).waitFor();
        assert.equal(await overflow(page), 0);
      } finally {
        await page.close();
      }
    }
  } finally {
    await context.close();
    await privateFixtures.close();
  }
});

test("teachers find the official input and private registration still preserves the original request", async () => {
  const privateFixtures = await startPrivateAgentFixtures();
  const context = await browser.newContext({ viewport: { width: 1440, height: 900 }, reducedMotion: "reduce" });
  try {
    const page = await context.newPage();
    page.setDefaultTimeout(6500);
    await page.goto(base);
    async function openFromSearch(query, id) {
      await page.getByRole("button", { name: "搜索组件", exact: true }).click();
      const command = page.getByRole("dialog", { name: "搜索组件", exact: true });
      await command.getByRole("combobox").fill(query);
      await command.locator(`[data-gallery-command-result="${id}"]`).click();
      await page.locator(`[data-stage-id="${id}"]`).waitFor();
    }
    async function openOriginal() {
      await page.getByRole("tab", { name: "验收信息", exact: true }).click();
      await page.getByRole("link", { name: "打开原样例", exact: true }).click();
    }

    await openFromSearch("编辑原消息 附件失败", "ai-teaching-input");
    await page.getByRole("button", { name: "附件失败", exact: true }).click();
    await choose(page, "视口宽度", "720 px");
    await page.waitForURL(({ searchParams }) => searchParams.get("state") === "attachment-error" && searchParams.get("width") === "720");
    await page.locator('[data-stage-id="ai-teaching-input"]').getByRole("button", { name: "忽略失败附件，仅发文本" }).waitFor();
    await page.goto(privateFixtures.url("compat-input"));
    const teaching = page.locator('main[data-gallery-example="ai-teaching-input"]');
    await teaching.getByRole("button", { name: "另起话题", exact: true }).click();
    await teaching.getByText("当前消息将发起新话题。", { exact: true }).waitFor();
    await openPresetControls(teaching);
    await teaching.getByRole("button", { name: "导入长文件示例", exact: true }).click();
    await teaching.getByRole("button", { name: "完成上传", exact: true }).click();
    await choose(page, "提交回执条件", "附件已绑定，登记失败");
    await teaching.getByRole("button", { name: "登记资源", exact: true }).click();
    await teaching.getByRole("button", { name: "仅补登记", exact: true }).click();
    await teaching.getByText("原附件已绑定，仅补登记完成。", { exact: true }).waitFor();
    await teaching.getByText("模型请求 0 次 · 资源登记 1 次", { exact: true }).waitFor();

    await page.goto(base);
    await openFromSearch("考试 范围 草稿", "exam-stepper");
    await openOriginal();
    await page.waitForURL(({ searchParams, hash }) => searchParams.get("view") === "components" && hash === "#exam-stepper");
    const exam = page.locator('#exam-stepper');
    await exam.getByRole("textbox", { name: "考试名称", exact: true }).fill("范围检索回归");
    await exam.getByRole("button", { name: "下一步", exact: true }).click();
    await exam.getByRole("heading", { name: "考试范围", exact: true }).waitFor();
  } finally {
    await context.close();
    await privateFixtures.close();
  }
});

test("directory switches at 768px and the L1 Command opens the same Specimen on both sides", async () => {
  const context = await browser.newContext({ reducedMotion: "reduce" });
  try {
    const page = await context.newPage();
    page.setDefaultTimeout(6000);
    for (const width of [768, 767]) {
      await page.setViewportSize({ width, height: 900 });
      await page.goto(new URL("?view=overview", base).href);
      const rail = page.locator(".gallery-document-rail");
      const trigger = page.getByRole("button", { name: "组件目录", exact: true });
      assert.equal(await rail.isVisible(), width === 768);
      assert.equal(await trigger.isVisible(), width < 768);
      assert.equal(await rail.getByRole("searchbox").count(), 0);
      const index = page.getByRole("region", { name: "样例索引表格区域" });
      const first = index.locator("tbody tr").first();
      await first.waitFor();
      await settle(page);
      assert.equal(await index.evaluate((node) => node.scrollWidth - node.clientWidth), 0);
      if (width === 768) {
        await first.getByRole("button", { name: /个关联组件$/ }).waitFor();
        assert.ok((await first.boundingBox()).height <= 112);
      } else {
        const listButton = first.getByRole("button", { name: /个关联组件$/ });
        await listButton.click();
        const names = page.getByRole("dialog", { name: "关联组件" });
        await names.getByText("DrawerChannelHost", { exact: true }).waitFor();
        await page.keyboard.press("Escape");
        await names.waitFor({ state: "hidden" });
      }
      if (width < 768) await trigger.click();
      const commandTrigger = page.locator(".gallery-command-trigger:visible");
      await commandTrigger.click();
      const command = page.getByRole("dialog", { name: "搜索组件", exact: true });
      const search = command.getByRole("combobox", { name: "搜索名称、ID、分类或关联组件" });
      await search.fill("原消息附件");
      await command.getByRole("option", { name: /原消息附件/ }).click();
      await page.locator("main[data-gallery-view=specimen] [data-specimen-id=ai-original-attachment]").waitFor();
      await command.waitFor({ state: "hidden" });
      await commandTrigger.and(page.locator(":focus")).waitFor();
    }
  } finally {
    await context.close();
  }
});

test("all Overview entries open their registered Specimen stage", async () => {
  const { assets } = JSON.parse(await readFile(new URL("../../../docs/legacy-anchors.lock.json", import.meta.url), "utf8"));
  const legacyEmbeds = new Set(assets.filter(({ kind }) => kind === "fixture" || kind === "component")
    .map(({ canonicalId }) => canonicalId));
  const numberedIds = Object.entries(galleryNumbers).sort((left, right) => left[1] - right[1]).map(([id]) => id);
  const context = await browser.newContext({ viewport: { width: 1440, height: 900 }, reducedMotion: "reduce" });
  try {
    const page = await context.newPage();
    page.setDefaultTimeout(6000);
    const errors = [];
    page.on("pageerror", (error) => errors.push(error.message));
    page.on("console", (message) => { if (message.type() === "error") errors.push(message.text()); });
    await page.goto(new URL("?view=overview", base).href);
    const links = page.locator("[data-specimen-index] tr[data-specimen-id] a");
    await links.first().waitFor();
    const urls = (await links.evaluateAll((anchors) => anchors.map((el) => el.href))).map((href) => new URL(href));
    const routeIds = urls.map((url) => decodeURIComponent(url.hash.slice(1)));
    assert.deepEqual(routeIds, numberedIds);
    assert.equal(routeIds.length, specimenCount);
    const mounted = [];
    const mountedStages = [];
    for (const [index, url] of urls.entries()) {
      const id = routeIds[index];
      const label = `#${galleryNumbers[id]} ${id}`;
      if (id === agentEvidenceSpecimenId) assert.equal(url.searchParams.get("demo"), "agent", label);
      const bStage = isStageSpecimen(id);
      // Frozen non-home entries use the legacy iframe unless the link selects a registered stage.
      const expectedMount = legacyEmbeds.has(id) && !bStage ? "iframe" : "inline";
      await page.goto(url.href);
      const specimen = page.locator('main [data-specimen-id="' + id + '"]');
      const stage = specimen.locator("[data-specimen-stage]");
      await stage.waitFor();
      assert.equal(await stage.locator(`[data-stage-id="${id}"]`).count(), bStage ? 1 : 0, label);
      if (bStage) mountedStages.push(id);
      assert.equal(await specimen.locator(`a[href="/preview/${id}"], a[href^="/preview/${id}?"]`).count(), 1, label);
      const preview = stage.getByRole("group", { name: bStage ? "样例设置" : "单品工具栏", exact: true })
        .getByRole("link", { name: bStage ? "独立预览" : "在新窗口打开独立预览", exact: true });
      assert.equal(await preview.getAttribute("target"), "_blank", label);
      const iframe = stage.locator("iframe[data-gallery-embedded-stage]");
      const embedded = expectedMount === "iframe";
      assert.equal(await iframe.count(), embedded ? 1 : 0, `${label} should mount ${expectedMount}`);
      const root = embedded ? iframe.contentFrame() : stage;
      const body = root.locator("[data-visual-scope=component]").first();
      await body.waitFor();
      assert.ok(await body.evaluate((node) => node.childElementCount > 0), label);
      assert.equal(await overflow(page), 0, label);
      if (embedded) assert.equal(await overflow(root), 0, label);
      mounted.push({ id, mount: expectedMount, mode: await stage.getAttribute("data-stage-mode") });
    }
    assert.deepEqual(mountedStages.sort(), Object.keys(stageStates).sort());

    await page.goto(new URL(`?view=specimen#${agentEvidenceSpecimenId}`, base).href);
    await page.locator(`[data-stage-id="${agentEvidenceSpecimenId}"] [data-agent-experience="evidence"]`).waitFor();
    assert.deepEqual(errors, []);
    if (output) await writeFile(resolve(output, "route-coverage.json"), JSON.stringify({ sha, mounted, errors }, null, 2) + "\n");
  } finally {
    await context.close();
  }
});

after(async () => {
  await browser?.close();
  if (output && results.length === sizes.length * themes.length) {
    assert.equal(new Set(results.map((row) => row.fonts.join(","))).size, 1);
    const fonts = [];
    for (const file of ["Geist-Sans.woff2", "Geist-Mono.woff2"]) {
      const bytes = await readFile(resolve(gallery, "src/typefaces", file));
      fonts.push({ file, sha256: createHash("sha256").update(bytes).digest("hex") });
    }
    await writeFile(resolve(output, "browser-evidence.json"), JSON.stringify({ sha, browser: browser.version(),
      playwright: require("playwright-core/package.json").version, fonts, results }, null, 2) + "\n");
  }
});
