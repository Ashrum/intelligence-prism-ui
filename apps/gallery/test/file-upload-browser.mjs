import assert from "node:assert/strict";
import { openPresetControls } from "./preset-controls.mjs";
import { createRequire } from "node:module";
import { after, before, test } from "node:test";

// NODE_PATH=/path/to/node_modules GALLERY_URL=http://127.0.0.1:5371/ \
// GALLERY_CHROME_BIN=/path/to/chromium node --test apps/gallery/test/file-upload-browser.mjs
const { chromium } = createRequire(import.meta.url)("playwright-core");
const url = new URL(process.env.GALLERY_URL ?? "http://127.0.0.1:5371/");
url.hash = "file-upload";
let browser;

before(async () => { browser = await chromium.launch({ executablePath: process.env.GALLERY_CHROME_BIN }); });
after(async () => { await browser?.close(); });

test("picker and multi-file drop validate files, preview and release local data, and restore keyboard focus", async (t) => {
  const context = await browser.newContext({ viewport: { width: 390, height: 844 }, colorScheme: "dark" });
  t.after(() => context.close());
  const page = await context.newPage();
  const errors = [];
  page.on("pageerror", (error) => errors.push(error.message));
  page.setDefaultTimeout(5000);
  await page.addInitScript(() => {
    window.uploadUrls = { allocated: [], released: [] };
    const create = URL.createObjectURL.bind(URL);
    const revoke = URL.revokeObjectURL.bind(URL);
    URL.createObjectURL = (file) => {
      const url = create(file);
      window.uploadUrls.allocated.push(url);
      return url;
    };
    URL.revokeObjectURL = (url) => {
      window.uploadUrls.released.push(url);
      return revoke(url);
    };
  });
  await page.goto(url.href);
  const fixture = page.locator("#file-upload");
  await openPresetControls(fixture);
  const button = (name) => fixture.getByRole("button", { name, exact: true });
  const zone = fixture.getByRole("group", { name: "将文件拖到这里" });
  const titles = fixture.locator('[data-slot="attachment-title"]');
  await zone.waitFor();

  const chooser = page.waitForEvent("filechooser");
  const picker = button("选择文件");
  await picker.press("Enter");
  await (await chooser).setFiles([
    { name: "已选择.txt", mimeType: "text/plain", buffer: Buffer.from("最初正文") },
    { name: "选择器拒收.csv", mimeType: "text/csv", buffer: Buffer.from("x,y") },
  ]);
  await fixture.getByText("选择器拒收.csv · 文件类型不支持", { exact: true }).waitFor();
  assert.deepEqual(await titles.allTextContents(), ["已选择.txt"]);

  const batch = await page.evaluateHandle(async () => {
    const transfer = new DataTransfer();
    transfer.items.add(new File(["第二次正文"], "练习.txt", { type: "text/plain" }));
    const canvas = document.createElement("canvas");
    canvas.width = 2;
    canvas.height = 2;
    const png = await new Promise((resolve) => canvas.toBlob(resolve, "image/png"));
    transfer.items.add(new File([png], "图例.png", { type: "image/png" }));
    transfer.items.add(new File(["x"], "拒收.csv", { type: "text/csv" }));
    transfer.items.add(new File([new Uint8Array(2 * 1024 * 1024 + 1)], "太大.txt", { type: "text/plain" }));
    return transfer;
  });
  await zone.dispatchEvent("dragover", { dataTransfer: batch });
  assert.equal(await zone.getAttribute("data-dragging"), "true");
  await zone.dispatchEvent("drop", { dataTransfer: batch });
  assert.equal(await zone.getAttribute("data-dragging"), null);
  assert.deepEqual(await titles.allTextContents(), ["已选择.txt", "练习.txt", "图例.png"]);
  await fixture.getByText("拒收.csv · 文件类型不支持", { exact: true }).waitFor();
  await fixture.getByText("太大.txt · 文件超过 2 MiB", { exact: true }).waitFor();
  await zone.dispatchEvent("drop", { dataTransfer: batch });
  await fixture.getByText("该文件已在队列中。", { exact: true }).waitFor();
  assert.equal(await titles.count(), 3);

  const dialog = page.getByRole("dialog");
  await button("预览 练习.txt").press("Enter");
  await dialog.getByText("第二次正文", { exact: true }).waitFor();
  await page.keyboard.press("Escape");
  await page.waitForFunction(() => document.activeElement?.getAttribute("aria-label") === "预览 练习.txt");
  await button("预览 图例.png").press("Enter");
  const image = dialog.getByRole("img", { name: "图例.png" });
  await image.waitFor();
  assert.equal(await image.evaluate(async (el) => { await el.decode(); return el.naturalWidth; }), 2);
  await dialog.getByRole("button", { name: "关闭预览" }).click();
  await page.waitForFunction(() => window.uploadUrls.released.length > 0);
  const urls = await page.evaluate(() => window.uploadUrls);
  assert.deepEqual(urls.released, urls.allocated);
  await page.waitForFunction(() => document.activeElement?.getAttribute("aria-label") === "预览 图例.png");

  await button("移除 练习.txt").click();
  assert.equal(await picker.evaluate((el) => el === document.activeElement), true);
  assert.deepEqual(await titles.allTextContents(), ["已选择.txt", "图例.png"]);
  await button("模拟文件处理").click();
  await fixture.getByText("模拟处理失败。已选文件保留，可以重试。", { exact: true }).waitFor();
  await button("重试示例处理").click();
  await fixture.getByText("示例处理完成，共 2 份文件。", { exact: true }).waitFor();
  assert.deepEqual(errors, []);
});
