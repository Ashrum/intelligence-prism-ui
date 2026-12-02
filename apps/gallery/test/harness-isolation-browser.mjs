import assert from "node:assert/strict";
import { createRequire } from "node:module";
import { after, before, test } from "node:test";

const { chromium } = createRequire(import.meta.url)("playwright-core");
const base = new URL(process.env.GALLERY_URL ?? "http://127.0.0.1:5288/");
assert.ok(["127.0.0.1", "localhost", "[::1]"].includes(base.hostname));
let browser;

before(async () => { browser = await chromium.launch({ executablePath: process.env.GALLERY_CHROME_BIN }); });
after(async () => { await browser?.close(); });

const button = (scope, name) => scope.getByRole("button", { name, exact: true });
const stageOf = (scope) => scope.locator('[data-slot="stage"]').first();
const controlsOf = (scope) => scope.locator('[data-slot="sandbox-controls"]').first();
const editorOf = (scope) => stageOf(scope).getByRole("textbox", { name: "消息", exact: true });
const text = (scope, value) => scope.getByText(value, { exact: true });
const contents = (editor) => editor.evaluate((node) => node.textContent.replaceAll("\u200b", "").trim());
const reset = (scope) => button(controlsOf(scope), "重置演示");

async function scenario(t, width = 1440) {
  const context = await browser.newContext({ viewport: { width, height: 900 }, reducedMotion: "reduce" });
  const page = await context.newPage();
  const errors = [];
  page.on("pageerror", (error) => errors.push(error.message));
  page.setDefaultTimeout(7000);
  t.after(async () => {
    await context.close();
    assert.deepEqual(errors, []);
  });
  return page;
}

async function choose(container, document, label, name) {
  await container.getByRole("combobox", { name: label, exact: true }).click();
  await document.getByRole("option", { name, exact: true }).click();
}

async function slots(scope) {
  await stageOf(scope).waitFor();
  await reset(scope).waitFor();
  assert.equal(await stageOf(scope).locator('[data-role="sandbox-control"]').count(), 0);
}

async function focusIs(locator) {
  await locator.and(locator.page().locator(":focus")).waitFor();
}

async function mountEmbeddedPair(page, id) {
  await page.evaluate((src) => {
    const pair = document.createElement("div");
    pair.id = "isolation-test-pair";
    for (const side of ["a", "b"]) {
      const frame = document.createElement("iframe");
      frame.setAttribute("data-isolation-frame", side);
      frame.setAttribute("title", `Isolation test ${side}`);
      frame.style.width = "100%";
      frame.style.height = "840px";
      frame.src = src;
      pair.append(frame);
    }
    document.body.append(pair);
  }, new URL(`/embedded/${id}?theme=light&density=default`, base).href);
  return ["a", "b"].map((side) => page.frameLocator(`[data-isolation-frame="${side}"]`));
}

async function remountFirst(page) {
  await page.locator('[data-isolation-frame="a"]').evaluate((old) => old.replaceWith(old.cloneNode()));
}

test("G3 resetting a late chapter read cancels its timer and leaves a neighboring draft alone", async (t) => {
  const page = await scenario(t);
  await page.addInitScript(() => {
    const schedule = window.setTimeout.bind(window);
    const cancel = window.clearTimeout.bind(window);
    const pending = new Set();
    let applied = 0;
    window.chapterTimerCounts = () => ({ pending: pending.size, applied });
    window.setTimeout = (callback, duration, ...args) => {
      if (duration !== 1200 || typeof callback !== "function") return schedule(callback, duration, ...args);
      const timer = schedule(() => {
        pending.delete(timer);
        applied++;
        callback(...args);
      }, duration);
      pending.add(timer);
      return timer;
    };
    window.clearTimeout = (timer) => { pending.delete(timer); cancel(timer); };
  });
  await page.goto(new URL("/#chapter-tree", base).href);
  const chapter = page.locator("#chapter-tree");
  await slots(chapter);
  const stage = stageOf(chapter);
  const tree = stage.getByRole("tree", { name: "教材章节" });
  const draft = stageOf(page.locator("#inline-submission")).getByRole("textbox", { name: "作业标题" });
  await draft.fill("保留在邻卡的草稿");
  const initial = await tree.innerText();

  for (let run = 0; run < 2; run++) {
    await choose(controlsOf(chapter), page, "章节读取", "延迟返回");
    await tree.getByRole("treeitem", { name: "一次函数", exact: true }).press("ArrowRight");
    assert.deepEqual(await page.evaluate(() => window.chapterTimerCounts()), { pending: 1, applied: 0 });
    await reset(chapter).press("Enter");
    await focusIs(stage);
    assert.deepEqual(await page.evaluate(() => window.chapterTimerCounts()), { pending: 0, applied: 0 });

    await choose(stage, page, "教材单元", "几何单元");
    await tree.getByRole("treeitem", { name: "三角形", exact: true }).press("ArrowRight");
    await tree.getByRole("treeitem", { name: "三边关系", exact: true }).waitFor();
    await page.waitForTimeout(1250);
    assert.equal(await tree.getByRole("treeitem", { name: "认识函数图像", exact: true }).count(), 0);
    assert.deepEqual(await page.evaluate(() => window.chapterTimerCounts()), { pending: 0, applied: 0 });
    assert.equal(await draft.inputValue(), "保留在邻卡的草稿");
    await reset(chapter).press("Enter");
    await focusIs(stage);
    assert.equal(await tree.innerText(), initial);
  }
});

