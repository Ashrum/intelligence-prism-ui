import assert from "node:assert/strict";
import { execFileSync } from "node:child_process";
import { mkdirSync, readFileSync, writeFileSync } from "node:fs";
import { createRequire } from "node:module";
import { join } from "node:path";
import { after, before, test } from "node:test";
import { fileURLToPath } from "node:url";
import { openPresetControls } from "./preset-controls.mjs";
import { closeTeachingSettings, openTeachingSettings, selectTeachingOption } from "../scripts/check-agent-composer-scenario.mjs";
import { retiredAgentAliases } from "../src/gallery-retired-routes.ts";

const { chromium } = createRequire(import.meta.url)("playwright-core");
const root = fileURLToPath(new URL("../../../", import.meta.url));
const revision = process.env.GALLERY_EXPECTED_COMMIT ?? execFileSync("git", ["rev-parse", "HEAD"], { cwd: root, encoding: "utf8" }).trim();
assert.match(revision, /^[0-9a-f]{40}$/);
const lock = JSON.parse(readFileSync(join(root, "docs/legacy-anchors.lock.json")));
const base = new URL(process.env.GALLERY_URL ?? "http://127.0.0.1:5288/");
assert.ok(["127.0.0.1", "localhost", "[::1]"].includes(base.hostname));
const evidence = process.env.GALLERY_EVIDENCE_DIR;
let browser;
before(async () => { browser = await chromium.launch({ executablePath: process.env.GALLERY_CHROME_BIN }); });
after(async () => { await browser?.close(); });

function record(filename, data) {
  if (!evidence) return;
  mkdirSync(evidence, { recursive: true });
  writeFileSync(join(evidence, filename), JSON.stringify(data, null, 2) + "\n");
}

