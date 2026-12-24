import assert from "node:assert/strict";
import { mkdir, mkdtemp, rm } from "node:fs/promises";
import { createServer as createHttpServer } from "node:http";
import { createRequire } from "node:module";
import { after, before, test } from "node:test";
import { join } from "node:path";
import { fileURLToPath } from "node:url";
import { createServer } from "vite";
import { closeTeachingSettings, openTeachingSettings, selectTeachingOption } from "../scripts/check-agent-composer-scenario.mjs";

const require = createRequire(import.meta.url);
const { chromium } = require("playwright-core");
const gallery = process.env.GALLERY_URL;
let browser;
let fixtureServer;
let fixtureHttp;
let fixtureBase;
let fixtureCache;

before(async () => {
  const root = fileURLToPath(new URL("../", import.meta.url));
  const dependencies = join(root, "node_modules");
  await mkdir(dependencies, { recursive: true });
  fixtureCache = await mkdtemp(join(dependencies, ".vite-composer-"));
  fixtureServer = await createServer({
    root,
    cacheDir: fixtureCache,
    server: { middlewareMode: true, hmr: false, watch: null },
    resolve: { dedupe: ["react", "react-dom"] },
    optimizeDeps: { noDiscovery: true, include: ["react", "react-dom/client", "@ole/ui", "@ole/ui/ai"] },
  });
  fixtureHttp = createHttpServer(fixtureServer.middlewares);
  await new Promise((resolve, reject) => fixtureHttp.once("error", reject).listen(0, "127.0.0.1", resolve));
  fixtureBase = `http://127.0.0.1:${fixtureHttp.address().port}`;
  browser = await chromium.launch({ executablePath: process.env.GALLERY_CHROME_BIN });
});

after(async () => {
  try {
    await browser?.close();
    await fixtureServer?.close();
    if (fixtureHttp?.listening) await new Promise((resolve) => fixtureHttp.close(resolve));
  } finally {
    if (fixtureCache) await rm(fixtureCache, { recursive: true, force: true });
  }
});

const input = (page) => page.locator('[data-slot="composer-input"]');
const button = (page, name) => page.getByRole("button", { name, exact: true });
const state = (page) => page.locator("output[data-fixture-state]");
const visible = (locator) => locator.waitFor({ state: "visible" });

async function scenario(run, width = 1440, hasTouch = false) {
  const context = await browser.newContext({ viewport: { width, height: 900 }, hasTouch });
  const page = await context.newPage();
  page.setDefaultTimeout(5000);
  const errors = [];
  page.on("pageerror", ({ message }) => errors.push(message));
  try {
    await run(page);
    assert.deepEqual(errors, []);
  } finally {
    await context.close();
  }
}

async function fixture(page, mode) {
  await page.goto(new URL(`/test/fixtures/agent-composer.html?scenario=${mode}`, fixtureBase).href,
    { waitUntil: "domcontentloaded", timeout: 20_000 });
  await visible(input(page));
}

async function teaching(page, mode) {
  const url = new URL("/preview/ai-teaching-input?state=" + mode, gallery);
  if (new URL(page.url()).origin === url.origin) await page.evaluate(() => sessionStorage.clear());
  await page.goto(url.href);
  await visible(input(page));
}

async function teachingSetting(page, name, value) {
  const settings = await openTeachingSettings(page, page);
  await selectTeachingOption(page, page, name, value);
  await closeTeachingSettings(page, settings);
}

async function teachingReceipt(page, action) {
  const settings = await openTeachingSettings(page, page);
  await button(page, action).click();
  await closeTeachingSettings(page, settings);
}

const composerSend = page => page.locator('[data-slot="composer-submit"]');
const preedit = (client, text) => client.send("Input.imeSetComposition", {
  text, selectionStart: text.length, selectionEnd: text.length,
});

test("IME keeps Send enabled across three Chinese candidates and only settled Enter submits", () => scenario(async page => {
  await fixture(page, "ime");
  const client = await page.context().newCDPSession(page);
  const editor = input(page);
  const send = composerSend(page);
  const counts = async () => JSON.parse(await page.locator("[data-ime-counts]").getAttribute("data-ime-counts"));
  await editor.fill("火烧");
  assert.equal(await send.isDisabled(), false);
  // Also catch brief disabled transitions between assertions or a button remount.
  const monitor = await send.evaluateHandle(button => {
    let flips = 0;
    const observer = new MutationObserver(records => { flips += records.length; });
    observer.observe(button, { attributes: true, attributeFilter: ["disabled", "aria-disabled"] });
    return () => {
      observer.disconnect();
      return { flips, connected: button.isConnected };
    };
  });
  let committed = "火烧";
  for (const [phonetic, candidate] of [["yun", "云"], ["wan", "晚"], ["xia", "霞"]]) {
    await preedit(client, phonetic);
    assert.equal(await send.isDisabled(), false);
    assert.equal(await page.locator("[data-ime-text]").getAttribute("data-ime-text"), committed);
    await editor.dispatchEvent("keydown", { key: "Enter", keyCode: 13 });
    await editor.dispatchEvent("keydown", { key: "Enter", isComposing: true });
    assert.equal((await counts()).submits, 0);
    await client.send("Input.insertText", { text: candidate });
    committed += candidate;
    assert.equal(await editor.textContent(), committed);
    assert.equal(await send.isDisabled(), false);
  }
  for (const key of [{ isComposing: true }, { keyCode: 229 }]) {
    await editor.dispatchEvent("keydown", { key: "Enter", ...key });
    assert.equal((await counts()).submits, 0);
  }
  assert.deepEqual(await monitor.evaluate(stop => stop()), { flips: 0, connected: true });
  await monitor.dispose();
  await editor.press("Enter");
  assert.deepEqual(await counts(), { submits: 1, commands: 0, stops: 0 });
}));

