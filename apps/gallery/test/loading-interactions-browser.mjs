import assert from "node:assert/strict";
import { createRequire } from "node:module";
import { after, before, test } from "node:test";

const { chromium } = createRequire(import.meta.url)("playwright-core");
const base = process.env.GALLERY_URL ?? "http://127.0.0.1:5188/";
let browser;

before(async () => { browser = await chromium.launch({ executablePath: process.env.GALLERY_CHROME_BIN }); });
after(async () => { await browser?.close(); });

async function scenario(width, hash, run) {
  const reducedMotion = width === 390 ? "reduce" : "no-preference";
  const page = await browser.newPage({
    viewport: { width, height: 844 },
    colorScheme: width === 390 ? "dark" : "light",
    reducedMotion,
  });
  page.setDefaultTimeout(6000);
  const start = new Date("2030-01-01T00:00:00Z");
  try {
    await page.clock.install({ time: start });
    await page.goto(new URL(hash, base).href);
    const demo = page.locator(hash);
    await demo.waitFor();
    await page.clock.pauseAt(new Date(start.getTime() + 60000));
    await run(page, demo, reducedMotion);
    assert.ok(await demo.evaluate((element) => element.scrollWidth <= element.clientWidth + 1));
  } finally {
    await page.close();
  }
}

for (const width of [1440, 390]) {
  test(`inline save keeps its layout, focus and submitted title at ${width}px`, () => scenario(width, "#inline-submission", async (page, demo, reducedMotion) => {
    const title = demo.getByRole("textbox", { name: "作业标题" });
    const save = demo.getByRole("button", { name: "保存草稿", exact: true });
    const busy = demo.getByRole("button", { name: "正在保存", exact: true });
    const status = demo.getByRole("status");
    await title.fill("第一版标题");
    const idleBounds = await save.boundingBox();
    await save.press("Enter");
    assert.equal((await busy.boundingBox()).width, idleBounds.width);
    assert.equal(await busy.getAttribute("aria-busy"), "true");
    assert.ok(await busy.evaluate((element) => document.activeElement === element));
    const indicator = busy.locator('[data-slot="button-loading-indicator"]');
    assert.deepEqual(await indicator.evaluate((element) => [element.querySelectorAll("circle").length, getComputedStyle(element).animationName]),
      [3, reducedMotion === "reduce" ? "none" : "ole-waiting"]);
    await page.clock.runFor(500);
    await title.fill("保存期间的新标题");
    await demo.locator("form").evaluate((form) => form.requestSubmit());
    await page.clock.runFor(500);
    assert.equal(await status.innerText(), "标题已修改，等待保存。");
    assert.equal(await title.inputValue(), "保存期间的新标题");

    await save.press("Enter");
    await page.clock.runFor(1000);
    assert.equal(await status.innerText(), "草稿已保存。");
    assert.ok(await save.evaluate((element) => document.activeElement === element));
  }));

  test(`Agent waits, streams and resolves a static approval at ${width}px`, () => scenario(width, "#agent-loading", async (page, demo, reducedMotion) => {
    const run = demo.getByRole("button", { name: "运行 Agent 示例" });
    const status = demo.locator("[data-agent-phase]");
    const message = demo.locator('[data-slot="ai-message-body"]');
    await run.press("Enter");
    assert.equal(await status.innerText(), "正在等待 Agent 响应");
    assert.equal(await message.count(), 0);
    assert.equal(await status.locator("svg").evaluate((icon) => getComputedStyle(icon).animationName),
      reducedMotion === "reduce" ? "none" : "ole-waiting");
    await page.clock.runFor(1400);
    assert.equal(await status.innerText(), "Agent 正在输出");
    assert.equal(await status.locator("svg").count(), 0);
    assert.equal(await message.innerText(), "课堂练习草案：");
    for (let chunk = 0; chunk < 3; chunk += 1) await page.clock.runFor(650);
    assert.match(await message.innerText(), /哪一条变化更快/);
    assert.ok(await demo.getByText("等待教师确认", { exact: true }).isVisible());
    assert.equal(await demo.locator(".animate-waiting").count(), 0);
    await demo.getByRole("button", { name: width === 390 ? "拒绝草案" : "批准草案" }).press("Enter");
    assert.equal(await status.innerText(), width === 390 ? "教师已拒绝练习草案。" : "教师已批准练习草案。");
    assert.ok(await status.evaluate((element) => document.activeElement === element));
    await run.press("Enter");
    assert.equal(await message.count(), 0);
    assert.equal(await status.innerText(), "正在等待 Agent 响应");
  }));
}