const role = (within, type, name) => within.getByRole(type, { name, exact: typeof name === "string" });
const button = (area, name) => role(area, "button", name);
const normalizeHeading = (text) => text.normalize("NFKC").replace(/\s+/gu, " ").trim();
const seeText = (text) => (page) => page.getByText(text, { exact: typeof text === "string" }).first().waitFor();
const seeRole = (type, name) => (page) => role(page, type, name).first().waitFor();
const seeSelector = (selector) => (page) => page.locator(selector).first().waitFor();
const click = (type, name, verify) => async (page, area) => {
  await role(area, type, name).first().click();
  await verify(page, area);
};
const pressButton = (name, verify) => click("button", name, verify);
const enterText = (locator, value) => async (_page, area) => {
  const field = locator(area);
  await field.fill(value);
  assert.equal(await field.evaluate((el) => el.isContentEditable ? el.textContent : el.value), value);
};
const toggleAttribute = (type, name, attr) => async (_page, area) => {
  const control = role(area, type, name).first();
  const before = await control.getAttribute(attr);
  await control.click();
  assert.ok(["true", "false"].includes(before));
  await control.and(area.locator("[" + attr + '="' + (before === "true" ? "false" : "true") + '"]')).waitFor();
};
const receivePaper = pressButton("坐标图像.png", async (page) => {
  const img = page.getByAltText("坐标平面上的上升直线经过 A、B、C 三点");
  await img.waitFor();
  assert.ok(await img.evaluate(async (el) => { await el.decode(); return el.naturalWidth > 0; }));
});
const openSurface = pressButton("打开工作面", seeRole("button", "返回消息"));
const retryList = pressButton("重试", seeText("Requested the assignment list again."));
const bStageSources = {
  "status-labels": "apps/gallery/src/badge-specimen.tsx",
  breadcrumbs: "apps/gallery/src/breadcrumb-specimen.tsx",
  "searchable-picker": "apps/gallery/src/combobox-specimen.tsx",
  "ai-teaching-input": "apps/gallery/src/b-stage-teaching.tsx",
  "ai-confirmation": "apps/gallery/src/agent-confirmation-specimen.tsx",
  "date-picker": "apps/gallery/src/b-stage-date.tsx",
  "exam-stepper": "apps/gallery/src/b-stage-exam.tsx",
};
const bStageArea = (page, id) => page.locator(`[data-stage-id="${id}"]`);
const bStageActions = {
  "status-labels": async (page, area) => {
    await area.getByText("12 份待复核", { exact: true }).waitFor();
    const toolbar = role(page, "group", "场景预设");
    await toolbar.locator('[data-preset="evidence"]').click();
    await area.getByText("人工已核验", { exact: true }).waitFor();
    await toolbar.locator('[data-preset="issues"]').click();
    await area.getByText("阻断错误", { exact: true }).waitFor();
  },
  breadcrumbs: click("link", "试卷库", async (page, area) => {
    await page.waitForURL((url) => url.searchParams.get("breadcrumb-resource") === "papers");
    await role(area, "heading", "试卷库").waitFor();
  }),
  "searchable-picker": async (page, area) => {
    await button(role(page, "group", "场景预设"), "学生名单").click();
    await actions["searchable-picker"](page, area);
  },
  "ai-teaching-input": async (page, area) => {
    const settings = button(page, "预览设置");
    await settings.click();
    await button(role(page, "group", "场景预设"), "附件失败").click();
    await page.keyboard.press("Escape");
    const timingSettings = await openTeachingSettings(page, area);
    await selectTeachingOption(page, page, "回执方式", "手动核对");
    await closeTeachingSettings(page, timingSettings);
    await button(area, "忽略失败附件，仅发文本").click();
    await area.getByText("已交接原提交，等待回执", { exact: true }).waitFor();
    const receiptSettings = await openTeachingSettings(page, area);
    await button(page, "接收原提交回执").click();
    await closeTeachingSettings(page, receiptSettings);
    await area.locator('[data-slot="ai-message"][data-attachment-count="0"]').waitFor();
  },
  "ai-confirmation": pressButton("批准追加", seeText("讲评清单已更新，回执已确认。")),
  "date-picker": async (page, area) => {
    const trigger = button(area, /考试日期范围/);
    await trigger.click();
    const calendar = area.locator('[data-slot="calendar"]');
    await calendar.waitFor();
    await role(area, "textbox", "备注").click();
    await calendar.waitFor({ state: "hidden" });
    await role(area, "textbox", "备注").and(page.locator(":focus")).waitFor();
  },
  "exam-stepper": async (page, area) => {
    const name = role(area, "textbox", "考试名称");
    await name.fill("");
    await button(area, "下一步").click();
    await name.and(page.locator('[aria-invalid="true"]:focus')).waitFor();
  },
};
const actions = {
  foundations: toggleAttribute("switch", "显示结构标尺", "aria-checked"),
  controls: async (page, area) => {
    const invalid = role(area, "region", "Invalid");
    await button(invalid, "Save assignment").click();
    await invalid.locator('input[aria-invalid="true"]:focus').waitFor();
  },
  "status-labels": async (_page, area) => {
    for (const label of ["12 份答卷", "规则校验通过", "人工已核验", "必须处理", "阻断错误"]) {
      await area.getByText(label, { exact: true }).waitFor();
    }
  },
  "top-bar": pressButton(/通知/, seeText("最近通知")),
  "navigation-buttons": click("link", "题库", async (page) => {
    await page.waitForURL((url) => url.searchParams.get("navigation") === "question-bank");
    await role(page.locator("#navigation-buttons"), "link", "题库").and(page.locator('[aria-current="page"]')).waitFor();
  }),
  "workbench-search": pressButton("搜索工作台页面", seeRole("dialog", "搜索工作台页面")),
  "chapter-tree": pressButton("展开一次函数", seeRole("treeitem", "认识函数图像")),
  "exam-stepper": pressButton("下一步", async (page) => { await page.locator('#exam-stepper [aria-invalid="true"]').first().waitFor(); }),
  breadcrumbs: click("link", "试卷库", seeSelector('.layout-fixture[data-fixture="list"]')),
  tabs: click("tab", "待我处理", seeText("有 3 份答卷待复核。")),
  pagination: pressButton("下一页", seeSelector('#pagination [aria-label="第 2 页"][aria-current]')),
  toolbar: pressButton("下一张答卷", seeText(/^2 \/ \d+$/)),
  "searchable-picker": async (page, area) => {
    await area.getByPlaceholder("按姓名、学号或座号搜索").fill("0812");
    await role(page, "option", /林小雨/).click();
    await area.getByText("已选 林小雨 · 0812", { exact: true }).waitFor();
  },
  sliders: async (_page, area) => {
    const field = area.locator('[aria-label="速度数值，米每秒"]');
    const old = Number(await field.inputValue());
    await button(area, "提高速度").click();
    assert.ok(Number(await field.inputValue()) > old);
  },
  "date-picker": pressButton(/Single date/, seeSelector('[data-slot="calendar"]')),
  "tags-input": async (_page, area) => {
    const field = role(area, "textbox", /Tags/);
    await field.fill("Geometry"); await field.press("Enter");
    await button(area, "Remove Geometry").waitFor();
  },
  editable: pressButton(/Edit Display text/, seeRole("textbox", /.*/)),
  "file-upload": async (page, area) => {
    const pending = page.waitForEvent("filechooser");
    await button(area, "选择文件").click();
    await (await pending).setFiles({ name: "走查.txt", mimeType: "text/plain", buffer: Buffer.from("合成走查") });
    await button(area, "预览 走查.txt").waitFor();
  },
  reminders: pressButton(/通知/, seeText("批阅通知")),
  "inline-alerts": pressButton("转人工复核", seeText("已移入人工复核队列")),
  "home-overlays": pressButton("Open focus demo", seeRole("dialog", /.*/)),
  "scoped-overlays": pressButton("Open review dialog", seeRole("dialog", /.*/)),
  "inline-submission": enterText((a) => role(a, "textbox", "作业标题"), "函数单元复习"),
  "loading-states": pressButton("读取批阅队列", seeRole("button", "取消批阅")),
  "agent-loading": pressButton("运行 Agent 示例", seeText(/Agent 正在输出|等待 Agent 响应/)),
  "page-states": retryList,
  "data-textures": async (_page, area) => {
    await area.getByText("再考结果 · 30 项次", { exact: true }).waitFor();
    await area.getByText("查看数据", { exact: true }).click();
    assert.deepEqual(await role(area, "table", "再考结果明细").getByRole("cell").allTextContents(), ["24", "6"]);
  },
  indicators: pressButton("Review next assignment", seeText("9 reviewed")),
  data: pressButton("Expand filters", seeRole("button", "Collapse filters")),
  "reui-data-table": pressButton("编辑 R0001 备注", seeRole("textbox", "R0001 备注")),
  "filter-list-bulk": pressButton("添加条件", seeRole("dialog", /.*/)),
  "paper-sortable": async (_page, area) => {
    const name = /下移：判断函数图像的对称轴/;
    const control = button(area, name);
    const before = await area.getByRole("button", { name: /^拖动排序/ }).first().getAttribute("aria-label");
    await control.click();
    assert.notEqual(await area.getByRole("button", { name: /^拖动排序/ }).first().getAttribute("aria-label"), before);
  },
  "grading-timeline": pressButton("生成 AI 建议", seeText("AI 给出建议分")),
  "virtual-list": enterText((a) => role(a, "searchbox", "Search rows"), "19"),
  "resizable-panels": pressButton("Collapse first panel", seeRole("button", "Expand first panel")),
  "ai-conversation-directory": pressButton("打开会话目录", seeRole("button", "课堂导入")),
  "ai-teaching-input": bStageActions["ai-teaching-input"],
  "ai-streamed-answer": pressButton("开始流式回答", async (page, area) => {
    await openPresetControls(area);
    await seeRole("button", "接收代码围栏")(page);
  }),
  "ai-external-link": pressButton("查看站外资料", seeRole("button", "取消")),
  "ai-original-attachment": receivePaper,
  "ai-question-basket": pressButton("图像上的截距", seeRole("region", "题目详情")),
  "ai-paper-versions": pressButton("保存为固定版", seeRole("button", "确认保存")),
  "ai-work-surface": openSurface,
  "ai-attachment": receivePaper,
  "ai-message-scroller": pressButton("查看当前锚点", seeText("当前跟随最新消息")),
  "ai-message": pressButton("练习固定版 · V1", seeText("合成端口已打开 练习固定版 · V1。")),
  "ai-trace": pressButton(/^读取习题与教学素材的处理过程/, seeText("已读取两份教学材料，当前保留原件版本。")),
  "ai-tool": pressButton(/^读取课堂练习记录/, seeSelector('[data-slot="ai-tool"] [aria-expanded="true"]')),
  "ai-confirmation": bStageActions["ai-confirmation"],
  "ai-state-chip": pressButton("登记状态", seeText("已登记所选状态。")),
  "ai-inline-citation": pressButton("课堂练习固定版 · V1", seeRole("button", "打开引用")),
  "ai-code-block": async (page, area) => {
    await openPresetControls(area);
    await pressButton("显示高亮节点", seeSelector(".agent-code-keyword"))(page, area);
  },
  "split-review-pane": pressButton("右侧", async (page) => { assert.ok(await page.locator('[data-slot="split-review-primary"]').evaluate((el) => el.inert)); }),
  list: enterText((a) => a.getByPlaceholder("输入试卷名称"), "阶段"),
  split: pressButton("对象 2", seeRole("heading", "对象 2 · 详情")),
  form: enterText((a) => role(a, "textbox", "规则名称"), "数学习题"),
  focus: pressButton("贴边", seeSelector('[data-fixture-edge="true"]')),
  grading: pressButton("接管并改判", seeRole("button", /保存改判|确认改判|提交改判/)),
  "fixture-overlays": pressButton("打开 Dialog", seeRole("dialog", /.*/)),
  states: pressButton("重试", seeText("正在重试加载")),
};

