// Run after the Gallery build, with the same Chrome tooling as the Composer suite.
import assert from "node:assert/strict";
import { mkdir } from "node:fs/promises";
import { createRequire } from "node:module";
import { after, before, test } from "node:test";
import { join } from "node:path";
import { fileURLToPath } from "node:url";
import { preview } from "vite";

const { chromium } = createRequire(import.meta.url)("playwright-core");
let server;
let browser;
let url;

before(async () => {
  server = await preview({
    logLevel: "error",
    root: fileURLToPath(new URL("../", import.meta.url)),
    preview: { host: "127.0.0.1", port: 0, strictPort: true, open: false },
  });
  url = server.resolvedUrls.local[0];
  browser = await chromium.launch({ executablePath: process.env.GALLERY_CHROME_BIN });
});

after(async () => {
  await browser?.close();
  await server?.close();
});

for (const theme of ["light", "dark"]) {
  test(`OTPField · 4-2-2 numeric keyboard, paste, errors and completion at 390px (${theme})`, async t => {
    const page = await browser.newPage({ viewport: { width: 390, height: 844 }, colorScheme: theme });
    t.after(() => page.close());
    const errors = [];
    page.on("pageerror", error => errors.push(error.message));
    page.on("console", message => { if (message.type() === "error") errors.push(message.text()); });
    page.setDefaultTimeout(7000);
    await page.goto(new URL(`/preview/input?state=otp&canvas-theme=${theme}`, url).href);
    const root = page.locator(`[data-ole-context="${theme}"] [data-slot="otp-field"]`);
    const inputs = root.locator('[data-slot="otp-field-input"]');
    const digits = () => inputs.evaluateAll(nodes => nodes.map(node => node.value).join(""));
    const paste = text => inputs.first().evaluate((el, value) => {
      const data = new DataTransfer();
      data.setData("text/plain", value);
      el.dispatchEvent(new ClipboardEvent("paste", { clipboardData: data, bubbles: true, cancelable: true }));
    }, text);
    await root.waitFor();
    assert.equal(await inputs.count(), 8);
    assert.deepEqual(await root.locator('[data-slot="otp-field-group"]').evaluateAll(groups =>
      groups.map(group => group.querySelectorAll("input").length)), [4, 2, 2]);
    assert.equal(await root.locator('[data-slot="otp-field-separator"]').count(), 2);
    assert(await inputs.evaluateAll(nodes => nodes.every(node => node.inputMode === "numeric" &&
      getComputedStyle(node).fontVariantNumeric.includes("tabular-nums"))));
    const layout = await root.evaluate(element => {
      const rect = element.getBoundingClientRect();
      const slots = [...element.querySelectorAll("input")].map(input => input.getBoundingClientRect());
      return { rows: new Set(slots.map(slot => slot.top)).size,
        fits: rect.left >= 0 && rect.right <= innerWidth && element.scrollWidth <= element.clientWidth + 1 &&
          slots.every(slot => slot.width > 0 && slot.left >= rect.left - 1 && slot.right <= rect.right + 1),
        width: rect.width, minimumSlot: Math.min(...slots.map(slot => slot.width)) };
    });
    assert.equal(layout.rows, 1);
    assert(layout.fits, JSON.stringify(layout));
    t.diagnostic(JSON.stringify(layout));

    await inputs.first().click();
    await page.keyboard.type("a20x");
    assert.equal(await digits(), "20");
    assert(await inputs.nth(2).evaluate(el => el === document.activeElement));
    await page.keyboard.press("Backspace");
    assert.equal(await digits(), "2");
    assert(await inputs.nth(1).evaluate(el => el === document.activeElement));
    await page.getByRole("button", { name: "核对位数" }).click();
    await page.getByRole("alert").filter({ hasText: "请补齐" }).waitFor();
    assert.equal(await root.getAttribute("aria-invalid"), "true");
    assert(await inputs.evaluateAll(nodes => nodes.every(node => node.getAttribute("aria-invalid") === "true")));

    await inputs.nth(1).click();
    await page.keyboard.type("0261224");
    assert.equal(await digits(), "20261224");
    const complete = page.getByText("已输入 2026 年 12 月 24 日。", { exact: true });
    await complete.waitFor();
    assert.equal(await root.locator('input[aria-invalid="true"]').count(), 0);
    await page.keyboard.press("Backspace");
    await complete.waitFor({ state: "hidden" });
    await paste("20261224");
    assert.equal(await digits(), "20261224");
    await complete.waitFor();
    const evidence = process.env.GALLERY_EVIDENCE_DIR;
    if (evidence) {
      await mkdir(evidence, { recursive: true });
      await page.screenshot({ path: join(evidence, "otp-" + theme + ".png") });
    }
    await paste("20x26-12-25");
    assert.equal(await digits(), "20261225");
    await page.getByText("已输入 2026 年 12 月 25 日。", { exact: true }).waitFor();
    assert.deepEqual(errors, []);
  });
}
