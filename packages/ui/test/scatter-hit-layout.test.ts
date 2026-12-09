import assert from "node:assert/strict";
import { test } from "node:test";
import { spreadScatterHits } from "../src/charts/scatter-hit-layout.ts";

test("nearby plotted points receive distinct 24px touch targets without moving the data", () => {
  const input = [{id:"b",x:101,y:60},{id:"a",x:100,y:65},{id:"c",x:103,y:63}];
  const result = spreadScatterHits(input, 300);
  assert.deepEqual(result.map(p => [p.id,p.x,p.y]), [["a",100,65],["b",101,60],["c",103,63]]);
  assert.ok(result.every((p,i) => i === 0 || p.hitX - result[i-1]!.hitX >= 24));
  assert.ok(result[0]!.hitX >= 12 && result.at(-1)!.hitX <= 288);
});

test("canvas must fit the targets; caller can grow it for dense data", () => {
  assert.throws(() => spreadScatterHits([{id:"a",x:1,y:0},{id:"b",x:1,y:0}], 47), RangeError);
  assert.equal(spreadScatterHits([{id:"a",x:1,y:0},{id:"b",x:1,y:0}], 48).length, 2);
});
