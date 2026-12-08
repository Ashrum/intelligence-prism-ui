import assert from "node:assert/strict";
import { createRequire } from "node:module";
import { after, before, test } from "node:test";
import { createElement } from "react";
import { renderToStaticMarkup } from "react-dom/server";
import { NumericText } from "@ole/ui";

const { chromium } = createRequire(import.meta.url)("playwright-core");
const base = new URL(process.env.GALLERY_URL ?? "http://127.0.0.1:5188/");
let browser;

before(async () => {
  browser = await chromium.launch({ executablePath: process.env.GALLERY_CHROME_BIN });
});
after(async () => { await browser?.close(); });

const modes = [
  { mono: true, slashedZero: true, font: "Geist Mono", features: '"tnum", "zero"' },
  { mono: true, slashedZero: false, font: "Geist Mono", features: '"ss09", "tnum"' },
  { mono: false, slashedZero: true, font: "Geist Mono", features: '"tnum", "zero"' },
  { mono: false, slashedZero: false, font: "Geist", features: '"tnum"' },
];

test("the four NumericText modes render the expected zero glyphs with the bundled fonts", async (t) => {
  const page = await browser.newPage({ colorScheme: "light", deviceScaleFactor: 1 });
  t.after(() => page.close());
  await page.goto(new URL("preview/foundations?state=typography&canvas-theme=light", base).href);
  await page.locator('[data-typography-specimen="typography"]').waitFor();
  const markup = modes.map(({ mono, slashedZero }) =>
    `<div>${renderToStaticMarkup(createElement(NumericText, { mono, slashedZero }, "0"))}</div>`).join("");
  await page.addStyleTag({ content: `
    #numeric-test { position: fixed; inset: 0; z-index: 100000; display: flex; align-items: start; background: Canvas; }
    #numeric-test > div { width: 80px; height: 90px; display: grid; place-items: center; }
    #numeric-test [data-slot=numeric-text] { color: CanvasText; font-size: 64px; font-weight: 400; line-height: 1; }
  ` });
  await page.evaluate(async (markup) => {
    const host = document.createElement("div");
    host.id = "numeric-test";
    host.innerHTML = markup;
    document.body.append(host);
    await Promise.all(['64px "Geist Mono"', '64px "Geist"'].map(async font => {
      const faces = await document.fonts.load(font, "0");
      if (!faces.length || !faces.every(face => face.status === "loaded")) throw new Error(`Font did not load: ${font}`);
    }));
  }, markup);

  const boxes = page.locator("#numeric-test > div");
  const shots = [];
  const evidence = [];
  for (const [index, mode] of modes.entries()) {
    const box = boxes.nth(index);
    const digit = box.locator('[data-slot="numeric-text"] > span').first();
    const computed = () => digit.evaluate(el => {
      const css = getComputedStyle(el);
      return {
        font: css.fontFamily.split(",")[0].replaceAll('"', ""),
        variant: css.fontVariantNumeric,
        features: css.fontFeatureSettings.replaceAll(" 1", "").split(", ").sort().join(", "),
      };
    });
    const actual = await computed();
    assert.deepEqual(actual, {
      font: mode.font,
      variant: mode.slashedZero ? "tabular-nums slashed-zero" : "tabular-nums",
      features: mode.features,
    });
    await digit.evaluate(el => el.parentElement.removeAttribute("style"));
    assert.deepEqual(await computed(), actual, "the font stylesheet must agree with the inline contract");

    const png = await box.screenshot();
    shots.push(png);
    const centerInk = await page.evaluate(async bytes => {
      const bitmap = await createImageBitmap(new Blob([new Uint8Array(bytes)], { type: "image/png" }));
      const context = new OffscreenCanvas(bitmap.width, bitmap.height).getContext("2d");
      context.drawImage(bitmap, 0, 0);
      const pixels = context.getImageData(bitmap.width / 2 - 6, bitmap.height / 2 - 6, 12, 12).data;
      let ink = 0;
      for (let i = 0; i < pixels.length; i += 4) {
        if (pixels[i] < 128 && pixels[i + 1] < 128 && pixels[i + 2] < 128) ink++;
      }
      return ink;
    }, Array.from(png));
    assert.ok(mode.slashedZero ? centerInk > 12 : centerInk === 0, `unexpected center ink for ${JSON.stringify(mode)}`);
    evidence.push({ mono: mode.mono, slashedZero: mode.slashedZero, ...actual, centerInk });
  }
  assert.deepEqual(shots[0], shots[2], "both slashed modes must render the same glyph");
  assert.notDeepEqual(shots[0], shots[1], "ss09 must visibly remove the slash from Geist Mono");
  t.diagnostic(JSON.stringify(evidence));
});

const queueScenarios = [[1920, 1080], [1440, 900], [390, 844]].flatMap(([width, height]) =>
  ["light", "dark"].map(colorScheme => ({ width, height, colorScheme })));

