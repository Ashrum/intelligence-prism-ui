import assert from "node:assert/strict";
import { createRequire } from "node:module";
import { after, before, test } from "node:test";

const { chromium } = createRequire(import.meta.url)("playwright-core");
const fixture = new URL(process.env.GALLERY_URL ?? "http://127.0.0.1:5188/");
fixture.searchParams.set("fixture", "ai-original-attachment");
fixture.hash = "";
const sharedName = "分组观察.txt";
const longName = "一次函数课堂讨论与各小组课后复盘补充记录.txt";
const firstText = "课前观察：先猜想斜率变化时直线会怎样转动。";
const revisedText = "课后验证：截距相同时，两条直线在纵轴相交。";
const extraText = "小组复盘：用第二组数据复查了交点的位置。";
let browser;

before(async () => { browser = await chromium.launch({ executablePath: process.env.GALLERY_CHROME_BIN }); });
after(async () => { await browser?.close(); });

const named = (scope, name) => scope.getByRole("button", { name, exact: true });
async function focused(node) {
  const target = await node.elementHandle();
  try { await node.page().waitForFunction((el) => el === document.activeElement, target, { timeout: 3000 }); }
  finally { await target.dispose(); }
}
const describedVersion = (node) => node.evaluate((el) => document.getElementById(el.getAttribute("aria-describedby"))?.textContent);

for (const [width, colorScheme] of [[1440, "light"], [390, "dark"]]) {
  test(`原消息同名附件按版本预览、逐项撤权并精确回焦（${width}px）`, async () => {
    const page = await browser.newPage({ viewport: { width, height: 850 }, colorScheme });
    try {
      page.setDefaultTimeout(6000);
      const errors = [];
      page.on("pageerror", (error) => errors.push(error.message));
      await page.goto(fixture.href);
      const beforeClass = page.getByRole("article", { name: "课前材料" });
      const afterClass = page.getByRole("article", { name: "课后订正" });
      const initial = named(beforeClass, sharedName);
      const revised = named(afterClass, sharedName);
      const pane = page.getByRole("region", { name: "原消息附件预览" });
      assert.equal(await describedVersion(initial), "V1");
      assert.equal(await describedVersion(revised), "V2");
      const metadataOnly = afterClass.getByRole("listitem").filter({ hasText: "课堂访谈整理.txt" });
      await metadataOnly.getByText("暂不可预览", { exact: true }).waitFor();
      assert.equal(await metadataOnly.getByRole("button").count(), 0);

      await initial.focus();
      await page.keyboard.press("Space");
      await pane.getByText(firstText, { exact: true }).waitFor();
      await pane.getByText("课前材料 · V1", { exact: true }).waitFor();
      await named(pane, "回到原消息").click();
      await focused(initial);

      await revised.focus();
      await page.keyboard.press("Enter");
      await pane.getByText(revisedText, { exact: true }).waitFor();
      await pane.getByText("课后订正 · V2", { exact: true }).waitFor();
      await focused(pane.getByRole("heading", { name: sharedName }));
      assert.equal(await named(pane, "上一份附件").isDisabled(), true);
      assert.equal(await named(pane, "导出原件").count(), 0);
      await named(page, "授予导出许可").click();
      await named(pane, "导出原件").click();
      await pane.getByRole("status").filter({ hasText: "分组观察.txt（V2）" }).waitFor();
      await named(page, "撤销导出许可").click();
      assert.equal(await named(pane, "导出原件").count(), 0);

      await named(pane, "下一份附件").click();
      await pane.getByText(extraText, { exact: true }).waitFor();
      await focused(pane.getByRole("heading", { name: longName }));
      assert.equal(await named(pane, "下一份附件").isDisabled(), true);
      const longHeading = pane.getByRole("heading", { name: longName });
      assert.ok(await longHeading.evaluate((el) => el.scrollWidth <= el.clientWidth + 1));
      await named(pane, "回到原消息").click();
      await focused(revised);

      await revised.click();
      await named(page.locator('[data-slot="sandbox-controls"]'), "撤销此附件读取权限").click();
      await pane.waitFor({ state: "hidden" });
      await focused(afterClass);
      assert.equal(await named(afterClass, sharedName).count(), 0);
      assert.equal(await afterClass.getByText("V2", { exact: true }).count(), 0);
      const hiddenItem = afterClass.getByRole("listitem").filter({ hasText: "附件不可用" });
      assert.equal(await hiddenItem.innerText(), "附件不可用");
      assert.doesNotMatch(await hiddenItem.innerHTML(), /group-notes|分组观察|V2/);
      assert.equal(await initial.isVisible(), true);
      await named(page, "恢复单项读取").click();
      assert.equal(await describedVersion(revised), "V2");
      assert.equal(await pane.count(), 0);
      assert.ok(await page.evaluate(() => document.documentElement.scrollWidth <= document.documentElement.clientWidth + 1));
      assert.deepEqual(errors, []);
    } finally { await page.close(); }
  });
}

test("过期的读取结果在切换、撤权和关闭后失效", async () => {
  const page = await browser.newPage({ viewport: { width: 390, height: 850 } });
  try {
    const start = Date.UTC(2030, 1, 1);
    await page.clock.install({ time: new Date(start) });
    await page.goto(fixture.href);
    const owner = page.getByRole("article", { name: "课后订正" });
    const original = page.getByRole("article", { name: "课前材料" });
    const pane = page.getByRole("region", { name: "原消息附件预览" });
    const loading = pane.getByRole("heading", { name: "正在加载预览", exact: true });
    await named(owner, sharedName).waitFor();
    await page.clock.pauseAt(new Date(start + 60000));
    const dispatch = (button) => button.dispatchEvent("click");

    await dispatch(named(owner, sharedName));
    await loading.waitFor();
    await page.clock.runFor(210);
    await dispatch(named(pane, "下一份附件"));
    await page.clock.runFor(130);
    assert.equal(await loading.isVisible(), true);
    assert.equal(await pane.getByText(revisedText, { exact: true }).count(), 0);
    await page.clock.runFor(220);
    await pane.getByText(extraText, { exact: true }).waitFor();

    await dispatch(named(pane, "上一份附件"));
    await loading.waitFor();
    await page.clock.runFor(210);
    await dispatch(named(page.locator('[data-slot="sandbox-controls"]'), "撤销此附件读取权限"));
    await dispatch(named(original, sharedName));
    await page.clock.runFor(130);
    assert.equal(await loading.isVisible(), true);
    assert.equal(await pane.getByText(revisedText, { exact: true }).count(), 0);
    await dispatch(named(pane, "回到原消息"));
    assert.equal(await pane.count(), 0);
    // The clock is paused; restoration has to finish in the commit before another opening.
    assert.ok(await named(original, sharedName).evaluate((el) => el === document.activeElement));
    assert.equal(await named(owner, sharedName).count(), 0);

    await dispatch(named(owner, longName));
    await page.clock.runFor(20);
    assert.ok(await pane.getByRole("heading", { name: longName }).evaluate((el) => el === document.activeElement));
    await loading.waitFor();
    await dispatch(named(page, "撤销读取权限"));
    await page.clock.runFor(500);
    assert.equal(await pane.count(), 0);
    await page.getByRole("heading", { name: "无权读取原消息附件" }).waitFor();
    assert.equal(await named(page, sharedName).count(), 0);
  } finally { await page.close(); }
});