test("G3 teaching drafts and receipts stay in their instance while the independent entry keeps its tab storage", async (t) => {
  const page = await scenario(t);
  const key = "ole-gallery-pack-e-teaching-input-v2";
  const independent = "独立页中的教学草稿";
  await page.goto(new URL("/?fixture=ai-teaching-input", base).href);
  await slots(page);
  await editorOf(page).fill(independent);
  await page.waitForFunction(({ key, independent }) => sessionStorage.getItem(key)?.includes(independent), { key, independent });
  const baseline = await page.evaluate((key) => sessionStorage.getItem(key), key);

  const [a, b] = await mountEmbeddedPair(page, "ai-teaching-input");
  await slots(a);
  await slots(b);
  assert.equal(await contents(editorOf(a)), "");
  assert.equal(await contents(editorOf(b)), "");
  await editorOf(a).fill("嵌入 A 的在途请求");
  await choose(controlsOf(a), a, "提交回执条件", "待回执");
  await button(stageOf(a), "发送").click();
  await text(stageOf(a), "等待原提交的回执。").waitFor();

  await editorOf(b).fill("嵌入 B 的正常回执");
  await button(stageOf(b), "发送").click();
  await text(stageOf(b), "模型请求已接收。").waitFor();
  await button(stageOf(b), "另起话题").click();
  await editorOf(b).fill("嵌入 B 的后续草稿");

  await reset(a).click();
  await stageOf(a).locator(":scope:focus").waitFor();
  assert.equal(await contents(editorOf(a)), "");
  assert.equal(await stageOf(a).getByRole("region", { name: "本地提交与回执" }).count(), 0);
  assert.equal(await contents(editorOf(b)), "嵌入 B 的后续草稿");
  await text(stageOf(b), "模型请求已接收。").waitFor();
  assert.equal(await page.evaluate((key) => sessionStorage.getItem(key), key), baseline);

  await remountFirst(page);
  await slots(a);
  assert.equal(await contents(editorOf(a)), "");
  assert.equal(await contents(editorOf(b)), "嵌入 B 的后续草稿");
  await page.reload();
  await editorOf(page).waitFor();
  assert.equal(await contents(editorOf(page)), independent);
});

async function gradingDraft(scope, score, reason) {
  const stage = stageOf(scope);
  await button(stage, "接管并改判").click();
  await stage.getByLabel("改判得分", { exact: true }).fill(score);
  await stage.getByLabel("改判理由", { exact: true }).fill(reason);
}

