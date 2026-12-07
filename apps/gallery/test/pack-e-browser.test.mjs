import assert from "node:assert/strict";
import { createReadStream, statSync } from "node:fs";
import { createServer } from "node:http";
import { createRequire } from "node:module";
import { dirname, extname, resolve, sep } from "node:path";
import { after, before, test } from "node:test";
import { fileURLToPath } from "node:url";
import { packEComponentExamples, teacherActionExamples } from "../src/gallery-pack-e-catalog.ts";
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
  await shown(heading(page, "OLE Agent 操作样例"));
  for (const name of ["会话与输入", "消息与审批", "题目与工作面"]) {
    assert.equal(await page.getByRole("region", { name, exact: true }).locator("li > a.review-example").count(), 3);
  }
  assert.equal(await page.locator("main a.review-example").count(), 9);
  await at(page, "?view=review&query=教师动作");
  await page.getByRole("searchbox", { name: "查找组件、动作或场景" }).fill("只选一题");
  await page.getByRole("link", { name: "题目引用、逐题选择与全局题篮" }).click();
  await shown(heading(page, "题目引用、逐题选择与全局题篮"));
  for (const [kind, examples] of [["fixture", teacherActionExamples], ["component", packEComponentExamples]]) {
    for (const { id, label } of examples) {
      await at(page, `?${kind}=${id}`);
      await shown(heading(page, label));
      assert.equal(await page.getByRole("main").getAttribute("data-gallery-example"), id);
      await page.getByText("公开 API、来源与相关样例", { exact: true }).click();
      await seen(page, "工作台接线");
    }
  }
}));

test("directory retry, switching, archived read-only and Escape restore focus at 320px", () => scenario("directory", async (page) => {
  await at(page, "?fixture=ai-conversation-directory");
  await choose(page, "目录条件", "首次失败");
  await click(page, "打开会话目录");
  await shown(heading(page, "会话目录加载失败"));
  await click(page, "重试");
  await click(page, "课堂导入");
  await shown(heading(page, "课堂导入"));
  await focussed(page, "打开会话目录");
  await choose(page, "目录条件", "目录可用");
  await click(page, "打开会话目录");
  await page.getByRole("button", { name: "上周课堂记录" }).click();
  await seen(page, "已归档 · 只读");
  await click(page, "打开会话目录");
  await page.keyboard.press("Escape");
  await focussed(page, "打开会话目录");
}, 320));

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

test("clipboard inspection uses the public Input and reports both MIME values", () => scenario("clipboard inspection", async (page) => {
  await at(page, "?fixture=ai-input-recovery");
  const input = page.getByRole("textbox", { name: "剪贴板检查框", exact: true });
  const customType = "application/x-ole-composer-v1";
  const text = "剪贴板测试内容";
  const custom = JSON.stringify({ version: 1, parts: [{ type: "text", text }] });
  assert.equal(await input.getAttribute("data-slot"), "input");
  await input.evaluate((field, { customType, text, custom }) => {
    const clipboardData = new DataTransfer();
    clipboardData.setData("text/plain", text);
    clipboardData.setData(customType, custom);
    field.dispatchEvent(new ClipboardEvent("paste", { bubbles: true, cancelable: true, clipboardData }));
  }, { customType, text, custom });
  const receipt = page.getByLabel("剪贴板粘贴回执");
  await shown(receipt.filter({ hasText: text }));
  const result = JSON.parse(await receipt.innerText());
  assert.deepEqual(result.types, ["text/plain", customType]);
  assert.equal(result.plain, text);
  assert.equal(result.custom, custom);
}, 390));

