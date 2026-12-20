import assert from "node:assert/strict";
import { mkdir, readFile, writeFile } from "node:fs/promises";
import { createRequire } from "node:module";
import { join } from "node:path";
import { after, before, test } from "node:test";
import { aiElementStates } from "../src/ai-elements-catalog.ts";
import { galleryNumbers } from "../src/gallery-numbering.ts";
import { measureSurface } from "../scripts/measure-visual-contract.mjs";

const { chromium } = createRequire(import.meta.url)("playwright-core");
const base = new URL(process.env.GALLERY_URL ?? "http://127.0.0.1:5188/");
assert.ok(["localhost", "127.0.0.1", "[::1]"].includes(base.hostname));
const out = process.env.GALLERY_EVIDENCE_DIR;
const sha = process.env.GALLERY_EXPECTED_COMMIT;
const version = JSON.parse(await readFile(new URL("../package.json", import.meta.url))).dependencies["@ole/ui"];
const { rules } = JSON.parse(await readFile(new URL("../visual-contract.json", import.meta.url)));
const limit = name => rules.find(rule => rule.id === "M5-" + name + "-01").threshold;
const seam = limit("SEAM");
const hit = limit("HIT");
const typo = limit("TYPO");
const typoTokens = [typo.metadataSizeToken, typo.sectionTitleSizeToken, typo.pageTitleSizeToken];
const rows = [];
const button = (root, name) => root.getByRole("button", { name, exact: true });
const text = (root, name) => root.getByText(name, { exact: true });
let browser;
before(async () => {
  if (out) await mkdir(out, { recursive: true });
  browser = await chromium.launch({ executablePath: process.env.GALLERY_CHROME_BIN, args: ["--no-proxy-server"] });
});
after(async () => {
  await browser?.close();
  if (out) await writeFile(join(out, "measurements.json"), JSON.stringify(rows, null, 2) + "\n");
});

async function load(page, path) {
  const response = await page.goto(new URL(path, base).href);
  assert.equal(response.status(), 200);
  const binding = page.locator("[data-gallery-ui-version]").first();
  assert.equal(await binding.getAttribute("data-gallery-ui-version"), version);
  if (sha) {
    assert.equal(await binding.getAttribute("data-gallery-revision-kind"), "source");
    assert.equal(await binding.getAttribute("data-gallery-revision"), sha);
  }
}

const examples = Object.keys(aiElementStates);
test("AI library cards reach all registered detail pages with usable stage presets", async () => {
  const page = await browser.newPage({ viewport: { width: 390, height: 844 } });
  const errors = [];
  page.on("pageerror", error => errors.push(error.message));
  page.setDefaultTimeout(5000);
  try {
    await load(page, "?group=agent");
    await page.locator(".gallery-desktop-header-version").waitFor();
    await page.evaluate(() => document.fonts.ready);
    for (const width of [375, 390]) {
      await page.setViewportSize({ width, height: 844 });
      const [title, version, actions] = await page.locator(
        ".gallery-desktop-header-title, .gallery-desktop-header-version, .gallery-desktop-header-actions",
      ).evaluateAll(elements => elements.map(element => element.getBoundingClientRect().toJSON()));
      assert.ok(title.right <= version.left && version.right <= actions.left && actions.right <= width);
    }
    for (const id of examples) {
      const card = page.locator(`[data-library-card="${id}"]`);
      const href = await card.getAttribute("href");
      assert.ok(href.endsWith("#" + id));
      await card.click();
      const detail = page.locator(`[data-specimen-id="${id}"]`);
      await detail.locator("[data-stage-specimen]").waitFor();
      assert.equal(await detail.locator("[data-preset]").count(), Object.keys(aiElementStates[id]).length);
      assert.ok(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth));
      await detail.locator("[data-preset]").nth(1).click();
      await detail.locator(`[data-stage-state="${Object.keys(aiElementStates[id])[1]}"] [data-stage-specimen]`).waitFor();
      await load(page, "?group=agent");
    }
    assert.deepEqual(errors, []);
  } finally { await page.close(); }
});

