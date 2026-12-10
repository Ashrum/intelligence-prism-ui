import assert from "node:assert/strict";
import { createReadStream, statSync } from "node:fs";
import { createServer } from "node:http";
import { createRequire } from "node:module";
import { dirname, extname, resolve, sep } from "node:path";
import { after, before, test } from "node:test";
import { fileURLToPath } from "node:url";
import { packEComponentExamples, teacherActionExamples } from "../src/gallery-pack-e-catalog.ts";
import { galleryNumbers } from "../src/gallery-numbering.ts";
import { openPresetControls } from "./preset-controls.mjs";

const require = createRequire(import.meta.url);
const { chromium } = require("playwright-core");
const dist = resolve(dirname(fileURLToPath(import.meta.url)), "../dist");
const formats = { ".html": "text/html", ".css": "text/css", ".js": "text/javascript", ".png": "image/png", ".webm": "video/webm", ".txt": "text/plain" };
let url;
let server;
let browser;

before(async () => {
  if (process.env.GALLERY_URL) url = new URL(process.env.GALLERY_URL);
  else {
    server = createServer((request, response) => {
      const path = resolve(dist, `.${new URL(request.url, "http://localhost").pathname}`);
      const file = path === dist ? resolve(dist, "index.html") : path;
      if (!file.startsWith(dist + sep)) return response.writeHead(404).end();
      try {
        const stat = statSync(file);
        if (!stat.isFile()) return response.writeHead(404).end();
        response.writeHead(200, { "Content-Type": formats[extname(file)] ?? "application/octet-stream", "Content-Length": stat.size });
        createReadStream(file).pipe(response);
      } catch { response.writeHead(404).end(); }
    });
    await new Promise((start) => server.listen(0, "127.0.0.1", start));
    url = new URL(`http://127.0.0.1:${server.address().port}/`);
  }
  browser = await chromium.launch({ executablePath: process.env.GALLERY_CHROME_BIN });
});

after(async () => {
  await browser?.close();
  if (server) await new Promise((finish) => server.close(finish));
});

const click = (page, name) => page.getByRole("button", { name, exact: true }).click();
const shown = (locator) => locator.waitFor({ state: "visible" });
const hidden = (locator) => locator.waitFor({ state: "hidden" });
const seen = (page, text) => shown(page.getByText(text, { exact: true }).first());
const heading = (page, name) => page.getByRole("heading", { name, exact: true });
async function choose(page, name, option) {
  await page.getByRole("combobox", { name, exact: true }).click();
  await page.getByRole("option", { name: option, exact: true }).click();
}

async function at(page, query) {
  await page.goto(new URL(query, url).href);
  await shown(page.getByRole("main"));
}

async function focussed(page, button) {
  await page.waitForFunction((name) => document.activeElement?.textContent?.trim() === name, button);
}

async function scenario(name, run, width = 1440) {
  const context = await browser.newContext({ viewport: { width, height: 900 }, permissions: ["clipboard-read", "clipboard-write"] });
  const page = await context.newPage();
  const errors = [];
  page.on("pageerror", ({ message }) => errors.push(message));
  page.setDefaultTimeout(4500);
  try {
    await run(page);
    assert.deepEqual(errors, [], name);
    assert.ok(await page.evaluate(() => document.documentElement.scrollWidth <= window.innerWidth), `horizontal document overflow in ${name}`);
  } finally {
    await context.close();
  }
}

test("search and all action/component deep links render their own operation and provenance", () => scenario("index", async (page) => {
  await at(page, "/components");
  await page.getByRole("link", { name: "Agent 操作样例", exact: true }).click();
  await shown(heading(page, "Agent 操作样例"));
  for (const [name, count] of [["会话与输入", 1], ["题目与工作面", 5]]) {
    assert.equal(await page.getByRole("region", { name, exact: true }).locator("li > a.review-example").count(), count);
  }
  assert.equal(await page.locator("main a.review-example").count(), 6);
  await at(page, "?view=review&query=教师动作");
  await page.getByRole("searchbox", { name: "查找组件、动作或场景" }).fill("只选一题");
  await page.getByRole("link", { name: "题目引用、逐题选择与全局题篮" }).click();
  await shown(heading(page, "题目引用、逐题选择与全局题篮"));
  for (const [kind, examples] of [["fixture", teacherActionExamples], ["component", packEComponentExamples]]) {
    for (const { id, label } of examples.filter(({ id }) => Object.hasOwn(galleryNumbers, id))) {
      await at(page, `?${kind}=${id}`);
      await shown(heading(page, label));
      assert.equal(await page.getByRole("main").getAttribute("data-gallery-example"), id);
      await page.getByText("公开 API、来源与相关样例", { exact: true }).click();
      await seen(page, "工作台接线");
    }
  }
}));

