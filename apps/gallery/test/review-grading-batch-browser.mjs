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

async function choose(page, label, option) {
  await page.getByRole("combobox", { name: label, exact: true }).click();
  await page.getByRole("option", { name: option, exact: true }).click();
}

for (const width of [390, 1440]) {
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
