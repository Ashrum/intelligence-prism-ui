import assert from "node:assert/strict";
import { openPresetControls } from "./preset-controls.mjs";
import { createRequire } from "node:module";
import { after, before, test } from "node:test";
import { startPrivateAgentFixtures } from "./private-agent-fixtures.mjs";

const { chromium } = createRequire(import.meta.url)("playwright-core");
const base = new URL(process.env.GALLERY_URL ?? "http://127.0.0.1:5288/");
assert.ok(["127.0.0.1", "localhost", "[::1]"].includes(base.hostname));
let browser;

before(async () => { browser = await chromium.launch({ executablePath: process.env.GALLERY_CHROME_BIN }); });
let privateFixtures;
async function privateUrl(scene, embedded = false) {
  privateFixtures ??= startPrivateAgentFixtures();
  return (await privateFixtures).url(scene, embedded);
}
after(async () => {
  await browser?.close();
  if (privateFixtures) await (await privateFixtures).close();
});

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
  await openPresetControls(scope);
  await reset(scope).waitFor();
  assert.equal(await stageOf(scope).locator('[data-role="sandbox-control"]').count(), 0);
}

async function focusIs(locator) {
  await locator.and(locator.page().locator(":focus")).waitFor();
}

async function mountEmbeddedPair(page, id, source = new URL(`/embedded/${id}?theme=light&density=default&gallery-host=flow`, base).href) {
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
  }, source);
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
    await button(tree, "展开一次函数").click();
    await text(stage, "一次函数 · 正在加载").waitFor();
    await page.waitForFunction(() => window.chapterTimerCounts().pending === 1);
    assert.deepEqual(await page.evaluate(() => window.chapterTimerCounts()), { pending: 1, applied: 0 });
    await reset(chapter).press("Enter");
    await focusIs(stage);
    assert.deepEqual(await page.evaluate(() => window.chapterTimerCounts()), { pending: 0, applied: 0 });

    await choose(stage, page, "教材单元", "几何单元");
    await button(tree, "展开三角形").click();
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
  await page.goto(await privateUrl("compat-input"));
  await slots(page);
  await editorOf(page).fill(independent);
  await page.waitForFunction(({ key, independent }) => sessionStorage.getItem(key)?.includes(independent), { key, independent });
  const baseline = await page.evaluate((key) => sessionStorage.getItem(key), key);

  const [a, b] = await mountEmbeddedPair(page, "ai-teaching-input", await privateUrl("compat-input", true));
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
  await stageOf(a).and(a.locator(":focus")).waitFor();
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

async function traceEmbeddedCallback(frame, duration, key) {
  // Keep the request open while Playwright changes focus to the parent card's unload control.
  await frame.locator("body").evaluate((_, { duration, key }) => {
    const reading = top[key];
    const schedule = window.setTimeout.bind(window);
    window.setTimeout = (callback, delay, ...args) => {
      if (delay !== duration || typeof callback !== "function") return schedule(callback, delay, ...args);
      reading.started++;
      return schedule(() => { reading.returned++; callback(...args); }, 1400);
    };
  }, { duration, key });
}

async function observeEmbeddedCallback(page, key) {
  await page.evaluate((key) => { window[key] = { started: 0, returned: 0 }; }, key);
  return () => page.evaluate((key) => ({ started: window[key].started, returned: window[key].returned }), key);
}

test("G4 a lazy Stage removes its drawer and old read on unmount, then reopens with local focus and IDs", async (t) => {
  const page = await scenario(t, 390);
  await page.goto(new URL("/components", base).href);
  const counts = await observeEmbeddedCallback(page, "directoryReads");
  const card = page.locator('[data-showcase-id="ai-conversation-directory"]');
  const iframe = '[data-gallery-embedded-stage="ai-conversation-directory"]';
  assert.equal(await page.locator(iframe).count(), 0);
  assert.deepEqual(await counts(), { started: 0, returned: 0 });
  await button(card, "加载演示").click();
  const frame = page.frameLocator(iframe);
  async function checkEmbeddedPreset() {
    const summary = controlsOf(frame).locator("summary");
    await summary.waitFor();
    assert.equal(await reset(frame).isVisible(), false);
    assert.equal(await frame.getByRole("heading", { level: 1 }).count(), 0);
    await summary.press("Enter");
    await slots(frame);
    await summary.press("Enter");
  }
  await checkEmbeddedPreset();
  await traceEmbeddedCallback(frame, 350, "directoryReads");
  const trigger = button(stageOf(frame), "打开会话目录");
  await trigger.press("Enter");
  const dialog = frame.getByRole("dialog", { name: "会话目录" });
  await dialog.getByRole("heading", { name: "正在加载会话目录", exact: true }).waitFor();
  assert.equal(await dialog.evaluate((node) => Boolean(node.closest("[data-gallery-portal]"))), true);
  assert.equal(await page.getByRole("dialog", { name: "会话目录" }).count(), 0);
  assert.deepEqual(await counts(), { started: 1, returned: 0 });

  await button(card, "卸载演示").press("Enter");
  await page.locator(iframe).waitFor({ state: "detached" });
  await page.waitForTimeout(1450);
  assert.deepEqual(await counts(), { started: 1, returned: 0 });

  await button(card, "加载演示").click();
  await checkEmbeddedPreset();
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
  await trigger.and(frame.locator(":focus")).waitFor();
});