for (const width of [1440, 390]) for (const theme of ["light", "dark"]) {
  test(`AI specimens at ${width} px / ${theme}`, async () => {
    const page = await browser.newPage({
      viewport: { width, height: width === 390 ? 844 : 900 },
      colorScheme: theme === "dark" ? "light" : "dark",
      reducedMotion: width === 390 ? "reduce" : "no-preference",
    });
    const errors = [];
    const businessReads = [];
    page.on("pageerror", error => errors.push(error.message));
    page.on("console", message => { if (message.type() === "error") errors.push(message.text()); });
    page.on("request", request => {
      if (["fetch", "xhr", "eventsource", "websocket"].includes(request.resourceType())) businessReads.push(request.url());
    });
    page.setDefaultTimeout(5000);
    async function inspect(id, state, probe) {
      await load(page, `preview/${id}?state=${state}&canvas-theme=${theme}`);
      const root = page.locator(`[data-stage-id="${id}"] [data-stage-state="${state}"] [data-stage-specimen]`).first();
      await root.waitFor();
      await page.evaluate(() => document.fonts.ready);
      const file = `${String(galleryNumbers[id]).padStart(2, "0")}-${id}-${state}-${width}-${theme}.png`;
      if (out) await root.screenshot({ path: join(out, file), animations: "disabled" });
      const metrics = await root.evaluate(measureSurface, { id, seam, hit, typoTokens, flagViewportClipping: true });
      const contrast = await (probe ? root.locator(probe).first() : root).evaluate(measureSurface, { action: "text-contrast" });
      rows.push({ id, state, width, theme, sha, version, file, contrast, metrics });
      assert.ok(metrics.nonempty);
      assert.equal(metrics.visibleTheme, theme);
      assert.ok(contrast.ratio >= 4.5, file + " " + JSON.stringify(contrast));
      assert.ok(metrics.scroll.x <= 1, file);
      assert.ok(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth), file);
      assert.equal(metrics.hit.warningCount, 0, file + " " + JSON.stringify(metrics.hit.warnings));
      assert.equal(metrics.hit.overlapPairs, 0, file);
      assert.equal(metrics.hit.clippedAway, 0, file);
      assert.equal(metrics.debug.length, 0);
      return root;
    }
    try {
      for (const id of examples) for (const state of Object.keys(aiElementStates[id])) {
        const probe = { "ai-branch": '[data-slot="ai-branch-content"]', "ai-artifact": "article p",
          "ai-questionnaire": "h3", "ai-model-selector": "h3" }[id];
        const root = await inspect(id, state, probe);
        if (id === "ai-queue") await queue(root, state);
        if (id === "ai-questionnaire") {
          await questionnaire(root, state);
          assert.deepEqual(businessReads, []);
        }
        if (id === "ai-artifact" && state === "document") await artifact(page, root, width);
        if (id === "ai-branch") await branch(root, state);
        if (id === "ai-plan" || id === "ai-task") {
          if (state === "error") await text(root, "第 2 题缺少配图，请补齐后再导出。").waitFor();
          await collapse(root.getByRole("button"), root.getByRole("list"));
        }
        if (id === "ai-model-selector") await models(page, root, state, theme, width);
      }
      const composer = await inspect("ai-teaching-input", "queue", '[data-slot="composer-input"]');
      await directQueue(composer);
      await load(page, `preview/ai-teaching-input?state=streaming&canvas-theme=${theme}`);
      const conversation = page.locator("[data-teaching-session]");
      const editor = conversation.locator('[data-slot="composer-input"]');
      await editor.fill("举一个生活中的例子");
      await button(conversation, "停止生成").locator("svg.lucide-square").waitFor();
      const arrow = button(conversation, "加入待发");
      await arrow.locator("svg.lucide-arrow-up").waitFor();
      await arrow.click();
      await arrow.waitFor({ state: "hidden" });
      await button(conversation, "其余 1 条待发消息").click();
      await text(conversation, "举一个生活中的例子").waitFor();
      assert.deepEqual(errors, []);
    } finally { await page.close(); }
  });
}

async function collapse(trigger, panel) {
  await trigger.press("Enter");
  await panel.waitFor({ state: "hidden" });
  assert.equal(await trigger.getAttribute("aria-expanded"), "false");
  await trigger.press("Space");
  await panel.waitFor();
  assert.equal(await trigger.getAttribute("aria-expanded"), "true");
}