test("G1 all frozen and canonical routes render the intended host, execute its action and return commit-bound source bytes", async () => {
  const assets = lock.assets.filter(({ canonicalId }) => !retiredAgentAliases.has(canonicalId));
  assert.deepEqual(Object.keys(actions).sort(), assets.map((asset) => asset.canonicalId).sort());
  const outcomes = [];
  const responseHashes = new Set();
  const failures = [];
  const context = await browser.newContext({ viewport: { width: 1440, height: 900 }, reducedMotion: "reduce" });
  try {
    for (const entry of assets) {
      const item = { canonicalId: entry.canonicalId, legacyUrl: entry.legacyUrl, renderer: entry.renderer, receipts: [] };
      let legacy = entry.legacyUrl;
      if (bStageSources[entry.canonicalId] && entry.kind === "home") {
        const flow = new URL(legacy, base);
        flow.searchParams.set("view", "components");
        legacy = `${flow.pathname}${flow.search}${flow.hash}`;
      }
      for (const route of [legacy, "/preview/" + entry.canonicalId]) {
        const page = await context.newPage();
        page.setDefaultTimeout(4500);
        const errors = [];
        page.on("pageerror", (error) => errors.push(error.message));
        try {
          const response = await page.goto(new URL(route, base).href);
          assert.equal(response.status(), 200);
          const bStage = entry.canonicalId === "ai-teaching-input" || entry.canonicalId === "ai-confirmation" ||
            Boolean(bStageSources[entry.canonicalId] && route.startsWith("/preview/"));
          const sample = bStage ? bStageSources[entry.canonicalId] : entry.source.sample.path;
          const area = bStage ? bStageArea(page, entry.canonicalId) : page.locator(entry.expected.selector);
          await area.first().waitFor();
          assert.equal(await area.count(), 1, "unique locked renderer");
          if (!bStage && entry.expected.targetMarker) await area.locator(entry.expected.targetMarker).first().waitFor();
          const sourceUrl = "/sources/" + revision + "/" + sample + ".txt";
          const sourceLink = 'a[href="' + sourceUrl + '"]';
          if (bStage) {
            assert.equal(await page.locator('.gallery[data-gallery-revision]').getAttribute("data-gallery-revision"), revision);
          } else if (await page.locator(".layout-fixture").count()) {
            await page.getByRole("button", { name: /组件选型$/ }).first().click();
            await page.locator(sourceLink).first().waitFor();
            await page.keyboard.press("Escape");
          } else assert.ok(await area.locator(sourceLink).count(), "missing specimen source link " + sourceUrl);
          if (!responseHashes.has(sample)) {
            const resource = await page.request.get(new URL(sourceUrl, base).href);
            assert.equal(resource.status(), 200);
            assert.match(resource.headers()["content-type"], /^text\/plain/);
            assert.deepEqual(await resource.body(), execFileSync("git", ["show", revision + ":" + sample], { cwd: root }));
            responseHashes.add(sample);
          }
          await (bStage ? bStageActions : actions)[entry.canonicalId](page, area);
          assert.deepEqual(errors, []);
          item.receipts.push({ route, result: "passed", sourceUrl });
        } catch (error) {
          failures.push(route + " · " + error.message.split("\n").slice(0, 3).join(" "));
          item.receipts.push({ route, result: "failed", error: error.message });
        } finally { await page.close(); }
      }
      outcomes.push(item);
      console.log("migration", entry.canonicalId, item.receipts.map((r) => r.result).join("/"));
    }
  } finally { await context.close(); record("asset-actions.json", outcomes); }
  assert.deepEqual(failures, []);
});

