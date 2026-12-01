import assert from "node:assert/strict";
import { createRequire } from "node:module";
import { after, before, test } from "node:test";

// NODE_PATH=/path/to/node_modules GALLERY_URL=http://127.0.0.1:5371/ \
// GALLERY_CHROME_BIN=/path/to/chromium node --test apps/gallery/test/filter-list-bulk-browser.mjs
const { chromium } = createRequire(import.meta.url)("playwright-core");
const url = new URL(process.env.GALLERY_URL ?? "http://127.0.0.1:5371/");
url.hash = "filter-list-bulk";
let browser;

before(async () => {
  browser = await chromium.launch({ executablePath: process.env.GALLERY_CHROME_BIN });
});
after(async () => { await browser?.close(); });

async function scenario(t, run) {
  const context = await browser.newContext({ viewport: { width: 1100, height: 800 } });
  t.after(() => context.close());
  const page = await context.newPage();
  const errors = [];
  page.on("pageerror", (error) => errors.push(error.message));
  page.setDefaultTimeout(5000);
  await page.goto(url.href);
  const fixture = page.locator("#filter-list-bulk");
  await fixture.waitFor();
  const button = (name) => fixture.getByRole("button", { name, exact: true });
  const checkbox = (name) => fixture.getByRole("checkbox", { name, exact: true });
  const see = (text) => fixture.getByText(text, { exact: true }).waitFor();
  const selection = (count) => see(`当前筛选内的已选作业 · 已选 ${count} 项`);
  const summary = (ok, failed, uncertain) => see(`本批次成功 ${ok} 项，失败 ${failed} 项，待核对 ${uncertain} 项。`);
  const request = (operation, ids) => see(`本次样例请求：${operation} · ${ids.join("、")}`);
  await run({ page, fixture, button, checkbox, see, selection, summary, request });
  assert.deepEqual(errors, []);
}

test("keyboard activation retains focus and clearing selection returns to the page checkbox", (t) =>
  scenario(t, async ({ page, button, checkbox, selection }) => {
    async function hasFocus(control) {
      return control.evaluate(async (element) => {
        await new Promise((done) => requestAnimationFrame(() => requestAnimationFrame(done)));
        return element === document.activeElement;
      });
    }
    const add = button("添加条件");
    await add.focus();
    await page.keyboard.press("Enter");
    await page.getByRole("combobox", { name: "字段" }).waitFor();
    await page.keyboard.press("Escape");
    await page.waitForFunction(() => document.activeElement?.textContent?.trim() === "添加条件");
    const row = checkbox("选择 一次函数图像");
    const all = checkbox("选择本页作业");
    await row.focus();
    await page.keyboard.press("Space");
    await selection(1);
    const rowRetainedFocus = await hasFocus(row);
    assert.equal(await all.getAttribute("aria-checked"), "mixed");
    await all.focus();
    await page.keyboard.press("Space");
    await selection(3);
    const headerRetainedFocus = await hasFocus(all);
    await button("清除选择").focus();
    await page.keyboard.press("Enter");
    await button("清除选择").waitFor({ state: "hidden" });
    assert.deepEqual({
      rowRetainedFocus, headerRetainedFocus, focusAfterClear: await hasFocus(all),
    }, { rowRetainedFocus: true, headerRetainedFocus: true, focusAfterClear: true });
  }));

test("page selection is local to the page, cross-page selections retain stable IDs", (t) =>
  scenario(t, async ({ button, checkbox, see, selection, request }) => {
    const all = checkbox("选择本页作业");
    await all.click();
    await selection(3);
    await button("下一页").click();
    await see("第 2 / 2 页");
    assert.equal(await all.isChecked(), false);
    const last = checkbox("选择 用图表记录气温");
    assert.equal(await last.isChecked(), false);
    await all.click();
    await selection(4);
    await button("上一页").click();
    assert.equal(await all.isChecked(), true);
    await all.click();
    await selection(1);
    await button("下一页").click();
    assert.equal(await last.isChecked(), true);
    await button("上一页").click();
    await checkbox("选择 统计图的选择").click();
    await selection(2);
    await button("批量复核").click();
    await request("批量复核", ["A04", "A02"]);
  }));

test("partial results retry only failed IDs and look up the original receipt for unconfirmed IDs", (t) =>
  scenario(t, async ({ fixture, button, checkbox, summary, request }) => {
    await checkbox("选择本页作业").click();
    await button("批量复核").click();
    await request("批量复核", ["A01", "A02", "A03"]);
    assert.equal(await button("批量复核").isEnabled(), false);
    await summary(1, 1, 1);
    await fixture.getByText("逐项回执", { exact: true }).click();
    const status = (title) => fixture.getByRole("listitem").filter({ hasText: title });
    assert.match(await status("一次函数图像").innerText(), /成功/);
    assert.match(await status("统计图的选择").innerText(), /失败.*服务繁忙/);
    assert.match(await status("水的三态观察").innerText(), /待核对.*等待原批次/);
    await button("仅重试失败项").click();
    await request("重试失败项", ["A02"]);
    await summary(2, 0, 1);
    await button("仅重试失败项").waitFor({ state: "hidden" });
    assert.match(await status("水的三态观察").innerText(), /待核对/);
    await button("查询待核对项").click();
    await request("查询原回执", ["A03"]);
    await summary(3, 0, 0);
    await button("查询待核对项").waitFor({ state: "hidden" });
    assert.match(await status("水的三态观察").innerText(), /成功/);
  }));

test("changing the filter during submission preserves the submitted IDs and clears the new scope selection", (t) =>
  scenario(t, async ({ page, fixture, button, checkbox, see, selection, summary, request }) => {
    await button("添加条件").click();
    await page.getByRole("combobox", { name: "条件值" }).click();
    await page.getByRole("option", { name: "科学", exact: true }).click();
    await page.getByRole("button", { name: "应用条件", exact: true }).click();
    await see("共 2 项作业");
    await button("保存当前条件").click();
    await button("清空条件").click();
    await see("共 4 项作业");
    await checkbox("选择本页作业").click();
    // Pause the sample's response clock to exercise a real in-flight scope change.
    const start = new Date("2026-12-01T02:00:00Z");
    await page.clock.install({ time: start });
    await page.clock.pauseAt(new Date(start.getTime() + 1000));
    await button("批量复核").press("Enter");
    await request("批量复核", ["A01", "A02", "A03"]);
    await button("恢复已保存条件").press("Enter");
    await see("共 2 项作业");
    await see("当前筛选内的已选作业 · 已选 0 项 · 处理中");
    await page.clock.runFor(1000);
    await summary(1, 1, 1);
    assert.equal(await checkbox("选择本页作业").isChecked(), false);
    await fixture.getByText("逐项回执", { exact: true }).press("Enter");
    const receipts = fixture.getByRole("listitem");
    for (const title of ["一次函数图像", "统计图的选择", "水的三态观察"]) {
      await receipts.filter({ hasText: title }).waitFor();
    }
    assert.equal(await receipts.filter({ hasText: "用图表记录气温" }).count(), 0);
    await checkbox("选择 用图表记录气温").press("Space");
    await selection(1);
    await button("批量复核").press("Enter");
    await request("批量复核", ["A04"]);
    await page.clock.runFor(1000);
    await summary(1, 0, 0);
  }));
