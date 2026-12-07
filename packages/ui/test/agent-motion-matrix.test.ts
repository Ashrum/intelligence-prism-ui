import assert from "node:assert/strict";
import { test } from "node:test";
import { createElement } from "react";
import { renderToStaticMarkup } from "react-dom/server";
import {
  AiMotionMatrix, computeMotionMatrixFrame, motionMatrixIsAnimating, motionMatrixRestingAlpha,
  motionMatrixSizes, motionMatrixStates, motionMatrixTransitionMs,
  type AiMotionMatrixSize,
} from "@ole/ui/ai";

test("all six states render a bounded dot lattice at the four public sizes", () => {
  assert.deepEqual(motionMatrixStates, ["thinking", "retrieving", "analyzing", "generating", "awaiting_human", "completed"]);
  assert.deepEqual(motionMatrixSizes, {
    sm: { pixels: 16, grid: 5 }, md: { pixels: 20, grid: 5 }, lg: { pixels: 32, grid: 7 }, xl: { pixels: 56, grid: 9 },
  });
  for (const size of Object.keys(motionMatrixSizes) as AiMotionMatrixSize[]) {
    const { pixels, grid } = motionMatrixSizes[size];
    for (const state of motionMatrixStates) {
      for (const shape of ["square", "rounded", "circle"] as const) {
        for (const elapsed of [undefined, 0, 580, 1520]) {
          const frame = computeMotionMatrixFrame({ state, size, shape, elapsed });
          assert.equal(frame.length, grid * grid);
          assert.ok(frame.some((dot) => dot.visible));
          for (const { x, y, radius, alpha, visible } of frame) {
            assert.ok(radius > 0 && x - radius >= 0 && y - radius >= 0 && x + radius <= pixels && y + radius <= pixels);
            assert.ok(visible ? alpha >= motionMatrixRestingAlpha && alpha <= 1 : alpha === 0);
          }
          if (elapsed === undefined) assert.ok(frame.some((dot) => dot.alpha >= 0.58), `${state} / ${size} / ${shape}`);
        }
      }
    }
  }
});

test("square, rounded and circle are distinct symmetric masks on a 9×9 lattice", () => {
  const base = { state: "thinking", size: "xl" } as const;
  const square = computeMotionMatrixFrame({ ...base, shape: "square" });
  const rounded = computeMotionMatrixFrame({ ...base, shape: "rounded" });
  const circle = computeMotionMatrixFrame({ ...base, shape: "circle" });
  for (const corner of [0, 8, 72, 80]) {
    assert.equal(square[corner]?.visible, true);
    assert.equal(rounded[corner]?.visible, false);
    assert.equal(circle[corner]?.visible, false);
  }
  for (const frame of [rounded, circle]) {
    assert.equal(frame[40]?.visible, true);
    const mask = frame.map((dot) => dot.visible);
    assert.deepEqual(mask, [...mask].reverse());
  }
  assert.ok(rounded.filter((dot) => dot.visible).length > circle.filter((dot) => dot.visible).length);
});

test("reduced-motion icons are distinct, repeatable frames and each ongoing state has motion", () => {
  const staticIcons = motionMatrixStates.map((state) => {
    const options = { state, size: "xl" } as const;
    const frame = computeMotionMatrixFrame(options);
    assert.deepEqual(frame, computeMotionMatrixFrame(options));
    if (state !== "completed") {
      assert.notDeepEqual(computeMotionMatrixFrame({ ...options, elapsed: 580 }),
        computeMotionMatrixFrame({ ...options, elapsed: 1010 }), state);
      assert.equal(motionMatrixIsAnimating(state, 3000), true);
    }
    return JSON.stringify(frame.map((dot) => dot.alpha));
  });
  assert.equal(new Set(staticIcons).size, 6);
});

test("normal state changes interpolate from the displayed frame over 240 ms", () => {
  const from = computeMotionMatrixFrame({ state: "thinking", size: "xl", elapsed: 600 });
  const target = { state: "generating", size: "xl" } as const;
  const duration = motionMatrixTransitionMs.normal;
  const halfway = computeMotionMatrixFrame({ ...target, elapsed: duration / 2, from });
  const halfwayTarget = computeMotionMatrixFrame({ ...target, elapsed: duration / 2 });
  assert.deepEqual(computeMotionMatrixFrame({ ...target, elapsed: 0, from }), from);
  assert.ok(halfway.every((dot, index) =>
    Math.abs(dot.alpha - (halfwayTarget[index]!.alpha + from[index]!.alpha) / 2) < 1e-12));
  assert.deepEqual(computeMotionMatrixFrame({ ...target, elapsed: duration, from }),
    computeMotionMatrixFrame({ ...target, elapsed: duration }));
});

test("completion morphs to a legible check and releases the animation clock at 350 ms", () => {
  const options = { state: "completed", size: "xl" } as const;
  const from = computeMotionMatrixFrame({ state: "generating", size: "xl", elapsed: 610 });
  const check = computeMotionMatrixFrame(options);
  const foreground = check.filter((dot) => dot.alpha >= 0.7);
  assert.ok(foreground.some((dot) => dot.x < 20 && dot.y >= 28));
  assert.ok(foreground.some((dot) => dot.x > 37 && dot.y < 23));
  assert.ok(foreground.some((dot) => dot.x > 18 && dot.x < 28 && dot.y > 34));
  assert.ok(foreground.length < check.filter((dot) => dot.alpha === motionMatrixRestingAlpha).length);
  assert.deepEqual(computeMotionMatrixFrame({ ...options, elapsed: 0, from }), from);
  const mid = computeMotionMatrixFrame({ ...options, elapsed: 175, from });
  assert.notDeepEqual(mid, from);
  assert.notDeepEqual(mid, check);
  for (const elapsed of [350, 5000]) {
    assert.deepEqual(computeMotionMatrixFrame({ ...options, elapsed, from }), check);
    assert.equal(motionMatrixIsAnimating("completed", elapsed, true), false);
  }
  assert.equal(motionMatrixIsAnimating("completed", 349, true), true);
  assert.equal(motionMatrixIsAnimating("completed", 0), false);
});

test("SSR renders a decorative Canvas by default and a live status when labelled", () => {
  const decorative = renderToStaticMarkup(createElement(AiMotionMatrix, { state: "thinking" }));
  assert.match(decorative, /data-state="thinking" data-size="md" data-shape="rounded"/);
  assert.match(decorative, /aria-hidden="true"><canvas[^>]*width="20" height="20" aria-hidden="true">/);
  assert.doesNotMatch(decorative, /role="status"|aria-live/);

  const labelled = renderToStaticMarkup(createElement(AiMotionMatrix, {
    state: "awaiting_human", size: "xl", shape: "circle", motion: "static", label: "待你确认", announcement: "polite",
  }));
  assert.match(labelled, /data-state="awaiting_human" data-size="xl" data-shape="circle"/);
  assert.match(labelled, /role="status" aria-live="polite" aria-atomic="true"/);
  assert.match(labelled, /<canvas[^>]*width="56" height="56"[^>]*><\/canvas><span class="sr-only">待你确认<\/span>/);
  assert.match(renderToStaticMarkup(createElement(AiMotionMatrix, { state: "completed", label: "已完成" })),
    /role="status" aria-live="off"/);
});
