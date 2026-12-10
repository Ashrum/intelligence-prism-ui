import type { ScanBatchFlowState, ScanBatchScanMode, ScanBatchSnapshot, ScanBatchStageId } from "@ole/ui";

export const scanBatchDemoTotal = 12;
export const scanBatchTaskTitle = "平面直角坐标系随堂练习";
export const scanBatchClass = "八年级（2）班";

export type GalleryScanBatchSnapshot = ScanBatchSnapshot & { round: number };

export type ScanBatchPreset = "scanning" | "concurrent" | "exception" | "complete";
export type ScanBatchCounts = {
  total: number;
  received: number;
  parsed: number;
  graded: number;
  missing: number;
  parseIssues: number;
  scanMode: ScanBatchScanMode;
  gradingStarted: boolean;
  receiptActive?: number;
  parseActive?: number;
  gradingActive?: number;
  flowPaused?: boolean;
  round?: number;
};

export function scanBatchPreset(value: string): ScanBatchPreset {
  if (value === "exception" || value === "scanning" || value === "complete") return value;
  return "concurrent";
}

// Receipt and parsing totals include papers awaiting review. Stage buckets are disjoint.
function readScanBatchSnapshot(counts: ScanBatchCounts): GalleryScanBatchSnapshot {
  const {
    total, received, parsed, graded, missing, parseIssues, scanMode, gradingStarted,
    receiptActive = 0, parseActive = 0, gradingActive = 0, flowPaused = false, round = 1,
  } = counts;
  const verified = parsed - parseIssues;
  let state: ScanBatchFlowState = "idle";
  if (graded === total) state = "complete";
  else if (flowPaused) state = "paused";
  else if (scanMode === "running" || parseActive > 0 || gradingActive > 0) state = "flowing";
  else if (scanMode === "paused") state = "paused";
  else if (missing > 0 || parseIssues > 0) state = "exception";

  return {
    batch: received > Math.ceil(total * 5 / 12) ? 2 : 1,
    round, state, scanMode, gradingStarted, flowPaused,
    pages: received * 2 - missing,
    stages: {
      receipt: {
        total, complete: received - missing, active: receiptActive, queued: total - received - receiptActive,
        issues: missing, blocked: 0, waiting: 0,
      },
      parse: {
        total, complete: verified, active: parseActive, queued: received - missing - parsed - parseActive,
        issues: parseIssues, blocked: missing, waiting: total - received,
      },
      grading: {
        total, complete: graded, active: gradingActive, queued: verified - graded - gradingActive,
        issues: 0, blocked: missing + parseIssues, waiting: total - missing - parsed,
      },
    },
  };
}

function readCounts(snapshot: GalleryScanBatchSnapshot): ScanBatchCounts {
  const { receipt, parse, grading } = snapshot.stages;
  return {
    total: receipt.total, received: receipt.complete + receipt.issues, parsed: parse.complete + parse.issues,
    graded: grading.complete, missing: receipt.issues, parseIssues: parse.issues, scanMode: snapshot.scanMode,
    gradingStarted: snapshot.gradingStarted, flowPaused: snapshot.flowPaused, round: snapshot.round,
    receiptActive: receipt.active, parseActive: parse.active, gradingActive: grading.active,
  };
}

export function summarizeScanBatch(counts: ScanBatchCounts): GalleryScanBatchSnapshot {
  const { total, received, missing, parsed, parseIssues, graded, gradingStarted } = counts;
  const scanMode = received === total ? "finished" : counts.scanMode;
  const receiptCapacity = Math.min(total - received, Math.ceil(total / 8));
  const receiptActive = scanMode === "running" ? receiptCapacity
    : scanMode === "paused" ? Math.min(counts.receiptActive ?? receiptCapacity, total - received) : 0;
  return readScanBatchSnapshot({
    ...counts,
    scanMode, receiptActive,
    parseActive: Math.min(received - missing - parsed, Math.ceil(total / 10)),
    gradingActive: gradingStarted ? Math.min(parsed - parseIssues - graded, Math.ceil(total / 12)) : 0,
  });
}

export function createScanBatchSnapshot(preset: ScanBatchPreset, total = scanBatchDemoTotal, round = 1): GalleryScanBatchSnapshot {
  const counts: ScanBatchCounts = {
    total, round, received: 0, parsed: 0, graded: 0, missing: 0, parseIssues: 0,
    scanMode: "finished", gradingStarted: true,
  };

  switch (preset) {
    case "scanning": {
      const received = Math.floor(total / 3);
      return summarizeScanBatch({ ...counts, received, parsed: received, scanMode: "idle", gradingStarted: false });
    }
    case "concurrent":
      return summarizeScanBatch({
        ...counts, received: Math.floor(total / 2), parsed: Math.floor(total / 3), graded: Math.floor(total / 6),
        scanMode: "running",
      });
    case "exception": {
      const missing = Math.min(1, total);
      const parsed = total - missing;
      const parseIssues = total > 144 ? 0 : Math.min(1, parsed);
      return summarizeScanBatch({ ...counts, received: total, parsed, graded: parsed - parseIssues, missing, parseIssues });
    }
    case "complete":
      return summarizeScanBatch({ ...counts, received: total, parsed: total, graded: total });
  }
}