test("G3 one grading fixture can reset its history without changing a second draft or standalone history", async (t) => {
  const page = await scenario(t);
  const key = "ole-gallery-grading:answer-01:v1";
  const receipt = (scope) => stageOf(scope).getByRole("group", { name: "人工核验回执" });
  await page.goto(new URL("/preview/grading", base).href);
  await slots(page);
  await gradingDraft(page, "4", "独立页核验依据");
  await button(stageOf(page), "保存改判").click();
  await receipt(page).waitFor();
  const baseline = await page.evaluate((key) => sessionStorage.getItem(key), key);
  assert.match(baseline, /独立页核验依据/);

  const [a, b] = await mountEmbeddedPair(page, "grading");
  await slots(a);
  await slots(b);
  await text(stageOf(a), "当前得分 8 / 10 分。").waitFor();
  await text(stageOf(b), "当前得分 8 / 10 分。").waitFor();
  await gradingDraft(a, "6", "仅嵌入 A 的回执");
  await button(stageOf(a), "保存改判").click();
  await receipt(a).waitFor();
  assert.match(await receipt(a).innerText(), /仅嵌入 A 的回执/);
  await gradingDraft(b, "7", "仅嵌入 B 的未保存草稿");
  assert.equal(await receipt(b).count(), 0);

  await reset(a).press("Enter");
  await text(stageOf(a), "当前得分 8 / 10 分。").waitFor();
  assert.equal(await receipt(a).count(), 0);
  assert.equal(await stageOf(b).getByLabel("改判理由", { exact: true }).inputValue(), "仅嵌入 B 的未保存草稿");
  assert.equal(await page.evaluate((key) => sessionStorage.getItem(key), key), baseline);
  await remountFirst(page);
  await text(stageOf(a), "当前得分 8 / 10 分。").waitFor();
  await page.reload();
  await text(stageOf(page), "当前得分 4 / 10 分。").waitFor();
  assert.match(await receipt(page).innerText(), /独立页核验依据/);
});

test("G4 a lazy Stage removes its drawer and old read on unmount, then reopens with local focus and IDs", async (t) => {
  const page = await scenario(t, 390);
  await page.addInitScript(() => {
    if (top === window) {
      window.directoryReads = { started: 0, returned: 0 };
      return;
    }
    if (!location.pathname.endsWith("/embedded/ai-conversation-directory")) return;
    const schedule = window.setTimeout.bind(window);
    window.setTimeout = (callback, duration, ...args) => {
      if (duration !== 350 || typeof callback !== "function") return schedule(callback, duration, ...args);
      top.directoryReads.started++;
      return schedule(() => { top.directoryReads.returned++; callback(...args); }, 1000);
    };
  });
  await page.goto(new URL("/", base).href);
  const card = page.locator('[data-showcase-id="ai-conversation-directory"]');
  const iframe = '[data-gallery-embedded-stage="ai-conversation-directory"]';
  assert.equal(await page.locator(iframe).count(), 0);
  assert.deepEqual(await page.evaluate(() => window.directoryReads), { started: 0, returned: 0 });
  await button(card, "加载演示").click();
  const frame = page.frameLocator(iframe);
  await slots(frame);
  const trigger = button(stageOf(frame), "打开会话目录");
  await trigger.press("Enter");
  const dialog = frame.getByRole("dialog", { name: "会话目录" });
  assert.equal(await dialog.evaluate((node) => Boolean(node.closest("[data-gallery-portal]"))), true);
  assert.equal(await page.getByRole("dialog", { name: "会话目录" }).count(), 0);
  assert.deepEqual(await page.evaluate(() => window.directoryReads), { started: 1, returned: 0 });

  await button(card, "卸载演示").press("Enter");
  await page.locator(iframe).waitFor({ state: "detached" });
  await page.waitForTimeout(1050);
  assert.deepEqual(await page.evaluate(() => window.directoryReads), { started: 1, returned: 0 });

  await button(card, "加载演示").click();
  await slots(frame);
  await trigger.press("Enter");
  await button(dialog, "课堂导入").waitFor();
  const owner = await dialog.evaluate((node) => {
    const labelledBy = node.getAttribute("aria-labelledby")?.split(/\s+/) ?? [];
    const ids = Array.from(document.querySelectorAll("[id]"), (element) => element.id);
    return {
      unique: ids.length === new Set(ids).size,
      labelledBy: labelledBy.map((id) => document.getElementById(id)?.textContent),
    };
  });
  assert.deepEqual(owner, { unique: true, labelledBy: ["会话目录"] });
  // The frame owns Escape and returns focus to its trigger.
  await button(dialog, "课堂导入").press("Escape");
  await dialog.waitFor({ state: "hidden" });
  await stageOf(frame).getByRole("button", { name: "打开会话目录", exact: true }).locator(":scope:focus").waitFor();
});
