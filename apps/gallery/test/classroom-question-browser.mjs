import assert from "node:assert/strict";
import { createRequire } from "node:module";
import { after, before, test } from "node:test";

const { chromium } = createRequire(import.meta.url)("playwright-core");
const base = process.env.GALLERY_URL ?? "http://127.0.0.1:5190";
const specimenId = "classroom-question";
let browser;

before(async () => {
  browser = await chromium.launch({ executablePath: process.env.GALLERY_CHROME_BIN });
});
after(async () => { await browser?.close(); });

test("the gallery, education category and index open the same numbered classroom question", async () => {
  const page = await browser.newPage({ viewport: { width: 1440, height: 960 } });
  try {
    await page.goto(base);
    const card = page.locator(`[data-library-card="${specimenId}"]`);
    const rail = page.getByRole("complementary", { name: "组件目录" });
    await card.waitFor();
    assert.equal(await card.locator("kbd").innerText(), "93");
    assert.equal(await card.locator("button,input,iframe").count(), 0);
    await card.click();
    await page.locator(`[data-stage-id="${specimenId}"] [data-stage-specimen]`).waitFor();
    assert.equal(new URL(page.url()).hash, "#" + specimenId);
    await page.goBack();
    await rail.getByRole("link", { name: /教育场景/ }).click();
    await card.waitFor();
    assert.equal(await card.locator("kbd").innerText(), "93");
    await card.click();
    await page.getByRole("heading", { name: "单选题讲评", exact: true }).waitFor();
    assert.equal(new URL(page.url()).hash, "#" + specimenId);
    await rail.getByRole("link", { name: /样例索引/ }).click();
    await rail.getByRole("link", { name: /题目与工作面/ }).click();
    const row = page.locator(`[data-specimen-index] tr[data-specimen-id="${specimenId}"]`);
    assert.equal(await row.getByRole("cell").first().innerText(), "93");
    await row.getByRole("link", { name: /单选题讲评/ }).click();
    await page.getByRole("group", { name: "预览画布工具栏" }).waitFor();
    assert.equal(new URL(page.url()).hash, "#" + specimenId);
  } finally {
    await page.close();
  }
});

test("revealing, concealing and changing a question keep the projected layers in sync", async () => {
  const page = await browser.newPage({ viewport: { width: 1440, height: 960 } });
  try {
    await page.goto(new URL(`?view=specimen#${specimenId}`, base).href);
    const stage = page.locator(`[data-stage-id="${specimenId}"] [data-stage-specimen]`);
    const toolbar = page.getByRole("group", { name: "预览画布工具栏" });
    const button = (name) => stage.getByRole("button", { name, exact: true });
    const solution = stage.getByText(/一般形式/);
    await stage.getByText(/二次项系数是多少/).waitFor();
    assert.equal(await solution.count(), 0);
    assert.ok(await button("上一题").isDisabled());
    await button("揭示答案").press("Enter");
    await button("收起答案").waitFor();
    assert.equal(await solution.count(), 0);
    await button("展开解析").press("Space");
    await solution.waitFor();
    await button("收起解析").click();
    await solution.waitFor({ state: "detached" });
    await button("收起答案").click();
    await button("展开解析").click();
    await solution.waitFor();
    await button("收起答案").click();
    await solution.waitFor({ state: "detached" });
    await button("展开解析").click();
    await button("下一题").press("Enter");
    await stage.getByText(/两根之和是多少/).waitFor();
    await button("揭示答案").waitFor();
    assert.equal(await solution.count(), 0);
    assert.ok(await button("下一题").isDisabled());
    await button("上一题").press("Space");
    await stage.getByText(/二次项系数是多少/).waitFor();
    await button("揭示答案").waitFor();
    await button("展开解析").click();
    await toolbar.getByRole("button", { name: "重置", exact: true }).click();
    await button("揭示答案").waitFor();
    assert.equal(await solution.count(), 0);
  } finally {
    await page.close();
  }
});