async function queue(root, state) {
  if (state === "empty") return text(root, "暂无待发消息").waitFor();
  if (state === "unavailable") {
    await text(root, "原范围暂不可用").waitFor();
    assert.equal(await root.getByRole("listitem").getByRole("button").count(), 1);
    await button(root, "撤回待发消息").click();
    return text(root, "暂无待发消息").waitFor();
  }
  const row = name => root.locator(`[data-queue-status="${name}"]`);
  for (const name of ["sending", "locked"]) {
    assert.ok(await button(row(name), "编辑待发消息").isDisabled());
    assert.ok(await button(row(name), "撤回待发消息").isDisabled());
  }
  await collapse(root.getByRole("button", { name: /发送队列/ }), row("queued"));
  await row("paused").waitFor();
  await button(row("queued"), "编辑待发消息").click();
  await root.getByRole("textbox").fill("补充一个反例。");
  await button(root, "保存修改").click();
  await text(root, "补充一个反例。").waitFor();
  const steer = button(root, "立即发送");
  await steer.hover();
  await root.page().locator('[data-slot="tooltip-popup"][data-open]').getByText("立即发送", { exact: true }).waitFor();
  await steer.click();
  assert.equal(await row("queued").count(), 0);
  await button(root, "继续发送").click();
  await row("queued").waitFor();
  await button(row("queued"), "撤回待发消息").click();
  assert.equal(await row("queued").count(), 0);
}

async function questionnaire(root, state) {
  if (state === "multiple") {
    await button(root, "跳过").click();
    await button(root, "取消").click();
    return text(root, "已取消").waitFor();
  }
  if (state === "text") {
    await button(root, "跳过").click();
    await button(root, "确认").click();
    return text(root, "已确认讲评要求").waitFor();
  }
  if (state === "single") {
    assert.ok(await button(root, "确认").isDisabled());
    await root.getByRole("radio").first().click();
    await button(root, "确认").click();
    return text(root, "已确认讲评要求").waitFor();
  }
  const next = button(root, "下一题");
  assert.ok(await next.isDisabled());
  const radio = root.getByRole("radio").first();
  await radio.click();
  await radio.press("ArrowDown");
  assert.ok(await root.getByRole("radio").nth(1).isChecked());
  await root.getByRole("textbox").fill("联系生活");
  assert.equal(await root.getByRole("radio", { checked: true }).count(), 0);
  await next.click();
  await root.getByRole("checkbox").first().press("Space");
  await root.getByRole("checkbox").last().click();
  await button(root, "上一题").click();
  assert.equal(await root.getByRole("textbox").inputValue(), "联系生活");
  await next.click();
  assert.equal(await root.getByRole("checkbox", { checked: true }).count(), 2);
  await next.click();
  await root.getByRole("textbox").fill("十分钟");
  await root.getByRole("textbox").press("Enter");
  await button(root, "确认").click();
  for (const value of ["联系生活", "纸带示意图、课后练习", "十分钟"]) await text(root, value).waitFor();
}

async function artifact(page, root, width) {
  const doc = root.locator('[data-slot="ai-artifact"]');
  if (width === 1440) assert.ok((await doc.boundingBox()).x > (await root.boundingBox()).x);
  await button(root, "保存").click();
  await text(root, "已保存").waitFor();
  const downloaded = page.waitForEvent("download");
  await button(root, "导出").click();
  const download = await downloaded;
  assert.match(await readFile(await download.path(), "utf8"), /纸带验证/);
  // Exercise denied clipboard access without writing to the system clipboard.
  await page.evaluate(() => Object.defineProperty(navigator, "clipboard", { value: undefined }));
  await button(root, "复制").click();
  const field = root.getByRole("textbox", { name: "手动复制正文" });
  await field.waitFor();
  assert.ok(await field.evaluate(el => el.selectionStart === 0 && el.selectionEnd === el.value.length));
  await button(root, "关闭").click();
  await doc.waitFor({ state: "detached" });
  await button(root, "打开讲评稿").click();
  await text(root, "已保存").waitFor();
}

async function branch(root, state) {
  if (state === "single") return assert.equal(await root.getByRole("button").count(), 0);
  await text(root, "2 / 3").waitFor();
  await button(root, "下一版本").press("Enter");
  await text(root, "追问版").waitFor();
  await button(root, "下一版本").click();
  await text(root, "初稿").waitFor();
  await button(root, "上一版本").click();
  await text(root, "3 / 3").waitFor();
}

