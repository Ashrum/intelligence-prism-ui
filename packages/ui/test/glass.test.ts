import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { test } from "node:test";
import { createElement as h } from "react";
import { renderToStaticMarkup } from "react-dom/server";
import { GlassSurface, HoldAction, VoiceWave } from "@ole/ui/glass";
import { distance, placeFan, progress, targetAt } from "../src/glass/gesture.ts";
import type { Point, HoldEdge } from "../src/glass/gesture.ts";

test("the meter and the trigger share one deadline, including long confirmation", () => {
  for (const delay of [340, 350, 950]) {
    assert.equal(progress(-1, delay), 0);
    assert.equal(progress(0, delay), 0);
    assert.equal(progress(delay / 2, delay), .5);
    assert.ok(progress(delay - 1, delay) < 1);
    assert.equal(progress(delay, delay), 1);
    assert.equal(progress(delay + 80, delay), 1);
  }
});

test("all choices fit, remain distinct and resolve to their own id on either edge", () => {
  const screens = [[1280, 720], [1920, 1080], [320, 568], [568, 320], [320, 320]] as const;
  for (const [width, height] of screens) {
    const positions: [HoldEdge, Point][] = [];
    for (const y of [42, height / 2 - 56, height / 2, height / 2 + 56, height - 48]) {
      positions.push(["left", {x:43,y}], ["right", {x: width-43,y}]);
    }
    for (const x of [50, width / 2, width - 50]) positions.push(["bottom", {x, y:height-37}]);
    for (const [edge, origin] of positions) {
      for (let n = 1; n <= 6; n++) {
        const fan = placeFan(origin, edge, n, width, height);
        if (width >= 1280) assert.ok(fan.radius > 0);
        assert.equal(fan.choices.length, n);
        assert.equal(targetAt(fan, origin), -1);
        for (const [i,p] of fan.choices.entries()) {
          assert.ok(p.x >= 36 && p.x <= width - 36 && p.y >= 36 && p.y <= height - 36);
          assert.ok(distance(p, origin) >= 64);
          assert.equal(targetAt(fan, p), i);
          for (const prev of fan.choices.slice(0, i)) assert.ok(distance(p,prev) >= 70);
          if (!fan.radius) continue;
          const along = (ratio: number) => ({ x:origin.x+(p.x-origin.x)*ratio, y:origin.y+(p.y-origin.y)*ratio });
          assert.equal(targetAt(fan, along(.7)), i);
          assert.equal(targetAt(fan, along(3)), -1);
        }
      }
    }
  }
});

test("the contact point stays still and the visual order mirrors without relabeling", () => {
  for (const bottom of [false, true]) {
    const x = 43, y = bottom ? 683 : 360;
    const left = placeFan({x, y}, bottom ? "bottom" : "left", 6, 1280, 720);
    const right = placeFan({x:1280-x, y}, bottom ? "bottom" : "right", 6, 1280, 720);
    assert.deepEqual(right.origin, { x: 1280 - x, y });
    assert.notEqual(left.sweep, right.sweep);
    for (const [i,p] of left.choices.entries()) {
      const q = right.choices[i]!;
      assert.ok(Math.abs(q.x + p.x - 1280) < 1e-6);
      assert.ok(Math.abs(q.y - p.y) < 1e-6);
    }
  }
});

test("captured positions outside the viewport cannot commit a nearby action", () => {
  const fan = placeFan({ x:56, y:683 }, "bottom", 5, 1280, 720);
  assert.equal(targetAt(fan, { x:-1, y:515 }), -1);
  const mirrored = placeFan({x:1224, y:683}, "bottom", 5, 1280, 720);
  assert.equal(targetAt(mirrored, { x:1280, y:515 }), -1);
});

test("pressing near the edge cannot aim without moving away from the contact point", () => {
  const fan = placeFan({x:43,y:540}, "left", 5, 1920, 1080);
  const contact = {x:70,y:540};
  assert.equal(targetAt(fan, {x:83,y:540}, contact), -1);
  assert.equal(targetAt(fan, fan.choices[2]!, contact), 2);
  const bar = placeFan({x:70,y:1043}, "bottom", 5, 1920, 1080);
  const edge = {x:114,y:1043};
  assert.equal(targetAt(bar, edge, edge), -1);
  assert.equal(targetAt(bar, {x:116,y:1043}, edge), -1);
  assert.equal(targetAt(bar, bar.choices[4]!, edge), 4);
});

test("empty or overloaded menus are rejected", () => {
  for (const n of [0, 7]) assert.throws(() => placeFan({x:43,y:320}, "left", n, 1280, 720), RangeError);
});

test("public surface is opt-in and the graphic contains five decorative strokes only", () => {
  const html = renderToStaticMarkup(h(GlassSurface, {}, h(HoldAction, {
    children: h(VoiceWave), label: "声波", edge: "bottom", shape: "bar",
    choices: [{ id: "1", label:"放大", icon: null }], onPick() {},
  })));
  assert.match(html, /data-glass-surface/);
  assert.match(html, /aria-label="声波"/);
  assert.match(html, /aria-expanded="false"/);
  assert.match(html, /data-glass-wave/);
  assert.equal((html.match(/<line /g) ?? []).length, 5);
  assert.doesNotMatch(html, /<path|<circle|role="menu"/);
});

test("the opt-in stylesheet routes each hit to its own tone without leaking internals", () => {
  const load = (name: string) => readFileSync(new URL(import.meta.resolve(name)), "utf8");
  const css = load("@ole/ui/styles/glass.css");
  assert.match(css, /\[data-glass-action="circle"\]:disabled\s*\{[^}]*color: var\(--ole-glass-fab-ink\)/);
  assert.match(css, /\[data-glass-action="bar"\]:disabled\s*\{[^}]*color: var\(--ole-glass-island-muted\)/);
  const tones = ["tool", "resource", "interaction"];
  for (const tone of tones) {
    const rule = css.split(`[data-tone="${tone}"] {`)[1]?.split("}")[0];
    assert.ok(rule?.includes(`--glass-active-bg: var(--ole-glass-active-bg-${tone})`), tone);
    assert.ok(css.includes(`--ole-glass-active-bg-${tone}:`), tone);
  }
  assert.match(css, /\[data-current\][^{]*\{[^}]*background: var\(--glass-active-bg\)/);
  assert.doesNotMatch(load("@ole/ui/styles/tokens.css"), /--ole-glass-/);
  for (const path of ["@ole/ui/glass/gesture", "@ole/ui/dist/glass", "@ole/ui/styles/glass.tokens.css"]) {
    assert.throws(() => import.meta.resolve(path), { code: "ERR_PACKAGE_PATH_NOT_EXPORTED" });
  }
});
