// Run with the Gallery Playwright setup after building @ole/ui. No preview server.
import assert from "node:assert/strict";
import { createRequire } from "node:module";
import { test } from "node:test";
import { fileURLToPath } from "node:url";
import tailwind from "@tailwindcss/vite";
import { build } from "vite";

const { chromium } = createRequire(import.meta.url)("playwright-core");
const root = fileURLToPath(new URL("../", import.meta.url));
const entry = root + "test/glass-fixture.jsx";
const styles = root + "test/glass-fixture.css";

async function fixture(withHold = false) {
  const result = await build({
    root, configFile: false, publicDir: false, envDir: false, logLevel: "error",
    define: { "process.env.NODE_ENV": JSON.stringify("production") },
    plugins: [{
      name: "glass-host",
      resolveId(id) { if (id === entry || id === styles) return id; },
      load(id) {
        // theme-workbench scans dist/coss. A plain Button below proves the ring is present.
        if (id === styles) return '@import "tailwindcss" source(none); @import "@ole/ui/styles/theme-workbench.css"; @import "@ole/ui/styles/glass.css";';
        if (id === entry) return `
          import React from "react";
          import {createRoot} from "react-dom/client";
          import {Button} from "@ole/ui";
          import {GlassSurface, HoldAction, VoiceWave} from "@ole/ui/glass";
          import ${JSON.stringify(styles)};
          const choices = [{id:"a", label:"配方法题面", icon:<VoiceWave/>},
            {id:"b", label:"查看全部资料", shortLabel:"全部资料", icon:<VoiceWave/>}];
          createRoot(document.querySelector("main")).render(<>
            <Button variant="ghost" size="icon">对照</Button>
            <HoldAction label="工具" edge="left" choices={choices} onPick={()=>{}}><VoiceWave/></HoldAction>
            <GlassSurface><HoldAction label="声波" edge="bottom" shape="bar" choices={choices} onPick={()=>{}}><VoiceWave/></HoldAction></GlassSurface>
            ${withHold ? '<HoldAction label="单项" edge="left" selected delayMs={950} onHold={()=>window.held=true} onPress={()=>window.pressed=true}><VoiceWave/></HoldAction>' : ''}
          </>);
        `;
      },
    }, tailwind()],
    build: { write: false, cssCodeSplit: false, lib: { entry, formats: ["es"] } },
  });
  const { output } = Array.isArray(result) ? result[0] : result;
  return { css: output.find(x => x.fileName.endsWith(".css")).source, js: output.find(x => x.type === "chunk").code };
}

async function keyboardFixture(t) {
  const { css, js } = await fixture(true);
  const browser = await chromium.launch({ executablePath: process.env.GALLERY_CHROME_BIN });
  t.after(() => browser.close());
  const page = await browser.newPage({ offline: true, reducedMotion: "reduce" });
  await page.setContent('<!doctype html><html data-ole-context="light"><body><main data-glass-canvas data-ole-canvas="morning" style="display:grid;padding:64px;gap:12px"></main></body></html>');
  await page.addStyleTag({ content: css });
  await page.addScriptTag({ type: "module", content: js });
  await page.keyboard.press("Tab");
  return page;
}

test("the round hold meter alone marks focus while a key is down", async t => {
  const page = await keyboardFixture(t);
  const action = page.getByRole("button", { name: "单项" });
  const outline = () => action.locator("[data-glass-lens]").evaluate(el => getComputedStyle(el).outlineStyle);
  await action.focus();
  assert.equal(await outline(), "solid");
  await page.keyboard.down("Space");
  await action.locator('[data-glass-meter="ring"]').waitFor({ timeout: 800 });
  assert.ok(await action.evaluate(el => el.matches(":focus-visible")));
  assert.equal(await outline(), "none");
  await page.keyboard.up("Space");
  await action.locator("[data-glass-meter]").waitFor({ state: "hidden" });
  assert.equal(await outline(), "solid");
  assert.equal(await page.evaluate(() => window.pressed), true);
});