test("teaching input restores long attachments on reload and recovers original registration", () => scenario("teaching input", async (page) => {
  await at(page, "?fixture=ai-teaching-input");
  await click(page, "另起话题");
  await seen(page, "当前消息将发起新话题。");
  await click(page, "导入长文件示例");
  await click(page, "撤销资源权限");
  assert.equal(await page.getByRole("button", { name: "完成上传" }).isEnabled(), false);
  await page.reload();
  await shown(page.getByRole("button", { name: "恢复资源权限" }));
  assert.equal(await page.getByRole("button", { name: "登记资源", exact: true }).isEnabled(), false);
  await click(page, "恢复资源权限");
  await click(page, "完成上传");
  await page.reload();
  await seen(page, "待核对的附件保留在草稿中。");
  assert.equal(await page.getByRole("button", { name: "登记资源", exact: true }).isEnabled(), false);
  await click(page, "重新核对附件");
  await choose(page, "提交回执条件", "附件已绑定，登记失败");
  await click(page, "登记资源");
  await page.reload();
  assert.equal(await page.getByRole("button", { name: "登记资源", exact: true }).isEnabled(), false);
  await click(page, "仅补登记");
  await seen(page, "原附件已绑定，仅补登记完成。");
  await seen(page, "模型请求 0 次 · 资源登记 1 次");
}, 320));

test("teaching clarification restores isolated drafts and resolves receipts against the submitted question revision", () => scenario("clarification scope", async (page) => {
  await at(page, "?fixture=ai-teaching-input");
  const editor = page.getByRole("textbox", { name: "消息", exact: true });
  const original = page.getByRole("button", { name: "继续原问题", exact: true });
  const newTopic = page.getByRole("button", { name: "另起话题", exact: true });
  const context = page.getByRole("region", { name: "本地提交与回执" });
  const request = (target, version) => context.getByRole("listitem").filter({ hasText: `${target} · 单元复习 · 单元复习提纲 · ${version}` });
  const expectDraft = async (value) => assert.equal(await editor.innerText(), value);

  await editor.fill("复习原题的回复");
  await newTopic.press("Space");
  await expectDraft("");
  await editor.fill("另起话题的草稿");
  await choose(page, "会话", "课堂导入");
  await seen(page, "你要继续讨论课堂导入的观察问题吗？");
  assert.equal(await original.getAttribute("aria-pressed"), "true");
  assert.equal(await newTopic.getAttribute("aria-pressed"), "false");
  await expectDraft("");
  await editor.fill("课堂导入的回复");
  await choose(page, "会话", "单元复习");
  await expectDraft("另起话题的草稿");
  await page.reload();
  await seen(page, "当前消息将发起新话题。");
  assert.equal(await newTopic.getAttribute("aria-pressed"), "true");
  await expectDraft("另起话题的草稿");

  await original.click();
  await expectDraft("复习原题的回复");
  await choose(page, "提交回执条件", "待回执");
  await click(page, "发送");
  await newTopic.click();
  await click(page, "发送");
  await editor.fill("在途回执之后的新话题草稿");
  await page.reload();
  await shown(request("回复原问题", "V3").getByText("等待原提交的回执。", { exact: true }));
  await request("另起话题", "V3").getByRole("button", { name: "确认收到回执" }).click();
  await shown(request("另起话题", "V3").getByText("已收到原提交回执。", { exact: true }));
  await shown(request("另起话题", "V3").getByText("提交后的草稿改动已保留。", { exact: true }));
  await expectDraft("在途回执之后的新话题草稿");
  await seen(page, "模型请求 1 次 · 资源登记 0 次");
  await shown(request("回复原问题", "V3").getByText("等待原提交的回执。", { exact: true }));

  await click(page, "模拟更新澄清问题");
  await seen(page, "单元复习提纲 · V4 · 澄清第 2 版");
  assert.equal(await original.getAttribute("aria-pressed"), "true");
  await expectDraft("");
  await editor.fill("新澄清问题的回复");
  await request("回复原问题", "V3").getByRole("button", { name: "核对旧请求" }).click();
  await shown(request("回复原问题", "V3").getByText("原问题已更新，这份旧请求已结束。", { exact: true }));
  await expectDraft("新澄清问题的回复");
  await click(page, "发送");
  await shown(request("回复原问题", "V4").getByText("模型请求已接收。", { exact: true }));
  await seen(page, "原问题已收到回复，可另起话题。");
  await seen(page, "模型请求 2 次 · 资源登记 0 次");
  await choose(page, "会话", "课堂导入");
  await expectDraft("课堂导入的回复");
  await hidden(context);
}, 390));

