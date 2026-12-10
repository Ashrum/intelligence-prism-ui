import assert from "node:assert/strict";
import { execFileSync } from "node:child_process";
import { createRequire } from "node:module";
import { after, before, test } from "node:test";

const { chromium } = createRequire(import.meta.url)("playwright-core");
const url = new URL(process.env.GALLERY_URL ?? "http://127.0.0.1:62265");
assert.ok(["127.0.0.1", "localhost", "[::1]"].includes(url.hostname));
const expected = process.env.GALLERY_EXPECTED_COMMIT ?? execFileSync("git", ["rev-parse", "HEAD"], { encoding: "utf8" }).trim();
let browser;
before(async () => { browser = await chromium.launch({ executablePath: process.env.GALLERY_CHROME_BIN }); });
after(async () => { await browser?.close(); });

// Sample what Chrome painted, not just the layout box: an opaque tab above an
// indicator or a shadow under the track can both pass getBoundingClientRect.
async function paint(page, list) {
  const png = (await page.screenshot({ scale: "css", animations: "allow" })).toString("base64");
  return list.evaluate(async (el, png) => {
    const img = new Image(); img.src = "data:image/png;base64," + png; await img.decode();
    const canvas = document.createElement("canvas"); canvas.width = img.width; canvas.height = img.height;
    const ctx = canvas.getContext("2d"); ctx.drawImage(img, 0, 0);
    const box = el.getBoundingClientRect(), marker = el.querySelector('[data-slot="tab-indicator"]');
    const r = marker.getBoundingClientRect(), { data } = ctx.getImageData(0, 0, img.width, img.height);
    ctx.fillStyle = getComputedStyle(marker).backgroundColor; ctx.fillRect(0, 0, 1, 1);
    const target = ctx.getImageData(0, 0, 1, 1).data;
    const rgb = (x,y) => data.subarray((y * img.width + x) * 4, (y * img.width + x) * 4 + 3);
    // Text, icon and count badges are intentionally painted above the slider.
    // Check the exposed surface, never count content ink as a missing background.
    const ink = Array.from(el.querySelectorAll("svg, [data-slot=badge]"), n => n.getBoundingClientRect());
    const walker = document.createTreeWalker(el, NodeFilter.SHOW_TEXT);
    while (walker.nextNode()) {
      const range = document.createRange(); range.selectNodeContents(walker.currentNode);
      ink.push(...range.getClientRects());
    }
    let hits = 0, pixels = 0;
    const startY = r.height < 4 ? Math.floor(r.top + r.height / 2) : Math.ceil(r.top + 2);
    const endY = r.height < 4 ? startY + 1 : Math.floor(r.bottom - 2);
    for (let y = startY; y < endY; y++) {
      const inset = y - r.top < 6 || r.bottom - y < 6 ? 7 : 3;
      for (let x = Math.ceil(r.left + inset); x < Math.floor(r.right - inset); x++) {
        if (ink.some(b => x >= b.left - 0.5 && x <= b.right + 0.5 && y >= b.top - 0.5 && y <= b.bottom + 0.5)) continue;
        if (rgb(x,y).every((v,c) => Math.abs(v - target[c]) <= 2)) hits++;
        pixels++;
      }
    }
    // Fingerprint the actual three pixel rows OUTSIDE the track. A drop shadow
    // moving under the tabs changes these pixels even with zero layout overflow.
    const outside = [];
    for (let y = Math.ceil(box.bottom); y < Math.ceil(box.bottom) + 3; y++)
      for (let x = Math.ceil(box.left + 8); x < Math.floor(box.right - 8); x++) outside.push(...rgb(x,y));
    return { fill: hits / pixels, outside: outside.join(","), y: box.top };
  }, png);
}

for (const width of [1440,390]) for (const theme of ["light","dark"]) {
  test(`Tabs painted surface: real Gallery detail, ${width} ${theme}, five presets`, async () => {
    const page = await browser.newPage({ viewport:{width,height:900}, colorScheme:theme });
    const errors = []; page.on("pageerror", e => errors.push(e.message));
    page.on("console", m => { if (m.type() === "error") errors.push(m.text()); });
    try {
      await page.goto(new URL(`/?view=specimen&canvas-theme=${theme}#tabs`,url).href);
      const stage = page.locator("[data-tabs-specimen]").first(), list = stage.getByRole("tablist");
      await list.waitFor(); assert.equal(await page.locator("[data-gallery-revision]").first().getAttribute("data-gallery-revision"),expected);
      for (const state of ["workspace","records","period","counts","icon-count"]) {
        await page.locator(`[data-preset="${state}"]`).first().click();
        await page.waitForFunction(s => document.querySelector("[data-tabs-specimen]")?.dataset.tabsSpecimen === s,state);
        await list.scrollIntoViewIfNeeded(); await page.mouse.move(1,1);
        const before = await paint(page,list), tabs = list.getByRole("tab"), first = tabs.first();
        const dest = tabs.nth(["records","counts","icon-count"].includes(state) ? 2 : 1);
        const sampling = await list.evaluateHandle(el => {
          const frames = [], loop = () => { frames.push(el.getBoundingClientRect().top); id = requestAnimationFrame(loop); };
          let id = requestAnimationFrame(loop); return () => { cancelAnimationFrame(id); return frames; };
        });
        await dest.click();
        // Freeze the real CSS slide in its middle; do not disable animation for screenshots.
        await list.evaluate(el => { for (const a of el.getAnimations({subtree:true})) if (a instanceof CSSTransition) { a.pause(); a.currentTime = 80; } });
        const mid = await paint(page,list);
        await list.evaluate(el => el.getAnimations({subtree:true}).forEach(a => a.finish()));
        const selected = await paint(page,list);
        assert.equal(await dest.getAttribute("aria-selected"),"true");
        await dest.press("ArrowLeft"); if (state === "period") await page.keyboard.press("Enter");
        await first.click(); await dest.click(); await first.click();
        await page.waitForTimeout(250);
        const frames = await sampling.evaluate(stop => stop()); await sampling.dispose();
        assert.ok(frames.length >= 2);
        const drift = Math.max(...frames,before.y) - Math.min(...frames,before.y);
        assert.ok(drift < 0.1,`${state}: track moved ${drift}px on screen`);
        for (const result of [mid,selected]) {
          assert.ok(result.fill > 0.95,`${state}: only ${result.fill} of indicator actually painted`);
          assert.equal(result.outside === before.outside,true,`${state}: indicator paint escaped below track`);
        }
      }
      assert.deepEqual(errors,[]);
    } finally { await page.close(); }
  });
}
