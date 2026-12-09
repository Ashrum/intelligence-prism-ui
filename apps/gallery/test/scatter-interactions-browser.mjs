import assert from "node:assert/strict";
import { after, before, test } from "node:test";
import { createRequire } from "node:module";
const { chromium } = createRequire(import.meta.url)("playwright-core");
const base = process.env.GALLERY_URL ?? "http://127.0.0.1:5551";
let browser;
before(async () => { browser = await chromium.launch({ executablePath: process.env.GALLERY_CHROME_BIN }); });
after(async () => { await browser?.close(); });
async function tapMark(page, selector) {
  const box = await page.locator(selector).boundingBox(); assert.ok(box);
  await page.touchscreen.tap(box.x + box.width / 2, box.y + box.height / 2);
}
async function checkTargets(chart) {
  const boxes = await chart.locator('[data-scatter-hit-rect]').evaluateAll(nodes => nodes.map(node => {
    const r = node.getBoundingClientRect(); return { x:r.x, width:r.width, height:r.height };
  }).sort((a,b)=>a.x-b.x));
  assert.ok(boxes.every(box => box.width >= 23.9 && box.height >= 23.9));
  assert.ok(boxes.every((box,index)=>index===0 || box.x >= boxes[index-1].x + boxes[index-1].width - 0.1));
}
for (const width of [390, 1440]) {
  test(`四象限邻点触摸和相关性散点分组 ${width}`, async () => {
    const context = await browser.newContext({ viewport: { width, height: 900 }, hasTouch:true });
    const page = await context.newPage();
    try {
      await page.goto(`${base}/preview/chart-scatter?state=knowledge`, { waitUntil:"domcontentloaded" });
      const quadrant=page.locator('[data-slot="prism-scatter-chart"]'); await quadrant.waitFor();
      await checkTargets(quadrant);
      const first=quadrant.locator('[data-scatter-point="k1"]');
      const second=quadrant.locator('[data-scatter-point="k2"]');
      assert.match(await first.getAttribute("aria-label"),/优先核查/);
      assert.equal(await first.locator('[data-scatter-mark]').getAttribute('fill'), 'var(--ole-accent-magenta-ui)');
      await second.focus(); await page.keyboard.press("Enter");
      assert.equal(await second.getAttribute("aria-pressed"),"true");
      assert.equal(await second.locator('circle[stroke-dasharray="2 2"]').count(),1);
      await first.locator('[data-scatter-mark]').scrollIntoViewIfNeeded();
      await tapMark(page,'[data-scatter-point="k1"] [data-scatter-mark]');
      assert.equal(await first.getAttribute("aria-pressed"),"true");
      await tapMark(page,'[data-scatter-point="k2"] [data-scatter-mark]');
      assert.equal(await second.getAttribute("aria-pressed"),"true");
      const section=page.locator('[data-correlation-scatter-specimen]'); const scatter=section.locator('[data-slot="prism-correlation-scatter"]');
      await scatter.scrollIntoViewIfNeeded(); await checkTargets(scatter);
      assert.equal(await scatter.locator('[data-correlation-mark="diamond"]').count(),1);
      await tapMark(page,'[data-correlation-point="a"] [data-correlation-mark]');
      assert.match(await section.getByRole('status').innerText(), /已选择 a/);
      await tapMark(page,'[data-correlation-point="b"] [data-correlation-mark]');
      assert.match(await section.getByRole('status').innerText(), /已选择 b/);
      await scatter.locator('summary').click();
      assert.match(await scatter.getByRole('table').innerText(),/点 A.*1.*2/s);
    } finally { await context.close(); }
  });
}
