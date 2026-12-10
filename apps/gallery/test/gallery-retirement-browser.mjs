import assert from "node:assert/strict";
import { createRequire } from "node:module";
import { after, before, test } from "node:test";

const { chromium } = createRequire(import.meta.url)("playwright-core");
const base = process.env.GALLERY_URL ?? "http://127.0.0.1:5190";
let browser;
before(async () => { browser = await chromium.launch({ executablePath: process.env.GALLERY_CHROME_BIN }); });
after(async () => { await browser?.close(); });

test("old stream URL and current review entries use the documentation shell", async () => {
  const page = await browser.newPage({ viewport: { width: 1440, height: 900 } });
  const errors = [];
  page.on("pageerror", (error) => errors.push(error.message));
  page.on("console", (message) => { if (message.type() === "error") errors.push(message.text()); });
  try {
    for (const [href, view, count] of [["?view=components", "audit", null], ["?view=review", "review", 79]]) {
      await page.goto(new URL(href, base).href, { waitUntil: "domcontentloaded" });
      assert.equal(await page.locator("#gallery-main").getAttribute("data-gallery-view"), view);
      assert.equal(await page.locator(".gallery-view-navigation, .gallery-directory-rail").count(), 0);
      if (count !== null) assert.equal(await page.locator(".review-example").count(), count);
    }
    assert.deepEqual(errors, []);
  } finally { await page.close(); }
});

test("review search and overview navigation work on the narrow documentation shell", async () => {
  const page = await browser.newPage({ viewport: { width: 390, height: 844 }, colorScheme: "dark" });
  try {
    await page.goto(new URL("?view=review", base).href, { waitUntil: "domcontentloaded" });
    await page.getByRole("searchbox", { name: "搜索验收清单" }).fill("Button icon-xs");
    await page.waitForFunction(() => document.querySelector(".directory-count")?.textContent?.includes("2 个样例"));
    assert.ok((await page.locator(".review-example").allTextContents()).some((label) => label.includes("按钮")));
    await page.getByRole("button", { name: "组件目录" }).click();
    const nav = page.getByRole("navigation", { name: "主导航" });
    assert.deepEqual(await nav.locator("a > span:first-of-type").allTextContents(), ["组件总览", "样例索引", "验收清单"]);
    await nav.getByRole("link", { name: /^组件总览/ }).click();
    await page.locator('[data-gallery-view="library"]').waitFor();
    assert.ok(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth));
  } finally { await page.close(); }
});

test("the signed top-bar and teaching layout links still reach their intended hosts", async () => {
  const page = await browser.newPage({ viewport: { width: 1440, height: 900 } });
  try {
    for (const href of ["/preview/top-bar", "/#teacher-topbar", "/#list", "/#grading"]) {
      const errors = [];
      const onError = (error) => errors.push(error.message);
      page.on("pageerror", onError);
      await page.goto(new URL(href, base).href, { waitUntil: "domcontentloaded" });
      await page.locator("#gallery-main").waitFor();
      assert.ok((await page.locator("#gallery-main").innerText()).trim().length > 15, href);
      if (href === "/#list" || href === "/#grading") {
        const id = href.slice(2);
        await page.waitForFunction((id) => document.activeElement?.id === id, id);
        const specimen = page.locator(`[id="${id}"]`);
        await specimen.getByRole("button", { name: "进入演示" }).click();
        const frame = specimen.locator("iframe");
        await frame.waitFor();
        assert.match(await frame.getAttribute("src"), new RegExp(`/embedded/${id}\\?`));
      }
      assert.deepEqual(errors, [], href);
      page.off("pageerror", onError);
    }
  } finally { await page.close(); }
});


test("retired fixture URLs show an explicit missing state", async () => {
  const page = await browser.newPage({ viewport: { width: 390, height: 844 } });
  try {
    for (const [href, id] of [["?fixture=overlays", "overlays"], ["/preview/fixture-overlays", "fixture-overlays"], ["#fixture-overlays", "fixture-overlays"], ["#browse?sample=fixture-overlays", "fixture-overlays"], ["?fixture=ai-input-recovery", "ai-input-recovery"], ["#paper-sortable", "paper-sortable"], ["#grading-timeline", "grading-timeline"], ["#reui-data-table", "reui-data-table"], ["#filter-list-bulk", "filter-list-bulk"], ["#data", "data"], ["#virtual-list", "virtual-list"], ["#indicators", "indicators"], ["#browse?sample=data-textures", "data-textures"]]) {
      await page.goto(new URL(href, base).href);
      await page.getByRole("heading", { name: "找不到预览" }).waitFor();
      assert.ok((await page.locator("#gallery-main").innerText()).includes(id));
    }
  } finally { await page.close(); }
});