test("legacy teaching drafts and receipts restore without inventing a clarification target", () => scenario("legacy teaching draft", async (page) => {
  await page.addInitScript(() => {
    const oldDraft = (sessionId, parts = []) => ({ schemaVersion: 1, revision: parts.length, parts, attachments: [],
      address: { scopeKey: "gallery-teaching-input", sessionId, branchId: "main", draftId: `teaching-${sessionId}` } });
    const intro = oldDraft("intro", [{ type: "text", text: "旧版会话草稿" }]);
    sessionStorage.setItem("ole-gallery-pack-e-teaching-input-v1", JSON.stringify({
      session: "intro", drafts: { review: oldDraft("review"), intro }, permission: true, totals: { ai: 0, default: 0 },
      recovery: { intro: { kind: "pending", action: "ai", intent: { parts: intro.parts, attachmentIds: [],
        identity: { address: intro.address, revision: intro.revision, submissionId: "legacy-intent" } } } },
    }));
  });
  await at(page, "?fixture=ai-teaching-input");
  const editor = page.getByRole("textbox", { name: "消息", exact: true });
  await seen(page, "当前消息将回复上面的原问题。");
  assert.equal(await editor.innerText(), "");
  await seen(page, "另起话题中有草稿。");
  await seen(page, "课堂导入 · 旧版提交的回复目标未记录");
  await click(page, "另起话题");
  assert.equal(await editor.innerText(), "旧版会话草稿");
  await click(page, "确认收到回执");
  await seen(page, "已收到原提交回执。");
  assert.equal(await editor.innerText(), "");
  await click(page, "继续原问题");
  await editor.fill("当前澄清的回复");
  assert.equal(await page.getByRole("button", { name: "发送", exact: true }).isEnabled(), true);
}, 390));

test("basket details preserve chosen subset and exact selected scope reaches arrangement", () => scenario("question basket", async (page) => {
  await at(page, "?fixture=ai-question-basket");
  for (const title of ["图像上的截距", "解释坐标变化"]) {
    await click(page, title);
    assert.equal(await page.getByRole("region", { name: "题目详情" }).getByRole("listitem").count(), 4);
    await click(page, "加入题篮");
    await click(page, "返回原消息");
  }
  await click(page, "题篮（2）");
  const statistics = page.getByRole("region", { name: "已选题目统计" });
  const bars = statistics.locator("div[aria-hidden=true] > span");
  assert.deepEqual(await bars.evaluateAll((segments) => segments.map((segment) => segment.style.width)), ["50%", "50%"]);
  assert.deepEqual(await statistics.getByRole("list", { name: "难度图例" }).getByRole("listitem").allTextContents(), ["基础 1 题", "巩固 1 题"]);
  await page.getByRole("checkbox", { name: "选择解释坐标变化" }).click();
  await seen(page, "已选 1 题 / 4 分");
  await page.getByRole("dialog").getByRole("button", { name: "图像上的截距", exact: true }).click();
  await click(page, "返回题篮");
  await focussed(page, "图像上的截距");
  await seen(page, "已选 1/2 题 · 4 分");
  await click(page, "进入编排");
  await seen(page, "已将 图像上的截距 送入初二（2）班的合成编排草稿（4 分）。");
}, 390));

