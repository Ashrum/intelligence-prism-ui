import assert from "node:assert/strict";
import { mkdir, writeFile } from "node:fs/promises";
import { createRequire } from "node:module";
import { join, resolve } from "node:path";
import { galleryNumbers } from "../src/gallery-numbering.ts";

const { chromium } = createRequire(import.meta.url)(process.env.OLE_TREE_PLAYWRIGHT || "playwright-core");
export const base = new URL(process.env.GALLERY_URL);
assert.ok(["127.0.0.1", "localhost"].includes(base.hostname) && base.port && !["5175", "5176", "5188"].includes(base.port));
export const out = resolve(process.argv[2]);
export const scene = page => page.locator("[data-stage-state] [data-stage-specimen]");
export const button = (root, name) => root.getByRole("button", { name, exact: typeof name === "string" });
export const slot = (root, name) => root.locator(`[data-slot="${name}"]`);
export async function focusKey(page, target, key = "Enter") {
  await target.focus();
  assert.ok(await target.evaluate(el => el.matches(":focus")));
  await page.keyboard.press(key);
}
export async function settle(page) {
  await page.evaluate(async () => {
    await document.fonts.ready;
    await new Promise(done => requestAnimationFrame(() => requestAnimationFrame(() => done())));
  });
}
export async function read(page) {
  await scene(page).waitFor();
  await settle(page);
  const result = await page.evaluate(() => ({
    url: location.href, width: innerWidth, height: innerHeight, theme: document.documentElement.dataset.oleContext,
    id: document.querySelector("[data-specimen-id]")?.dataset.specimenId,
    actual: document.querySelector("[data-stage-state]")?.dataset.stageState,
    pressed: Array.from(document.querySelectorAll('[data-preset][aria-pressed="true"]'), el => el.dataset.preset),
    mounts: document.querySelectorAll("[data-stage-specimen]").length,
    overflow: document.documentElement.scrollWidth - innerWidth,
  }));
  assert.equal(result.mounts, 1);
  assert.equal(result.overflow, 0, "Horizontal overflow on " + result.url);
  assert.deepEqual(result.pressed, [result.actual]);
  return { ...result, number: galleryNumbers[result.id] };
}
export async function visit(page, id, state, target = id, expected = state) {
  const url = new URL(`?view=specimen${state ? "&state=" + state : ""}#${id}`, base).href;
  if (page.url() === url) await page.reload();
  else await page.goto(url);
  const row = await read(page);
  assert.equal(row.id, target);
  if (expected) assert.equal(row.actual, expected);
  assert.equal(row.url, url);
  return row;
}
export async function capture(page, group, name) {
  await mkdir(join(out, group), { recursive: true });
  const screenshot = group + "/" + name + ".png";
  await page.screenshot({ path: join(out, screenshot), animations: "disabled", fullPage: !["wave", "interaction", "isolation", "content"].includes(group) });
  return screenshot;
}

export async function run(group, widths, task) {
  await mkdir(out, { recursive: true });
  const browser = await chromium.launch({ channel: "chrome", executablePath: process.env.GALLERY_CHROME_BIN });
  const results = [], failures = [];
  try {
    for (const width of widths) {
      await Promise.all(["light", "dark"].map(async theme => {
        const height = width <= 390 ? 844 : width === 1920 ? 1080 : 900;
        const ctx = await browser.newContext({ viewport: { width, height }, colorScheme: theme, reducedMotion: "reduce" });
        const page = await ctx.newPage();
        ctx.setDefaultTimeout(5500);
        const errors = [];
        ctx.on("weberror", event => errors.push(event.error().message));
        const tag = width + "-" + theme;
        try {
          const rows = await task({ ctx, page, width, height, theme, tag, shot: name => capture(page, group, name + "-" + tag) });
          assert.deepEqual(errors, []);
          for (const row of rows) {
            assert.equal(row.theme, theme);
            assert.equal(row.width, width);
          }
          results.push(...rows);
          console.log("PASS", group, tag, rows.length);
        } catch (err) {
          console.error("FAIL", group, tag, page.url(), errors, err);
          failures.push(tag);
          await capture(page, "failures", group + "-" + tag).catch(() => {});
        } finally { await ctx.close(); }
      }));
    }
    assert.deepEqual(failures, []);
    await writeFile(join(out, group + ".json"), JSON.stringify({ chrome: browser.version(), results }, null, 2) + "\n");
  } finally { await browser.close(); }
}