test("IME shows provisional input without publishing it, and a click sends the settled value once", () => scenario(async page => {
  await fixture(page, "mentions");
  const client = await page.context().newCDPSession(page);
  const editor = input(page);
  const send = composerSend(page);
  await editor.focus();
  assert.equal(await send.isDisabled(), true);
  await preedit(client, "yun");
  assert.equal(await send.isDisabled(), false);
  assert.equal(await state(page).getAttribute("data-parts"), "[]");
  await preedit(client, "");
  assert.equal(await send.isDisabled(), true);
  await editor.fill("火烧");
  await preedit(client, "云");
  await send.click();
  await visible(page.getByText("交接完成", { exact: true }));
  assert.deepEqual(JSON.parse(await state(page).getAttribute("data-submitted-parts")), [{ type: "text", text: "火烧云" }]);
  assert.equal(await send.isDisabled(), true);
  await button(page, "应用原单回执").click();
  assert.equal(await editor.textContent(), "");
  assert.equal(await state(page).getAttribute("data-parts"), "[]");
  assert.equal(await state(page).getAttribute("data-submissions"), "1");
}));

test("a rejected IME edit does not send the previous controlled revision", () => scenario(async page => {
  await fixture(page, "reject-edit");
  const client = await page.context().newCDPSession(page);
  await input(page).fill("火烧");
  await preedit(client, "云");
  await composerSend(page).click();
  assert.equal(await input(page).textContent(), "火烧");
  assert.equal(await state(page).getAttribute("data-submissions"), "0");
}));

test("text-only IME click never sends a rejected edit and clears only the accepted text", () => scenario(async page => {
  const client = await page.context().newCDPSession(page);
  const editor = input(page);
  const textOnly = button(page, "忽略失败附件，仅发文本");
  for (const mode of ["reject-text-only", "uncontrolled"]) {
    await fixture(page, mode);
    await editor.fill("火烧");
    await preedit(client, "云");
    assert.equal(await textOnly.isDisabled(), false);
    await textOnly.click();
    if (mode === "reject-text-only") {
      assert.equal(await editor.textContent(), "火烧");
      assert.equal(await state(page).getAttribute("data-submissions"), "0");
    } else {
      await visible(page.getByText("交接完成", { exact: true }));
      assert.deepEqual(JSON.parse(await state(page).getAttribute("data-submitted-parts")), [{ type: "text", text: "火烧云" }]);
      assert.equal(await textOnly.isDisabled(), true);
      await button(page, "应用原单回执").click();
      assert.equal(await editor.textContent(), "");
      assert.equal(await state(page).getAttribute("data-submissions"), "1");
    }
    assert.equal(await state(page).getAttribute("data-attachments"), "1");
  }
}));

test("uncontrolled draft survives handoff, unknown receipt and remount; original accepted receipt applies once", () => scenario(async (page) => {
  await fixture(page, "uncontrolled");
  assert.equal(await page.locator("[data-fixture-preset]").getAttribute("data-fixture-preset"), "general");
  const textOnly = button(page, "忽略失败附件，仅发文本");
  const before = await input(page).textContent();
  await textOnly.click();
  await visible(page.getByText("交接完成", { exact: true }));
  assert.equal(await input(page).textContent(), before);
  assert.equal(await textOnly.isDisabled(), true);
  await button(page, "标记未知").click();
  await button(page, "恢复草稿与在途记录").click();
  assert.equal(await input(page).textContent(), before);
  assert.equal(await textOnly.isDisabled(), true);
  await button(page, "应用异单回执").click();
  assert.equal(await input(page).textContent(), before);
  await button(page, "应用原单回执").click();
  assert.equal(await input(page).textContent(), "");
  assert.equal(await state(page).getAttribute("data-revision"), "1");
  assert.equal(await state(page).getAttribute("data-attachments"), "1");
  await button(page, "应用原单回执").click();
  assert.equal(await state(page).getAttribute("data-revision"), "1");
  assert.equal(await state(page).getAttribute("data-submissions"), "1");
  await fixture(page, "uncontrolled");
  await textOnly.click();
  await visible(page.getByText("交接完成", { exact: true }));
  await input(page).fill("更晚写下的内容");
  await button(page, "应用原单回执").click();
  assert.equal(await input(page).textContent(), "更晚写下的内容");
  assert.equal(await state(page).getAttribute("data-revision"), "1");
}));

test("named composers supply their own preset to the host render slot", () => scenario(async (page) => {
  for (const preset of ["teaching", "research", "admin"]) {
    await fixture(page, preset);
    assert.equal(await page.locator("[data-fixture-preset]").getAttribute("data-fixture-preset"), preset);
  }
}));

test("remaining legacy public primitives mount and support their representative interactions", () => scenario(async (page) => {
  await page.goto(new URL("/test/fixtures/agent-composer.html?scenario=legacy-primitives", fixtureBase).href,
    { waitUntil: "domcontentloaded", timeout: 20_000 });
  const autocomplete = page.getByRole("combobox", { name: "Suggested topic" });
  await autocomplete.fill("Geo");
  await visible(page.getByRole("option", { name: "Geometry", exact: true }));
  assert.equal(await page.getByRole("option", { name: "Statistics", exact: true }).count(), 0);
  await autocomplete.press("ArrowDown");
  await autocomplete.press("Enter");
  assert.equal(await autocomplete.inputValue(), "Geometry");
  const table = page.getByRole("table", { name: "Assignment scores" });
  await visible(table.getByRole("columnheader", { name: "Score" }));
  await visible(table.getByRole("cell", { name: "9", exact: true }));
  await visible(page.locator('[data-slot="avatar-fallback"]').getByText("OL", { exact: true }));
  assert.equal(await page.locator("kbd").textContent(), "Esc");
  assert.equal(await page.getByRole("separator").getAttribute("aria-orientation"), "vertical");
  const scroll = page.locator('[aria-label="Assignment result history"] [data-slot="scroll-area-viewport"]');
  await scroll.evaluate((element) => { element.scrollTop = element.scrollHeight; });
  assert.ok(await scroll.evaluate((element) => element.scrollTop > 0));
  await visible(page.getByRole("status", { name: "Loading assignments" }));
  await visible(page.getByText("No assignments", { exact: true }));
  await button(page, "Refresh assignments").click();
  await visible(page.getByText("Assignment found", { exact: true }));
  const sidebar = button(page, "Toggle teacher tools");
  const sidebarState = page.getByLabel("Sidebar state", { exact: true });
  await sidebar.press("Enter");
  assert.equal(await sidebarState.textContent(), "collapsed");
  await sidebar.press("Space");
  assert.equal(await sidebarState.textContent(), "expanded");
}));