test("modified keys stay available to the host on triggers and in the open fan", async t => {
  const page = await keyboardFixture(t);
  const fan = page.getByRole("button", { name: "工具" });
  const action = page.getByRole("button", { name: "单项" });
  const check = async (target, keys) => {
    const captured = await target.evaluate((el, keys) => {
      const result = [];
      for (const mod of ["altKey", "ctrlKey", "metaKey"]) {
        for (const key of keys) for (const type of ["keydown", "keyup"]) {
          const event = new KeyboardEvent(type, { key, [mod]: true, cancelable: true, bubbles: true });
          if (!el.dispatchEvent(event)) result.push([mod, key, type]);
        }
      }
      return result;
    }, keys);
    assert.deepEqual(captured, []);
  };
  await check(action, ["Enter", " "]);
  await action.press("Control+Enter");
  assert.equal(await page.evaluate(() => !!(window.held || window.pressed)), false);
  await check(fan, ["ArrowLeft", "ArrowDown"]);
  assert.equal(await fan.getAttribute("aria-expanded"), "false");
  await fan.press("ArrowDown");
  const first = page.getByRole("menuitem").first();
  await first.waitFor();
  await check(first, ["Home", "End", "ArrowRight", "Escape"]);
  assert.ok(await first.evaluate(el => el === document.activeElement));
  await page.keyboard.press("Escape");
  assert.equal(await fan.getAttribute("aria-expanded"), "false");
});

test("first pointer focus and keyboard re-entry stay distinct on the same trigger", async t => {
  const { css, js } = await fixture();
  const browser = await chromium.launch({ executablePath: process.env.GALLERY_CHROME_BIN });
  t.after(() => browser.close());
  for (const shape of ["bar", "circle"]) {
    const page = await browser.newPage({ hasTouch: true, offline: true, reducedMotion: "reduce" });
    await page.setContent('<!doctype html><html data-ole-context="light"><body><main data-glass-canvas data-ole-canvas="morning" style="display:grid;padding:64px;gap:12px"></main></body></html>');
    await page.addStyleTag({ content: css });
    await page.addScriptTag({ type: "module", content: js });
    const action = page.locator('[data-glass-action="' + shape + '"]');
    const mark = shape === "bar" ? action : action.locator("[data-glass-lens]");
    const ring = () => mark.evaluate(el => {
      const style = getComputedStyle(el);
      return style.outlineStyle === "none" ? 0 : parseFloat(style.outlineWidth);
    });
    await action.click();
    assert.equal(await ring(), 0);
    assert.ok(await action.evaluate(el => el.matches(":focus")));
    await page.keyboard.press("ArrowDown");
    await page.getByRole("menuitem").first().waitFor();
    await page.keyboard.press("Escape");
    assert.equal(await ring(), 2);
    await action.tap();
    assert.equal(await ring(), 0);
    await page.keyboard.press("Shift+Tab");
    await page.keyboard.press("Tab");
    assert.equal(await ring(), 2);
    await page.close();
  }
});