async function models(page, root, state, theme, width) {
  const inline = root.locator('[data-slot="ai-model-selector"][data-variant="inline"]');
  if (state === "disabled") {
    assert.equal(await inline.locator("button:disabled").count(), 3);
    return assert.equal(await root.locator('[data-variant="compact"] button:disabled').count(), 1);
  }
  for (const [label, option] of [["模型", "课堂讲解"], ["思考", "深入"], ["规则", "严格"]]) {
    const trigger = inline.getByRole("button", { name: new RegExp("^" + label) });
    await trigger.press("Enter");
    const menu = page.getByRole("menu");
    await menu.waitFor();
    assert.equal(await menu.evaluate(node => node.closest("[data-ole-context]").dataset.oleContext), theme);
    const box = await menu.boundingBox();
    assert.ok(box.x >= 0 && box.x + box.width <= width);
    if (label === "模型") {
      assert.ok(await menu.getByRole("menuitemradio", { name: "教研复核" }).isDisabled());
      if (out) await menu.screenshot({ path: join(out, `86-menu-${width}-${theme}.png`), animations: "disabled" });
      await page.keyboard.press("Escape");
      await menu.waitFor({ state: "hidden" });
      assert.ok(await trigger.evaluate(el => el === document.activeElement));
      await trigger.press("Enter");
    }
    await menu.getByRole("menuitemradio", { name: option }).click();
    await menu.waitFor({ state: "hidden" });
    assert.ok((await trigger.innerText()).includes(option));
  }
}

async function directQueue(root) {
  const editor = root.locator('[data-slot="composer-input"]');
  const arrow = button(root, "发送入队");
  const stop = button(root, "停止生成");
  await button(root, "其余 1 条待发消息").click();
  await root.locator('[data-queue-status="locked"]').waitFor();
  await arrow.click();
  await arrow.waitFor({ state: "hidden" });
  assert.equal((await editor.innerText()).trim(), "");
  await stop.waitFor();
  assert.equal(await root.locator('[data-queue-status="queued"]').count(), 1);
  assert.equal(await button(root, "立即发送").count(), 1);
  await editor.fill("继续讲解");
  await arrow.waitFor();
  await editor.press("Enter");
  await arrow.waitFor({ state: "hidden" });
  assert.equal(await root.locator('[data-queue-status="queued"]').count(), 2);
  await editor.fill("保留这一稿");
  await stop.click();
  assert.equal((await editor.innerText()).trim(), "保留这一稿");
  assert.equal(await root.locator('[data-queue-status="queued"]').count(), 2);
}

test("shared ModelSelector in #86 and #1 across widths and themes", async () => {
  for (const width of [1440, 390]) for (const theme of ["light", "dark"]) {
    const page = await browser.newPage({ viewport: { width, height: width === 390 ? 844 : 900 },
      colorScheme: theme, reducedMotion: "reduce" });
    const errors = [];
    page.on("pageerror", error => errors.push(error.message));
    page.setDefaultTimeout(5000);
    try {
      const stage = page.locator("[data-stage-specimen]").first();
      const selector = stage.locator('[data-slot="ai-model-selector"][data-variant="compact"]');
      const trigger = button(selector, "模型与思考");
      const dialog = page.getByRole("dialog", { name: "模型与思考", exact: true });
      const effort = dialog.getByRole("radiogroup", { name: "推理档位", exact: true });
      await load(page, "?view=specimen&group=agent&canvas-theme=" + theme + "#ai-model-selector");
      await trigger.waitFor();
      await page.evaluate(() => document.fonts.ready);
      assert.equal(await selector.getByRole("button").count(), 1);
      assert.ok(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth));
      if (out) await page.screenshot({ path: join(out, `86-both-${width}-${theme}.png`), animations: "disabled" });
      await trigger.press("Enter");
      await dialog.waitFor();
      assert.equal(await dialog.getByRole("radio").count(), 3);
      assert.equal(await dialog.getByText(/规则/).count(), 0);
      assert.equal(await dialog.evaluate(el => el.closest("[data-ole-context]").dataset.oleContext), theme);
      await effort.getByRole("radio", { name: "深度分析" }).click();
      assert.ok((await trigger.textContent()).includes("深度分析"));
      await page.keyboard.press("Escape");
      await dialog.waitFor({ state: "hidden" });
      assert.ok(await trigger.evaluate(el => document.activeElement === el));
      await models(page, stage, "grouped", theme, width);
      await load(page, `preview/ai-model-selector?state=disabled&canvas-theme=${theme}`);
      await trigger.waitFor();
      await models(page, stage, "disabled", theme, width);
      await load(page, `preview/ai-teaching-input?state=draft&canvas-theme=${theme}`);
      const input = stage.locator('[data-slot="composer-input"]');
      await input.fill("保留这份草稿");
      await trigger.press("Enter");
      const group = dialog.getByRole("radiogroup", { name: "模型", exact: true });
      const checked = group.getByRole("radio", { checked: true });
      await checked.waitFor();
      const first = await checked.textContent();
      await checked.press("ArrowDown");
      assert.notEqual(await checked.textContent(), first);
      assert.equal(await dialog.getByText(/规则/).count(), 0);
      const thinking = dialog.getByRole("switch", { name: "深度思考" });
      if (await thinking.isChecked()) await thinking.click();
      assert.equal(await effort.count(), 0);
      await thinking.click();
      await effort.getByRole("radio", { name: "深度", exact: true }).click();
      const a = await dialog.boundingBox(), b = await input.boundingBox();
      assert.ok(a && b && a.x >= 0 && a.x + a.width <= width && (a.y + a.height <= b.y || b.y + b.height <= a.y),
        JSON.stringify({ width, a, b }));
      if (out) await page.screenshot({ path: join(out, `01-compact-${width}-${theme}.png`), animations: "disabled" });
      await page.keyboard.press("Escape");
      await dialog.waitFor({ state: "hidden" });
      assert.ok((await trigger.textContent()).includes("深度"));
      assert.equal(await input.textContent(), "保留这份草稿");
      assert.equal(await selector.count(), 1);
      assert.deepEqual(errors, []);
    } finally { await page.close(); }
  }
});