test("ScrollArea thumbs are visible at rest and on hover and can be dragged", async () => {
  for (const width of [320, 1440]) await scenario(async (page) => {
    for (const theme of ["light", "dark"]) for (const density of ["default", "compact"]) {
      const context = `${width}px ${theme} ${density}`;
      const url = new URL("/test/fixtures/agent-composer.html", fixtureBase);
      url.search = new URLSearchParams({ scenario: "legacy-primitives", theme, density });
      await page.goto(url.href);
      const area = page.getByLabel("Assignment result history");
      const scrollbar = area.locator('[data-slot="scroll-area-scrollbar"][data-orientation="vertical"]');
      const thumb = scrollbar.locator('[data-slot="scroll-area-thumb"]');
      const viewport = area.locator('[data-slot="scroll-area-viewport"]');
      await area.scrollIntoViewIfNeeded();
      await page.mouse.move(0, 0);
      await visible(thumb);

      for (const hovered of [false, true]) {
        if (hovered) await thumb.hover();
        const state = await thumb.evaluate((element) => {
          const canvas = document.createElement("canvas");
          canvas.width = canvas.height = 1;
          const ctx = canvas.getContext("2d", { willReadFrequently: true });
          const draw = (color) => { ctx.fillStyle = color; ctx.fillRect(0, 0, 1, 1); };
          const luminance = () => {
            const rgb = [...ctx.getImageData(0, 0, 1, 1).data].slice(0, 3).map((channel) => channel / 255);
            const [r, g, b] = rgb.map((value) => value <= 0.04045 ? value / 12.92 : ((value + 0.055) / 1.055) ** 2.4);
            return 0.2126 * r + 0.7152 * g + 0.0722 * b;
          };
          const ancestors = [];
          for (let parent = element.parentElement; parent; parent = parent.parentElement) ancestors.unshift(parent);
          ancestors.forEach((parent) => draw(getComputedStyle(parent).backgroundColor));
          const track = luminance();
          const styles = getComputedStyle(element);
          const opacity = Number(styles.opacity) * Number(getComputedStyle(element.parentElement).opacity);
          ctx.globalAlpha = opacity;
          draw(styles.backgroundColor);
          const thumb = luminance();
          return { ratio: (Math.max(track, thumb) + 0.05) / (Math.min(track, thumb) + 0.05), opacity };
        });
        assert.equal(state.opacity, 1, `${context} ${hovered ? "hover" : "rest"}`);
        assert.ok(state.ratio >= 3, `${context} ${hovered ? "hover" : "rest"} contrast ${state.ratio.toFixed(2)}:1`);
      }

      const { x, y, width: thumbWidth, height } = await thumb.boundingBox();
      const before = await viewport.evaluate((element) => element.scrollTop);
      await page.mouse.move(x + thumbWidth / 2, y + height / 2);
      await page.mouse.down();
      await page.mouse.move(x + thumbWidth / 2, y + height / 2 + 24, { steps: 4 });
      await page.mouse.up();
      assert.ok(await viewport.evaluate((element) => element.scrollTop) > before, `${context} thumb drag`);
    }
  }, width);
});

test("admin guard denies unsafe handoff and Confirmation rechecks current permission, version and snapshot", () => scenario(async (page) => {
  await fixture(page, "admin");
  const submit = button(page, "发送");
  await submit.click();
  await visible(page.getByText("当前权限无法发送此操作", { exact: true }));
  assert.equal(await state(page).getAttribute("data-submissions"), "0");
  await button(page, "授予权限").click();
  await button(page, "移除保护").click();
  await submit.click();
  await visible(page.getByText("无法核验此操作，请检查所选对象", { exact: true }));
  await button(page, "恢复保护").click();
  for (const change of ["撤回权限", "更改对象版本", "改写草稿"]) {
    await submit.click();
    await visible(button(page, "批准"));
    if (change === "改写草稿") await input(page).fill("修改课程安排");
    else await button(page, change).click();
    await button(page, "批准").click();
    await visible(page.getByText("确认未通过", { exact: true }));
    assert.equal(await state(page).getAttribute("data-executions"), "0");
    if (change === "撤回权限") await button(page, "授予权限").click();
  }
  await submit.click();
  await button(page, "批准").click();
  await visible(page.getByText("已执行", { exact: true }));
  assert.equal(await state(page).getAttribute("data-executions"), "1");
  assert.equal(await input(page).textContent(), "");
}));

test("asynchronous mentions discard old results, announce failures and preserve input for retry", () => scenario(async (page) => {
  await fixture(page, "mentions");
  const editor = input(page);
  await editor.fill("@旧");
  await visible(page.getByText("正在搜索引用", { exact: true }));
  await editor.fill("@新");
  await visible(page.getByRole("option", { name: "新资料", exact: true }));
  await page.waitForTimeout(510);
  assert.equal(await page.getByRole("option", { name: "旧资料", exact: true }).count(), 0);
  assert.ok(Number(await state(page).getAttribute("data-aborts")) >= 1);
  await editor.fill("@重试");
  await visible(page.getByText("引用搜索失败", { exact: true }));
  await editor.press("Enter");
  await visible(page.getByRole("option", { name: "重试资料", exact: true }));
  assert.equal(await editor.textContent(), "@重试");
  await editor.press("Enter");
  assert.equal(JSON.parse(await state(page).getAttribute("data-parts"))[0].id, "retry");
}));