test("Audit breadcrumb opens the current workbench navigation specimen", async () => {
  const page = await browser.newPage({ viewport: { width: 1440, height: 900 } });
  try {
    await page.goto(new URL("?view=audit#breadcrumbs", base).href, { waitUntil: "domcontentloaded" });
    const breadcrumb = page.locator("#breadcrumbs");
    await breadcrumb.waitFor();
    await breadcrumb.getByRole("link", { name: "教学资源", exact: true }).click();
    await page.locator('[data-navigation-specimen="workbench"]').waitFor();
    assert.equal(new URL(page.url()).hash, "#navigation");
    assert.equal(new URL(page.url()).searchParams.get("nav-section"), "papers");
  } finally { await page.close(); }
});

test("the former Composer stage aliases render the current teaching stage", async () => {
  const page = await browser.newPage({ viewport: { width: 1440, height: 900 } });
  try {
    for (const href of ["?view=specimen#ai-composer", "#browse?sample=ai-composer"]) {
      await page.goto(new URL(href, base).href, { waitUntil: "domcontentloaded" });
      const stage = page.locator('[data-stage-id="ai-teaching-input"]');
      await stage.waitFor();
      const editor = stage.locator('[contenteditable="true"][role="textbox"]');
      await editor.fill("保留教学草稿");
      assert.equal(await editor.innerText(), "保留教学草稿");
      assert.equal(await page.locator('[data-stage-id="ai-composer"]').count(), 0);
    }
  } finally { await page.close(); }
});


test("the layout fixture switcher offers only current reachable examples", async () => {
  const page = await browser.newPage({ viewport: { width: 1440, height: 900 } });
  try {
    await page.goto(new URL("?fixture=list", base).href, { waitUntil: "domcontentloaded" });
    await page.getByRole("combobox", { name: "布局夹具" }).click();
    await page.getByRole("option", { name: "清单", exact: true }).waitFor();
    assert.deepEqual(await page.getByRole("option").allTextContents(), ["清单", "分屏审阅", "表单", "AI 批阅"]);
    await page.getByRole("option", { name: "分屏审阅" }).click();
    await page.locator('[data-fixture="split"]').waitFor();
    assert.equal(await page.getByRole("heading", { name: "找不到预览" }).count(), 0);
    await page.getByRole("combobox", { name: "布局夹具" }).click();
    await page.getByRole("option", { name: "表单" }).click();
    await page.locator('[data-fixture="form"]').waitFor();
    await page.getByRole("combobox", { name: "布局夹具" }).click();
    await page.getByRole("option", { name: "AI 批阅" }).click();
    await page.locator('[data-fixture="grading"]').waitFor();
    assert.equal(await page.getByRole("heading", { name: "找不到预览" }).count(), 0);
  } finally { await page.close(); }
});


test("the current overlays example opens a current assignment table", async () => {
  const page = await browser.newPage({ viewport: { width: 1440, height: 900 } });
  try {
    await page.goto(new URL("?view=specimen&state=examples#home-overlays", base).href, { waitUntil: "domcontentloaded" });
    const link = page.getByRole("link", { name: "Preview assignments" });
    await link.waitFor();
    const target = new URL(await link.getAttribute("href"), base);
    assert.equal(target.hash, "#table");
    assert.equal(target.searchParams.get("state"), "selectable");
    await link.click();
    await page.locator('[data-table-specimen="selectable"]').waitFor();
  } finally { await page.close(); }
});

test("the retired states fixture opens all six current feedback states and their recovery actions", async () => {
  const page = await browser.newPage({ viewport: { width: 1440, height: 900 } });
  try {
    await page.goto(new URL("?fixture=states", base).href, { waitUntil: "domcontentloaded" });
    const stage = page.locator('[data-stage-id="page-states"]');
    await stage.getByText("Fetching assignment submissions.", { exact: true }).waitFor();
    for (const title of ["Loading", "Empty", "Error", "Partial success", "No results", "Forbidden"]) {
      assert.equal(await stage.getByText(title, { exact: true }).count(), 1, title);
    }
    for (const [button, feedback] of [
      ["重试", "Requested the assignment list again."],
      ["重试失败项", "Retried the 4 failed submissions."],
      ["重置筛选", "Cleared the assignment filters."],
    ]) {
      await stage.getByRole("button", { name: button, exact: true }).click();
      await stage.getByRole("status").filter({ hasText: feedback }).waitFor();
    }
  } finally { await page.close(); }
});

test("the old inline-save links use the current draft form and preserve validation and receipts", async () => {
  const page = await browser.newPage({ viewport: { width: 1440, height: 900 } });
  try {
    for (const href of ["#inline-submission", "preview/inline-submission"]) {
      await page.goto(new URL(href, base).href, { waitUntil: "domcontentloaded" });
      const stage = page.locator('[data-stage-id="button"]');
      const title = stage.getByRole("textbox", { name: "作业标题" });
      await title.waitFor();
      await title.fill("");
      await stage.getByRole("button", { name: "保存草稿", exact: true }).click();
      await stage.getByText("请输入作业标题。", { exact: true }).waitFor();
      await title.fill("函数单元复习");
      await stage.getByRole("button", { name: "保存草稿", exact: true }).click();
      await stage.getByRole("status").filter({ hasText: "草稿已保存。" }).waitFor();
      assert.equal(await stage.locator('[data-submission-receipts]').getAttribute("data-submission-receipts"), "1");
    }
  } finally { await page.close(); }
});