test("the golden question basket completes the teaching loop with exact focus return", () => scenario("golden basket", async (page) => {
  await at(page, "/preview/ai-question-basket?canvas-theme=dark");
  const trigger = page.getByRole("button", { name: /^题篮 \d 题/ });
  const basket = page.getByRole("dialog", { name: "题篮", exact: true });
  const first = page.getByRole("article", { name: "图像上的截距", exact: true });
  const second = page.getByRole("article", { name: "解释坐标变化", exact: true });
  const focused = (locator) => shown(locator.and(page.locator(":focus")));

  await shown(page.locator('[data-stage-canvas="reading"] [data-stage-background="clean"][data-ole-context="dark"]'));
  await click(page, "题篮 0 题 · 0 分");
  await shown(basket.getByText("题篮为空"));
  await click(basket, "返回选题");
  await hidden(basket);
  await focused(trigger);

  const firstAnalysis = first.getByRole("button", { name: "查看解析" });
  await page.keyboard.press("Tab");
  await focused(firstAnalysis);
  assert.deepEqual(await firstAnalysis.evaluate((button) => {
    const css = getComputedStyle(button);
    return [css.outlineStyle, css.outlineWidth];
  }), ["solid", "2px"]);
  await firstAnalysis.press("Enter");
  const analysis = page.getByRole("region", { name: "题目解析" });
  await focused(heading(analysis, "图像上的截距"));
  await shown(heading(analysis, "解析步骤"));
  await shown(analysis.getByText("C · 2", { exact: true }));
  await shown(analysis.getByText("评价图谱中的诊断资产"));
  await click(analysis, "加入题篮");
  await click(analysis, "返回题目列表");
  await focused(firstAnalysis);
  const added = first.getByRole("button", { name: "已加入题篮" });
  assert.equal(await added.getAttribute("aria-disabled"), "true");
  await added.press("Enter");
  await shown(page.getByRole("button", { name: "题篮 1 题 · 4 分" }));
  await click(second, "加入题篮");

  await click(page, "题篮 2 题 · 10 分");
  const selectAll = basket.getByRole("checkbox", { name: "选择全部" });
  const summary = basket.getByRole("region", { name: "已选题目统计" });
  await shown(summary.getByText("已选 2 题 / 10 分"));
  await shown(summary.getByText("基础 1 题"));
  await shown(summary.getByText("巩固 1 题"));
  const bars = summary.locator("div[aria-hidden=true] > span");
  assert.deepEqual(await bars.evaluateAll((segments) => segments.map((segment) => segment.style.width)), ["50%", "50%"]);
  await selectAll.click();
  assert.ok(await basket.getByRole("button", { name: "进入编排草稿" }).isDisabled());
  await basket.getByRole("checkbox", { name: "选择解释坐标变化" }).click();
  assert.equal(await selectAll.getAttribute("aria-checked"), "mixed");
  await shown(summary.getByText("已选 1 题 / 6 分"));
  assert.deepEqual(await bars.evaluateAll((segments) => segments.map((segment) => segment.style.width)), ["0%", "100%"]);

  const item = basket.getByRole("button", { name: "解释坐标变化", exact: true });
  await item.click();
  const child = page.getByRole("dialog", { name: "解释坐标变化" });
  await focused(heading(child, "题目解析"));
  await shown(child.getByText("B · 2", { exact: true }));
  await shown(heading(child, "解析步骤"));
  await shown(child.getByText("斜率变化量误读", { exact: true }));
  await click(child, "返回题篮");
  await focused(item);
  await shown(summary.getByText("已选 1 题 / 6 分"));

  await click(basket, "移出图像上的截距");
  await focused(selectAll);
  await click(basket, "关闭题篮");
  await hidden(basket);
  await focused(trigger);
  await click(first, "加入题篮");
  await click(page, "题篮 2 题 · 10 分");
  await basket.getByRole("checkbox", { name: "选择图像上的截距" }).click();
  await choose(basket, "编排班级", "初二（3）班");
  await click(basket, "进入编排草稿");
  await hidden(basket);
  await focused(trigger);
  await shown(page.getByRole("status").filter({ hasText: "已为初二（3）班生成编排草稿：1 题 · 6 分" }));
}, 390));

test("golden basket presets and the legacy component link keep their entry contracts", () => scenario("basket entries", async (page) => {
  await at(page, "/preview/ai-question-basket?canvas-theme=light&state=added");
  await shown(page.locator('[data-stage-background="clean"][data-ole-context="light"]'));
  await shown(page.getByRole("button", { name: "已加入题篮" }));
  await shown(page.getByRole("button", { name: "题篮 1 题 · 4 分", expanded: false }));
  await at(page, "/preview/ai-question-basket?canvas-theme=light&state=basket-open");
  await shown(page.getByRole("dialog", { name: "题篮", exact: true }).getByText("题篮合计 1 题 · 4 分"));
  await click(page, "移出图像上的截距");
  await shown(page.getByRole("button", { name: "返回选题" }).and(page.locator(":focus")));
  await click(page, "返回选题");
  await shown(page.getByRole("button", { name: "题篮 0 题 · 0 分" }).and(page.locator(":focus")));
  await at(page, "/?view=specimen#ai-question-basket");
  await click(page, "检定面板");
  await page.getByRole("tab", { name: "公开 API 与来源" }).click();
  await shown(page.getByRole("tabpanel").getByText(/import \{ AgentMessage, ConfidenceBadge \} from "@ole\/ui\/ai"/));
  await at(page, "?component=ai-question-basket");
  await shown(page.locator('main[data-gallery-example="ai-question-basket"]'));
  await shown(page.getByRole("button", { name: "模拟第一题题版失效" }));
}, 1440));