test("Queue icons, focus and permission states in #80 and #1", async () => {
  for (const width of [1440, 390]) for (const theme of ["light", "dark"]) {
    const page = await browser.newPage({ viewport: { width, height: width === 390 ? 844 : 900 },
      colorScheme: theme, reducedMotion: width === 390 ? "reduce" : "no-preference" });
    const errors = [];
    page.on("pageerror", error => errors.push(error.message));
    page.setDefaultTimeout(5000);
    try {
      const root = page.locator("[data-stage-specimen]").first();
      const indicator = root.locator('[data-queue-indicator="paused"]');
      const tip = page.locator('[data-slot="tooltip-popup"][data-open]:visible');
      for (const [id, state] of [["ai-queue", "mixed"], ["ai-teaching-input", "queue"]]) {
        await load(page, `preview/${id}?state=${state}&canvas-theme=${theme}`);
        await indicator.waitFor();
        await page.evaluate(() => document.fonts.ready);
        const queueRows = root.locator("[data-queue-status]:visible");
        const boxes = await queueRows.evaluateAll(els => els.map(el => ({
          status: el.dataset.queueStatus, height: el.clientHeight, overflow: el.scrollWidth - el.clientWidth,
          iconOnly: [...el.querySelectorAll("button")].every(b => b.querySelector("svg") && b.getAttribute("aria-label") && !b.textContent),
        })));
        assert.equal(boxes.length, id === "ai-queue" ? 4 : 1);
        assert.ok(boxes.every(box => box.iconOnly && box.height === boxes[0].height && box.overflow <= 1), JSON.stringify(boxes));
        assert.ok(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth));
        const description = "已暂停 · 上一轮已停止，请核对内容后继续发送。";
        assert.equal(await indicator.locator(".sr-only").textContent(), description);
        await indicator.hover();
        await tip.waitFor();
        assert.equal(await tip.innerText(), description);
        assert.equal(await tip.evaluate(el => el.closest("[data-ole-context]").dataset.oleContext), theme);
        const file = `${galleryNumbers[id]}-icons-${width}-${theme}.png`;
        if (out) await page.screenshot({ path: join(out, file), animations: "disabled" });
        if (out && width === 1440 && theme === "light" && id === "ai-queue") {
          const box = await root.boundingBox();
          await page.screenshot({ path: join(out, "01-队列图标.png"), animations: "disabled",
            clip: { x: box.x - 128, y: box.y, width: box.width + 256, height: box.height } });
        }
        rows.push({ id, theme, width, boxes, file, sha, version });
        await page.mouse.move(0, 0);
        await tip.waitFor({ state: "hidden" });
        await page.keyboard.press("Tab");
        await indicator.focus();
        await tip.waitFor();
        await page.keyboard.press("Tab");
        const resume = button(root, "继续发送");
        assert.ok(await resume.evaluate(el => document.activeElement === el));
        await tip.getByText("继续发送", { exact: true }).waitFor();
        await page.keyboard.press("Escape");
        await tip.waitFor({ state: "hidden" });
        if (id === "ai-queue") await queue(root, state);
        else await directQueue(root);
      }
      for (const state of ["unavailable", "empty"]) {
        await load(page, `preview/ai-queue?state=${state}&canvas-theme=${theme}`);
        await queue(root, state);
      }
      assert.deepEqual(errors, []);
    } finally { await page.close(); }
  }
});

