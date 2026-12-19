import assert from "node:assert/strict";
import test from "node:test";
import { assertPresets, assertSelection } from "../apps/gallery/scripts/teaching-presets.mjs";
import { stageStates } from "../apps/gallery/src/b-stage-routes.ts";

const registry = stageStates["ai-teaching-input"];
function scene(mobile = false, legacy = false) {
  const ids = legacy ? ["draft", "attachment-error", "streaming", "sent", "dock"] : Object.keys(registry);
  return {
    ids, labels: ids.map(id => registry[id]), icons: false, rows: mobile ? 2 : 1,
    layout: { split: mobile ? [1, 1, 1, 1, 1, 1, 2] : ids.map(() => 1),
      wrap: mobile ? "wrap" : "nowrap", usable: mobile ? 334 : 432, necessary: 398, overlaps: false, clipped: false },
  };
}

test("seven teaching presets, desktop and narrow geometry, five only for explicit replay", () => {
  assert.equal(assertPresets(scene(), registry, 1440).length, 7);
  assert.equal(assertPresets(scene(true), registry, 390).length, 7);
  assert.throws(() => assertPresets(scene(false, true), registry, 1440));
  assert.equal(assertPresets(scene(false, true), registry, 1440, true).length, 5);
  assert.throws(() => assertPresets(scene(), registry, 1440, true));
  assert.throws(() => assertPresets(scene(), { ...registry, queue: "待发" }, 1440));
  assert.throws(() => assertPresets(scene(), registry, 390));
  assert.throws(() => assertPresets(scene(true), registry, 1440));
});

test("reject bad order, labels, geometry, clipping and overlap", () => {
  for (const corrupt of [
    s => s.ids.reverse(), s => s.labels.reverse(), s => s.icons = true,
    s => s.layout.split[5] = 2, s => s.rows = 3, s => s.layout.wrap = "nowrap",
    s => s.layout.clipped = true, s => s.layout.overlaps = true, s => s.layout.usable = 420,
  ]) {
    const sample = scene(true);
    corrupt(sample);
    assert.throws(() => assertPresets(sample, registry, 390));
  }
});

test("all seven selections must match route and unique pressed button", () => {
  for (const id of Object.keys(registry)) {
    assertSelection(id, id, [id]);
    assert.throws(() => assertSelection(id, "other", [id]));
    for (const pressed of [[], ["other"], [id, id]]) assert.throws(() => assertSelection(id, id, pressed));
  }
});
