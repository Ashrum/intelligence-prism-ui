import assert from "node:assert/strict";
import { createRequire } from "node:module";
import { after, before, test } from "node:test";

// Set GALLERY_URL to an isolated Gallery preview and GALLERY_CHROME_BIN to Chrome.
const { chromium } = createRequire(import.meta.url)("playwright-core");
const base = new URL(process.env.GALLERY_URL ?? "http://127.0.0.1:5371/");
let browser;

before(async () => { browser = await chromium.launch({ executablePath: process.env.GALLERY_CHROME_BIN }); });
after(async () => { await browser?.close(); });

const button = (scope, name) => scope.getByRole("button", { name, exact: true });
const text = (scope, value) => scope.getByText(value, { exact: true });
const gradingScore = (page) => page.getByLabel("改判得分", { exact: true });
const gradingReason = (page) => page.getByLabel("改判理由", { exact: true });
const leaveDialog = (page) => page.getByRole("alertdialog", { name: "离开编辑？" });

async function choose(page, label, option) {
  await page.getByRole("combobox", { name: label, exact: true }).click();
  await page.getByRole("option", { name: option, exact: true }).click();
}

async function scenario(t, route, width = 1440) {
  const context = await browser.newContext({ viewport: { width, height: 900 }, reducedMotion: "reduce" });
  const page = await context.newPage();
  page.setDefaultTimeout(5000);
  const errors = [];
  page.on("pageerror", ({ message }) => errors.push(message));
  t.after(async () => {
    await context.close();
    assert.deepEqual(errors, []);
  });
  await page.goto(new URL(route, base).href);
  await page.getByRole("main").waitFor();
  return page;
}

async function focused(page, locator) {
  const element = await locator.elementHandle();
  await page.waitForFunction((target) => document.activeElement === target, element);
}

async function startGrading(page, score, reason) {
  await button(page, "接管并改判").press("Enter");
  await focused(page, gradingScore(page));
  await gradingScore(page).fill(score);
  await gradingReason(page).fill(reason);
}

test("a failed grading draft survives cancel; a confirmed receipt and withdrawal remain on the same answer version", async (t) => {
  const page = await scenario(t, "?fixture=grading");
  const reason = "按第二评分点复核";
  await startGrading(page, "99", reason);
  await button(page, "保存改判").click();
  await text(page, "分数须在 0 至 10 分之间。").waitFor();
  assert.equal(await gradingScore(page).inputValue(), "99");
  assert.equal(await text(page, "人工已核验").count(), 0);

  await gradingScore(page).fill("6");
  const simulate = page.getByRole("checkbox", { name: "演示保存失败" });
  await simulate.check();
  await button(page, "保存改判").click();
  await text(page, "本次改判未保存，已保留草稿。").waitFor();
  await choose(page, "布局夹具", "清单");
  await leaveDialog(page).waitFor();
  assert.equal(await leaveDialog(page).count(), 1);
  await button(leaveDialog(page), "继续编辑").press("Enter");
  await leaveDialog(page).waitFor({ state: "hidden" });
  await focused(page, page.getByRole("combobox", { name: "布局夹具" }));
  assert.equal(new URL(page.url()).searchParams.get("fixture"), "grading");
  assert.equal(await gradingScore(page).inputValue(), "6");
  assert.equal(await gradingReason(page).inputValue(), reason);
  await text(page, "本次改判未保存，已保留草稿。").waitFor();

  await simulate.uncheck();
  await gradingScore(page).fill("0");
  await button(page, "保存改判").evaluate((action) => { action.click(); action.click(); });
  const receipt = page.getByRole("group", { name: "人工核验回执" });
  await focused(page, receipt);
  await page.keyboard.press("Tab");
  await focused(page, button(receipt, "撤回改判"));
  const saved = receipt.getByRole("listitem").filter({ has: page.getByRole("heading", { name: "改判记录 1", exact: true }) });
  assert.match(await saved.innerText(), /第 6 题 · 答案 01 · v1[\s\S]*核验人\s*演示教师[\s\S]*改判得分\s*0 分/);
  assert.ok(Number.isFinite(Date.parse(await saved.locator("time").getAttribute("datetime"))));
  assert.equal(await receipt.getByRole("listitem").count(), 1);
  await choose(page, "布局夹具", "清单");
  await page.waitForURL(/fixture=list/);
  await choose(page, "布局夹具", "AI 批阅");
  await text(page, "当前得分 0 / 10 分。").waitFor();
  await text(page, "人工已核验").waitFor();
  assert.match(await saved.innerText(), new RegExp(reason));

  await button(page, "撤回改判").evaluate((action) => { action.click(); action.click(); });
  await text(page, "已撤回改判，原记录仍可查阅。").waitFor();
  await text(page, "当前得分 8 / 10 分。").waitFor();
  const withdrawn = receipt.getByRole("listitem").filter({ hasText: "撤回记录 2" });
  assert.match(await withdrawn.innerText(), /答案 01 · v1[\s\S]*撤回人\s*演示教师[\s\S]*恢复得分\s*8 分/);
  assert.match(await saved.innerText(), new RegExp(reason));
  assert.equal(await text(page, "人工已核验").count(), 0);
  await page.reload();
  await text(page, "已撤回改判，原记录仍可查阅。").waitFor();
  assert.equal(await receipt.getByRole("listitem").count(), 2);
  const styling = await text(page, "AI 建议 8 分。规则校验范围为得分区间。").evaluate((element) => getComputedStyle(element).fontVariantNumeric);
  assert.match(styling, /tabular-nums/);

  await page.evaluate(() => sessionStorage.setItem("ole-gallery-grading:answer-01:v1", "invalid"));
  await page.reload();
  await text(page, "当前得分 8 / 10 分。").waitFor();
  assert.equal(await receipt.count(), 0);
});