test("opt-in Shift selects consecutive mentions at the same caret, then ordinary confirmation closes the list", () => scenario(async (page) => {
  await fixture(page, "mention-sequence");
  const editor = input(page);
  const option = (name) => page.getByRole("option", { name, exact: true });
  const parts = async () => JSON.parse(await state(page).getAttribute("data-parts"));
  const text = (text) => ({ type: "text", text });
  const reference = (id) => ({ type: "reference", id, version: "v1" });
  await editor.fill("请 @资料 稍后复核");
  await editor.evaluate((element) => element.ownerDocument.getSelection().collapse(element.firstChild, 5));
  await visible(option("旧资料"));
  const listId = await editor.getAttribute("aria-controls");

  await editor.press("Shift+Enter");
  await visible(option("新资料"));
  assert.equal(await editor.getAttribute("aria-controls"), listId);
  assert.deepEqual(await parts(), [text("请 "), reference("old"), text(" @资料 稍后复核")]);
  assert.equal(await editor.evaluate((element) => {
    const selection = element.ownerDocument.getSelection();
    return selection.anchorNode.data.slice(0, selection.anchorOffset);
  }), " @资料");

  await option("新资料").click({ modifiers: ["Shift"] });
  await visible(option("重试资料"));
  assert.equal(await editor.getAttribute("aria-controls"), listId);
  assert.deepEqual(await parts(), [text("请 "), reference("old"), text(" "), reference("new"), text(" @资料 稍后复核")]);

  await option("重试资料").click();
  await page.getByRole("listbox", { name: "建议" }).waitFor({ state: "hidden" });
  const confirmed = [text("请 "), reference("old"), text(" "), reference("new"), text(" "), reference("retry"), text(" 稍后复核")];
  assert.deepEqual(await parts(), confirmed);
  await page.keyboard.insertText("一起");
  assert.deepEqual((await parts()).at(-1), text(" 一起稍后复核"));
  await editor.press("Control+z");
  assert.deepEqual(await parts(), confirmed);
  await editor.press("Control+z");
  assert.deepEqual(await parts(), [text("请 "), reference("old"), text(" "), reference("new"), text(" @资料 稍后复核")]);
  assert.equal(await state(page).getAttribute("data-submissions"), "0");

  await editor.fill("请 @资料");
  await visible(option("旧资料"));
  await editor.press("Shift+Enter");
  await visible(option("新资料"));
  await editor.press("Escape");
  await option("新资料").waitFor({ state: "hidden" });
  assert.deepEqual(await parts(), [text("请 "), reference("old"), text(" ")]);

  await editor.fill("请 @资料");
  await visible(option("旧资料"));
  await editor.press("Shift+Enter");
  await visible(option("新资料"));
  await button(page, "发送").click();
  await visible(page.getByText("交接完成", { exact: true }));
  assert.deepEqual(JSON.parse(await state(page).getAttribute("data-submitted-parts")), [
    text("请 "), reference("old"), text(" "),
  ]);

  await fixture(page, "mentions");
  await editor.fill("@新");
  await visible(option("新资料"));
  await editor.press("Shift+Enter");
  await option("新资料").waitFor({ state: "hidden" });
  assert.ok((await parts()).every((part) => part.type === "text"));
}));

for (const [width, height, touch] of [[1440, 920, false], [390, 720, true]]) {
  test(`AgentComposer layout keeps the toggle and scrollbar clear of wrapped text at ${width}px`, (t) => scenario(async (page) => {
    await page.setViewportSize({ width, height });
    await fixture(page, "composer-layout");
    const editor = input(page);
    const expand = button(page, "展开输入区");
    const collapse = button(page, "收起输入区");
    const text = String.raw`核对化学方程式和计算过程LongUnbrokenWord$Fe+CuSO_4\rightarrow FeSO_4+Cu$`.repeat(65);
    await editor.fill("短句");
    assert.equal(await expand.or(collapse).count(), 0);
    const initialWidth = (await editor.boundingBox()).width;
    await editor.fill(text);
    await visible(expand);
    await page.evaluate(() => document.fonts.ready);

    async function measure(control, expanded) {
      await visible(control);
      assert.equal(await control.getAttribute("aria-expanded"), String(expanded));
      assert.equal(await control.getAttribute("aria-controls"), await editor.getAttribute("id"));
      assert.equal(await control.textContent(), "");
      const geometry = await control.evaluate((toggle) => {
        const form = toggle.form;
        const viewport = form.querySelector('[data-slot="composer-scroll-area"] [data-slot="scroll-area-viewport"]');
        const input = viewport.querySelector('[data-slot="composer-input"]');
        const track = form.querySelector('[data-slot="composer-scroll-area"] [data-slot="scroll-area-scrollbar"][data-orientation="vertical"]');
        const v = viewport.getBoundingClientRect();
        const b = toggle.getBoundingClientRect();
        const bar = track.getBoundingClientRect();
        const actions = form.querySelector('[data-slot="composer-actions"]').getBoundingClientRect();
        const range = document.createRange();
        range.selectNodeContents(input);
        const lines = [...range.getClientRects()].filter(r => r.width > 0);
        const right = Math.max(...lines.map(r => r.right));
        return {
          height: v.height, width: input.getBoundingClientRect().width,
          mask: getComputedStyle(viewport).maskImage, gutter: getComputedStyle(viewport).scrollbarGutter,
          button: [b.left - v.left, b.top - v.top, b.width, b.height], inset: v.right - b.right,
          bar: [bar.left - v.left, bar.top - v.top, bar.width, bar.height],
          textToBar: bar.left - right, textToButton: b.left - right, buttonToBar: bar.top - b.bottom,
          actionsGap: actions.top - v.bottom, rowGap: parseFloat(getComputedStyle(form).rowGap),
        };
      });
      t.diagnostic(JSON.stringify(geometry));
      assert.equal(geometry.mask, "none");
      assert.equal(geometry.gutter, "stable");
      assert.equal(geometry.width, initialWidth);
      assert.ok(Math.abs(geometry.height - (expanded ? Math.min(360, height * 0.42) : 140)) < 1);
      assert.ok(geometry.button[1] >= 0 && geometry.button[1] <= 12 && Math.abs(geometry.inset) <= 1);
      assert.ok(geometry.bar[2] > 0 && geometry.bar[3] > 0);
      assert.ok(geometry.textToBar >= 4 && geometry.textToButton >= 4 && geometry.buttonToBar >= 4);
      assert.equal(geometry.actionsGap, geometry.rowGap);
    }

    await measure(expand, false);
    if (touch) await expand.tap();
    else {
      await expand.hover();
      await visible(page.getByRole("tooltip").filter({ hasText: "展开输入区" }));
      await expand.press("Enter");
    }
    await measure(collapse, true);
    assert.equal(await editor.textContent(), text);
    if (touch) await collapse.tap();
    else await collapse.click();
    await measure(expand, false);
    await editor.fill("短句");
    await expand.or(collapse).waitFor({ state: "detached" });
    assert.equal(await editor.textContent(), "短句");
    assert.equal(await state(page).getAttribute("data-submissions"), "0");
  }, width, touch));
}