test("component comparisons exercise citation ports and inert panes", () => scenario("component variants", async (page) => {
  await at(page, "?component=ai-inline-citation");
  await choose(page, "引用变体", "仅预览");
  await click(page, "课堂练习固定版 · V1");
  await hidden(page.getByRole("button", { name: "打开引用", exact: true }));
  await page.keyboard.press("Escape");
  await focussed(page, "课堂练习固定版 · V1");
  await at(page, "?component=split-review-pane");
  await click(page, "右侧");
  assert.equal(await page.locator('[data-slot="split-review-primary"]').getAttribute("inert"), "");
  await click(page, "主区");
  assert.equal(await page.locator('[data-slot="split-review-secondary"]').getAttribute("inert"), "");
  const openSecondary = page.getByRole("button", { name: "看右侧", exact: true });
  await openSecondary.press("Enter");
  const secondaryHeading = heading(page, "右侧工作面");
  assert.equal(await secondaryHeading.evaluate((el) => document.activeElement === el && el.matches(":focus-visible")), true);
  await page.keyboard.press("Tab");
  await focussed(page, "回对话");
  await page.keyboard.press("Enter");
  await focussed(page, "看右侧");
}, 320));

test("current component controls compare anchored, aligned, disclosure and trust states", () => scenario("component state matrix", async (page) => {
  await at(page, "?component=ai-message-scroller");
  await choose(page, "初始位置", "第 8 条锚点");
  await click(page, "查看当前锚点");
  await shown(page.getByText("首见行 a-8", { exact: false }));
  await click(page, "前插历史");
  await click(page, "替换输入中");
  await click(page, "增长末行");
  await click(page, "查看当前锚点");
  await shown(page.getByText("首见行 a-8", { exact: false }));
  await click(page, "主动回底");
  await click(page, "查看当前锚点");
  await seen(page, "当前跟随最新消息");
  await at(page, "?component=ai-message");
  const messageBody = page.locator('[data-slot="ai-message"][data-align="end"] [data-slot="ai-message-body"]').first();
  assert.deepEqual(await messageBody.evaluate(element => {
    const { fontSize, lineHeight, borderTopWidth } = getComputedStyle(element);
    return [fontSize, lineHeight, borderTopWidth];
  }), ["14px", "22px", "0px"]);
  await click(page, "随堂记录 · v1");
  await shown(page.getByText("八年级（2）班 · 随堂记录", { exact: true }));
  await page.keyboard.press("Escape");
  await at(page, "?component=ai-trace");
  const traceRow = page.locator('[data-slot="ai-trace"]');
  const trace = page.getByRole("button", { name: /^读取习题与教学素材的处理过程/ });
  assert.equal(await traceRow.getByRole("button").count(), 1);
  assert.equal(await traceRow.evaluate((element) => getComputedStyle(element).borderTopWidth), "0px");
  await trace.focus();
  await page.keyboard.press("Enter");
  await seen(page, "已读取两份教学材料，当前保留原件版本。");
  assert.equal(await trace.getAttribute("aria-expanded"), "true");
  assert.equal(await traceRow.locator('[data-slot="collapsible-panel"] > div').evaluate((element) => getComputedStyle(element).borderTopWidth), "1px");
  await choose(page, "过程样式", "卡片");
  assert.equal(await traceRow.evaluate((element) => getComputedStyle(element).borderTopWidth), "1px");
  await choose(page, "过程变体", "宿主控制与多操作");
  await click(page, "宿主展开");
  await click(page, "日志");
  await seen(page, "已查看过程日志。");
  await at(page, "?component=ai-tool");
  const toolRow = page.locator('[data-slot="ai-tool"] [data-slot="ai-trace"]');
  assert.equal(await toolRow.evaluate((element) => getComputedStyle(element).borderTopWidth), "0px");
  await choose(page, "工具样式", "卡片");
  assert.equal(await toolRow.evaluate((element) => getComputedStyle(element).borderTopWidth), "1px");
  await choose(page, "工具状态", "失败");
  await click(page, "重试工具");
  await seen(page, "已完成");
  await at(page, "?component=ai-confirmation");
  await choose(page, "审批回执条件", "无审批权限");
  await seen(page, "无权审批");
  await hidden(page.getByRole("button", { name: "批准", exact: true }));

}, 320));