test("ImagePreview and Questionnaire keep focus, fit and alignment across themes", async () => {
  for (const width of [1440, 390]) for (const theme of ["light", "dark"]) {
    const height = width === 390 ? 844 : 900;
    const page = await browser.newPage({ viewport: { width, height }, reducedMotion: "reduce" });
    page.setDefaultTimeout(5000);
    const errors = [];
    page.on("pageerror", error => errors.push(error.message));
    const capture = async name => {
      if (out) await page.screenshot({ path: join(out, name + "-" + width + "-" + theme + ".png"), animations: "disabled" });
    };
    try {
      await load(page, "preview/image-preview?state=gallery&canvas-theme=" + theme);
      const trigger = page.getByRole("button", { name: /预览光的折射/ }).first();
      await trigger.click();
      const dialog = page.locator("[data-image-preview]");
      const image = dialog.locator("img");
      await image.waitFor();
      await page.evaluate(() => document.fonts.ready);
      await capture("87-image");
      const rect = await image.boundingBox();
      assert.ok(Math.abs(rect.x + rect.width / 2 - width / 2) < 2 && Math.abs(rect.y + rect.height / 2 - height / 2) < 2, JSON.stringify(rect));
      assert.ok(await dialog.evaluate(el => el.contains(document.activeElement) && el.scrollWidth <= el.clientWidth));
      await button(dialog, "下一张").click();
      await text(dialog, "2 / 2").waitFor();
      await page.keyboard.press("ArrowLeft");
      await text(dialog, "1 / 2").waitFor();
      await button(dialog, "原始比例").click();
      await text(dialog, "100%").waitFor();
      await button(dialog, "向右旋转").click();
      assert.match(await image.getAttribute("style"), /rotate\(90deg\)/);
      await button(dialog, "向左旋转").click();
      await button(dialog, "适应窗口").click();
      await image.hover();
      await page.mouse.wheel(0, -120);
      await page.waitForFunction(before => document.querySelector("[data-image-preview] img").getBoundingClientRect().width > before, rect.width);
      await page.mouse.down();
      await page.mouse.move(width / 2 + 50, height / 2 - 70, { steps: 4 });
      await page.mouse.up();
      assert.doesNotMatch(await image.getAttribute("style"), /translate\(0px, 0px\)/);
      await button(dialog, "缩小").click();
      await button(dialog, "放大").click();
      await Promise.all([page.waitForEvent("download"), dialog.locator("a[download]").click()]);
      await page.keyboard.press("Escape");
      await dialog.waitFor({ state: "hidden" });
      await page.waitForFunction(() => document.activeElement?.getAttribute("aria-label")?.startsWith("预览光"));
      await trigger.click();
      await image.waitFor();
      await page.mouse.click(4, 90);
      await dialog.waitFor({ state: "hidden" });
      await load(page, "preview/ai-questionnaire?state=single&canvas-theme=" + theme);
      const root = page.locator('[data-slot="ai-questionnaire"]');
      await root.getByRole("radio").first().click();
      await capture("81-question");
      const left = await button(root, "取消").boundingBox();
      const right = await button(root, "确认").boundingBox();
      const bounds = await root.boundingBox();
      assert.ok(Math.abs(right.x - left.x - left.width - 8) < 1 && Math.abs(right.x + right.width - bounds.x - bounds.width) < 1);
      await button(root, "确认").click();
      await text(page, "已确认讲评要求").waitFor();
      await load(page, "preview/ai-message?state=conversation&canvas-theme=" + theme);
      const details = page.locator('[data-slot="ai-message-metadata"]').filter({ hasText: "tokens" }).first();
      await details.hover();
      await page.locator('[data-slot="tooltip-popup"][data-open]').filter({ hasText: "首响应" }).waitFor();
      await capture("49-footer");
      await load(page, "preview/ai-model-selector?state=disabled&canvas-theme=" + theme);
      const model = button(page, "模型与思考");
      assert.ok(await model.isDisabled());
      const hint = page.getByRole("group", { name: "含附件时暂固定使用标准模式" });
      await hint.focus();
      await page.locator('[data-slot="tooltip-popup"][data-open]').filter({ hasText: "含附件时" }).waitFor();
      await hint.press("Enter");
      assert.equal(await page.getByRole("radiogroup").count(), 0);
      assert.deepEqual(errors, []);
      rows.push({ width, theme, rect, gap: right.x - left.x - left.width, sha, version });
    } catch (error) {
      await capture("failure");
      throw error;
    } finally { await page.close(); }
  }
});