for (const width of [390, 1440]) {
  test(`a grading side link keeps its native destination after the leave guard at ${width}px`, async (t) => {
    const page = await scenario(t, "?fixture=grading", width);
    await startGrading(page, "10", "保留本题编辑");
    if (width === 390) await button(page, "导航").click();
    const navigation = page.getByRole("navigation", { name: "工作台布局" });
    const link = navigation.getByRole("link", { name: "清单", exact: true });
    assert.equal(await link.getAttribute("href"), "?fixture=list");
    await link.press("Enter");
    await leaveDialog(page).waitFor();
    await page.keyboard.press("Escape");
    await leaveDialog(page).waitFor({ state: "hidden" });
    await focused(page, link);
    assert.equal(await gradingScore(page).inputValue(), "10");
    assert.equal(await gradingReason(page).inputValue(), "保留本题编辑");
    await link.press("Enter");
    await button(leaveDialog(page), "放弃修改").click();
    await page.waitForURL(/fixture=list/);
    await choose(page, "布局夹具", "AI 批阅");
    await button(page, "接管并改判").press("Enter");
    assert.equal(await gradingScore(page).inputValue(), "8");
    assert.equal(await gradingReason(page).inputValue(), "");
  });

  test(`the score inspector rejects empty, malformed and out-of-range values at ${width}px`, async (t) => {
    const page = await scenario(t, "?fixture=focus", width);
    if (width === 390) await button(page, "辅助").click();
    const inspector = page.getByRole("region", { name: "评分检查器" });
    const score = inspector.getByLabel("当前答案评分", { exact: true });
    const save = button(inspector, "保存评分");
    for (const [value, error] of [
      ["", "请输入分数。"], ["七", "请输入有效的数字。"], ["−1", "分数须在 0 至 10 分之间。"], ["99", "分数须在 0 至 10 分之间。"],
    ]) {
      await score.fill(value);
      await save.click();
      await text(inspector, error).waitFor();
      assert.equal(await score.inputValue(), value);
      assert.equal(await score.getAttribute("aria-invalid"), "true");
      assert.equal(await inspector.locator("output").count(), 0);
    }
    for (const value of ["0", "10"]) {
      await score.fill(value);
      await save.click();
      const receipt = text(inspector, `已保存 ${value} 分`);
      await receipt.waitFor();
      assert.match(await receipt.evaluate((element) => getComputedStyle(element).fontVariantNumeric), /tabular-nums/);
    }
    await score.fill("101");
    await save.click();
    await text(inspector, "分数须在 0 至 10 分之间。").waitFor();
    await text(inspector, "已保存 10 分").waitFor();
  });
}