const press = (area, name) => button(area, name).press("Enter");
const resetCases = [
  {
    name: "翻页",
    path: "/preview/pagination",
    expires: 320,
    async start(stage) {
      await press(stage, "下一页");
      await stage.locator('[aria-label="当前页试卷"][aria-busy="true"]').waitFor();
    },
  },
  {
    name: "考试创建",
    path: "/components#exam-stepper",
    anchor: "#exam-stepper",
    expires: 450,
    async start(stage, settings) {
      await stage.getByRole("textbox", { name: "考试名称", exact: true }).fill("待取消的考试");
      await press(stage, "下一步");
      await stage.getByRole("checkbox", { name: "七年级一班", exact: true }).press("Space");
      await press(stage, "下一步");
      await settings.getByRole("checkbox", { name: "模拟首次保存失败", exact: true }).press("Space");
      await press(stage, "创建考试");
      await text(stage, "正在保存考试…").waitFor();
    },
  },
  {
    name: "Agent 响应",
    path: "/preview/agent-loading",
    expires: 1400,
    async start(stage) {
      await press(stage, "运行 Agent 示例");
      await stage.locator('[data-agent-phase="waiting"]').waitFor();
    },
  },
  {
    name: "题序同步",
    path: "/preview/paper-sortable",
    expires: 2000,
    async start(stage, settings) {
      await press(stage, "下移：判断函数图像的对称轴");
      await press(settings, "2 秒后模拟草稿同步");
      assert.equal(await button(settings, "等待同步").isDisabled(), true);
    },
  },
  {
    name: "批量复核",
    path: "/preview/filter-list-bulk",
    expires: 450,
    async start(stage) {
      await stage.getByRole("checkbox", { name: "选择本页作业", exact: true }).press("Space");
      await press(stage, "批量复核");
      await stage.locator("[data-batch-request]").waitFor();
      assert.equal(await button(stage, "批量复核").isDisabled(), true);
    },
  },
  {
    name: "工具审批",
    privateScene: "compat-approval",
    expires: 420,
    async start(stage, settings) {
      await press(settings, "模拟回执丢失");
      await press(stage, "批准");
      await text(stage, "已提交 0 次决定，尝试 1 次。").waitFor();
    },
  },
  {
    name: "附件预览",
    path: "/preview/ai-original-attachment",
    expires: 320,
    async start(stage) {
      await press(stage.getByRole("article", { name: "课前材料" }), "分组观察.txt");
      await stage.getByRole("heading", { name: "正在加载预览", exact: true }).waitFor();
    },
  },
];

function traceMockTimer(duration) {
  const schedule = window.setTimeout.bind(window);
  const cancel = window.clearTimeout.bind(window);
  const pending = new Set();
  let ran = 0;
  window.isolationTimer = () => ({ pending: pending.size, ran });
  window.setTimeout = (callback, delay, ...args) => {
    if (delay !== duration || typeof callback !== "function") return schedule(callback, delay, ...args);
    const timer = schedule(() => {
      pending.delete(timer);
      ran++;
      callback(...args);
    }, delay);
    pending.add(timer);
    return timer;
  };
  window.clearTimeout = (timer) => { pending.delete(timer); cancel(timer); };
}

for (const { name, path, privateScene, anchor, expires, start } of resetCases) {
  test(`G3 ${name}在途重置清理真实样例计时并恢复首轮状态`, async (t) => {
    const page = await scenario(t);
    await page.goto(privateScene ? await privateUrl(privateScene) : new URL(path, base).href);
    const sample = anchor ? page.locator(anchor) : page;
    await slots(sample);
    const stage = stageOf(sample);
    const settings = controlsOf(sample);
    const initial = await stage.innerText();

    const time = new Date("2030-02-01T00:00:00Z");
    await page.clock.install({ time });
    await page.clock.pauseAt(new Date(time.getTime() + 1000));
    await page.evaluate(traceMockTimer, expires);

    for (let run = 0; run < 2; run++) {
      await start(stage, settings);
      assert.deepEqual(await page.evaluate(() => window.isolationTimer()), { pending: 1, ran: 0 });
      await reset(sample).press("Enter");
      await focusIs(stage);
      assert.deepEqual(await page.evaluate(() => window.isolationTimer()), { pending: 0, ran: 0 });
      await page.clock.runFor(expires + 50);
      assert.deepEqual(await page.evaluate(() => window.isolationTimer()), { pending: 0, ran: 0 });
      assert.equal(await stage.innerText(), initial);
      await focusIs(stage);
    }
  });
}

test("G4 saving in a lazy overlay fixture is cancelled with the host and the remount restores both drafts", async (t) => {
  const page = await scenario(t);
  await page.goto(new URL("/#fixture-overlays", base).href);
  const counts = await observeEmbeddedCallback(page, "overlaySaves");
  const card = page.locator('[data-showcase-id="fixture-overlays"]');
  const iframe = '[data-gallery-embedded-stage="fixture-overlays"]';
  const frame = page.frameLocator(iframe);
  await slots(frame);
  await traceEmbeddedCallback(frame, 800, "overlaySaves");
  const stage = stageOf(frame);
  const score = stage.getByRole("textbox", { name: "评分草稿", exact: true });
  const note = stage.getByRole("textbox", { name: "批注草稿", exact: true });
  const dialog = frame.getByRole("alertdialog", { name: "离开编辑？" });
  await score.fill("六分");
  await note.fill("待核对评语");
  await press(stage, "处理批注草稿");
  await press(stage, "离开编辑");
  await press(dialog, "保存后离开");
  await button(dialog, "保存中…").waitFor();
  assert.deepEqual(await counts(), { started: 1, returned: 0 });

  await button(card, "卸载演示").press("Enter");
  await page.locator(iframe).waitFor({ state: "detached" });
  await page.waitForTimeout(1450);
  assert.deepEqual(await counts(), { started: 1, returned: 0 });
  await press(card, "加载演示");
  await slots(frame);
  assert.equal(await score.inputValue(), "");
  assert.equal(await note.inputValue(), "");
  assert.equal(await dialog.count(), 0);
  assert.equal(await text(stage, "已前往 资源入口").count(), 0);
});
