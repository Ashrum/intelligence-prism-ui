import type { ScanBatchPreset } from "./scan-batch-monitor-model";
export { scanBatchTaskTitle as scanTitle, scanBatchClass as scanClass } from "./scan-batch-monitor-model";

export const scanRoster = [
  "林书禾", "周以安", "沈嘉禾", "乔一诺", "陈向宁", "苏时雨",
  "许知遥", "梁星澄", "温予晨", "江明澈", "赵书宁", "何雨桐",
].map((name, index) => ({ id: index + 1, name }));

// A scanner can receive papers in a different order from the class roster.
export const scanFeedOrder = [1, 3, 2, 4, 6, 5, 7, 9, 11, 8, 10, 12];

type Receipt = "complete" | "missing-back";
type Parse = "pending" | "ready" | "question";
type ScanMode = "idle" | "running" | "paused" | "finished";
export type ScanPreset = ScanBatchPreset;
export type ScanSheet = { receipt: Receipt; parse: Parse; batch: number; graded: boolean; arrivedAt?: number };
export type ScanState = {
  sheets: Partial<Record<number, ScanSheet>>;
  scanMode: ScanMode;
  scanRun: number;
  gradingStarted: boolean;
  highSpeed: boolean;
  pipelinePaused: boolean;
  scanSamples: readonly number[];
  announcement: string;
};
type ScanAction =
  | { type: "toggle-scanning" }
  | { type: "toggle-pipeline" }
  | { type: "scan-next"; run: number; student: number; time: number }
  | { type: "parse-next"; student: number }
  | { type: "start-grading" }
  | { type: "grade-next"; student: number }
  | { type: "verify"; student: number; issue: "missing-back" | "parse-issue" };

export function scanPreset(value: string): ScanPreset {
  if (value === "exception" || value === "concurrent" || value === "complete") return value;
  return "scanning";
}

function receive(student: number, highSpeed: boolean): ScanSheet {
  const batch = scanFeedOrder.indexOf(student) >= 5 ? 2 : 1;
  const receipt = !highSpeed && student === 5 ? "missing-back" : "complete";
  return { receipt, parse: "pending", batch, graded: false };
}

export function scanMetrics(state: ScanState) {
  const sheets = Object.values(state.sheets).filter(sheet => sheet !== undefined);
  const received = sheets.length;
  const missing = sheets.filter(sheet => sheet.receipt === "missing-back").length;
  const parseIssues = sheets.filter(sheet => sheet.parse === "question").length;
  const pendingParse = sheets.filter(sheet => sheet.receipt === "complete" && sheet.parse === "pending").length;
  const verified = received - missing - pendingParse - parseIssues;
  const graded = sheets.filter(sheet => sheet.graded).length;
  const pages = received * 2 - missing;
  return { received, verified, graded, pages, missing, parseIssues, pendingParse, parsed: verified + parseIssues };
}

export function nextReceipt(state: ScanState) {
  return scanFeedOrder.find(student => !state.sheets[student]);
}

export function estimateScanSeconds(state: ScanState, missing: number, remaining: number) {
  const samples = state.scanSamples;
  if (state.scanMode !== "running" || missing || samples.length < 3 || remaining <= 0) return undefined;
  const elapsed = (samples.at(-1) ?? 0) - (samples[0] ?? 0);
  if (elapsed <= 0) return undefined;
  return Math.ceil(elapsed * remaining / (samples.length - 1) / 1000);
}

export function nextGrading(state: ScanState) {
  return scanFeedOrder.find(student => {
    const sheet = state.sheets[student];
    return sheet?.parse === "ready" && !sheet.graded;
  });
}

export function nextParsing(state: ScanState) {
  return scanFeedOrder.find(student => {
    const sheet = state.sheets[student];
    return sheet?.receipt === "complete" && sheet.parse === "pending";
  });
}

export function changeScanState(state: ScanState, action: ScanAction): ScanState {
  switch (action.type) {
    case "toggle-pipeline": {
      const paused = !state.pipelinePaused;
      return { ...state, pipelinePaused: paused, scanRun: state.scanRun + 1,
        scanMode: nextReceipt(state) ? paused ? "paused" : "running" : "finished",
        announcement: paused ? "已暂停模拟流水线" : "已继续模拟流水线" };
    }
    case "toggle-scanning": {
      if (!nextReceipt(state)) return state;
      const running = state.scanMode !== "running";
      return {
        ...state,
        scanMode: running ? "running" : "paused",
        scanRun: state.scanRun + 1,
        scanSamples: [],
        announcement: running ? "开始模拟收卷" : "已暂停模拟收卷",
      };
    }
    case "scan-next": {
      const { student, run, time } = action;
      if (state.scanMode !== "running" || state.scanRun !== run || student !== nextReceipt(state)) return state;
      const sheet = { ...receive(student, state.highSpeed), arrivedAt: time };
      const sheets = { ...state.sheets, [student]: sheet };
      const received = Object.keys(sheets).length;
      const name = scanRoster[student - 1]?.name ?? `${student} 号`;
      const issue = sheet.receipt === "missing-back" ? "，缺背面" : "";
      return {
        ...state,
        sheets,
        scanMode: received === scanRoster.length ? "finished" : "running",
        scanSamples: [...state.scanSamples.slice(-3), time],
        announcement: `${name}已收卷${issue}。共收到 ${received}/${scanRoster.length} 份。`,
      };
    }
    case "parse-next": {
      const sheet = state.sheets[action.student];
      if (state.pipelinePaused || !sheet || sheet.receipt !== "complete" || sheet.parse !== "pending") return state;
      const parse = !state.highSpeed && action.student === 7 ? "question" : "ready";
      return {
        ...state,
        sheets: { ...state.sheets, [action.student]: { ...sheet, parse } },
        announcement: parse === "question" ? "许知遥第 8 题待核对。" : state.announcement,
      };
    }
    case "start-grading":
      if (state.gradingStarted || !nextGrading(state)) return state;
      return { ...state, gradingStarted: true, announcement: "开始模拟 AI 批阅完整答卷" };
    case "grade-next": {
      const sheet = state.sheets[action.student];
      if (state.pipelinePaused || !state.gradingStarted || !sheet || sheet.graded || sheet.parse !== "ready") return state;
      return { ...state, sheets: { ...state.sheets, [action.student]: { ...sheet, graded: true } } };
    }
    case "verify": {
      const sheet = state.sheets[action.student];
      if (!sheet) return state;
      const back = action.issue === "missing-back";
      const stillPending = back ? sheet.receipt === "missing-back" : sheet.parse === "question";
      if (!stillPending) return state;
      const name = scanRoster[action.student - 1]?.name ?? `${action.student} 号`;
      return {
        ...state,
        sheets: { ...state.sheets, [action.student]: { ...sheet, receipt: "complete", parse: back ? "pending" : "ready" } },
        announcement: back ? `${name}已补收背面，进入解析。` : `${name}第 8 题已按原卷核对，答卷可批。`,
      };
    }
  }
}
