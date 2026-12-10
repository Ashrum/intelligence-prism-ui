import assert from "node:assert/strict";
import { createRequire } from "node:module";
import { join } from "node:path";
const { chromium } = createRequire(import.meta.url)("playwright-core");
const base = process.env.GALLERY_URL;
assert.ok(base, "Set GALLERY_URL to the candidate specimen");
const browser = await chromium.launch({ executablePath: process.env.GALLERY_CHROME_BIN });
const errors = [];
let samples = 0;
const screenshotDir = process.env.SPLIT_SCREEN_DIR; // Optional existing local directory, only synthetic specimen content.
const shot = async (node, name) => { if (screenshotDir) await node.screenshot({ path: join(screenshotDir, name + ".png") }); };
function handlePaint(el) {
  const grip = el.querySelector('[data-slot="resizable-handle-grip"]');
  const rail = getComputedStyle(el, "::after"), handle = getComputedStyle(el), knob = getComputedStyle(grip);
  const dots = [...grip.children].map(dot => {
    const css = getComputedStyle(dot);
    return [css.width, css.height, css.backgroundColor, css.borderRadius];
  });
  const ctx = document.createElement("canvas").getContext("2d", { willReadFrequently: true });
  function rgb(color) {
    ctx.clearRect(0,0,1,1); ctx.fillStyle = color; ctx.fillRect(0,0,1,1);
    return [...ctx.getImageData(0,0,1,1).data].slice(0,3).join(",");
  }
  const h = el.getBoundingClientRect(), g = grip.getBoundingClientRect();
  return { rail:rgb(rail.backgroundColor), grip:rgb(knob.backgroundColor), border:rgb(knob.borderColor),
    thickness:rail.width, hit:handle.width, gripWidth:knob.width, gripHeight:knob.height, dots,
    offset:[g.x + g.width / 2 - h.x - h.width / 2, g.y + g.height / 2 - h.y - h.height / 2],
    focus:[handle.outlineStyle, handle.outlineWidth, rgb(handle.outlineColor)], cursor:handle.cursor, state:el.dataset.separator };
}
async function sampleHandle(handle, state, theme, name) {
  const page = handle.page();
  if (state === "hover" || state === "active") {
    const expected = theme === "dark" ? "51,159,242" : "20,132,220";
    await page.waitForFunction(({node, state}) => node.dataset.separator === state,
      {node:await handle.elementHandle(), state}, {timeout:2000});
    let ready = false;
    for (let i = 0; i < 25; i++) {
      if ((await handle.evaluate(handlePaint)).rail === expected) { ready = true; break; }
      await page.waitForTimeout(20);
    }
    assert.ok(ready, name + " interactive rail must use the registered control blue");
  }
  const result = await handle.evaluate(handlePaint);
  assert.equal(result.thickness, "1px"); assert.equal(result.dots.length, 3);
  assert.match(result.cursor, /^(col|ew)-resize$/); assert.equal(result.gripWidth, "10px"); assert.equal(result.gripHeight, "28px");
  assert.ok(result.offset.every(n => Math.abs(n) <= 0.5), name + " grip must stay centered");
  if (screenshotDir) {
    const grip = await handle.locator('[data-slot="resizable-handle-grip"]').boundingBox();
    await page.screenshot({ path:join(screenshotDir, [name,theme,state].join("-")+".png"),
      clip:{x:Math.round(grip.x+grip.width/2)-80,y:Math.round(grip.y+grip.height/2)-90,width:160,height:180} });
  }
  delete result.offset; // Different surrounding text can round the center by half a device pixel.
  return result;
}
// Inspect painted pixels, not just element bounds: the hit area is transparent.
async function paperSeam(page, handle) {
  const rect = await handle.boundingBox();
  const x = Math.round(rect.x + rect.width / 2), y = Math.round(rect.y + rect.height / 4);
  const strip = await page.screenshot({clip:{x:x-20, y, width:41, height:1}, scale:"css"});
  const pixels = await page.evaluate(async data => {
    const img = new Image(); img.src = "data:image/png;base64,"+data; await img.decode();
    const canvas = document.createElement("canvas"); canvas.width=41; canvas.height=1;
    const ctx = canvas.getContext("2d"); ctx.drawImage(img,0,0);
    const bytes=ctx.getImageData(0,0,41,1).data;
    return Array.from({length:41},(_,i)=>[...bytes.slice(i*4,i*4+3)].join(","));
  },strip.toString("base64"));
  assert.notEqual(pixels[0],pixels[40],"left and right papers must be distinguishable");
  const first = pixels.findIndex(c=>c!==pixels[0]);
  const last = pixels.findLastIndex(c=>c!==pixels[40]);
  assert.ok(first>=19 && first<=21 && last>=first && last-first<=1,
    "There must be just one rail, immediately followed by the secondary paper: "+JSON.stringify(pixels));
  assert.notEqual(pixels[first],pixels[40],"the rail itself remains visible");
  assert.ok(await handle.evaluate((n, y)=>[-10,0,10].every(dx=>{
    const r=n.getBoundingClientRect(), hit=document.elementFromPoint(r.x+r.width/2+dx,y);
    return hit && n.contains(hit);
  }),y),"both sides of the rail remain draggable");
  return {gapPx:0, railPixels:last-first+1,left:pixels[0],rail:pixels[first],right:pixels[40]};
}
async function standardHandleStates(page, theme) {
  const url = new URL(base);
  url.search = new URLSearchParams({ view:"specimen", state:"reading", "canvas-theme":theme });
  url.hash = "resizable-panels";
  assert.equal((await page.goto(url.href)).status(),200);
  const handle = page.locator('[data-handout-split-specimen]').getByRole("separator");
  await handle.waitFor(); await handle.scrollIntoViewIfNeeded(); await page.mouse.move(0,0);
  const quiet = await sampleHandle(handle,"quiet",theme,"47");
  const h = await handle.boundingBox(), x=h.x+h.width/2, y=h.y+h.height/2;
  await page.mouse.move(x+4,y);
  const hover = await sampleHandle(handle,"hover",theme,"47");
  await page.mouse.down(); await page.mouse.move(x+50,y,{steps:8});
  const active = await sampleHandle(handle,"active",theme,"47");
  await page.mouse.up(); await page.mouse.move(0,0);
  await handle.focus(); await page.keyboard.press("Shift+Tab"); await page.keyboard.press("Tab");
  await page.keyboard.press("ArrowLeft");
  assert.ok(await handle.evaluate(el => document.activeElement === el && el.matches(":focus-visible")));
  const keyboard = await sampleHandle(handle,"keyboard",theme,"47");
  return { quiet, hover, active, keyboard };
}
function appearance(el) {
  const context = document.createElement("canvas").getContext("2d", { willReadFrequently: true });
  const luminance = color => {
    context.clearRect(0, 0, 1, 1); context.fillStyle = color; context.fillRect(0, 0, 1, 1);
    const values = [...context.getImageData(0, 0, 1, 1).data].slice(0, 3).map(byte => {
      const n = byte / 255; return n <= 0.04045 ? n / 12.92 : ((n + 0.055) / 1.055) ** 2.4;
    });
    return values[0] * 0.2126 + values[1] * 0.7152 + values[2] * 0.0722;
  };
  const css = getComputedStyle(el);
  const a = luminance(css.color), b = luminance(css.backgroundColor);
  return { contrast: (Math.max(a, b) + 0.05) / (Math.min(a, b) + 0.05), fg: css.color, bg: css.backgroundColor };
}
try {
  for (const width of [1440, 390]) for (const theme of ["light", "dark"]) {
    const page = await browser.newPage({ viewport: { width, height: width === 390 ? 811 : 900 }, colorScheme: theme, reducedMotion: "reduce" });
    page.setDefaultTimeout(5000);
    page.on("pageerror", e => errors.push(e.message));
    page.on("console", m => { if (m.type() === "error") errors.push(m.text()); });
    const stage = page.locator('[data-agent-experience="split-review"]');
    const pane = stage.locator('[data-slot="split-review-pane"]');
    const ui = stage.getByRole("group", { name: "审阅布局" });
    const surface = stage.getByRole("region", { name: "证据工作面" });
    const draft = stage.getByRole("textbox", { name: "后续跟进草稿" });
    const standardHandle = width === 1440 ? await standardHandleStates(page, theme) : null;
    let normalButton;
    for (const preset of ["split", "primary", "secondary", "revoked"]) {
      const url = new URL(base);
      url.search = new URLSearchParams({ view: "specimen", state: preset, "canvas-theme": theme });
      url.hash = "split-review-pane";
      assert.equal((await page.goto(url.href)).status(), 200);
      await stage.waitFor();
      assert.equal(await stage.evaluate(el => getComputedStyle(el).colorScheme), theme);
      const expected = preset === "split" ? (width === 390 ? "secondary-only" : "split") : preset === "secondary" ? "secondary-only" : "primary-only";
      await stage.locator(`[data-effective-mode="${expected}"]`).waitFor();
      assert.equal(await page.evaluate(() => document.documentElement.scrollWidth - innerWidth), 0);
      const reset = stage.getByRole("button", { name:"恢复 50% 比例" });
      const proportion = stage.locator("[data-evidence-proportion]");
      assert.equal(await proportion.count(), expected === "split" ? 1 : 0);
      assert.equal(await reset.count(), 0);
      if (expected !== "split") assert.equal(await stage.getByRole("separator", { name:"调整对话与原文宽度" }).count(), 0);
      const modeButton = ui.getByRole("button", { name:"并排", exact:true });
      const boxStyle = await modeButton.evaluate(el => {
        const s = getComputedStyle(el);return { height:el.offsetHeight, width:el.offsetWidth, border:s.borderTopWidth, borderColor:s.borderTopColor, bg:s.backgroundColor };
      });
      if (preset === "primary") normalButton = boxStyle;
      if (preset === "revoked") {
        assert.deepEqual(boxStyle, normalButton, "Disabling an inactive mode must not add a border or shift its size");
        assert.equal(boxStyle.bg,"rgba(0, 0, 0, 0)"); assert.equal(boxStyle.borderColor, "rgba(0, 0, 0, 0)");
        const status = stage.getByRole("status").filter({ hasText:"来源访问已撤回" });
        assert.equal(await status.evaluate(el => getComputedStyle(el).marginBottom),"8px");
        await draft.focus();
      }
      await page.mouse.move(0,0);
      await shot(stage, [width, theme, preset].join("-"));
      let metrics = {};
      if (preset === "split" && width === 1440) {
        const handle = pane.getByRole("separator");
        const bounds = await pane.boundingBox(), pos = await handle.boundingBox();
        const readout = stage.locator("[data-evidence-proportion]");
        const quiet = await sampleHandle(handle,"quiet",theme,"54");
        assert.deepEqual(quiet, standardHandle.quiet, "Quiet separator must match the real #47 specimen");
        const seam = await paperSeam(page,handle);
        const mid = { x:pos.x+pos.width/2, y:pos.y+pos.height/2 };
        await page.mouse.move(mid.x+4,mid.y); // Outside the 1px rail, inside the standard hit target.
        const hover = await sampleHandle(handle,"hover",theme,"54");
        assert.deepEqual(hover, standardHandle.hover);
        await shot(stage,[width,theme,"hover"].join("-"));
        await page.mouse.down();
        await page.mouse.move(mid.x+50,mid.y,{steps:8});
        const active = await sampleHandle(handle,"active",theme,"54"); assert.deepEqual(active, standardHandle.active);
        assert.equal(await reset.count(),1);
        await shot(stage,[width,theme,"drag"].join("-"));
        await page.mouse.up();
        const moved = await handle.boundingBox();
        await page.mouse.dblclick(moved.x + moved.width/2 + 4, moved.y+moved.height/2);
        await proportion.filter({hasText:/50%/}).waitFor(); await reset.waitFor({state:"detached"});
        assert.equal(Number(await handle.getAttribute("aria-valuenow")),50);
        const primaryWidth = (await pane.locator('[data-slot="split-review-primary"]').boundingBox()).width;
        const secondaryWidth = (await pane.locator('[data-slot="split-review-secondary"]').boundingBox()).width;
        assert.ok(Math.abs(primaryWidth - secondaryWidth) <= 1,"Double-click must physically restore equal panes");
        await page.mouse.move(0,0);
        await draft.focus(); await page.keyboard.press("Tab");
        assert.ok(await handle.evaluate(el => document.activeElement === el), "Tab from the primary editor reaches the separator");
        await page.keyboard.press("ArrowLeft");
        await reset.waitFor();
        assert.ok(await handle.evaluate(el => el.matches(":focus-visible")));
        const keyboard = await sampleHandle(handle,"keyboard",theme,"54"); assert.deepEqual(keyboard, standardHandle.keyboard);
        await shot(stage,[width,theme,"keyboard-focus"].join("-"));
        await reset.press("Enter");
        await reset.waitFor({state:"detached"});
        assert.ok(await handle.evaluate(el=>document.activeElement===el));
        const minimums = [];
        for (const side of ["primary", "secondary"]) {
          const grip = await handle.boundingBox();
          await page.mouse.move(grip.x + grip.width / 2, pos.y + pos.height / 2);
          await page.mouse.down();
          await page.mouse.move(side === "primary" ? bounds.x + 1 : bounds.x + bounds.width - 1, pos.y + pos.height / 2, { steps: 8 });
          const edge = pane.locator(`[data-slot="split-review-${side}"]`);
          const clamped = (await edge.boundingBox()).width;
          assert.ok(Math.abs(clamped - 300) < 1, side + " clamp: " + clamped);
          assert.doesNotMatch(await readout.innerText(), /50%/); // Must update before pointer release.
          minimums.push(clamped);
          await page.mouse.up();
          await stage.getByRole("button", { name: "恢复 50% 比例" }).click();
          await readout.filter({ hasText: "50%" }).waitFor();
        }
        const inline = stage.locator('[data-slot="ai-inline-citation"]').first();
        await inline.click();
        const selected = await inline.evaluate(appearance);
        await stage.getByRole("button", { name: "引用 1 个来源" }).click();
        const pill = stage.getByRole("region", { name: "来源" }).getByRole("button", { name: "第 3 页", exact: true });
        assert.deepEqual(await pill.evaluate(appearance), selected);
        assert.ok(selected.contrast >= 4.5);
        const standard = stage.getByRole("region", { name: "来源" }).getByRole("button", { name: "第 4 页", exact: true });
        const idle = await standard.evaluate(appearance); assert.ok(idle.contrast >= 4.5);
        await standard.click();
        await surface.locator('[data-evidence-page="4"]').waitFor();
        const tablist = surface.getByRole("tablist", { name: "工作面视图" });
        const rules = await tablist.locator('[data-slot="tab-indicator"]').evaluate(el => {
          const token = document.createElement("i"); el.appendChild(token); token.style.color = "var(--ole-accent-blue-ui)";
          const target = getComputedStyle(token).color; token.remove();
          return { actual: getComputedStyle(el).backgroundColor, target, height: el.getBoundingClientRect().height, baseline: getComputedStyle(el.closest('[role="tablist"]')).borderBottomWidth };
        });
        assert.equal(rules.actual, rules.target); assert.equal(rules.height, 2); assert.equal(rules.baseline, "0px");
        // A 24px standard hit area consumes layout space: 624px fits 300+24+300 exactly.
        for (const [containerWidth,mode] of [[623,"secondary-only"],[624,"split"]]) {
          await pane.evaluate((el,w) => { el.style.width = w+"px"; },containerWidth);
          await page.waitForFunction(({el,mode}) => el.dataset.effectiveMode === mode,
            {el:await pane.elementHandle(),mode});
        }
        for (const side of ["primary","secondary"]) {
          assert.equal((await pane.locator(`[data-slot="split-review-${side}"]`).boundingBox()).width,300);
        }
        await pane.evaluate(el => el.style.removeProperty("width"));
        metrics = { seam, quiet, hover: hover.rail, active:active.rail, keyboard:keyboard.rail, clamp: minimums, reset: await readout.innerText(), citationAA: [idle.contrast, selected.contrast].map(n => +n.toFixed(2)), underline: rules.height };
      }
      if (preset === "primary") {
        const isolated = stage.locator("[data-source-inspector]");
        await isolated.locator("summary").click();
        assert.equal(await isolated.evaluate(el => !!el.closest('[data-slot="split-review-pane"]')), false);
        const log = isolated.getByRole("log");
        await log.getByRole("button", { name: "第 3 页" }).click();
        await isolated.getByText("已选第 3 页").waitFor();
        await isolated.getByRole("button", { name: "引用 1 个来源" }).click();
        const src = isolated.getByRole("region", { name: "来源" });
        await src.getByRole("button", { name: "第 4 页" }).click();
        await isolated.getByText("已选第 4 页").waitFor();
        const activePill = src.getByRole("button", { name: "第 4 页" });
        assert.equal(await activePill.getAttribute("aria-current"), "true");
        const contrast = await activePill.evaluate(appearance); assert.ok(contrast.contrast >= 4.5);
        assert.equal(await surface.count(), 0);
        await isolated.locator("summary").click();
        const mainCite = pane.locator('[data-slot="ai-inline-citation"]').first();
        const stale = await mainCite.elementHandle();
        await draft.fill("这段草稿应保留");
        await mainCite.click();
        await surface.locator('[data-evidence-page="3"]').waitFor();
        await surface.getByRole("tab", { name: "项目核对清单" }).click();
        await page.locator('[data-preset="revoked"]').click();
        await stage.getByRole("status").filter({ hasText: "来源访问已撤回" }).waitFor();
        await stale.evaluate(el => el.click()); // Removed trigger cannot revive revoked content.
        assert.equal(await surface.count(), 0);
        assert.equal(await stage.locator('[data-evidence-source], [data-slot="ai-sources-pill"], [data-slot="ai-inline-citation"]').count(), 0);
        assert.equal(await draft.inputValue(), "这段草稿应保留");
        metrics = { independentCallback: true, revoke: "cleared / draft retained", independentAA: +contrast.contrast.toFixed(2) };
      }
      if (preset === "secondary") {
        await surface.getByRole("tab", { name: "项目核对清单" }).click();
        await surface.getByRole("tab", { name: "原文" }).click();
        await surface.getByRole("button", { name: "关闭工作面" }).click();
        await draft.waitFor();
      }
      if (preset === "revoked") {
        assert.ok(await ui.getByRole("button", { name: "独占工作面" }).isDisabled());
        assert.equal(await surface.count(), 0);
      }
      console.log(JSON.stringify({ width, theme, preset, overflow: 0, ...metrics })); samples++;
    }
    await page.close();
  }
  assert.deepEqual(errors, []); assert.equal(samples, 16);
  console.log("PASS: 16/16; zero console/page errors");
} finally { await browser.close(); }