test("ThreadOutline navigates teacher rows without covering content", async () => {
  for (const width of [1440, 390]) for (const theme of ["light", "dark"]) {
    const page = await browser.newPage({ viewport: { width, height: width === 390 ? 844 : 900 }, reducedMotion: "reduce" });
    page.setDefaultTimeout(6000);
    const nav = page.locator('[data-slot="ai-thread-outline"]');
    const capture = async name => out && page.screenshot({ path: join(out, name + "-" + width + "-" + theme + ".png") });
    const open = state => load(page, "preview/ai-thread-outline?state=" + state + "&canvas-theme=" + theme);
    try {
      await open("conversation");
      await page.locator('[data-message-id="ask-2"]').waitFor();
      await page.evaluate(() => document.fonts.ready);
      const ticks = nav.getByRole("button");
      if (width === 390) {
        assert.ok(await nav.isHidden());
        await capture("88-outline");
      } else {
        await ticks.nth(2).hover();
        const popup = page.locator('[data-slot="ai-thread-preview"]').filter({ hasText: "函数表达式" });
        await popup.waitFor();
        await page.waitForTimeout(220);
        const rect = await popup.boundingBox();
        const list = await page.locator('[data-slot="message-scroller-content"]').boundingBox();
        const edge = await nav.evaluate(el => el.parentElement.getBoundingClientRect().left);
        const rail = await nav.boundingBox();
        assert.equal(rail.x - edge, 16);
        assert.ok(rail.x + rail.width <= rect.x && rect.x + rect.width <= list.x, JSON.stringify({ rect, list, rail, edge }));
        await capture("88-outline");
        await ticks.nth(2).focus();
        await page.keyboard.press("ArrowDown");
        assert.ok(await ticks.nth(3).evaluate(el => document.activeElement === el));
        await page.keyboard.press("Enter");
        await page.locator('[data-message-id="ask-3"][data-outline-target]').waitFor();
        await page.waitForFunction(() => document.querySelectorAll('[data-slot="ai-thread-outline"] button')[3]?.getAttribute("aria-current") === "location");
        assert.equal(await ticks.nth(3).getAttribute("aria-current"), "location");
        await ticks.nth(7).click();
        await page.locator('[data-message-id="ask-7"][data-outline-target]').waitFor();
        await page.evaluate(() => new Promise(resolve => requestAnimationFrame(() => requestAnimationFrame(resolve))));
        const remaining = await page.locator('[data-slot="message-scroller-viewport"]').evaluate(el => el.scrollHeight - el.scrollTop - el.clientHeight);
        assert.ok(remaining <= 1, "the penultimate turn must be clamped at the bottom");
        assert.equal(await ticks.nth(7).getAttribute("aria-current"), "location");
        assert.equal(await ticks.nth(8).getAttribute("aria-current"), null);
        const tickWidths = await nav.locator('[data-slot="ai-thread-tick"]').evaluateAll(nodes => nodes.map(node => node.getBoundingClientRect().width));
        assert.equal(tickWidths.length, 9);
        for (const [i, value] of tickWidths.entries()) {
          assert.ok(Math.abs(value - 6 - 22 * Math.exp(-0.5 * ((i - 7) / 2.4) ** 2)) <= 1 / 64);
        }
        const viewport = page.locator('[data-slot="message-scroller-viewport"]');
        for (const key of ["Tab", "Shift", "Escape"]) {
          await viewport.dispatchEvent("keydown", { key });
          await page.evaluate(() => new Promise(resolve => requestAnimationFrame(() => requestAnimationFrame(resolve))));
          assert.equal(await ticks.nth(7).getAttribute("aria-current"), "location", key);
        }
        await capture("88-penultimate");
        await viewport.dispatchEvent("keydown", { key: "PageDown" });
        await page.waitForFunction(() => document.querySelectorAll('[data-slot="ai-thread-outline"] button')[8]?.getAttribute("aria-current") === "location");
        await ticks.nth(7).click();
        assert.equal(await ticks.nth(7).getAttribute("aria-current"), "location");
        await page.locator('[data-slot="message-scroller-viewport"]').evaluate(el => el.dispatchEvent(new WheelEvent("wheel", { deltaY: 10 })));
        await page.waitForFunction(() => document.querySelectorAll('[data-slot="ai-thread-outline"] button')[8]?.getAttribute("aria-current") === "location");
        rows.push({ width, theme, tickWidths, remaining, sha, version });
        await open("restricted");
        await ticks.nth(2).hover();
        assert.equal(await ticks.nth(2).getAttribute("aria-label"), "第 3 轮（内容受限）");
        assert.equal(await page.locator('[data-slot="ai-thread-preview"]').count(), 0);
        assert.ok(!(await page.locator("body").innerText()).includes("把这个过程写成函数表达式"));
        await open("short");
        await page.locator('[data-message-id="ask-1"]').waitFor();
        assert.equal(await nav.count(), 0);
      }
    } catch (error) {
      await capture("88-failure");
      throw error;
    } finally { await page.close(); }
  }
});