test("Tailwind host keeps one glass focus indicator and bounds fan captions", async t => {
  const { css, js } = await fixture();
  const browser = await chromium.launch({ executablePath: process.env.GALLERY_CHROME_BIN });
  t.after(() => browser.close());
  const page = await browser.newPage({ hasTouch: true, offline: true, reducedMotion: "reduce" });
  page.setDefaultTimeout(3000);
  await page.setContent('<!doctype html><html lang="zh-CN" data-ui-version="coss-v1" data-ole-context="light"><body><main data-glass-canvas data-ole-canvas="morning" style="display:grid;gap:14px;padding:24px"></main></body></html>');
  await page.addStyleTag({ content: css });
  await page.addScriptTag({ type: "module", content: js });
  const press = key => page.keyboard.press(key);
  const inspect = locator => locator.evaluate(async el => {
    await Promise.all(el.getAnimations().filter(a => a.transitionProperty === "box-shadow").map(a => a.finished));
    const style = getComputedStyle(el);
    return {
      focused: el.matches(":focus-visible"), shadow: style.boxShadow,
      outline: style.outlineStyle, width: parseFloat(style.outlineWidth),
      before: getComputedStyle(el, "::before").content, after: getComputedStyle(el, "::after").content,
    };
  });
  const caption = locator => locator.evaluate(el => {
    const style = getComputedStyle(el);
    return {
      text: el.textContent, inside: el.clientWidth <= 4 * parseFloat(style.fontSize) + 1,
      clipped: el.scrollWidth > el.clientWidth, overflow: style.overflow, ellipsis: style.textOverflow,
    };
  });
  const control = page.getByRole("button", { name: "对照" });
  await control.waitFor();
  await press("Tab");
  const plain = await inspect(control);
  await press("Tab");
  const trigger = page.getByRole("button", { name: "工具" });
  const circle = await inspect(trigger);
  const lens = trigger.locator("[data-glass-lens]");
  const ring = await inspect(lens);
  // The focus outline is outside the lens, directly over the canvas.
  const contrast = await trigger.evaluate(async el => {
    const board = el.closest("[data-ole-canvas]");
    const ctx = document.createElement("canvas").getContext("2d", { willReadFrequently: true });
    const luminance = (...colors) => {
      ctx.clearRect(0, 0, 1, 1);
      for (const color of colors) {
        ctx.fillStyle = color;
        ctx.fillRect(0, 0, 1, 1);
      }
      const [r, g, b, a] = Array.from(ctx.getImageData(0, 0, 1, 1).data);
      if (a !== 255) throw new Error("Expected opaque focus color and canvas");
      const linear = x => x <= 0.04045 ? x / 12.92 : ((x + 0.055) / 1.055) ** 2.4;
      return 0.2126 * linear(r / 255) + 0.7152 * linear(g / 255) + 0.0722 * linear(b / 255);
    };
    const ratio = (a, b) => (Math.max(a, b) + 0.05) / (Math.min(a, b) + 0.05);
    const results = {};
    const lens = el.querySelector("[data-glass-lens]");
    const glyph = lens.querySelector("svg:not([data-glass-glint])");
    const island = board.querySelector("[data-glass-surface]");
    for (const canvas of ["morning", "ivory", "pine", "navy"]) {
      board.dataset.oleCanvas = canvas;
      // A host can shorten transitions for reduced motion without disabling them.
      await Promise.all(board.getAnimations().filter(a => a.transitionProperty === "background-color").map(a => a.finished));
      const canvasColor = getComputedStyle(board).backgroundColor;
      const bg = luminance(canvasColor);
      for (const tone of ["tool", "resource", "interaction"]) {
        el.dataset.tone = tone;
        const fg = luminance(getComputedStyle(lens).outlineColor);
        const key = canvas + "/" + tone;
        results[key] = ratio(bg, fg);
        const icon = getComputedStyle(glyph);
        if (icon.opacity !== "1") throw new Error(key + " glyph dimmed by host");
        const glass = getComputedStyle(lens).backgroundColor;
        const dark = canvas === "pine" || canvas === "navy";
        if (dark !== (glass === getComputedStyle(island).backgroundColor)) {
          throw new Error(key + " unexpected lens and island pairing");
        }
        const layers = [canvasColor, "black", "white"].map(under => luminance(under, glass));
        results[key + "/glyph"] = Math.min(...layers.map(y => ratio(y, luminance(icon.color))));
        if (dark) results[key + "/ring"] = Math.min(...layers.map(y => ratio(y, fg)));
      }
    }
    board.dataset.oleCanvas = "morning";
    el.dataset.tone = "tool";
    return results;
  });
  t.diagnostic(JSON.stringify(contrast));
  for (const [name, ratio] of Object.entries(contrast)) assert.ok(ratio >= 3, name + " contrast " + ratio);
  await press("ArrowDown");
  const item = page.getByRole("menuitem", { name: "配方法题面", exact: true });
  const menu = await inspect(item);
  const hub = page.locator("[data-glass-hub] span");
  const long = [await caption(item.locator("span")), await caption(hub)];
  await press("ArrowDown");
  const unfocused = await inspect(item);
  const abbreviated = page.getByRole("menuitem", { name: "查看全部资料", exact: true });
  const short = [await caption(abbreviated.locator("span")), await caption(hub)];
  await press("Escape");
  await press("Tab");
  const wave = page.getByRole("button", { name: "声波" });
  const bar = await inspect(wave);
  t.diagnostic(JSON.stringify({ plain, circle, ring, menu, bar, long, short }));
  assert.ok(plain.focused && / [1-9][\d.]*px(?:,|$)/.test(plain.shadow), "positive control must have the COSS focus ring");
  assert.notEqual(plain.before, "none");
  assert.notEqual(plain.after, "none");
  for (const state of [circle, menu, bar]) {
    assert.ok(state.focused);
    assert.equal(state.before, "none");
    assert.equal(state.after, "none");
  }
  for (const state of [ring, menu, bar]) assert.ok(state.width > 0 && state.outline === "solid");
  assert.equal(circle.outline, "none");
  assert.equal(circle.shadow, "none");
  assert.equal(bar.shadow, "none");
  assert.equal(unfocused.focused, false);
  assert.equal(menu.shadow, unfocused.shadow);
  for (const label of long) {
    assert.ok(label.inside && label.clipped);
    assert.equal(label.overflow, "hidden");
    assert.equal(label.ellipsis, "ellipsis");
  }
  for (const label of short) {
    assert.equal(label.text, "全部资料");
    assert.ok(label.inside && !label.clipped);
  }

  // Selection, keyboard and meter must never draw competing rings.
  await press("Shift+Tab");
  await trigger.evaluate(el => el.setAttribute("aria-pressed", "true"));
  for (const [width, height] of [[1280, 720], [1920, 1080]]) {
    await page.setViewportSize({ width, height });
    const box = await lens.boundingBox();
    assert.equal(box.width, box.height);
    assert.equal((await inspect(trigger)).outline, "none");
    assert.equal((await inspect(lens)).width, 2);
  }
  await trigger.click();
  assert.equal((await inspect(trigger)).outline, "none");
  assert.equal((await inspect(lens)).outline, "solid");
  await page.mouse.down();
  await trigger.locator('[data-glass-meter="ring"]').waitFor({ timeout: 300 });
  assert.equal(await lens.evaluate(el => getComputedStyle(el).outlineStyle), "none");
  await page.mouse.up();

  // Bottom slots are only 46 px wide, including the slots next to the edges.
  await wave.evaluate(el => { el.style.width = "46px"; });
  const slot = await wave.boundingBox();
  await page.mouse.move(slot.x + slot.width / 2, slot.y + slot.height / 2);
  await page.mouse.down();
  await wave.locator('[data-glass-meter="line"]').waitFor({ timeout: 300 });
  const echo = page.locator('[data-glass-fan="bar"] [data-glass-hub]');
  await echo.waitFor();
  assert.equal(await echo.innerText(), "取消");
  assert.equal((await inspect(wave)).outline, "none");
  assert.equal(await wave.locator("[data-glass-lens]").isVisible(), false);
  const aim = await abbreviated.boundingBox();
  await page.mouse.move(aim.x + aim.width / 2, aim.y + aim.height / 2);
  await echo.getByText("全部资料").waitFor();
  assert.equal((await caption(echo.locator("span"))).clipped, false);
  assert.equal((await echo.locator("svg").boundingBox()).width, 16);
  const cue = await echo.boundingBox();
  t.diagnostic(JSON.stringify({ slot, cue }));
  assert.ok(cue.width > cue.height && cue.width <= slot.width && cue.height <= slot.height);
  assert.ok(Math.abs(cue.x + cue.width / 2 - slot.x - slot.width / 2) < 1);
  assert.ok(Math.abs(cue.y + cue.height / 2 - slot.y - slot.height / 2) < 1);
  assert.deepEqual(await wave.boundingBox(), slot);
  await page.mouse.up();
  await echo.waitFor({ state: "detached" });
  assert.equal(await wave.locator("[data-glass-lens]").isVisible(), true);
});