test("long pure-text paste stays intact through attachment revisions, expand/collapse and submission", () => scenario(async (page) => {
  await fixture(page, "long-paste");
  const editor = input(page);
  await editor.fill("前缀后缀");
  const pasted = "课堂练习用语。".repeat(300);
  await editor.evaluate((element, text) => {
    document.getSelection().setBaseAndExtent(element.firstChild, 2, element.firstChild, 2);
    const clipboardData = new DataTransfer();
    clipboardData.setData("text/plain", text);
    element.dispatchEvent(new ClipboardEvent("paste", { bubbles: true, cancelable: true, clipboardData }));
  }, pasted);
  const expand = page.getByRole("button", { name: /展开粘贴文本/ });
  const collapse = page.getByRole("button", { name: /收起粘贴文本/ });
  await visible(expand);
  const revision = await state(page).getAttribute("data-revision");
  assert.equal(revision, "2");
  const parts = [
    { type: "text", text: "前缀" }, { type: "text", text: pasted }, { type: "text", text: "后缀" },
  ];
  assert.deepEqual(JSON.parse(await state(page).getAttribute("data-parts")), parts);
  await page.locator('input[type="file"]').setInputFiles({
    name: "长稿附页.pdf", mimeType: "application/pdf", buffer: Buffer.from("%PDF-1.4\n"),
  });
  const remove = button(page, "移除 长稿附页.pdf");
  await visible(remove);
  assert.equal(await expand.isVisible(), true);
  assert.equal(await state(page).getAttribute("data-revision"), "3");
  await expand.click();
  assert.equal(await editor.textContent(), `前缀${pasted}后缀`);
  assert.equal(await state(page).getAttribute("data-revision"), "3");
  await remove.click();
  await visible(collapse);
  assert.equal(await state(page).getAttribute("data-revision"), "4");
  assert.equal(await editor.textContent(), `前缀${pasted}后缀`);
  await collapse.click();
  await visible(expand);
  assert.equal(await state(page).getAttribute("data-revision"), "4");
  assert.deepEqual(JSON.parse(await state(page).getAttribute("data-parts")), parts);
  await button(page, "发送").click();
  await visible(page.getByText("交接完成", { exact: true }));
  assert.deepEqual(JSON.parse(await state(page).getAttribute("data-submitted-parts")), parts);
}));

