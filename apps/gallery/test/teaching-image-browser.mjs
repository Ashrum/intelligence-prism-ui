import assert from "node:assert/strict";
import { createRequire } from "node:module";
import { after, before, test } from "node:test";

const { chromium } = createRequire(import.meta.url)("playwright-core");
const base = process.env.GALLERY_URL ?? "http://127.0.0.1:5190";
const specimen = page => page.locator("[data-teacher-image-specimen]");
const button = (node, name) => node.getByRole("button", { name, exact: true });
const stage = (page, value) => specimen(page).and(page.locator('[data-teacher-image-stage="' + value + '"]'));
let browser;

before(async () => { browser = await chromium.launch({ executablePath: process.env.GALLERY_CHROME_BIN }); });
after(async () => { await browser?.close(); });

async function open(page, state) {
  await page.goto(new URL("?view=specimen&group=education&state=" + state + "#teaching-image", base).href);
  const scene = specimen(page);
  await scene.waitFor();
  return scene;
}

test("first generation shows one orbit loader, decodes the image and keeps the reserved frame", async () => {
  const page = await browser.newPage({ viewport: { width: 1440, height: 960 } });
  try {
    const scene = await open(page, "create");
    const frame = scene.locator("figure > div").first();
    const before = await frame.boundingBox();
    await button(scene, "生成配图").click();
    const orbit = frame.locator('[data-teacher-dots="orbit-circle"]');
    await orbit.waitFor();
    assert.equal(await scene.locator("[data-teacher-dots]").count(), 1);
    const motion = await orbit.evaluate(el => {
      const css = getComputedStyle(el);
      return [css.width, css.height, css.animationDuration, css.maskImage];
    });
    assert.deepEqual(motion.slice(0, 3), ["48px", "48px", "1.4s"]);
    assert.match(motion[3], /orbit-circle/);
    await stage(page, "ready").waitFor();
    assert.equal(await scene.getAttribute("data-teacher-image-current"), null);
    assert.equal(await scene.getAttribute("data-teacher-image-candidate"), "基础版");
    const first = scene.locator("figure img");
    assert.deepEqual(await first.evaluate(img => [img.naturalWidth, img.naturalHeight]), [640, 360]);
    assert.equal(await first.evaluate(img => getComputedStyle(img).transitionDuration), "0.18s");
    const after = await frame.boundingBox();
    assert.ok(Math.abs(after.width-before.width) <= 1 && Math.abs(after.height-before.height) <= 1 && Math.abs(after.y-before.y)<=1);
    await button(scene, "采用配图").click();
    assert.equal(await scene.getAttribute("data-teacher-image-current"), "基础版");
    await button(scene, "重新生成").click();
    assert.equal(await scene.getAttribute("data-teacher-image-current"), "基础版");
    await stage(page, "ready").waitFor();
    assert.equal(await scene.getAttribute("data-teacher-image-candidate"), "角度标注版");
    await button(scene, "保留原图").click();
    assert.equal(await scene.getAttribute("data-teacher-image-current"), "基础版");
    assert.equal(await scene.getAttribute("data-teacher-image-candidate"), null);
  } finally { await page.close(); }
});

test("a failed replacement keeps the old paper visible through retry and adopts only the teacher's selection", async () => {
  const page = await browser.newPage({viewport:{width:390,height:844},colorScheme:"dark",reducedMotion:"reduce"});
  try {
    const scene = await open(page,"retry");
    await stage(page,"failed").waitFor();
    const original = await scene.locator("figure img").getAttribute("src");
    const imageRequest = url => /teacher-image-refraction-angles[^/]*\.svg/.test(url.pathname);
    await page.route(imageRequest, route => route.fulfill({status:200, contentType:"image/svg+xml", body:"invalid image"}), {times:1});
    await button(scene,"重试生成").click();
    await stage(page,"generating").waitFor();
    assert.equal(await scene.locator('[data-teacher-dots="orbit-circle"]').evaluate(el => getComputedStyle(el).animationName), "none");
    const zoom = button(scene,"放大原图");
    await zoom.press("Enter");
    const dialog = page.getByRole("dialog",{name:/基础版/});
    await dialog.waitFor();
    assert.equal(await dialog.getByRole("img").getAttribute("src"), original);
    await page.keyboard.press("Escape");
    await zoom.and(page.locator(":focus")).waitFor();
    await stage(page,"failed").waitFor();
    assert.equal(await scene.locator("figure img").getAttribute("src"), original);
    await button(scene,"重试生成").click();
    await stage(page,"ready").waitFor();
    assert.equal(await scene.getAttribute("data-teacher-image-current"),"基础版");
    assert.equal(await scene.getAttribute("data-teacher-image-candidate"),"角度标注版");
    assert.equal(await scene.locator("figure img").evaluate(el=>getComputedStyle(el).transitionDuration),"0s");
    await button(scene,"采用新图").click();
    await stage(page,"applied").waitFor();
    assert.equal(await scene.getAttribute("data-teacher-image-current"),"角度标注版");
    assert.equal(await scene.getAttribute("data-teacher-image-candidate"),null);
    const width = await page.evaluate(()=>[innerWidth,document.documentElement.scrollWidth]);
    assert.ok(width[1]<=width[0]+1);
  } finally { await page.close(); }
});

test("a late image decode from the previous preset cannot replace the next preset's image", async () => {
  const page = await browser.newPage();
  let release;
  const gate = new Promise(resolve => { release = resolve; });
  try {
    const scene = await open(page,"create");
    const isBasicImage = url => /teacher-image-refraction-basic[^/]*\.svg/.test(url.pathname);
    await page.route(isBasicImage, async route => {
      await gate;
      await route.continue().catch(()=>{});
    },{times:1});
    await Promise.all([page.waitForRequest(req => isBasicImage(new URL(req.url()))), button(scene,"生成配图").click()]);
    await stage(page,"decoding").waitFor();
    await button(page.getByRole("group",{name:"预览画布工具栏"}),"失败重试").click();
    release();
    await stage(page,"failed").waitFor();
    await page.waitForFunction(()=>document.querySelector("[data-teacher-image-specimen] figure img")?.naturalWidth > 0);
    assert.equal(await scene.getAttribute("data-teacher-image-current"),"基础版");
    assert.equal(await scene.getAttribute("data-teacher-image-candidate"),null);
    assert.equal(await button(scene,"重试生成").isVisible(),true);
  } finally { release(); await page.close(); }
});