test("streamed answer recovers a partial fence and hides protected content on revocation", () => scenario("answer", async (page) => {
  await at(page, "?fixture=ai-streamed-answer");
  await click(page, "开始流式回答");
  await click(page, "接收代码围栏");
  const partial = await page.locator("pre").innerText();
  await click(page, "模拟接收失败");
  await shown(page.locator("pre"));
  await hidden(page.getByRole("button", { name: "复制代码" }));
  await click(page, "继续接收");
  await click(page, "接收完成");
  assert.ok((await page.locator("pre").innerText()).startsWith(partial));
  assert.ok(await page.locator(".agent-scroll-stage").evaluate((stage) =>
    [...stage.querySelectorAll("*")].some((element) => /auto|scroll/.test(getComputedStyle(element).overflowY) && element.scrollHeight > element.clientHeight)));
  await click(page, "按需高亮");
  await shown(page.locator(".agent-code-keyword"));
  await click(page, "授予合成导出许可");
  await shown(page.getByRole("button", { name: "复制代码" }));
  await click(page, "撤销读取权限");
  await hidden(page.locator("pre"));
}, 390));

test("external link defaults to cancellation, preserves the draft and invalidates revoked intent", () => scenario("external link", async (page) => {
  await at(page, "?fixture=ai-external-link");
  await page.getByRole("textbox", { name: "对话草稿" }).fill("保留我写的草稿");
  await click(page, "查看站外资料");
  await focussed(page, "取消");
  await page.keyboard.press("Escape");
  await focussed(page, "查看站外资料");
  await click(page, "查看站外资料");
  await click(page, "模拟权限变更");
  await seen(page, "已打开 0 次。已撤销链接权限，待确认动作已经取消。");
  await click(page, "恢复站外链接权限");
  await click(page, "查看站外资料");
  await click(page, "打开链接");
  await seen(page, "已打开 1 次。已将此地址交给 Gallery 的合成打开端口。");
  assert.equal(await page.getByRole("textbox", { name: "对话草稿" }).inputValue(), "保留我写的草稿");
}, 390));

test("tool and approval share receipt, query is read-only, and only transport failure retries", () => scenario("approval", async (page) => {
  await at(page, "?fixture=ai-tool-approval");
  const tool = page.locator('[data-slot="ai-tool"]');
  const confirmation = page.getByRole("region", { name: "批准生成练习草案" });
  assert.equal(await confirmation.getAttribute("data-slot"), "ai-confirmation");
  assert.equal(await tool.getByRole("region", { name: "批准生成练习草案" }).count(), 0);
  assert.notEqual(
    await confirmation.getByRole("button", { name: "批准", exact: true }).evaluate((button) => getComputedStyle(button).backgroundColor),
    await confirmation.getByRole("button", { name: "拒绝", exact: true }).evaluate((button) => getComputedStyle(button).backgroundColor),
  );
  await click(page, "模拟回执丢失");
  await click(page, "批准");
  await shown(tool.getByText("等待查询原回执", { exact: true }));
  assert.equal(await page.locator("[data-decision-count]").getAttribute("data-decision-count"), "1");
  await click(page, "查询原回执");
  await shown(tool.getByText("已批准", { exact: true }));
  await seen(page, "已提交 1 次决定，尝试 1 次。");
  await click(page, "模拟提交失败");
  await click(page, "拒绝");
  await shown(tool.getByText("提交失败，可重试", { exact: true }));
  await seen(page, "已提交 0 次决定，尝试 1 次。");
  await click(page, "重试拒绝");
  await shown(tool.getByText("已拒绝", { exact: true }));
  await seen(page, "已提交 1 次决定，尝试 2 次。");
  await at(page, "?fixture=ai-generation-approval");
  await click(page, "开始生成");
  await click(page, "仅本机停收");
  await click(page, "停止服务端生成");
  await click(page, "暂停观察");
  await click(page, "查看生成进度");
  await seen(page, "服务端已停止 · 已查进度 1 次");
}));