test("detailed suggestion panels search bilingual metadata, accept with Tab and keep drafts on Escape", { skip: !gallery }, () => scenario(async (page) => {
  await teaching(page, "draft");
  const editor = input(page);
  const options = page.getByRole("listbox", { name: "建议" });
  await editor.fill("@slope");
  const overview = options.getByRole("option", { name: "单元复习提纲 · v3", exact: true });
  const worksheet = options.getByRole("option", { name: "课堂练习 · v1", exact: true });
  await visible(overview);
  await visible(page.getByText("引用材料", { exact: true }));
  await visible(page.locator('[data-slot="composer-popup"]').getByText("Tab", { exact: true }));
  await visible(overview.getByText("八年级数学 / 一次函数", { exact: true }));
  await visible(worksheet.getByText("练习单", { exact: true }));
  await editor.press("ArrowDown");
  assert.equal(await worksheet.getAttribute("aria-selected"), "true");
  await editor.press("Tab");
  await options.waitFor({ state: "hidden" });
  assert.match(await editor.textContent(), /课堂练习 · v1/);

  await editor.fill("保留 /plan");
  await visible(options.getByRole("option", { name: "分步计划", exact: true }));
  await visible(page.getByText("快捷命令", { exact: true }));
  await editor.press("Escape");
  await options.waitFor({ state: "hidden" });
  assert.equal(await editor.textContent(), "保留 /plan");
  await editor.fill("/分步");
  const plan = options.getByRole("option", { name: "分步计划", exact: true });
  await visible(plan.getByText("/plan", { exact: true }));
  await visible(plan.getByText("将分步安排写入草稿", { exact: true }));
  await editor.press("Tab");
  const planDraft = await editor.textContent();
  assert.match(planDraft, /可执行的步骤/);
  await editor.fill("");
  await button(page, "命令").click();
  const commandMenu = page.getByRole("menu").filter({ has: page.getByRole("menuitem", { name: "分步计划", exact: true }) });
  await commandMenu.getByRole("menuitem", { name: "分步计划", exact: true }).click();
  await commandMenu.waitFor({ state: "hidden" });
  assert.equal(await editor.textContent(), planDraft);
  const trigger = button(page, "模型与思考");
  const panel = page.getByRole("dialog", { name: "模型与思考", exact: true });
  const model = panel.getByRole("radiogroup", { name: "模型", exact: true });
  const basic = model.getByRole("radio", { name: "基础演示", exact: true });
  const analysis = model.getByRole("radio", { name: "分析演示", exact: true });
  await visible(trigger);
  assert.equal(await page.getByRole("radiogroup", { name: "模型", exact: true }).count(), 0);
  assert.equal(await page.getByRole("switch", { name: "深度思考", exact: true }).count(), 0);
  assert.equal(await page.getByRole("radiogroup", { name: "推理档位", exact: true }).count(), 0);
  await editor.fill("保留的正文 /model");
  await visible(options.getByRole("option", { name: "切换模型", exact: true }));
  await editor.press("Enter");
  await visible(panel);
  await visible(basic.and(page.locator(":focus")));
  assert.ok(await basic.isChecked());
  assert.ok(await panel.getByRole("switch", { name: "深度思考", exact: true }).isChecked());
  assert.equal((await editor.textContent()).trim(), "保留的正文");
  const beforeModelChange = await editor.textContent();
  await basic.press("ArrowDown");
  await visible(analysis.and(page.locator('[aria-checked="true"]:focus')));
  await visible(panel);
  assert.ok(await panel.getByRole("switch", { name: "深度思考", exact: true }).isChecked());
  const effort = panel.getByRole("radiogroup", { name: "推理档位", exact: true });
  const adaptive = effort.getByRole("radio", { name: "自适应", exact: true });
  assert.ok(await adaptive.isChecked());
  const deep = effort.getByRole("radio", { name: "深度", exact: true });
  assert.ok(await deep.isEnabled());
  assert.equal(await page.getByRole("dialog", { name: "推理档位", exact: true }).count(), 0);
  await adaptive.press("ArrowRight");
  const balanced = effort.getByRole("radio", { name: "均衡", exact: true });
  await visible(balanced.and(page.locator('[aria-checked="true"]:focus')));
  await balanced.press("ArrowRight");
  assert.ok(await deep.isChecked());
  assert.equal(await editor.textContent(), beforeModelChange);
  await page.keyboard.press("Escape");
  await panel.waitFor({ state: "hidden" });
  await visible(trigger.and(page.locator(":focus")));
  assert.equal((await trigger.innerText()).replace(/\s+/gu, ""), "分析演示·深度");
  assert.equal(await editor.textContent(), beforeModelChange);
  assert.equal(await page.locator('[data-teaching-conversation] [data-attachment-count]').count(), 0);
}));

test("detailed suggestions fit 320px and accept a touch selection", { skip: !gallery }, () => scenario(async (page) => {
  await teaching(page, "draft");
  const editor = input(page);
  await editor.fill("@日程表");
  const popup = page.locator('[data-slot="composer-popup"]');
  const row = popup.getByRole("option", { name: "周三活动安排 · v2", exact: true });
  await visible(row);
  const rect = await popup.boundingBox();
  assert.ok(rect && rect.x >= 0 && rect.x + rect.width <= 320);
  await row.tap();
  assert.match(await editor.textContent(), /周三活动安排 · v2/);
}, 320, true));

test("streaming queue sends the selected follow-up and recovers a removed draft", { skip: !gallery }, () => scenario(async (page) => {
  await teaching(page, "streaming");
  const editor = input(page);
  const band = page.locator('[data-slot="composer-queue-band"]');
  const followUp = "请补一份学生自评表。";
  const seededFollowUp = "再补一道比较两条直线斜率的离堂题。";
  await visible(band.getByText(seededFollowUp, { exact: true }));
  await editor.fill(followUp);
  await button(page, "加入待发").press("Enter");
  await visible(band.getByText("排队中 (2)", { exact: true }));
  assert.equal(await editor.textContent(), "");
  const remaining = band.getByRole("list", { name: "其余待发消息", exact: true });
  await button(band, "其余 1 条待发消息").press("Enter");
  const nextDraft = "这份下一稿还没有发送。";
  await editor.fill(nextDraft);
  await button(remaining, "立即发送").press("Enter");
  const conversation = page.locator('[data-teaching-conversation]');
  await visible(conversation.getByText(followUp, { exact: true }));
  assert.equal(await conversation.getByText(seededFollowUp, { exact: true }).count(), 0);
  assert.equal(await editor.textContent(), nextDraft);
  await button(band, "删除待发消息").press("Enter");
  await band.waitFor({ state: "hidden" });
  await button(page, "恢复已取消稿").press("Enter");
  assert.equal(await editor.textContent(), seededFollowUp);
  await button(page, "返回下一稿").press("Enter");
  assert.equal(await editor.textContent(), nextDraft);
}));

test("batch retry visits both failed attachments once and leaves the ready one untouched", () => scenario(async page => {
  await fixture(page, "retry-pair");
  await button(page, "重试失败附件").click();
  assert.equal(await state(page).getAttribute("data-revision"), "2");
  assert.equal(await page.getByText("上传中", { exact: true }).count(), 2);
  assert.equal(await page.getByText("已就绪", { exact: true }).count(), 1);
  assert.equal(await button(page, "重试失败附件").count(), 0);
}));