test("the controls specimen opens the working scoring-rules form", async () => {
  const page = await browser.newPage({ viewport: { width: 1440, height: 900 } });
  try {
    await page.goto(new URL("?view=specimen&state=examples#controls", base).href, { waitUntil: "domcontentloaded" });
    await page.getByRole("link", { name: "评分规则表单" }).click();
    await page.locator('[data-fixture="form"]').waitFor();
    const title = page.getByRole("textbox", { name: "规则名称" });
    await page.getByRole("button", { name: "校验并提交" }).click();
    await page.getByText("请输入规则名称。", { exact: true }).waitFor();
    assert.equal(await title.evaluate((element) => document.activeElement === element), true);
    await title.fill("期末评分规则");
    await page.getByRole("button", { name: "校验并提交" }).click();
    await page.getByText("已提交", { exact: true }).waitFor();
    await title.fill("变更后的规则");
    await page.getByRole("link", { name: "返回控件样例" }).click();
    await page.getByRole("alertdialog", { name: "离开编辑？" }).waitFor();
    assert.ok((await page.getByRole("alertdialog").innerText()).includes("当前评分规则"));
    await page.getByRole("button", { name: "继续编辑" }).click();
    assert.equal(await title.inputValue(), "变更后的规则");
  } finally { await page.close(); }
});

test("legacy paper browse preserves the ruler, review inspector and Agent draft", async () => {
  const page = await browser.newPage({ viewport: { width: 1440, height: 900 } });
  try {
    await page.goto(new URL("#browse?sample=focus", base).href);
    await page.locator('[data-stage-id="ruler"][data-stage-width]').waitFor();
    const paper = page.locator('[data-focus-paper-specimen]');
    await paper.waitFor();
    await paper.getByRole("heading", { name: "原卷 · 数学第 6 题" }).waitFor();
    await paper.getByRole("button", { name: "贴边" }).click();
    assert.equal(await paper.locator(".fixture-focus-sheet").getAttribute("data-fixture-edge"), "true");
    await paper.getByRole("button", { name: "评分检查器" }).click();
    const dialog = page.getByRole("dialog");
    await dialog.getByRole("button", { name: "保存评分" }).click();
    await dialog.getByText("请输入分数。", { exact: true }).waitFor();
    await dialog.getByRole("textbox", { name: "当前答案评分" }).fill("8");
    await dialog.getByRole("button", { name: "保存评分" }).click();
    await dialog.getByText("已保存 8 分").waitFor();
    await dialog.getByRole("button", { name: "Agent" }).click();
    await dialog.getByRole("textbox", { name: "Agent 草稿" }).fill("草稿保留");
    await dialog.getByRole("button", { name: "检查器" }).click();
    await dialog.getByRole("button", { name: "Agent" }).click();
    assert.equal(await dialog.getByRole("textbox", { name: "Agent 草稿" }).inputValue(), "草稿保留");
    await dialog.getByRole("button", { name: "原卷预览" }).click();
    await page.getByRole("heading", { name: "原卷预览" }).waitFor();
  } finally { await page.close(); }
});


test("current ruler specimen exposes the migrated paper preset and standalone preview", async () => {
  const page = await browser.newPage({ viewport: { width: 1440, height: 900 } });
  try {
    for (const href of ["?view=specimen&state=paper#ruler", "/preview/ruler?state=paper"]) {
      await page.goto(new URL(href, base).href);
      await page.locator('[data-stage-id="ruler"] [data-focus-paper-specimen]').waitFor();
      await page.getByRole("button", { name: "评分检查器" }).click();
      await page.getByRole("dialog").getByRole("textbox", { name: "当前答案评分" }).waitFor();
    }
  } finally { await page.close(); }
});


test("current scoped overlays retain class selection and confirmation", async () => {
  const page = await browser.newPage({ viewport: { width: 1440, height: 900 } });
  try {
    await page.goto(new URL("?view=specimen&state=classes#scoped-overlays", base).href);
    await page.getByRole("button", { name: "安排讲评" }).click();
    const dialog = page.getByRole("dialog", { name: "安排讲评" });
    await dialog.getByRole("button", { name: "选择班级" }).click();
    await page.getByRole("checkbox", { name: "八年级 2 班" }).check();
    await page.getByRole("button", { name: "应用班级" }).click();
    await dialog.getByRole("button", { name: "确认安排" }).click();
    await page.locator('[data-review-scope-summary]').getByText("八年级 1 班、八年级 2 班").waitFor();
  } finally { await page.close(); }
});
