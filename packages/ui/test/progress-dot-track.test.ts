import assert from "node:assert/strict";
import { test } from "node:test";
import { createElement } from "react";
import { renderToStaticMarkup } from "react-dom/server";
import { Progress, ProgressDotTrack } from "@ole/ui";
import {
  computeDotProgressFrame,
  progressDotRestingAlpha,
} from "../src/coss/progress-dot-frame.ts";

const grid = { width: 320, height: 28, rows: 3, columns: 32 };
const progress = { ...grid, mode: "progress", motion: "auto", scanning: false, elapsed: 0 } as const;

test("progress keeps a bounded resting lattice and a proportional, softened frontier", () => {
  const { width, height, rows, columns } = grid;
  const frame = computeDotProgressFrame({ ...progress, fraction: 12.25 / columns });
  assert.equal(frame.length, rows * columns);
  for (const { x, y, radius, alpha } of frame) {
    assert.ok(radius > 0 && x - radius >= 0 && x + radius <= width && y - radius >= 0 && y + radius <= height);
    assert.ok(alpha >= progressDotRestingAlpha && alpha <= 1);
  }
  const alpha = frame.slice(0, columns).map((dot) => dot.alpha);
  assert.ok(alpha.slice(0, 11).every((value) => value === 1));
  assert.ok(1 > alpha[11]! && alpha[11]! > alpha[12]! && alpha[12]! > progressDotRestingAlpha);
  assert.ok(alpha.slice(13).every((value) => value === progressDotRestingAlpha));
  for (const fill of [0, 0.25, 12.25, 31.75, 32]) {
    const row = computeDotProgressFrame({ ...progress, fraction: fill / columns }).slice(0, columns);
    const covered = row.reduce((total, dot) => total + (dot.alpha - progressDotRestingAlpha) / (1 - progressDotRestingAlpha), 0);
    assert.ok(Math.abs(covered - fill) < 1e-10);
  }
});

test("scan moves a luminous beam with a trailing falloff and has a fixed static frame", () => {
  const probe = { ...progress, columns: 18, mode: "scan-progress", scanning: true, fraction: 0 } as const;
  const first = computeDotProgressFrame({ ...probe, elapsed: 400 });
  const later = computeDotProgressFrame({ ...probe, elapsed: 850 });
  const peak = (frame: typeof first) => frame.slice(0, probe.columns)
    .reduce((best, dot, index, row) => dot.alpha > row[best]!.alpha ? index : best, 0);
  const left = peak(first);
  const right = peak(later);
  assert.ok(right > left + 5);
  assert.ok(later[right]!.alpha > 0.7);
  assert.ok(later[right - 1]!.alpha > later[right - 2]!.alpha);
  assert.equal(later[0]!.alpha, progressDotRestingAlpha);

  const staticProbe = { ...probe, motion: "static" } as const;
  const still = computeDotProgressFrame(staticProbe);
  assert.deepEqual(still, computeDotProgressFrame({ ...staticProbe, elapsed: 850 }));
  assert.ok(still.some((dot) => dot.alpha > 0.7));

  const measured = computeDotProgressFrame({ ...probe, scanning: false, fraction: 0.5, elapsed: 850 });
  assert.ok(measured.slice(0, 9).every((dot) => dot.alpha === 1));
  assert.ok(measured.slice(9, 18).every((dot) => dot.alpha === progressDotRestingAlpha));
});

test("SSR exports the decorative canvas inside the accessible Base UI progress bar", () => {
  const markup = renderToStaticMarkup(createElement(Progress, { value: 96, "aria-label": "Sync" },
    createElement(ProgressDotTrack, { mode: "progress", tone: "success" })));
  assert.match(markup, /role="progressbar"/);
  assert.match(markup, /aria-valuenow="96"/);
  assert.match(markup, /aria-label="Sync"/);
  assert.match(markup, /aria-hidden="true"[^>]*data-slot="progress-dot-track" data-mode="progress" data-tone="success"><canvas/);

  const scanning = renderToStaticMarkup(createElement(Progress, { value: null, min: 20, max: 250 },
    createElement(ProgressDotTrack, { mode: "scan-progress" })));
  assert.match(scanning, /aria-valuemin="20"/);
  assert.match(scanning, /aria-valuemax="250"/);
  assert.doesNotMatch(scanning, /aria-valuenow/);
});