test("controlled teaching demo retries the failed PDF and keeps both ready media; text-only waits for receipt and emits zero attachments", { skip: !gallery }, () => scenario(async (page) => {
  await teaching(page, "attachment-error");
  await button(page, "重试失败附件").click();
  const materials = page.getByRole("list", { name: "待发送附件", exact: true });
  const worksheet = materials.locator('[data-slot="attachment"]').filter({ has: button(page, "移除 课堂练习.pdf") });
  await visible(worksheet.and(page.locator('[data-attachment-status="uploading"]')));
  assert.equal(await materials.locator('[data-attachment-status="ready"]').count(), 2);
  await visible(worksheet.and(page.locator('[data-attachment-status="ready"]')));
  assert.equal(await materials.locator('[data-attachment-status="ready"]').count(), 3);
  await teaching(page, "attachment-error");
  await teachingSetting(page, "回执方式", "手动核对");
  const before = await input(page).textContent();
  await button(page, "忽略失败附件，仅发文本").click();
  await visible(page.getByText("已交接原提交，等待回执", { exact: true }));
  assert.equal(await input(page).textContent(), before);
  assert.equal(await button(page, "忽略失败附件，仅发文本").isDisabled(), true);
  await teachingReceipt(page, "接收原提交回执");
  await visible(page.locator('[data-slot="ai-message"][data-attachment-count="0"]'));
  assert.equal(await input(page).getByText("单元复习提纲 · v3", { exact: true }).last().isVisible(), true);
  assert.equal(await page.locator('[data-slot="attachment"]').count(), 3);
  await teachingReceipt(page, "重投旧回执");
  assert.equal(await page.locator('[data-slot="ai-message"][data-attachment-count="0"]').count(), 1);
}, 390));

for (const width of [320, 390]) {
  test("mixed attachment tiles preserve shape and actions at " + width + "px", { skip: !gallery }, () => scenario(async (page) => {
    await page.addInitScript(() => localStorage.setItem("ole-gallery-theme", "dark"));
    await teaching(page, "attachment-error");
    const list = page.getByRole("list", { name: "待发送附件", exact: true });
    const rows = list.locator('[data-slot="attachment"][data-attachment-appearance="tile"]');
    assert.equal(await rows.count(), 3);
    assert.equal(await rows.and(page.locator('[data-attachment-status="failed"]')).count(), 1);
    const ready = rows.and(page.locator('[data-attachment-status="ready"]'));
    assert.equal(await ready.count(), 2);
    for (const filename of ["高一函数单调性板书.png", "课堂口述点评-01.wav"]) {
      const row = ready.filter({ has: button(page, "移除 " + filename) });
      await row.hover();
      await visible(button(row, "移除 " + filename));
    }
    const shapes = () => rows.evaluateAll(elements => elements.map(element =>
      [element.dataset.attachmentKind, element.offsetWidth, element.offsetHeight]));
    const media = [["image", 56, 56], ["audio", 224, 56]];
    assert.deepEqual(await shapes(), [...media, ["file", 208, 56]]);
    assert.equal(await page.evaluate(() => document.documentElement.scrollWidth), width);

    const exercises = "课堂练习.pdf";
    const rowFor = (name) => rows.filter({ has: button(page, "移除 " + name) });
    const openFailure = async (filename, message) => {
      const row = rowFor(filename);
      await row.hover();
      const extension = row.getByText(".pdf", { exact: true });
      await visible(extension);
      assert.ok(await extension.evaluate((element) => element.clientWidth >= element.scrollWidth && element.clientWidth > 0));
      const trigger = button(row, "查看上传失败详情 " + filename);
      const remove = button(row, "移除 " + filename);
      const geometry = await row.evaluate((element) => {
        const box = element.getBoundingClientRect();
        return [...element.querySelectorAll("button")].every((control) => {
          const hit = control.getBoundingClientRect();
          return hit.width > 0 && hit.left >= box.left - 1 && hit.right <= box.right + 1;
        });
      });
      assert.equal(geometry, true);
      await visible(remove);
      await trigger.click();
      const panel = page.locator('[data-slot="composer-attachment-failure"]')
        .and(page.getByRole("dialog", { name: filename, exact: true }));
      await visible(panel.getByText(message, { exact: true }));
      const bounds = await panel.evaluate(async (popup) => {
        const positioner = popup.closest('[data-slot="popover-positioner"]');
        const viewport = popup.querySelector('[data-slot="popover-viewport"]');
        if (!positioner || !viewport) throw new Error("Missing attachment popover positioning");
        const measure = (element) => {
          const { left, right, top, bottom } = element.getBoundingClientRect();
          return { left, right, top, bottom };
        };
        const deadline = performance.now() + 1_200;
        let previous;
        let stableFrames = 0;
        while (performance.now() < deadline) {
          await new Promise((resolve) => requestAnimationFrame(resolve));
          const snapshot = {
            popup: measure(popup), positioner: measure(positioner),
            clientWidth: viewport.clientWidth, scrollWidth: viewport.scrollWidth,
            pageWidth: document.documentElement.scrollWidth, pageX: scrollX, height: innerHeight,
          };
          const sample = JSON.stringify(snapshot);
          const moving = viewport.hasAttribute("data-transitioning") ||
            positioner.getAnimations({ subtree: true }).some((animation) =>
              (animation.pending || animation.playState === "running") &&
              Number.isFinite(animation.effect?.getComputedTiming().endTime));
          stableFrames = !moving && sample === previous ? stableFrames + 1 : 0;
          if (stableFrames === 2) return snapshot;
          previous = sample;
        }
        throw new Error("Attachment failure popover did not settle: " + previous);
      });
      const geometryMessage = "Attachment failure popover crossed its viewport at " + width + "px: " + JSON.stringify(bounds);
      assert.equal(bounds.pageWidth, width, geometryMessage);
      assert.equal(bounds.pageX, 0, geometryMessage);
      assert.ok(bounds.scrollWidth <= bounds.clientWidth + 1, geometryMessage);
      for (const box of [bounds.popup, bounds.positioner]) {
        assert.ok(box.left >= 11 && box.right <= width - 11 && box.top >= -1 && box.bottom <= bounds.height + 1, geometryMessage);
      }
      return { panel, trigger };
    };

    const first = await openFailure(exercises, "上传超时");
    await page.keyboard.press("Escape");
    await first.panel.waitFor({ state: "hidden" });
    await visible(first.trigger.and(page.locator(":focus")));
    const retry = await openFailure(exercises, "上传超时");
    await button(retry.panel, "重试 " + exercises).click();
    await visible(rowFor(exercises).and(page.locator('[data-attachment-status="uploading"]')));
    await visible(rowFor(exercises).and(page.locator('[data-attachment-status="ready"]')));
    assert.deepEqual(await shapes(), [...media, ["file", 176, 80]]);

    // The mixed preset now has one failed PDF alongside a ready image and audio.
    await teaching(page, "attachment-error");
    const replacement = await openFailure(exercises, "上传超时");
    const [chooser] = await Promise.all([
      page.waitForEvent("filechooser"),
      button(replacement.panel, "替换 " + exercises).click(),
    ]);
    await chooser.setFiles({ name: "M5 替换版参考答案.pdf", mimeType: "application/pdf", buffer: Buffer.from("%PDF-1.4\n") });
    await visible(rowFor("M5 替换版参考答案.pdf").and(page.locator('[data-attachment-status="ready"]')));
    assert.equal(await rows.count(), 3);
    await rowFor("M5 替换版参考答案.pdf").hover();
    await button(list, "移除 M5 替换版参考答案.pdf").click();
    await rowFor("M5 替换版参考答案.pdf").waitFor({ state: "hidden" });
    assert.equal(await rows.count(), 2);
  }, width));
}

