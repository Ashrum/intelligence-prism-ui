import assert from "node:assert/strict";
import { test } from "node:test";
import { valueMatrixIntensity, valueMatrixRange } from "../src/charts/value-matrix-scale.ts";

test("continuous matrix range excludes missing and invalid values but keeps zero", () => {
  const range = valueMatrixRange([null, Number.NaN, 0, 2, 5]);
  assert.deepEqual(range, { min: 0, max: 5 });
  assert.equal(valueMatrixIntensity(0, range!), 0);
  assert.equal(valueMatrixIntensity(5, range!), 1);
  assert.equal(valueMatrixIntensity(2, range!), 0.4);
  assert.equal(valueMatrixRange([null, undefined, Infinity]), null);
});

test("constant values and extreme finite ranges do not create a false interval or NaN", () => {
  assert.deepEqual(valueMatrixRange([0, 0]), { min: 0, max: 0 });
  assert.equal(valueMatrixIntensity(0, { min: 0, max: 0 }), 0.5);
  assert.equal(valueMatrixIntensity(0, { min: -Number.MAX_VALUE, max: Number.MAX_VALUE }), 0.5);
});
