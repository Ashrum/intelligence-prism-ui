import assert from "node:assert/strict";
import { existsSync } from "node:fs";
import { test } from "node:test";
import * as ui from "@ole/ui";
import * as ai from "@ole/ui/ai";
import { catalogSourcePaths, componentGroups, findGalleryExamples, fixtureExamples } from "../apps/gallery/src/gallery-catalog.ts";

test("Gallery examples name real package exports and committed source paths", () => {
  const components = componentGroups.flatMap(({ examples }) => examples);
  for (const [examples, count] of [[components, 25], [fixtureExamples, 10]]) {
    assert.equal(new Set(examples.map(({ id }) => id)).size, count);
    for (const example of examples) {
      for (const name of example.exports) assert.ok(Object.hasOwn(ui, name), `${example.id} lists unknown API ${name}`);
      for (const name of example.aiExports ?? []) {
        assert.ok(Object.hasOwn(ai, name), `${example.id} lists unknown AI API ${name}`);
        assert.equal(Object.hasOwn(ui, name), false, `${name} must stay on @ole/ui/ai`);
      }
    }
  }
  for (const path of catalogSourcePaths) assert.ok(existsSync(new URL(`../${path}`, import.meta.url)), path);
  assert.ok(fixtureExamples.find(({ id }) => id === "form").exports.includes("ProcessHost"));
  assert.ok(!fixtureExamples.find(({ id }) => id === "grading").exports.includes("ProcessHost"));
  assert.deepEqual(fixtureExamples.map(({ id }) => id), [
    "list", "split", "form", "focus", "grading", "overlays", "states",
    "ai-input-recovery", "ai-tool-approval", "ai-document-basket",
  ]);
  for (const example of fixtureExamples.slice(-3)) {
    assert.equal(example.sample, "apps/gallery/src/pack-e-fixtures.tsx");
    assert.ok(example.aiExports.length > 0);
  }
  assert.equal(Object.hasOwn(ai, "SplitReviewPane"), false);
});

test("Gallery lookup searches actions, states, upstream references and fixtures", () => {
  const ids = (query) => findGalleryExamples(query).flatMap(({ examples }) => examples.map(({ id }) => id));
  assert.ok(ids("保存后离开").includes("form"));
  assert.ok(ids("工作台场景 焦点").includes("split"));
  assert.ok(ids("ｔａｎｓｔａｃｋ virtual").includes("virtual-list"));
  assert.deepEqual(ids("Dice UI"), ["tags-input", "editable", "file-upload"]);
  assert.deepEqual(ids("MessageScroller"), ["ai-input-recovery"]);
  assert.deepEqual(ids("xq89--no-match"), []);
});