test("bar focus, hold and fan captions use the M2 contrast surfaces in every canvas", async t => {
  const page = await keyboardFixture(t);
  const bar = page.getByRole("button", { name: "声波" });
  const circle = page.getByRole("button", { name: "工具" });
  // Resolve the custom property through CSSOM to compare like-for-like precision.
  await page.evaluate(() => {
    window.glassColor = (el, role) => {
      const sample = document.createElement("span");
      sample.style.color = getComputedStyle(el).getPropertyValue("--ole-glass-" + role);
      document.body.append(sample);
      const resolved = getComputedStyle(sample).color;
      sample.remove();
      return resolved;
    };
  });
  const board = page.locator("main");
  for (const canvas of ["morning", "ivory", "pine", "navy"]) {
    await board.evaluate((el, name) => { el.dataset.oleCanvas = name; }, canvas);
    await circle.focus();
    await page.keyboard.press("Tab");
    const focus = await bar.evaluate(el => {
      const style = getComputedStyle(el);
      return style.outlineStyle === "solid" && style.outlineColor === window.glassColor(el, "island-ink");
    });
    assert.ok(focus, canvas + " bar focus");
    await bar.hover();
    await page.mouse.down();
    const meter = bar.locator('[data-glass-meter="line"] g[stroke]');
    assert.ok(await meter.evaluate(el => {
      const style = getComputedStyle(el);
      return style.stroke === window.glassColor(el, "island-accent");
    }, null, { timeout: 1000 }), canvas + " bar hold");
    await page.mouse.up();
    for (const shape of ["circle", "bar"]) {
      const trigger = shape === "circle" ? circle : bar;
      await trigger.press("ArrowDown");
      const popup = page.getByRole("menu");
      assert.equal(await popup.getAttribute("data-ole-canvas"), canvas);
      const matches = await popup.evaluate((el, shape) => {
        const hub = el.querySelector("[data-glass-hub]");
        const token = role => window.glassColor(hub, role);
        return ["tool", "resource", "interaction"].every(tone => {
          el.dataset.tone = tone;
          const solid = shape === "circle" ? "fab-solid" : "island-solid";
          const ink = shape === "bar" ? "island-ink" : tone === "resource" ? "fab-ink" : tone;
          return getComputedStyle(hub).backgroundColor === token(solid) &&
            getComputedStyle(hub.querySelector("span")).color === token(ink);
        });
      }, shape);
      assert.ok(matches, canvas + " " + shape + " hub");
      await page.keyboard.press("Escape");
      await popup.waitFor({ state: "detached" });
    }
  }
});
