import assert from "node:assert/strict";
import { createRequire } from "node:module";
import { mkdir, writeFile } from "node:fs/promises";
import { resolve } from "node:path";
import { fileURLToPath } from "node:url";
import { before, after, test } from "node:test";
import { preview } from "vite";

const { chromium } = createRequire(import.meta.url)("playwright-core");
const root = fileURLToPath(new URL("../", import.meta.url));
const evidence = process.env.GALLERY_EVIDENCE_DIR;
let server, base, browser;
const findings = [];

before(async () => {
  if (evidence) await mkdir(evidence, { recursive: true });
  server = await preview({ root, logLevel: "error", preview: { host: "127.0.0.1", port: 0, strictPort: true, open: false } });
  base = "http://127.0.0.1:" + server.httpServer.address().port;
  browser = await chromium.launch({ executablePath: process.env.GALLERY_CHROME_BIN });
});
after(async () => {
  try {
    if (evidence && browser) await writeFile(resolve(evidence, "browser.json"), JSON.stringify({ chrome: browser.version(), base, findings }, null, 2) + "\n");
    await browser?.close();
  } finally { await server?.close(); }
});

async function scene(path, label, run) {
  const page = await browser.newPage({ viewport: { width: 1440, height: 900 } });
  page.setDefaultTimeout(7000);
  const errors = [];
  page.on("console", msg => { if (msg.type() === "error") errors.push(msg.text()); });
  page.on("pageerror", err => errors.push(err.message));
  try {
    assert.equal((await page.goto(new URL(path, base).href)).status(), 200);
    const area = page.locator("[data-stage-specimen]").first();
    await area.waitFor();
    const surface = page.locator("[data-gallery-ui-version]").first();
    const binding = await surface.evaluate(node => ({
      version: node.dataset.galleryUiVersion, revision: node.dataset.galleryRevision, kind: node.dataset.galleryRevisionKind,
      packages: JSON.parse(node.dataset.galleryPackageProvenance),
    }));
    assert.equal(binding.version, "0.10.0");
    if (process.env.GALLERY_EXPECTED_COMMIT) {
      assert.equal(binding.revision, process.env.GALLERY_EXPECTED_COMMIT);
      assert.equal(binding.kind, "source");
    }
    if (process.env.GALLERY_EXPECT_PACKED === "1")
      assert.ok(binding.packages.every(pkg => pkg.mode === "artifact" && pkg.verified === true));
    const result = await run(page, area);
    if (evidence) await page.screenshot({ path: resolve(evidence, label + ".png"), animations: "disabled" });
    assert.deepEqual(errors, []);
    findings.push({ label, path, binding, result, errors });
  } finally { await page.close(); }
}

test("#1 bare dock: overflow, single submit, missing reference and domain guard produce only host announcements", () =>
  scene("/preview/ai-teaching-input?state=dock", "01-dock", async (page, area) => {
    const dock = area.locator('form[data-composer-appearance="dock"]');
    await dock.waitFor();
    const send = dock.getByRole("button", { name: "发送", exact: true });
    await dock.getByRole("button", { name: "查看其余 2 项范围" }).click();
    await page.getByText("随堂诊断与授课范围说明", { exact: true }).waitFor();
    await page.keyboard.press("Escape");
    await send.click();
    const notice = area.locator(":scope > p[role=status]");
    assert.equal(await notice.textContent(), "已接收第 1 次提交");
    await area.getByRole("button", { name: "模拟引用失效" }).click();
    const check = async text => {
      const inline = dock.locator("p").filter({ hasText: text });
      await inline.waitFor();
      assert.equal(await inline.evaluate(node => !!node.closest('[role="status"],[role="alert"],[aria-live="polite"],[aria-live="assertive"]')), false);
      assert.equal(await area.locator('[role="status"],[role="alert"],[aria-live="polite"],[aria-live="assertive"]').filter({ hasText: text }).count(), 1);
    };
    await check("引用不可用");
    assert.ok(await send.isDisabled());
    await area.getByRole("button", { name: "恢复引用" }).click();
    await area.getByRole("button", { name: "模拟教师提交守卫" }).click();
    await send.click();
    await check("请核对评分依据");
    assert.equal(await notice.textContent(), "提交受阻，请核对评分依据");
    await area.getByRole("button", { name: "返回公共输入坞" }).click();
    await send.click();
    assert.equal(await notice.textContent(), "已接收第 2 次提交");
    return { successfulSubmissions: 2, blockedDispatches: 0, liveOwnersPerError: 1 };
  }));
test("#1 original teacher conversation sample remains accessible", () => scene("/preview/ai-teaching-input?state=draft", "01-conversation", async (_page, area) => {
  await area.locator('form[data-composer-appearance="conversation"] [data-slot="composer-input"]').waitFor();
  return "conversation";
}));
test("#50 silent stream keeps visible state, bounds and scrolls details, appends without transition", () =>
  scene("/preview/ai-trace?state=contained", "50-contained", async (page, area) => {
    const trace = area.locator('[data-slot="ai-execution-trace"]');
    const panel = trace.locator('[data-slot="collapsible-panel"]');
    await panel.waitFor();
    const detail = panel.locator(":scope > div");
    await detail.locator("li").last().waitFor({ state: "attached" });
    assert.equal(await trace.locator('[aria-live="polite"],[role="status"],[role="alert"]').count(), 0);
    assert.match(await trace.innerText(), /思考中/);
    const count = await detail.locator("li").count();
    const scroll = await detail.evaluate(node => {
      node.scrollTop = 32;
      return { height: node.clientHeight, scrollHeight: node.scrollHeight, scrollTop: node.scrollTop, overflow: getComputedStyle(node).overflowY };
    });
    assert.ok(scroll.height > 0 && scroll.scrollHeight > scroll.height && scroll.scrollTop > 0 && scroll.overflow === "auto", JSON.stringify(scroll));
    await area.getByRole("button", { name: "推进一步" }).click();
    assert.equal(await detail.locator("li").count(), count + 1);
    await page.waitForFunction(() => getComputedStyle(document.querySelector('[data-slot="collapsible-panel"]')).transitionProperty === "none");
    const toggle = trace.locator('[data-slot="ai-trace-trigger"]');
    await toggle.click(); assert.equal(await toggle.getAttribute("aria-expanded"), "false");
    await toggle.click(); assert.equal(await toggle.getAttribute("aria-expanded"), "true");
    return { scroll, initialRows: count, updatedRows: count + 1, transition: "none", politeOwners: 0 };
  }));
for (const [state, variant] of [["running", "subtle"], ["plan", "card"]]) {
  test("#50 preserves " + variant + " and default polite status", () => scene("/preview/ai-trace?state=" + state, "50-" + variant, async (_page, area) => {
    const trace = area.locator('[data-slot="ai-trace"][data-variant="' + variant + '"]');
    assert.equal(await trace.locator('[aria-live="polite"]').innerText(), "思考中");
    return variant;
  }));
}