test("public Composer preserves the submission button while a stop receipt is pending", () => scenario(async (page) => {
  await fixture(page, "primary-action");
  const primary = page.locator('[data-slot="composer-submit"]');
  const send = primary.and(button(page, "发送"));
  const stop = primary.and(button(page, "停止生成"));
  const fixtureState = page.locator("[data-primary-handoff]");
  const original = await primary.elementHandle();
  try {
    await send.click();
    await visible(stop);
    assert.equal(await primary.evaluate((node, originalButton) => node === originalButton, original), true);
    await input(page).fill("保留公开组件中的下一稿。");
    await visible(button(page, "加入待发").and(page.locator('[data-slot="composer-queue"]')));
    await stop.click();
    assert.ok(await stop.isDisabled(), "A public stop action must stay disabled until receipt");
    await stop.evaluate((node) => node.click());
    assert.equal(await fixtureState.getAttribute("data-primary-sends"), "1");
    assert.equal(await fixtureState.getAttribute("data-primary-stops"), "1");
    await button(page, "应用停止回执").click();
    await visible(send);
    assert.equal(await primary.evaluate((node, originalButton) => node === originalButton, original), true);
    assert.equal(await input(page).textContent(), "保留公开组件中的下一稿。");
  } finally {
    await original?.dispose();
  }
}));

test("same-page scene switching preserves editor and selection; composition cannot submit, select commands or stop a stream", { skip: !gallery }, () => scenario(async (page) => {
  await teaching(page, "streaming");
  const editor = input(page);
  await editor.fill("给下节课准备一道题");
  const before = await editor.evaluateHandle((element) => element);
  const settings = await openTeachingSettings(page, page);
  assert.equal((await page.getByRole("combobox", { name: "Agent 场景", exact: true }).innerText()).trim(), "通用对话");
  await closeTeachingSettings(page, settings);
  await editor.focus();
  await editor.evaluate((element) => document.getSelection().setBaseAndExtent(element.firstChild, 1, element.firstChild, 4));
  for (const scene of ["教学备课", "教研分析", "教务管理", "通用对话"]) {
    await teachingSetting(page, "Agent 场景", scene);
    // Enter the editor from its preceding queue action; toolbar length varies by scene.
    await button(page, "删除待发消息").focus();
    await page.keyboard.press("Tab");
    assert.equal(await before.evaluate((element) => {
      const selection = document.getSelection();
      return element === document.activeElement && element.contains(selection.anchorNode) &&
        selection.anchorOffset === 1 && selection.focusOffset === 4;
    }), true, scene + " did not restore the same editor and selection through Tab");
  }
  await teachingReceipt(page, "重投旧回执");
  assert.equal(await editor.textContent(), "给下节课准备一道题");
  await editor.dispatchEvent("compositionstart", { data: "讲" });
  await editor.dispatchEvent("keydown", { key: "Escape", isComposing: true });
  await visible(button(page, "停止生成"));
  await editor.dispatchEvent("compositionend", { data: "讲" });
  await button(page, "停止生成").click();
  await visible(page.getByText("收到停止回执", { exact: true }));
  await button(page, "编辑原消息").click();
  assert.notEqual(await editor.textContent(), "给下节课准备一道题");
  await button(page, "返回下一稿").click();
  assert.equal(await editor.textContent(), "给下节课准备一道题");
  await teachingSetting(page, "Agent 场景", "教学备课");
  await editor.fill("/讲");
  await visible(page.getByRole("option", { name: "讲解步骤", exact: true }));
  await editor.dispatchEvent("compositionstart", { data: "讲" });
  await editor.dispatchEvent("keydown", { key: "Enter", isComposing: true });
  await editor.dispatchEvent("compositionend", { data: "讲" });
  assert.equal(await editor.textContent(), "/讲");
  assert.equal(await page.getByText("已交接原提交，等待回执", { exact: true }).count(), 0);
  await teaching(page, "draft");
  await teachingSetting(page, "回执方式", "手动核对");
  await teachingSetting(page, "发送快捷键", "⌘/Ctrl + Enter");
  await input(page).fill("测试送出键");
  await input(page).press("Enter");
  assert.equal(await page.getByText("已交接原提交，等待回执", { exact: true }).count(), 0);
  await input(page).press("ControlOrMeta+Enter");
  await visible(page.getByText("已交接原提交，等待回执", { exact: true }));
  await openTeachingSettings(page, page);
  assert.equal(await button(page, "接收原提交回执").count(), 1);
}));