test("canceling a browser reload or Back keeps a grading draft; confirming Back leaves the scene", async (t) => {
  const page = await scenario(t, "?fixture=list");
  await page.goto(new URL("?fixture=grading", base).href);
  await startGrading(page, "6.5", "浏览器离开保护");
  for (const action of ["reload", "back"]) {
    const prompt = page.waitForEvent("dialog");
    await page.evaluate((next) => setTimeout(() => {
      if (next === "reload") window.location.reload();
      else window.history.back();
    }, 0), action);
    const dialog = await prompt;
    assert.equal(dialog.type(), "beforeunload");
    await dialog.dismiss();
    assert.equal(new URL(page.url()).searchParams.get("fixture"), "grading");
    assert.equal(await gradingScore(page).inputValue(), "6.5");
    assert.equal(await gradingReason(page).inputValue(), "浏览器离开保护");
  }
  const prompt = page.waitForEvent("dialog");
  await page.evaluate(() => setTimeout(() => window.history.back(), 0));
  const dialog = await prompt;
  assert.equal(dialog.type(), "beforeunload");
  await dialog.accept();
  await page.waitForURL(/fixture=list/);
});

test("two batches keep their own receipts and pass only the original failed or unconfirmed IDs to recovery", async (t) => {
  const page = await scenario(t, "#filter-list-bulk", 1100);
  const fixture = page.locator("#filter-list-bulk");
  const all = fixture.getByRole("checkbox", { name: "选择本页作业" });
  const submit = button(fixture, "批量复核");
  const request = fixture.locator("[data-batch-request]");
  const duplicate = (action) => action.evaluate((element) => { element.click(); element.click(); });
  const summary = (successful, failed, unconfirmed) => text(fixture, `本批次成功 ${successful} 项，失败 ${failed} 项，待核对 ${unconfirmed} 项。`).waitFor();
  await all.click();
  await duplicate(submit);
  await summary(1, 1, 1);
  assert.equal(await request.getAttribute("data-batch-request"), "B01:submit:A01@v1,A02@v1,A03@v1");
  assert.equal(await all.isEnabled(), false);
  assert.equal(await text(fixture, "已在批次 B01 受理").count(), 3);

  await button(fixture, "下一页").click();
  await all.click();
  await submit.click();
  await summary(1, 0, 0);
  assert.equal(await request.getAttribute("data-batch-request"), "B02:submit:A04@v1");
  await choose(page, "批次回执", "批次 B01 · A01、A02、A03");
  await summary(1, 1, 1);
  await text(fixture, "逐项回执").click();
  const row = (id) => fixture.getByRole("listitem").filter({ hasText: id });
  assert.match(await row("A01").innerText(), /v1\s+成功/);
  assert.match(await row("A02").innerText(), /v1\s+失败/);
  assert.match(await row("A03").innerText(), /v1\s+待核对/);

  await duplicate(button(fixture, "仅重试失败项"));
  await summary(2, 0, 1);
  assert.equal(await request.getAttribute("data-batch-request"), "B01:retry:A02@v1");
  assert.match(await row("A03").innerText(), /待核对/);
  await duplicate(button(fixture, "查询待核对项"));
  await summary(3, 0, 0);
  assert.equal(await request.getAttribute("data-batch-request"), "B01:query:A03@v1");
  assert.match(await row("A01").innerText(), /成功/);
  assert.match(await row("A03").innerText(), /成功/);
  await choose(page, "批次回执", "批次 B02 · A04");
  await summary(1, 0, 0);
  assert.match(await row("A04").innerText(), /成功/);
  assert.equal(await row("A03").count(), 0);
});
