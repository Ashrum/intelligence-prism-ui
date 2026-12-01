import assert from "node:assert/strict";
import { test } from "node:test";
import { questionDifficultyDistribution } from "../apps/gallery/src/pack-e-paper-statistics.ts";

test("Gallery difficulty shares count questions with unequal point values equally", () => {
  const picked = [{ level: "基础", points: 4 }, { level: "巩固", points: 6 }];
  assert.deepEqual(questionDifficultyDistribution(picked), [
    { level: "基础", count: 1, percentage: 50 },
    { level: "巩固", count: 1, percentage: 50 },
  ]);
});

test("Gallery difficulty shares handle empty and single-level selections", () => {
  assert.deepEqual(questionDifficultyDistribution([]).map(({ percentage }) => percentage), [0, 0]);
  assert.deepEqual(questionDifficultyDistribution([{ level: "巩固" }]).map(({ percentage }) => percentage), [0, 100]);
});