test("G1 all 30 on-demand hosts execute the locked action inside their own stream card", async () => {
  const page = await browser.newPage({ viewport: { width: 1440, height: 900 }, reducedMotion: "reduce" });
  page.setDefaultTimeout(5000);
  const receipts = [];
  const checkedSurfaceClasses = new Set();
  const errors = [];
  page.on("pageerror", (error) => errors.push(error.message));
  try {
    await page.goto(new URL("/components", base).href);
    for (const entry of lock.assets.filter((entry) => entry.kind !== "home")) {
      const card = page.locator('[data-showcase-id="' + entry.canonicalId + '"]');
      const controls = card.locator('[data-slot="sandbox-controls"]');
      try {
        if (await button(controls, "加载演示").count()) await button(controls, "加载演示").click();
        await button(controls, "进入演示").click();
        const node = await card.locator("iframe").elementHandle();
        const frame = await node.contentFrame();
        assert.equal(await frame.evaluate(() => document.activeElement?.dataset.galleryEmbedded), entry.canonicalId);
        const own = frame.locator(entry.expected.selector);
        assert.equal(await own.count(), 1);
        const outerTitle = normalizeHeading(await card.locator(":scope > header h3").innerText());
        const innerTitles = (await frame.locator("h1").allTextContents()).map(normalizeHeading);
        assert.ok(!innerTitles.includes(outerTitle), entry.canonicalId + " repeats the stream heading inside the stage");
        const presets = frame.locator('details[data-slot="sandbox-controls"]');
        assert.equal(await presets.count(), 1, entry.canonicalId);
        assert.equal(await presets.getAttribute("open"), null, entry.canonicalId);
        assert.equal(await frame.locator('details[data-slot="meta"], .agent-fixture-details').count(), 0, entry.canonicalId);
        assert.equal(await card.locator('details[data-slot="meta"] > summary').innerText(), "公开 API 与来源");
        const borders = await card.locator('[data-slot="stage"], iframe').evaluateAll((nodes) =>
          nodes.map((el) => ["Top", "Right", "Bottom", "Left"].map((side) => getComputedStyle(el)[`border${side}Width`])));
        assert.deepEqual(borders, [Array(4).fill("0px"), Array(4).fill("1px")], entry.canonicalId);
        await actions[entry.canonicalId](frame, own);
        const innerSurfaces = await frame.locator(".agent-scroll-stage, .agent-input-history").evaluateAll((nodes) =>
          nodes.map((node) => {
            const style = getComputedStyle(node);
            return { classes: [...node.classList], widths: [style.borderTopWidth, style.borderRightWidth,
              style.borderBottomWidth, style.borderLeftWidth] };
          }));
        for (const { classes, widths } of innerSurfaces) {
          assert.deepEqual(widths, Array(4).fill("0px"), `${entry.canonicalId} ${classes.join(" ")}`);
          for (const name of classes) checkedSurfaceClasses.add(name);
        }
        assert.equal(await card.locator('[data-slot="stage"] [data-role="sandbox-control"]').count(), 0);
        assert.equal(await frame.locator('[data-slot="stage"] [data-role="sandbox-control"]').count(), 0);
        receipts.push({ id: entry.canonicalId, host: entry.host, result: "passed" });
      } catch (error) {
        receipts.push({ id: entry.canonicalId, result: "failed", error: error.message });
      } finally {
        const unload = button(controls, "卸载演示");
        if (await unload.count()) await unload.click();
        await card.locator("iframe").waitFor({ state: "detached" });
      }
    }
    assert.equal(receipts.length, 30);
    assert.deepEqual(receipts.filter((row) => row.result !== "passed"), []);
    assert.ok(checkedSurfaceClasses.has("agent-scroll-stage"), "covers the embedded scroll surface");
    assert.ok(checkedSurfaceClasses.has("agent-input-history"), "covers the embedded input history");
    assert.deepEqual(errors, []);
  } finally { record("embedded-actions.json", receipts); await page.close(); }
});