test("message bars align to their bubbles", async () => {
  for (const width of [1440, 390]) for (const theme of ["light", "dark"]) {
    const page = await browser.newPage({ viewport: { width, height: width === 390 ? 844 : 900 }, reducedMotion: "reduce" });
    page.setDefaultTimeout(6000);
    const capture = async name => out && page.screenshot({ path: join(out, name + "-" + width + "-" + theme + ".png") });
    try {
      await load(page, "preview/ai-message?state=conversation&canvas-theme=" + theme);
      await page.locator('[aria-label="教师消息"] [data-slot="ai-message-bar"]').waitFor();
      const gaps = await page.locator('[data-slot="ai-message"]').evaluateAll(nodes => nodes.slice(0, 2).map(el => {
        const side = el.dataset.align === "end" ? "right" : "left";
        const box = name => el.querySelector('[data-slot="ai-message-' + name + '"]').getBoundingClientRect();
        return Math.abs(box("body")[side] - box("bar")[side]);
      }));
      assert.equal(gaps.length, 2);
      assert.ok(gaps.every(gap => gap <= 1), JSON.stringify(gaps));
      assert.equal(await page.locator('[data-slot="ai-message-divider"]').count(), 1);
      await capture("49-footer");
      await load(page, "preview/ai-message?state=actions&canvas-theme=" + theme);
      const bar = page.locator('[aria-label="Agent 回复"] [data-slot="ai-message-bar"]');
      const meta = bar.locator('[data-slot="ai-message-metadata"]');
      await meta.filter({ hasText: "12.6k tokens" }).waitFor();
      await page.evaluate(() => document.fonts.ready);
      const metrics = await meta.boundingBox();
      const branch = await bar.locator('[data-slot="ai-branch"]').boundingBox();
      const wrapped = metrics.y >= branch.y + branch.height - 1;
      assert.equal(wrapped, width === 390, JSON.stringify({ metrics, branch, width }));
      assert.ok(metrics.height <= 24 && metrics.x + metrics.width <= width);
      assert.equal(await bar.locator('[data-slot="ai-message-divider"]').count(), wrapped ? 0 : 1);
      await capture("49-versions");
      await button(bar, "上一版本").click();
      assert.equal(await meta.count(), 0);
      assert.equal(await bar.locator('[data-slot="ai-message-divider"]').count(), 0);
      rows.push({ width, theme, gaps, metrics, branch, wrapped, sha, version });
    } catch (error) {
      await capture("49-failure");
      throw error;
    } finally { await page.close(); }
  }
});
