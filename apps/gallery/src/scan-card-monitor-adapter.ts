import { createScanBatchSnapshot, summarizeScanBatch, type GalleryScanBatchSnapshot } from "./scan-batch-monitor-model";
import { scanFeedOrder, scanMetrics, scanRoster, type ScanPreset, type ScanSheet, type ScanState } from "./teacher-scan-model";

export function scanBatchSnapshotFromScanState(state: ScanState, round: number): GalleryScanBatchSnapshot {
  const counts = scanMetrics(state);
  return summarizeScanBatch({
    ...counts, total: scanRoster.length, scanMode: state.scanMode, gradingStarted: state.gradingStarted,
    flowPaused: state.pipelinePaused, round,
  });
}

// Only the paper gallery materializes its twelve demonstration records, on entry.
// The standalone monitor exchanges counts and the teacher's review intent.
export function openScanCardState(preset: ScanPreset, batch = createScanBatchSnapshot(preset, scanRoster.length), prior?: ScanState): ScanState {
  const { receipt, parse, grading } = batch.stages;
  const received = scanFeedOrder.slice(0, receipt.complete + receipt.issues);
  const sheets: ScanState["sheets"] = {};
  let newlyParsed = parse.complete;
  let newlyGraded = grading.complete;
  for (const [index, student] of received.entries()) {
    const previous = prior?.sheets[student];
    const missing = receipt.issues > 0 && student === 5;
    const question = parse.issues > 0 && student === 7;
    const status: ScanSheet["parse"] = missing ? "pending" : question ? "question" : previous?.parse === "ready" ? "ready" : "pending";
    const done = status === "ready" && Boolean(previous?.graded);
    sheets[student] = { ...previous, receipt: missing ? "missing-back" : "complete", parse: status, graded: done, batch: index < 5 ? 1 : 2 };
    if (status === "ready") newlyParsed--;
    if (done) newlyGraded--;
  }
  for (const student of received) {
    const sheet = sheets[student]!;
    if (sheet.receipt === "complete" && sheet.parse === "pending" && newlyParsed > 0) {
      sheet.parse = "ready";
      newlyParsed--;
    }
    if (sheet.parse === "ready" && !sheet.graded && newlyGraded > 0) {
      sheet.graded = true;
      newlyGraded--;
    }
  }
  return {
    sheets, scanMode: batch.scanMode, gradingStarted: batch.gradingStarted, highSpeed: preset === "concurrent",
    pipelinePaused: batch.flowPaused, scanRun: prior?.scanRun || (batch.scanMode === "paused" ? 1 : 0), scanSamples: [], announcement: "",
  };
}