test("all Gallery modules share the stream heading, divider and source disclosure", async () => {
  const page = await browser.newPage({ viewport: { width: 2560, height: 1080 } });
  try {
    await page.goto(new URL("/components", base).href);
    const frames = page.locator(".gallery-stream [data-showcase-id]");
    await frames.first().waitFor();
    const modules = await frames.evaluateAll((nodes) => nodes.map((module) => {
      const heading = module.querySelector(':scope > header h3');
      const meta = module.querySelectorAll(':scope > details[data-slot="meta"]');
      return { id: module.dataset.showcaseId, fontSize: getComputedStyle(heading).fontSize,
        weight: getComputedStyle(heading).fontWeight, divider: getComputedStyle(module).borderBottomWidth,
        disclosures: meta.length, sources: meta[0]?.querySelector("summary")?.textContent, expanded: meta[0]?.open };
    }));
    assert.equal(modules.length, lock.assets.length);
    for (const { id, ...visuals } of modules) {
      assert.deepEqual(visuals, { fontSize: "14px", weight: "600", divider: "1px", disclosures: 1,
        sources: "公开 API 与来源", expanded: false }, id);
    }
  } finally { await page.close(); }
});

test("G2 all standalone viewports reflow within the frozen specimen-specific allowances", async () => {
  const failures = [];
  const measured = [];
  const gradingInteractions = [];

  async function verifyGradingPointer(page) {
    const takeover = button(page, "接管并改判");
    await takeover.scrollIntoViewIfNeeded();
    const geometry = await takeover.evaluate((node) => {
      const rect = node.getBoundingClientRect();
      const point = document.elementFromPoint(rect.x + rect.width / 2, rect.y + rect.height / 2);
      const detail = node.closest('section[aria-label="详情"]');
      return { viewport: [innerWidth, innerHeight, devicePixelRatio], buttonHeight: rect.height,
        detailHeight: detail.clientHeight, detailWidth: [detail.clientWidth, detail.scrollWidth], hitsButton: node.contains(point) };
    });
    assert.ok(geometry.hitsButton, "pointer hits the grading takeover action after scrolling");
    assert.ok(geometry.detailHeight >= geometry.buttonHeight, "the detail pane can expose the entire action");
    assert.equal(geometry.detailWidth[0], geometry.detailWidth[1], "the detail pane has no horizontal scroll");

    const reason = "缩放指针复验";
    await takeover.click();
    await page.getByLabel("改判得分", { exact: true }).fill("6");
    await page.getByLabel("改判理由", { exact: true }).fill(reason);
    await button(page, "保存改判").click();
    const receipt = page.getByRole("group", { name: "人工核验回执" });
    await receipt.getByText(reason, { exact: true }).waitFor();
    await button(receipt, "撤回改判").click();
    await receipt.getByText("已撤回改判，原记录仍可查阅。", { exact: true }).waitFor();
    await button(page, "重置演示").click();
    await takeover.waitFor();
    assert.equal(await receipt.count(), 0);
    gradingInteractions.push(geometry);
  }

  async function measure(page, width, zoom = 1) {
    try {
      for (const entry of lock.assets) {
        await page.goto(new URL("/preview/" + entry.canonicalId, base).href);
        const target = bStageSources[entry.canonicalId]
          ? bStageArea(page, entry.canonicalId) : page.locator(entry.expected.selector);
        await target.waitFor();
        await page.evaluate(() => document.fonts.ready);
        if (entry.canonicalId === "grading" && width === 320 && zoom === 4) await verifyGradingPointer(page);
        const permits = entry.overflow || [];
        for (const permit of permits) {
          for (const action of permit.setup ?? []) await button(page, action).click();
          await page.locator(permit.selector).first().waitFor({ state: "attached" });
        }
        const result = await target.evaluate((area, selectors) => {
          const reported = [];
          const permitted = [];
          const main = document.querySelector("main") ?? area;
          const outers = new Set([document.documentElement, main, area, ...area.querySelectorAll('[data-slot="stage"]')]);
          for (const element of new Set([...outers, ...area.querySelectorAll("*")])) {
            if (!element.clientWidth || !element.checkVisibility() || element.scrollWidth <= element.clientWidth) continue;
            const outer = outers.has(element);
            if (!outer && (element.matches("input, textarea, select") ||
              !["scroll", "auto"].includes(getComputedStyle(element).overflowX))) continue;
            const rect = element.getBoundingClientRect();
            const parent = area.getBoundingClientRect();
            const selector = selectors.find((selector) => element.matches(selector));
            if (!outer && selector && rect.left >= parent.left - 1 && rect.right <= parent.right + 1) {
              element.scrollLeft = element.scrollWidth;
              permitted.push({ selector, end: element.scrollLeft });
              element.scrollLeft = 0;
              continue;
            }
            reported.push({ tag: element.tagName, id: element.id, slot: element.dataset.slot, classes: element.getAttribute("class")?.slice(0, 120),
              client: element.clientWidth, scroll: element.scrollWidth });
          }
          return { root: [document.documentElement.clientWidth, document.documentElement.scrollWidth], overflow: reported,
            devicePixelRatio, innerWidth, permitted };
        }, permits.map((item) => item.selector));
        measured.push({ id: entry.canonicalId, width, zoom, ...result });
        assert.equal(result.innerWidth, width);
        assert.equal(result.devicePixelRatio, zoom);
        assert.ok(result.permitted.every((permit) => permit.end > 0), "locked scroller must reach its end");
        if (result.overflow.length) failures.push([entry.canonicalId, width, result.overflow]);
      }
    } finally { record("standalone-widths.json", measured); }
  }
  for (const width of [390, 320]) {
    const page = await browser.newPage({ viewport: { width, height: 844 }, reducedMotion: "reduce" });
    try { await measure(page, width); } finally { await page.close(); }
  }
  const ctx = await chromium.launchPersistentContext("", {
    executablePath: process.env.GALLERY_CHROME_BIN, headless: false, viewport: null, reducedMotion: "reduce",
    args: ["--window-size=1280,900", "--window-position=-2000,0", "--force-device-scale-factor=1",
      "--disable-backgrounding-occluded-windows", "--disable-features=CalculateNativeWinOcclusion"],
  });
  try {
    const page = ctx.pages()[0];
    const settings = await ctx.newPage();
    await settings.goto("chrome://settings/appearance");
    const control = settings.locator("select#zoomLevel");
    const original = await control.inputValue();
    try {
      await page.goto(base.href);
      await control.selectOption("1");
      await page.waitForFunction(() => innerWidth === 1280 && devicePixelRatio === 1);
      await control.selectOption("4");
      await page.bringToFront();
      await page.waitForFunction(() => innerWidth === 320 && devicePixelRatio === 4);
      await measure(page, 320, 4);
      const height = await page.evaluate(() => innerHeight);
      await control.selectOption("1");
      await page.waitForFunction(() => innerWidth === 1280 && devicePixelRatio === 1);
      await page.setViewportSize({ width: 320, height });
      await page.goto(new URL("/preview/grading", base).href);
      await page.waitForFunction((height) => innerWidth === 320 && innerHeight === height && devicePixelRatio === 1, height);
      await page.evaluate(() => document.fonts.ready);
      await verifyGradingPointer(page);
    } finally { await control.selectOption(original); }
  } finally { await ctx.close(); }
  record("standalone-widths.json", measured);
  record("grading-pointer-reachability.json", gradingInteractions);
  assert.equal(gradingInteractions.length, 2);
  assert.deepEqual(failures, []);
});