function activeBatchWork(snapshot: GalleryScanBatchSnapshot, stage: ScanBatchStageId) {
  if (snapshot.flowPaused || stage === "receipt" && snapshot.scanMode !== "running") return 0;
  return snapshot.stages[stage].active;
}

export function hasActiveScanBatchWork(snapshot: GalleryScanBatchSnapshot) {
  return Boolean(activeBatchWork(snapshot, "receipt") || activeBatchWork(snapshot, "parse") || activeBatchWork(snapshot, "grading"));
}

export function advanceScanBatch(snapshot: GalleryScanBatchSnapshot, stage: ScanBatchStageId): GalleryScanBatchSnapshot {
  const amount = activeBatchWork(snapshot, stage);
  if (amount === 0) return snapshot;
  const counts = readCounts(snapshot);
  switch (stage) {
    case "receipt": counts.received += amount; break;
    case "parse": counts.parsed += amount; break;
    case "grading": counts.graded += amount; break;
  }
  return summarizeScanBatch(counts);
}

export function toggleScanBatchFlow(snapshot: GalleryScanBatchSnapshot): GalleryScanBatchSnapshot {
  const counts = readCounts(snapshot);
  if (snapshot.flowPaused) {
    return summarizeScanBatch({ ...counts, flowPaused: false, scanMode: counts.scanMode === "finished" ? "finished" : "running" });
  }
  return readScanBatchSnapshot({ ...counts, flowPaused: true, scanMode: counts.scanMode === "running" ? "paused" : counts.scanMode });
}

export function toggleScanBatchReceipt(snapshot: GalleryScanBatchSnapshot): GalleryScanBatchSnapshot {
  if (snapshot.scanMode === "finished") return snapshot;
  const counts = readCounts(snapshot);
  const scanMode = counts.scanMode === "running" ? "paused" : "running";
  return summarizeScanBatch({ ...counts, scanMode });
}

export function startScanBatchGrading(snapshot: GalleryScanBatchSnapshot): GalleryScanBatchSnapshot {
  if (snapshot.gradingStarted || snapshot.stages.grading.queued === 0) return snapshot;
  return summarizeScanBatch({ ...readCounts(snapshot), gradingStarted: true });
}

// The monitor knows the synthetic feed order, but never needs to load student records or scans.
// Only materialize the visible demo (12, 48 or 320); aggregate snapshots/hand-offs stay constant sized.
export function withMonitorPaperOrder(batch: GalleryScanBatchSnapshot): GalleryScanBatchSnapshot {
  const { receipt, parse, grading } = batch.stages;
  const total = receipt.total;
  const positions = Array.from({ length: total }, (_, i) => i);
  // In the 12-paper replay the sixth receipt is the missing back, the seventh the OCR review.
  const issueIndex = total === 12 ? 5 : Math.min(total - 1, Math.floor(total * .865));
  const parseIssueIndex = total === 12 ? 6 : Math.min(total - 1, Math.floor(total * .62));
  type State = NonNullable<typeof receipt.paperStates>[number];
  function order(stage: typeof receipt, reserve: (index: number) => State | undefined): State[] {
    let complete = stage.complete, active = stage.active, queued = stage.queued;
    return positions.map(index => {
      const fixed = reserve(index);
      if (fixed) return fixed;
      if (complete > 0) { complete--; return "complete"; }
      if (active > 0) { active--; return "active"; }
      if (queued > 0) { queued--; return "queued"; }
      return "waiting";
    });
  }
  const r = order(receipt, i => receipt.issues && i === issueIndex ? "issues" : undefined);
  const p = order(parse, i => r[i] === "issues" ? "blocked" : r[i] !== "complete" ? "waiting"
    : parse.issues && i === parseIssueIndex ? "issues" : undefined);
  const g = order(grading, i => p[i] === "blocked" || p[i] === "issues" ? "blocked" : p[i] !== "complete" ? "waiting" : undefined);
  return { ...batch, stages: { receipt: { ...receipt, paperStates: r }, parse: { ...parse, paperStates: p }, grading: { ...grading, paperStates: g } } };
}
