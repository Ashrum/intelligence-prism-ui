import assert from "node:assert/strict";
import { test } from "node:test";
import {
  advanceScanBatch, createScanBatchSnapshot, hasActiveScanBatchWork, startScanBatchGrading, summarizeScanBatch,
  toggleScanBatchFlow, toggleScanBatchReceipt,
} from "../src/scan-batch-monitor-model.ts";

const stages = ["grading", "parse", "receipt"];

function assertConserved({ stages: { receipt, parse, grading }, pages }) {
  for (const stage of [receipt, parse, grading]) {
    const parts = [stage.complete, stage.active, stage.queued, stage.issues, stage.blocked, stage.waiting];
    assert.ok(parts.every(value => Number.isInteger(value) && value >= 0));
    assert.equal(parts.reduce((total, value) => total + value, 0), stage.total);
  }
  assert.equal(pages, (receipt.complete + receipt.issues) * 2 - receipt.issues);
  assert.ok(parse.complete + parse.issues <= receipt.complete);
  assert.ok(grading.complete <= parse.complete);
}

test("staggered updates settle a batch without allocating per-paper data", () => {
  const initial = createScanBatchSnapshot("concurrent");
  assert.deepEqual(stages.map(stage => initial.stages[stage].complete), [2, 4, 6]);
  assert.ok(stages.every(stage => initial.stages[stage].active > 0));
  const firstTick = advanceScanBatch(initial, "grading");
  assert.equal(firstTick.stages.receipt.complete, initial.stages.receipt.complete);
  assert.equal(firstTick.stages.parse.complete, initial.stages.parse.complete);
  assert.ok(firstTick.stages.grading.complete > initial.stages.grading.complete);

  for (const total of [1, 2, 12, 48, 1_000_000]) {
    let batch = createScanBatchSnapshot("concurrent", total, 2);
    assertConserved(batch);
    for (let tick = 0; tick < 90 && hasActiveScanBatchWork(batch); tick++) {
      batch = advanceScanBatch(batch, stages[tick % stages.length]);
      assertConserved(batch);
    }
    assert.equal(batch.state, "complete");
    assert.equal(batch.round, 2);
    assert.equal(batch.scanMode, "finished");
    assert.ok(stages.every(stage => batch.stages[stage].complete === total));
    assert.equal(hasActiveScanBatchWork(batch), false);
    assert.ok(JSON.stringify(batch).length < 800);
  }
});

test("pipeline pause freezes all stages and single-stage pause leaves downstream running", () => {
  const batch = createScanBatchSnapshot("concurrent");
  const paused = toggleScanBatchFlow(batch);
  assert.equal(paused.state, "paused");
  assert.equal(paused.flowPaused, true);
  assert.deepEqual(paused.stages, batch.stages);
  for (const stage of stages) assert.equal(advanceScanBatch(paused, stage), paused);
  assert.deepEqual(toggleScanBatchFlow(paused), batch);

  const ready = createScanBatchSnapshot("scanning");
  assert.equal(ready.scanMode, "idle");
  assert.equal(ready.gradingStarted, false);
  assert.equal(hasActiveScanBatchWork(ready), false);
  const scanning = toggleScanBatchReceipt(ready);
  const receiptPaused = toggleScanBatchReceipt(advanceScanBatch(scanning, "receipt"));
  assert.equal(receiptPaused.scanMode, "paused");
  assert.equal(receiptPaused.flowPaused, false);
  assert.equal(advanceScanBatch(receiptPaused, "receipt"), receiptPaused);
  const parsed = advanceScanBatch(receiptPaused, "parse");
  assert.ok(parsed.stages.parse.complete > receiptPaused.stages.parse.complete);
  const grading = startScanBatchGrading(parsed);
  assert.equal(grading.gradingStarted, true);
  assert.ok(advanceScanBatch(grading, "grading").stages.grading.complete > 0);
});

test("each exception blocks its own downstream and a reconciled copy resumes", () => {
  const batch = createScanBatchSnapshot("exception");
  assertConserved(batch);
  assert.equal(batch.state, "exception");
  assert.equal(batch.stages.receipt.issues, 1);
  assert.equal(batch.stages.parse.issues, 1);
  assert.equal(batch.stages.parse.blocked, 1);
  assert.equal(batch.stages.grading.blocked, 2);
  assert.equal(hasActiveScanBatchWork(batch), false);

  const afterBackScan = summarizeScanBatch({
    total: 12, received: 12, parsed: 11, graded: 10, missing: 0, parseIssues: 1,
    scanMode: "running", gradingStarted: true, receiptActive: 2,
  });
  assertConserved(afterBackScan);
  assert.equal(afterBackScan.scanMode, "finished");
  assert.equal(afterBackScan.stages.receipt.active, 0);
  assert.equal(afterBackScan.stages.parse.active, 1);
  const settled = advanceScanBatch(advanceScanBatch(afterBackScan, "parse"), "grading");
  assertConserved(settled);
  assert.equal(settled.state, "exception");
  assert.equal(settled.stages.grading.complete, 11);
  assert.equal(settled.stages.grading.blocked, 1);
});

test("handoff can infer paused intake capacity without changing the totals", () => {
  const batch = summarizeScanBatch({
    total: 12, received: 6, parsed: 4, graded: 2, missing: 0, parseIssues: 0,
    scanMode: "paused", gradingStarted: true, flowPaused: true, round: 3,
  });
  assertConserved(batch);
  assert.equal(batch.stages.receipt.active, 2);
  assert.equal(batch.round, 3);
  assert.equal(hasActiveScanBatchWork(batch), false);
  assert.deepEqual(toggleScanBatchFlow(batch).stages, batch.stages);
});

test("monitor slices follow each simulated paper through all three stages without double-counting upstream exceptions", async () => {
  const { withMonitorPaperOrder } = await import("../src/scan-batch-monitor-model.ts");
  for (const total of [12, 48, 320]) for (const preset of ["concurrent", "scanning", "exception", "complete"]) {
    let batch = createScanBatchSnapshot(preset, total);
    for (let tick = 0; tick < 18; tick++) {
      const { stages: { receipt, parse, grading } } = withMonitorPaperOrder(batch);
      for (const stage of [receipt, parse, grading]) {
        assert.equal(stage.paperStates.length, total);
        for (const key of ["complete", "active", "queued", "issues", "blocked", "waiting"])
          assert.equal(stage.paperStates.filter(s => s === key).length, stage[key]);
      }
      for (let i = 0; i < total; i++) {
        if (receipt.paperStates[i] === "issues") assert.equal(parse.paperStates[i], "blocked");
        if (["issues", "blocked"].includes(parse.paperStates[i])) assert.equal(grading.paperStates[i], "blocked");
      }
      if (preset === "exception" && total === 320) assert.equal(receipt.issues + parse.issues + grading.issues, 1);
      if (!hasActiveScanBatchWork(batch)) break;
      batch = stages.reduce(advanceScanBatch, batch);
    }
  }
});