function instrumentGlobalResources() {
  if (window.top !== window) return;
  const timeoutSet = new Map();
  const intervalSet = new Set();
  const later = window.setTimeout;
  const cancel = window.clearTimeout;
  const interval = window.setInterval;
  const cancelInterval = window.clearInterval;
  window.setTimeout = function (callback, delay, ...args) {
    if (typeof callback !== "function") return later.call(this, callback, delay, ...args);
    const key = later.call(this, (...values) => {
      timeoutSet.delete(key);
      return callback.apply(window, values);
    }, delay, ...args);
    timeoutSet.set(key, delay ?? 0);
    return key;
  };
  window.clearTimeout = function (key) { timeoutSet.delete(key); intervalSet.delete(key); return cancel.call(this, key); };
  window.setInterval = function (...args) { const key = interval.apply(this, args); intervalSet.add(key); return key; };
  window.clearInterval = function (key) { intervalSet.delete(key); timeoutSet.delete(key); return cancelInterval.call(this, key); };
  const listeners = [];
  const add = EventTarget.prototype.addEventListener;
  const remove = EventTarget.prototype.removeEventListener;
  const capture = (opts) => opts === true || !!opts?.capture;
  EventTarget.prototype.addEventListener = function (type, fn, opts) {
    if (!fn || (this !== window && this !== document)) return add.call(this, type, fn, opts);
    const key = listeners.find((x) => x.target === this && x.type === type && x.fn === fn && x.capture === capture(opts));
    if (key) return add.call(this, type, key.wrapper, opts);
    const entry = { target: this, type, fn, capture: capture(opts), wrapper: fn };
    const forget = () => { const i = listeners.indexOf(entry); if (i >= 0) listeners.splice(i, 1); };
    if (opts?.once) entry.wrapper = function (event) {
      forget();
      return typeof fn === "function" ? fn.call(this, event) : fn.handleEvent(event);
    };
    if (opts?.signal?.aborted) return add.call(this, type, fn, opts);
    opts?.signal?.addEventListener("abort", forget, { once: true });
    listeners.push(entry);
    return add.call(this, type, entry.wrapper, opts);
  };
  EventTarget.prototype.removeEventListener = function (type, fn, opts) {
    const i = listeners.findIndex((x) => x.target === this && x.type === type && x.fn === fn && x.capture === capture(opts));
    if (i < 0) return remove.call(this, type, fn, opts);
    return remove.call(this, type, listeners.splice(i, 1)[0].wrapper, opts);
  };
  const observed = new Map();
  for (const name of ["ResizeObserver", "IntersectionObserver", "MutationObserver"]) {
    const Native = window[name];
    if (!Native) continue;
    const targets = new Map();
    observed.set(name, targets);
    window[name] = class extends Native {
      observe(element, ...args) {
        const watched = targets.get(this) ?? new Set();
        watched.add(element); targets.set(this, watched);
        return super.observe(element, ...args);
      }
      unobserve(element) {
        const watched = targets.get(this);
        watched?.delete(element); if (!watched?.size) targets.delete(this);
        return super.unobserve(element);
      }
      disconnect() { targets.delete(this); return super.disconnect(); }
    };
  }
  window.galleryResourceReadings = () => {
    const byType = {};
    for (const { target, type } of listeners) {
      const name = (target === window ? "window/" : "document/") + type;
      byType[name] = (byType[name] || 0) + 1;
    }
    const detached = [];
    for (const [name, observers] of observed) {
      for (const elements of observers.values()) for (const element of elements) {
        if (!element.isConnected) detached.push([name, element.tagName, element.id]);
      }
    }
    return { timeoutDelays: [...timeoutSet.values()].sort((a, b) => a - b), intervals: intervalSet.size, globalListeners: byType, detached };
  };
}

