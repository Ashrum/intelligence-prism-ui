import assert from "node:assert/strict";
import { existsSync } from "node:fs";
import { test } from "node:test";
import * as ui from "@ole/ui";
import { catalogSourcePaths, componentGroups, findGalleryExamples, fixtureExamples } from "../apps/gallery/src/gallery-catalog.ts";

test("Gallery examples name real package exports and committed source paths", () => {
  const components = componentGroups.flatMap(({ examples }) => examples);
  for (const [examples, count] of [[components, 25], [fixtureExamples, 7]]) {
    assert.equal(new Set(examples.map(({ id }) => id)).size, count);
    for (const example of examples) {
      for (const name of example.exports) assert.ok(Object.hasOwn(ui, name), `${example.id} lists unknown API ${name}`);
    }
  }
  for (const path of catalogSourcePaths) assert.ok(existsSync(new URL(`../${path}`, import.meta.url)), path);
  assert.ok(fixtureExamples.find(({ id }) => id === "form").exports.includes("ProcessHost"));
  assert.ok(!fixtureExamples.find(({ id }) => id === "grading").exports.includes("ProcessHost"));
});

test("Gallery lookup searches actions, states, upstream references and fixtures", () => {
  const ids = (query) => findGalleryExamples(query).flatMap(({ examples }) => examples.map(({ id }) => id));
  assert.ok(ids("保存后离开").includes("form"));
  assert.ok(ids("工作台场景 焦点").includes("split"));
  assert.ok(ids("ｔａｎｓｔａｃｋ virtual").includes("virtual-list"));
  assert.deepEqual(ids("Dice UI"), ["tags-input", "editable", "file-upload"]);
  assert.deepEqual(ids("xq89--no-match"), []);
});