test("attachments retry, keep paper light, play local media and return to the original trigger", () => scenario("attachments", async (page) => {
  await at(page, "?fixture=ai-original-attachment");
  await choose(page, "主题", "Dark");
  await choose(page, "附件读取条件", "附件列表首次失败");
  await shown(heading(page, "原消息附件读取失败"));
  await click(page, "重试");
  await click(page, "课堂练习讲义.pdf");
  await click(page, "下一页");
  await click(page, "放大");
  await seen(page, "第 2 / 2 页 · 125%");
  const paper = page.getByRole("region", { name: "PDF 纸面滚动区域" }).locator('article[data-ole-context="paperForcedLight"]');
  await shown(paper);
  assert.notEqual(await paper.evaluate((element) => getComputedStyle(element).backgroundColor),
    await page.locator(".gallery").evaluate((element) => getComputedStyle(element).backgroundColor));
  await click(page, "回到原消息");
  await focussed(page, "课堂练习讲义.pdf");
  await click(page, "点沿函数图像移动.webm");
  await shown(page.locator("video"));
  await page.locator("video").evaluate((video) => video.play());
  await page.waitForFunction(() => document.querySelector("video").currentTime > 0);
  await click(page, "撤销读取权限");
  await hidden(page.locator("video"));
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

test("paper association retries without saving another version; old fixed order survives V2", () => scenario("paper", async (page) => {
  await at(page, "?fixture=ai-paper-versions");
  await click(page, "模拟关联失败");
  await click(page, "保存为固定版");
  await click(page, "确认保存");
  await click(page, "仅重试 V1 关联");
  await seen(page, "已保存 1 个版本 · 已关联 1 次。V1 已关联原消息，版本保存次数未增加。");
  await click(page, "下移图像上的截距");
  await click(page, "恢复关联端口");
  await click(page, "保存为固定版");
  await click(page, "确认保存");
  await click(page, "课堂练习 · V1");
  await click(page, "1 · 图像上的截距");
  await click(page, "下一题");
  await shown(heading(page, "解释坐标变化"));
  await click(page, "返回固定版");
  await click(page, "返回原消息");
  await focussed(page, "课堂练习 · V1");
}, 390));

test("document work surface starts closed, exercises width hysteresis and returns up the stack", () => scenario("work surface", async (page) => {
  await at(page, "?fixture=ai-document-basket&reviewWidth=1016");
  const surface = page.locator("[data-mode][data-slot='split-review-pane']");
  const mode = (value) => shown(surface.and(page.locator(`[data-mode="${value}"]`)));
  await mode("primary");
  await click(page, "课堂练习 · v1");
  await click(page, "打开引用");
  await mode("split");
  await click(page, "1015 px");
  await mode("secondary");
  await click(page, "1016 px");
  await mode("secondary");
  await click(page, "1064 px");
  await mode("split");
  assert.equal(await page.getByRole("button", { name: "1064 px", exact: true }).getAttribute("aria-pressed"), "true");
  await click(page, "返回消息");
  await mode("primary");
  await focussed(page, "课堂练习 · v1");
  await at(page, "?fixture=ai-work-surface");
  await click(page, "打开工作面");
  await click(page, "查看课堂练习");
  await click(page, "查看练习详情");
  await seen(page, "练习对象与适用范围");
  await click(page, "返回上一层");
  await page.getByRole("textbox", { name: "审阅备注" }).fill("核对后再离开");
  await click(page, "返回上一层");
  await click(page, "继续编辑");
  assert.equal(await page.getByRole("textbox", { name: "审阅备注" }).inputValue(), "核对后再离开");
  await click(page, "返回上一层");
  await page.getByRole("button", { name: "放弃修改", exact: true }).click();
  await seen(page, "本班学情与资源");
}));

test("component comparisons exercise code language and export, citation ports, and inert panes", () => scenario("component variants", async (page) => {
  await at(page, "?component=ai-code-block");
  await shown(page.locator("figcaption").getByText("JavaScript", { exact: true }));
  await click(page, "隐藏语言标签");
  await hidden(page.locator("figcaption"));
  await click(page, "授予导出许可");
  await click(page, "复制代码");
  await seen(page, "已复制示例代码。");
  await hidden(page.locator("figcaption").getByText("JavaScript", { exact: true }));
  await click(page, "显示高亮节点");
  await shown(page.locator(".agent-code-keyword"));
  assert.ok(await page.locator("pre").evaluate((pre) => pre.scrollWidth > pre.clientWidth));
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

test("remaining component controls compare editable, anchored, aligned, disclosure and trust states", () => scenario("component state matrix", async (page) => {
  await at(page, "?component=ai-composer");
  const editor = page.getByRole("textbox", { name: "消息" });
  await choose(page, "Composer 变体", "只读");
  assert.equal(await editor.getAttribute("contenteditable"), "false");
  await choose(page, "Composer 变体", "引用失效");
  await seen(page, "引用不可用");
  await choose(page, "Composer 变体", "可编辑");
  await click(page, "导入长文件示例");
  await click(page, "模拟上传失败");
  await click(page, "重试上传");
  await click(page, "完成上传");
  assert.equal(await page.getByRole("button", { name: "登记资源", exact: true }).isEnabled(), true);
  const composer = page.locator('[data-slot="composer"]');
  await editor.focus();
  await page.keyboard.press("Shift+Tab");
  await page.keyboard.press("Tab");
  assert.equal(await editor.evaluate((element) => element.matches(":focus-visible")), true);
  assert.ok(await composer.evaluate((element) => parseFloat(getComputedStyle(element).outlineWidth) > 0));
  for (const control of await composer.getByRole("button").all()) {
    const { width, height } = await control.boundingBox();
    assert.ok(width >= 24 && height >= 24, "Composer controls meet the minimum hit target");
  }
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
  const messageBody = page.locator('[data-slot="ai-message-body"]');
  assert.deepEqual(await messageBody.evaluate((element) => {
    const { fontSize, lineHeight } = getComputedStyle(element);
    return [fontSize, lineHeight];
  }), ["16px", "28px"]);
  await choose(page, "消息变体", "教师 · 右侧");
  await shown(page.locator('[data-slot="ai-message"][data-align="end"]'));
  await click(page, "练习固定版 · V1");
  await seen(page, "合成端口已打开 练习固定版 · V1。");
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
  await at(page, "?component=ai-state-chip");
  await choose(page, "状态 tone", "error · 读取失败");
  await click(page, "登记状态");
  await seen(page, "已登记所选状态。");
  await click(page, "禁用登记动作");
  assert.equal(await page.getByRole("button", { name: "登记状态", exact: true }).isEnabled(), false);
  await seen(page, "当前版本尚无样例核验记录。");
}, 320));

test("verification badges require separate evidence and follow the selected object version", () => scenario("verification facts", async (page) => {
  await at(page, "?component=ai-state-chip");
  const evidence = page.getByRole("region", { name: "核验依据", exact: true });
  const fact = (name) => evidence.getByRole("listitem").filter({ hasText: name });
  await seen(page, "当前版本尚无样例核验记录。");
  await click(page, "生成合成 AI 建议");
  await shown(fact("AI 建议通过").locator("svg.lucide-sparkles"));
  await hidden(fact("规则校验通过"));
  await hidden(fact("人工已核验"));
  await click(page, "运行样例规则校验");
  await shown(fact("规则校验通过").locator("svg.lucide-shield-check"));
  await shown(fact("规则校验通过").getByText("样例规则仅核对建议分值，8 分在 0–10 分范围内。", { exact: true }));
  await hidden(fact("人工已核验"));
  await click(page, "确认样例人工核验");
  const human = fact("人工已核验");
  await shown(human.locator("svg.lucide-user-check"));
  assert.match(await human.innerText(), /课堂练习 Q-01 · V1 · 示例教师（合成）/);
  const humanTime = await human.locator("time").getAttribute("datetime");
  assert.ok(Number.isFinite(Date.parse(humanTime)));

  await choose(page, "核验对象版本", "V2");
  await seen(page, "当前版本尚无样例核验记录。");
  await click(page, "运行样例规则校验");
  assert.match(await fact("规则校验通过").innerText(), /课堂练习 Q-01 · V2/);
  await hidden(fact("AI 建议通过"));
  await hidden(human);
  await choose(page, "核验对象版本", "V1");
  assert.equal(await human.locator("time").getAttribute("datetime"), humanTime);
}, 320));

test("paper sortable modes keep a visible keyboard-selected mark and render tabular scores", () => scenario("paper sortable controls", async (page) => {
  await at(page, "#paper-sortable");
  const demo = page.locator("#paper-sortable");
  await openPresetControls(demo);
  const action = (name) => demo.getByRole("button", { name, exact: true });
  const list = demo.getByRole("list", { name: "试卷题序" });
  const names = ["网格视图", "只读试卷", "锁定相似证明题"];
  for (const name of names) {
    const toggle = action(name);
    assert.equal(await toggle.getAttribute("data-slot"), "toggle");
    assert.equal(await toggle.getAttribute("aria-pressed"), "false");
    await hidden(toggle.locator("svg.lucide-check"));
    await toggle.press("Space");
    await action("恢复初始题序").focus();
    assert.equal(await toggle.getAttribute("aria-pressed"), "true");
    await shown(toggle.locator("svg.lucide-check"));
  }
  assert.equal(await list.getAttribute("data-layout"), "grid");
  assert.equal(await action("拖动排序：证明三角形相似").isDisabled(), true);
  const scoreStyles = () => list.getByText(/^\d+ 分(?: · 已锁定)?$/).evaluateAll((values) => values.map((value) => getComputedStyle(value).fontVariantNumeric));
  assert.deepEqual(await scoreStyles(), Array(4).fill("tabular-nums"));
  await page.setViewportSize({ width: 1440, height: 900 });
  assert.deepEqual(await scoreStyles(), Array(4).fill("tabular-nums"));
  for (const name of names) {
    const toggle = action(name);
    await toggle.press("Enter");
    assert.equal(await toggle.getAttribute("aria-pressed"), "false");
    await hidden(toggle.locator("svg.lucide-check"));
  }
}, 390));

// The rails clip spare labels. Measure the painted row/column instead of counting DOM nodes.
function paperMarks(rail) {
  return rail.evaluate((element) => {
    const bounds = element.getBoundingClientRect();
    const marks = [];
    for (const mark of element.querySelectorAll("span")) {
      const range = document.createRange();
      range.selectNodeContents(mark);
      const glyph = range.getBoundingClientRect();
      if (!glyph.width || glyph.right <= bounds.left || glyph.left >= bounds.right ||
          glyph.bottom <= bounds.top || glyph.top >= bounds.bottom) continue;
      marks.push({ label: mark.textContent, x: glyph.x - bounds.x, y: glyph.y - bounds.y,
        complete: glyph.left >= bounds.left - 1 && glyph.right <= bounds.right + 1 &&
          glyph.top >= bounds.top - 1 && glyph.bottom <= bounds.bottom + 1 });
    }
    return marks;
  });
}

async function ticksPastLastLabel(page, rail, axis) {
  const box = await rail.boundingBox();
  const clip = axis === "x" ? { x: box.x + 3264, y: box.y + box.height - 5, width: 24, height: 4 }
    : { x: box.x + box.width - 5, y: box.y + 4096, width: 4, height: 24 };
  const image = await page.screenshot({ clip, scale: "css" });
  const [major, majorBlank, minor, minorBlank] = await page.evaluate(async (base64) => {
    const img = new Image();
    img.src = "data:image/png;base64," + base64;
    await img.decode();
    const context = new OffscreenCanvas(img.width, img.height).getContext("2d");
    context.drawImage(img, 0, 0);
    const pixel = (across, along) => {
      const x = img.width > img.height ? along : across;
      const y = img.width > img.height ? across : along;
      return [...context.getImageData(x, y, 1, 1).data].join();
    };
    return [pixel(0, 0), pixel(0, 8), pixel(3, 16), pixel(3, 8)];
  }, image.toString("base64"));
  assert.notEqual(major, majorBlank, "major tick continues beyond the last label");
  assert.notEqual(minor, minorBlank, "minor tick continues beyond the last label");
}

for (const [width, theme] of [[1920, "light"], [390, "dark"]]) {
  test(`paper ruler fits complete coordinates at fixed pitches outside the sheet at ${width}px`, () => scenario("paper ruler", async (page) => {
    await page.emulateMedia({ colorScheme: theme });
    await at(page, "?fixture=focus");
    const sheet = page.locator(".fixture-focus-sheet");
    const paper = sheet.getByRole("article", { name: "原卷 · 数学第 6 题" });
    const frame = sheet.locator(".prism-paper-frame");
    const top = sheet.locator(".prism-paper-top");
    const left = sheet.locator(".prism-paper-left");
    const stage = page.locator('[data-slot="workbench-focus-stage"]');
    const checkStageCenter = async () => {
      const geometry = await stage.evaluate((el) => {
        const stageBox = el.getBoundingClientRect();
        const paperBox = el.querySelector(".prism-paper-frame").getBoundingClientRect();
        return { left: paperBox.left - stageBox.left, right: stageBox.right - paperBox.right };
      });
      assert.ok(Math.abs(geometry.left - geometry.right) <= 1, JSON.stringify(geometry));
    };
    await shown(top);
    await shown(left);
    await checkStageCenter();
    await click(page, "贴边");
    await checkStageCenter();
    await click(page, "标准留白");
    const checkColumns = async () => {
      const columns = await paperMarks(top);
      const room = await top.evaluate((el) => el.clientWidth);
      assert.ok(columns.length > 0 && columns.length <= 21 && columns.every((mark) => mark.complete), JSON.stringify(columns));
      assert.ok(columns.length === 21 || room < (columns.length * 160) + 18, "use available width");
      assert.ok(Math.abs(columns[0].x - 6) <= 1);
      columns.forEach((mark, i) => {
        assert.equal(mark.label, String(i).padStart(2, "0"));
        assert.ok(Math.abs(mark.x - columns[0].x - i * 160) <= 1);
      });
      return columns.length;
    };
    const initialColumns = await checkColumns();
    const resize = async (nextWidth) => {
      await page.setViewportSize({ width: nextWidth, height: 900 });
      await page.evaluate(() => new Promise((done) => requestAnimationFrame(() => requestAnimationFrame(done))));
    };
    if (width === 1920) {
      const shellChrome = width - await top.evaluate((el) => el.clientWidth);
      // The next label starts after a 6px inset and needs another two full digits.
      // Resize the actual Gallery window with its inspector and navigation present.
      for (const next of [8, 20]) {
        await resize(shellChrome + next * 160 + 14);
        assert.equal(await checkColumns(), next);
        await resize(shellChrome + next * 160 + 20);
        assert.equal(await checkColumns(), next + 1);
      }
      await resize(shellChrome + 23 * 160);
      assert.equal(await checkColumns(), 21);
      await ticksPastLastLabel(page, top, "x");
    }
    await resize(width === 390 ? 1920 : 390);
    const resizedColumns = await checkColumns();
    assert.ok(width === 390 ? resizedColumns > initialColumns : resizedColumns < initialColumns);
    await resize(width);
    assert.equal(await checkColumns(), initialColumns);
    const checkLetters = async () => {
      const rows = await paperMarks(left);
      assert.ok(rows.length > 0 && rows.length <= 26 && rows.every((row) => row.complete));
      assert.equal(rows.map((row) => row.label).join(""), "ABCDEFGHIJKLMNOPQRSTUVWXYZ".slice(0, rows.length));
      assert.ok(Math.abs(rows[0].y - 6) <= 1);
      rows.forEach((mark, i) => assert.ok(Math.abs(mark.y - rows[0].y - i * 160) <= 1));
      return rows.length;
    };
    const initial = await checkLetters();
    assert.ok(initial < 26);
    await paper.getByRole("region", { name: "作答记录" }).focus();
    const readout = sheet.getByText("第 6 题 · 作答记录", { exact: true });
    assert.equal(await readout.count(), 1);
    if (width === 390) await shown(readout);

    for (const [size, expected] of [[322, 2], [350, 3]]) {
      await frame.evaluate((el, length) => {
        el.style.inlineSize = el.style.blockSize = length + "px";
      }, size);
      assert.ok(await frame.evaluate((el) => el.clientWidth === el.clientHeight));
      assert.equal(await checkColumns(), expected);
      assert.equal(await checkLetters(), expected);
    }
    await frame.evaluate((el) => { el.style.removeProperty("inline-size"); el.style.removeProperty("block-size"); });
    await paper.evaluate((el) => { el.style.minHeight = "4608px"; });
    assert.equal(await checkLetters(), 26);
    await stage.evaluate((el) => { el.scrollTop = 3900; });
    await ticksPastLastLabel(page, left, "y");
    await stage.evaluate((el) => { el.scrollTop = 0; });
    const classicScrollbar = await page.addStyleTag({ content: '[data-slot="workbench-focus-stage"]::-webkit-scrollbar { width: 16px; }' });
    assert.ok(await stage.evaluate((el) => el.scrollHeight > el.clientHeight));
    assert.equal(await stage.evaluate((el) => el.clientLeft), 16);
    assert.equal(await stage.evaluate((el) => el.offsetWidth - el.clientWidth), 32);
    await checkStageCenter();
    await classicScrollbar.evaluate((el) => el.remove());
    await paper.evaluate((el) => { el.style.minHeight = "1173px"; });
    const shortened = await checkLetters();
    assert.ok(shortened > initial && shortened < 26);
    await paper.evaluate((el) => el.style.removeProperty("min-height"));
    assert.equal(await checkLetters(), initial);
    assert.ok(await stage.evaluate((el) => el.scrollWidth <= el.clientWidth + 1));
    await page.emulateMedia({ forcedColors: "active" });
    const systemColors = await top.evaluate((el) => {
      const style = getComputedStyle(el);
      return { foreground: style.color, background: style.backgroundColor, ticks: style.backgroundImage };
    });
    assert.notEqual(systemColors.foreground, systemColors.background);
    assert.match(systemColors.ticks, /repeating-linear-gradient/);
    await page.emulateMedia({ forcedColors: "none" });

    await at(page, "./#foundations");
    const structural = page.locator("#foundations .prism-paper-frame");
    const columns = structural.locator(".prism-paper-top");
    const rows = structural.locator(".prism-paper-left");
    const structuralGaps = await structural.evaluate((el) => {
      const hostBox = el.parentElement.getBoundingClientRect();
      const paperBox = el.getBoundingClientRect();
      return { left: paperBox.left - hostBox.left, right: hostBox.right - paperBox.right };
    });
    assert.ok(Math.abs(structuralGaps.left - structuralGaps.right) <= 1, JSON.stringify(structuralGaps));
    if (width === 390) {
      await hidden(columns);
      await hidden(rows);
      await shown(structural.getByRole("group", { name: "Canvas ruler readout" }));
    } else {
      assert.deepEqual(await columns.locator("span:visible").allTextContents(), ["Stem", "Rubric"]);
      assert.deepEqual(await rows.locator("span:visible").allTextContents(), ["Q1", "Q2"]);
    }
    await structural.getByRole("button", { name: /Q2 · Rubric/ }).focus();
    assert.equal(await structural.locator('[aria-live="polite"]').textContent(), "Row Q2, Column Rubric");
  }, width));
}