async function census(page) {
  return page.evaluate(() => ({
    shells: document.querySelectorAll("[data-showcase-id]").length,
    activeEmbeddedHosts: document.querySelectorAll("iframe[data-gallery-embedded-stage]").length,
    frames: document.querySelectorAll("iframe").length,
    media: document.querySelectorAll("video,audio").length,
    openPortals: document.querySelectorAll('[role="dialog"][data-open], [role="menu"][data-open], [aria-modal="true"][data-open]').length,
    ...window.galleryResourceReadings(),
  }));
}

test("G3/G4/G6 65-item walkthrough, explicit host lifetimes, environment ownership and 15-second cleanup", async () => {
  const page = await browser.newPage({ viewport: { width: 1440, height: 900 }, reducedMotion: "reduce" });
  page.setDefaultTimeout(6000);
  await page.addInitScript(instrumentGlobalResources);
  const errors = [];
  const requests = [];
  const samples = [];
  const started = Date.now();
  page.on("pageerror", (error) => errors.push(error.message));
  page.on("request", (request) => { if (["document", "xhr", "fetch", "media"].includes(request.resourceType())) requests.push(request.url()); });
  const cards = page.locator("#gallery-main [data-showcase-id]");
  const card = (id) => page.locator('[data-showcase-id="' + id + '"]');
  const inspectIds = () => page.evaluate(() => {
    const ids = [...document.querySelectorAll("[id]")].map((node) => node.id).filter(Boolean);
    return ids.filter((id, i) => ids.indexOf(id) < i);
  });
  const search = page.locator("#component-directory-search");
  const noMatch = "phase2-no-such-component-45";
  const settle = () => page.waitForTimeout(450);
  try {
    await page.goto(new URL("/components", base).href);
    await page.waitForFunction(() => document.querySelectorAll("#gallery-main [data-showcase-id]").length === 65);
    await page.evaluate(() => document.fonts.ready);
    await search.focus();
    assert.ok(await search.evaluate((field) => field === document.activeElement));
    const coldMs = Date.now() - started;
    assert.equal(await page.locator("iframe").count(), 0);
    assert.deepEqual(await inspectIds(), []);
    const ids = await cards.evaluateAll((elements) => elements.map((element) => element.dataset.showcaseId));
    assert.deepEqual([...ids].sort(), lock.assets.map((a) => a.canonicalId).sort());
    samples.push({ point: "cold", coldMs, ...await census(page) });
    const mediaRequests = requests.filter((url) => /\/(?:preview|embedded)\/|[?&](?:fixture|component)=/.test(url));
    assert.deepEqual(mediaRequests, [], "unactivated embedded hosts must not load");
    assert.ok(!samples[0].timeoutDelays.includes(1500), "offscreen chart started its mock read");
    const checkedOffscreen = new Set();
    const checkOffscreen = async () => {
      const verified = await cards.evaluateAll((elements) => elements.filter((el) => {
        const rect = el.getBoundingClientRect();
        return (rect.top > innerHeight + 100 || rect.bottom < -100) && !el.matches(":focus-within,:target") &&
          getComputedStyle(el).contentVisibility === "auto" && getComputedStyle(el).containIntrinsicSize !== "none";
      }).map((el) => el.dataset.showcaseId));
      verified.forEach((id) => checkedOffscreen.add(id));
    };
    await checkOffscreen();
    for (const id of ids) {
      const current = card(id);
      await current.evaluate((el) => el.scrollIntoView({ behavior: "instant", block: "center" }));
      await page.evaluate(() => new Promise(requestAnimationFrame));
      assert.ok(await current.locator('[data-slot="stage"]').count() === 1, id);
    }
    await checkOffscreen();
    assert.deepEqual(ids.filter((id) => !checkedOffscreen.has(id)), [], "every card has offscreen paint containment");
    assert.equal(await page.locator("iframe").count(), 0);
    samples.push({ point: "last group", ...await census(page) });
    await card(ids[0]).evaluate((el) => el.scrollIntoView({ behavior: "instant" }));
    const deadline = Date.now() + 15000;
    const empty = async () => {
      await search.fill(noMatch); await search.press("Enter");
      await page.waitForFunction(() => !document.querySelector("[data-showcase-id]"));
      await settle();
      return census(page);
    };
    // Establish the quiescent shell after the first walkthrough and warm public UI listeners.
    await empty();
    const revisit = async () => {
      await search.fill(""); await search.press("Enter");
      await card("ai-teaching-input").waitFor();
      await button(card("ai-teaching-input"), "加载演示").click();
      const frame = card("ai-teaching-input").frameLocator("iframe");
      const field = role(frame, "textbox", "消息");
      await field.fill("待卸载的教学草稿");
      const shell = page.locator('[data-slot="gallery-topbar"]');
      await role(shell, "combobox", "Theme").click();
      await role(page, "option", "Dark").click();
      await role(shell, "combobox", "Density").click();
      await role(page, "option", "Compact").click();
      await frame.locator('html[data-ole-context="dark"][data-ole-density="compact"]').waitFor();
      await button(card("ai-teaching-input"), "卸载演示").click();
      await page.waitForFunction(() => !document.querySelector("iframe"));
      await page.locator("#gallery-main").focus();
      await page.keyboard.press("Control+k"); await search.and(page.locator(":focus")).waitFor();
      for (const [name, option] of [["Theme", "Light"], ["Density", "Default"]]) {
        await role(shell, "combobox", name).click(); await role(page, "option", option).click();
      }
      await card(ids[0]).evaluate((el) => el.scrollIntoView({ behavior: "instant" }));
      samples.push({ point: "return to first group", ...await census(page) });
      return empty();
    };
    const first = await revisit();
    const second = await revisit();
    assert.ok(Date.now() <= deadline, "walkthrough interactions exceeded the 15-second observation window");
    await page.waitForTimeout(Math.max(0, deadline - Date.now()));
    const last = await census(page);
    for (const snapshot of [first, second, last]) {
      assert.equal(snapshot.shells, 0); assert.equal(snapshot.frames, 0); assert.equal(snapshot.openPortals, 0);
      assert.deepEqual(snapshot.detached, []); assert.deepEqual(snapshot.timeoutDelays, []); assert.equal(snapshot.intervals, 0);
    }
    assert.deepEqual(last.globalListeners, first.globalListeners, "global subscriptions grew across unmount cycles");
    assert.deepEqual(second.globalListeners, first.globalListeners);
    assert.deepEqual(await inspectIds(), []);
    assert.deepEqual(errors, []);
    samples.push({ point: "after unmount observation", ...last });
  } finally { record("walkthrough.json", { browser: browser.version(), viewport: page.viewportSize(), samples, requests, errors }); await page.close(); }
});
