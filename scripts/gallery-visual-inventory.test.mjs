import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { test } from "node:test";
import { createInventory, inspectInventory } from "../apps/gallery/scripts/visual-contract-inventory.mjs";
import { galleryNumbers } from "../apps/gallery/src/gallery-numbering.ts";

const { assets } = JSON.parse(readFileSync(new URL("../docs/legacy-anchors.lock.json", import.meta.url), "utf8"));
const inventory = createInventory(galleryNumbers, assets);
const observations = () => inventory.map(({ canonicalId: id, number }) => ({ id, number: String(number) }));

test("M5 uses all 83 active registry numbers and retains each active legacy route", () => {
  assert.deepEqual(inventory.map(({ number }) => number), Array.from({ length: 88 }, (_, index) => index + 1).filter(n => ![9, 22, 56, 57, 62].includes(n)));
  assert.equal(inventory.find(({ number }) => number === 54).canonicalId, "split-review-pane");
  assert.equal(inventory.filter(({ kind }) => kind !== "home").length, 10);
  assert.equal(inventory.filter(({ legacyUrl }) => legacyUrl !== null).length, 31);
  const byId = new Map(inventory.map((asset) => [asset.canonicalId, asset]));
  for (const legacy of assets.filter(({ kind }) => kind !== "group")) {
    if (!Object.hasOwn(galleryNumbers, legacy.canonicalId)) {
      assert.equal(byId.has(legacy.canonicalId), false, legacy.canonicalId);
      continue;
    }
    assert.equal(byId.get(legacy.canonicalId)?.legacyUrl, legacy.legacyUrl);
    assert.equal(byId.get(legacy.canonicalId)?.auditAnchor, legacy.kind === "home" ? legacy.bareId : legacy.canonicalId);
  }
  assert.equal(byId.get("prism-colors").auditAnchor, "color-specimen");
  assert.equal(byId.get("image-preview").number, 87);
  assert.equal(byId.get("ai-thread-outline").number, 88);
  assert.equal(byId.get("ole-logo").number, 78);
  assert.equal(byId.get("chart-treemap").number, 79);
  assert.equal(inspectInventory(inventory, observations()).valid, true);
});

test("M5 flags a duplicate, unregistered ID and swapped numbers even at the expected total", () => {
  const observed = observations();
  observed[0] = observed[1];
  observed[2] = { ...observed[2], id: "unregistered" };
  [observed[3].number, observed[4].number] = [observed[4].number, observed[3].number];
  const result = inspectInventory(inventory, observed);
  assert.equal(result.observed, 83);
  assert.equal(result.valid, false);
  assert.deepEqual(result.missing, ["ai-teaching-input", "exam-stepper"]);
  assert.deepEqual(result.duplicates, [{ id: "date-picker", count: 2 }]);
  assert.deepEqual(result.extras, ["unregistered"]);
  assert.deepEqual(result.wrongNumbers, [
    { id: "command", expected: 4, observed: "5" },
    { id: "card", expected: 5, observed: "4" },
  ]);
});

test("M5 rejects an invalid numbering table or a missing legacy entry", () => {
  assert.throws(() => createInventory({ ...galleryNumbers, "date-picker": 1 }, assets), /uniquely/);
  assert.throws(() => createInventory(galleryNumbers, assets.filter(({ canonicalId }) => canonicalId !== "date-picker")), /31 unique active legacy/);
});