for (const { width, height, colorScheme } of queueScenarios) {
  test(`queue row hit area, status layout, expansion, and focus at ${width}px in ${colorScheme}`, async (t) => {
    const page = await browser.newPage({ viewport: { width, height }, colorScheme, reducedMotion: "reduce" });
    t.after(() => page.close());
    const errors = [];
    page.on("pageerror", error => errors.push(error.message));
    await page.goto(new URL(`preview/list?state=queue&canvas-theme=${colorScheme}`, base).href);
    const queue = page.locator("[data-grading-queue-specimen]");
    const rows = queue.locator("[data-grading-queue-row]");
    const attention = rows.first();
    await attention.waitFor();
    await page.evaluate(() => document.fonts.ready.then(() => true));
    assert.equal(await rows.count(), 3);
    assert.equal(await attention.getAttribute("data-needs-attention"), "true");
    assert.equal(await attention.getAttribute("tabindex"), "-1");
    const edge = await attention.evaluate(row => {
      const probe = document.createElement("span");
      probe.style.color = "var(--ole-accent-magenta-ui)";
      row.append(probe);
      const target = getComputedStyle(probe).color;
      probe.remove();
      const css = getComputedStyle(row);
      return { width: css.borderInlineStartWidth, usesToken: css.borderInlineStartColor === target };
    });
    assert.deepEqual(edge, { width: "3px", usesToken: true });
    const stamp = attention.locator('[data-slot="grading-queue-status"] time [data-slot="numeric-text"]');
    assert.equal(await stamp.getAttribute("data-slashed-zero"), "true");
    const badgeTimeDeltas = await rows.evaluateAll(elements => elements.map(row => {
      const status = row.querySelector('[data-slot="grading-queue-status"]');
      const badge = status.querySelector('[data-slot="badge"]').getBoundingClientRect();
      const time = status.querySelector("time").getBoundingClientRect();
      return {
        delta: Math.abs(badge.y + badge.height / 2 - time.y - time.height / 2),
        sideBySide: time.left >= badge.right,
        fit: row.scrollWidth <= row.clientWidth + 1,
      };
    }));
    assert.ok(badgeTimeDeltas.every(({ fit }) => fit), "status and action must fit the row");
    if (width >= 1440) {
      assert.ok(badgeTimeDeltas.every(({ delta, sideBySide }) => sideBySide && delta <= 2),
        `badge and timestamp alignment: ${JSON.stringify(badgeTimeDeltas)}`);
    }

    const trigger = queue.locator('[data-slot="collapsible-trigger"]');
    const focused = (locator) => locator.evaluate(el => el === document.activeElement);
    await attention.focus();
    assert.equal(await focused(attention), true);
    await trigger.focus();
    await page.keyboard.press("Enter");
    const firstRevealed = rows.nth(3).getByRole("button");
    await firstRevealed.waitFor();
    assert.equal(await focused(trigger), true);
    assert.equal(await trigger.getAttribute("aria-expanded"), "true");
    await page.keyboard.press("Tab");
    assert.equal(await focused(firstRevealed), true);
    await page.keyboard.press("Shift+Tab");
    assert.equal(await focused(trigger), true);
    await page.keyboard.press("Enter");
    await rows.nth(3).waitFor({ state: "hidden" });
    assert.equal(await focused(trigger), true);
    assert.equal(await trigger.getAttribute("aria-expanded"), "false");

    const inspect = attention.getByRole("button", { name: / · / });
    const hitArea = await inspect.boundingBox();
    assert.ok(hitArea.width >= 24 && hitArea.height >= 24);
    await attention.scrollIntoViewIfNeeded();
    const paddingClick = await attention.evaluate(row => {
      const bounds = row.getBoundingClientRect();
      const x = bounds.left + 24;
      const y = bounds.top + 6;
      const css = getComputedStyle(row);
      return { x, y, inPadding: 6 < parseFloat(css.borderTopWidth) + parseFloat(css.paddingTop) };
    });
    assert.equal(paddingClick.inPadding, true);
    assert.equal(await inspect.evaluate((el, { x, y }) => document.elementFromPoint(x, y) === el, paddingClick), true,
      "the primary action must cover the row's upper padding");
    await page.mouse.click(paddingClick.x, paddingClick.y);
    const detail = page.getByRole("dialog");
    await detail.getByRole("button", { name: "关闭", exact: true }).waitFor();
    await page.keyboard.press("Escape");
    await detail.waitFor({ state: "hidden" });
    assert.equal(await focused(inspect), true);

    await attention.focus();
    await page.keyboard.press("Tab");
    assert.equal(await focused(inspect), true);
    const rowOutline = await attention.evaluate(row => {
      const css = getComputedStyle(row);
      return { style: css.outlineStyle, width: parseFloat(css.outlineWidth), color: css.outlineColor };
    });
    assert.equal(rowOutline.style, "solid");
    assert.ok(rowOutline.width > 0);
    assert.notEqual(rowOutline.color, "rgba(0, 0, 0, 0)");
    await page.keyboard.press("Enter");
    await detail.waitFor();
    await page.keyboard.press("Escape");
    await detail.waitFor({ state: "hidden" });
    assert.equal(await focused(inspect), true);
    assert.deepEqual(errors, []);
    t.diagnostic(`Padding click and Enter opened the drawer. Focus returned to the primary action with a ${rowOutline.width}px row outline. Badge/time center deltas: ${badgeTimeDeltas.map(({ delta }) => delta.toFixed(2)).join(", ")}px.`);
  });
}
