import {
  Badge, Button, Drawer, DrawerClose, DrawerDescription, DrawerFooter, DrawerHeader, DrawerPanel,
  DrawerPopup, DrawerTitle,
  Progress, ProgressIndicator, ProgressTrack, type BadgeProps,
} from "@ole/ui";
import { ScanLine, X } from "lucide-react";
import { OtherScanTasks } from "./teacher-other-scan-tasks";
import { opticalParseDuration, opticalScanDuration } from "./scan-optical-matrix";
import { ScanOpticalWorkspace } from "./scan-optical-workspace";
import { ScanTaskDeck, type ScanTaskStage } from "./scan-task-deck";
import { consumeScanSpecimenIssue, navigateToScanCards, readScanSpecimenHandoff, saveScanSpecimenHandoff } from "./scan-specimen-navigation";
import { seat, type ScanStudent as Student } from "./teacher-scan-media";
import { StudentPaperReview } from "./student-paper-review";
import { type MouseEvent, useCallback, useEffect, useLayoutEffect, useReducer, useRef, useState } from "react";
import {
  changeScanState, createScanState, estimateScanSeconds, nextGrading, nextParsing, nextReceipt, scanClass, scanMetrics,
  scanPreset, scanRoster, scanTitle,
  type ScanPreset, type ScanSheet,
} from "./teacher-scan-model";
import "./teacher-scan-specimen.css";

type Detail = { type: "paper"; student: Student; locate?: boolean } | { type: "grading" };
type ReviewIssue = "missing-back" | "parse-issue";

function sheetStatus(sheet?: ScanSheet): { label: string; variant: BadgeProps["variant"] } {
  if (!sheet) return { label: "待收", variant: "outline" };
  if (sheet.receipt === "missing-back") return { label: "缺背面", variant: "action-required" };
  if (sheet.parse === "question") return { label: "第 8 题待核对", variant: "review-recommended" };
  if (sheet.parse === "pending") return { label: "待解析", variant: "info" };
  return { label: sheet.graded ? "已批阅" : "已收齐", variant: "success" };
}

function ScanProgress({ label, value, total, readout }: {
  label: string; value: number; total: number; readout: string;
}) {
  return <Progress value={value} max={total} aria-label={label} aria-valuetext={readout}>
    <ProgressTrack className="rounded-full border-0 bg-muted"><ProgressIndicator className="motion-reduce:transition-none" /></ProgressTrack>
  </Progress>;
}

function ScanScene({ preset, view }: { preset: ScanPreset; view: "cards" | "monitor" }) {
  const [handoff] = useState(() => readScanSpecimenHandoff(preset, view));
  const [state, dispatch] = useReducer(changeScanState, preset, value => handoff?.state ?? createScanState(value));
  const studentAtEntry = scanRoster.find(student => student.id === handoff?.student);
  const [selectedSeat, setSelectedSeat] = useState(handoff?.student);
  const [paperRequest, setPaperRequest] = useState(() => studentAtEntry ? { student: studentAtEntry.id, key: 0 } : undefined);
  const [detail, setDetail] = useState<Detail | null>(() => view === "cards" && handoff?.issue && studentAtEntry
    ? { type: "paper", student: studentAtEntry, locate: handoff.issue === "parse-issue" } : null);
  const [drawerOpen, setDrawerOpen] = useState(detail !== null);
  const [reviewSession, setReviewSession] = useState(0);
  const trigger = useRef<HTMLButtonElement>(null);
  const close = useRef<HTMLButtonElement>(null);
  const receiptAction = useRef<HTMLButtonElement>(null);
  const rosterTitle = useRef<HTMLHeadingElement>(null);

  const counts = scanMetrics(state);
  const total = scanRoster.length;
  const scanNext = state.scanMode === "running" ? nextReceipt(state) : undefined;
  const activeSeat = scanNext ?? (state.scanMode === "paused" && state.scanRun > 0 ? nextReceipt(state) : undefined);
  const gradeNext = state.gradingStarted ? nextGrading(state) : undefined;
  const parseNext = nextParsing(state);
  const currentBatch = counts.received <= 5 ? 1 : 2;
  const remaining = total - counts.received;
  const estimate = estimateScanSeconds(state, counts.missing, remaining);
  const readout = `已收 ${counts.received}/${total} 份`;
  const gradingReadout = `已批 ${counts.graded}/${counts.verified} 份`;
  const gradingActive = gradeNext !== undefined;
  const scanning = state.scanMode === "running";
  const label = scanning ? "正在扫描" : state.scanMode === "paused" && activeSeat ? "收卷已暂停"
    : counts.missing ? "缺页待核对" : state.scanMode === "finished" ? "收卷完成" : "等待接收";
  const receiptDetail = [
    `第 ${currentBatch} 批`,
    `${counts.pages} 页`, `待收 ${activeSeat !== undefined ? remaining - 1 : remaining} 人`,
    counts.missing > 0 && `${counts.missing} 份缺背面`,
    estimate !== undefined && `预计约 ${estimate} 秒`,
  ].filter(Boolean).join(" · ");
  const parseLabel = counts.pendingParse ? "正在解析" : counts.parseIssues ? "识别待核对" : "已解析";
  const parseTotal = counts.received - counts.missing;
  const parseReadout = `已解析 ${counts.parsed}/${parseTotal} 份`;
  const parseDetail = [
    counts.pendingParse > 0 && `${counts.pendingParse} 份待解析`,
    counts.parseIssues > 0 && `${counts.parseIssues} 份作答识别待核对`,
  ].filter(Boolean).join(" · ") || "已解析答卷均可批阅";
  const gradingLabel = !state.gradingStarted ? "等待批阅"
    : gradingActive ? "正在批阅" : counts.graded === total ? "批阅完成" : "等待可批答卷";
  const missingStudent = scanRoster.find(student => state.sheets[student.id]?.receipt === "missing-back");
  const parseStudent = scanRoster.find(student => state.sheets[student.id]?.parse === "question");
  const selectedSheet = detail?.type === "paper" ? state.sheets[detail.student.id] : undefined;

  const receiptClock = useRef<{ student: number; remaining: number; started?: number } | null>(
    activeSeat !== undefined && handoff?.remainingMs !== undefined ? { student: activeSeat, remaining: handoff.remainingMs } : null,
  );
  const getScanElapsed = useCallback(() => {
    const clock = receiptClock.current;
    if (!clock) return 0;
    const runningTime = clock.started === undefined ? 0 : performance.now() - clock.started;
    return Math.min(opticalScanDuration, opticalScanDuration - clock.remaining + runningTime);
  }, []);
  useLayoutEffect(() => {
    if (scanNext === undefined) return;
    const delay = receiptClock.current?.student === scanNext ? receiptClock.current.remaining : opticalScanDuration;
    const started = performance.now();
    receiptClock.current = { student: scanNext, remaining: delay, started };
    const timer = window.setTimeout(() => dispatch({ type: "scan-next", student: scanNext, run: state.scanRun, time: Date.now() }), delay);
    return () => {
      window.clearTimeout(timer);
      receiptClock.current = { student: scanNext, remaining: Math.max(0, delay - (performance.now() - started)) };
    };
  }, [scanNext, state.scanRun]);

  useEffect(() => {
    if (gradeNext === undefined) return;
    const timer = window.setTimeout(() => dispatch({ type: "grade-next", student: gradeNext }), 2200);
    return () => window.clearTimeout(timer);
  }, [gradeNext]);

  useEffect(() => {
    if (parseNext === undefined) return;
    const timer = window.setTimeout(() => dispatch({ type: "parse-next", student: parseNext }), opticalParseDuration);
    return () => window.clearTimeout(timer);
  }, [parseNext]);

  const remainingScanMs = useCallback(() => activeSeat !== undefined && receiptClock.current?.student === activeSeat
    ? Math.max(0, opticalScanDuration - getScanElapsed()) : undefined, [activeSeat, getScanElapsed]);

  useLayoutEffect(() => {
    if (!handoff?.session) return;
    const save = () => saveScanSpecimenHandoff(handoff.session, state, remainingScanMs(), selectedSeat);
    save();
    window.addEventListener("popstate", save, true);
    return () => window.removeEventListener("popstate", save, true);
  }, [handoff?.session, state, remainingScanMs, selectedSeat]);

  useEffect(() => {
    if (view === "cards" && handoff?.issue) consumeScanSpecimenIssue(handoff.session);
  }, [view, handoff]);

  function openDetail(event: MouseEvent<HTMLButtonElement>, next: Detail) {
    trigger.current = event.currentTarget;
    setDetail(next);
    setReviewSession(session => session + 1);
    setDrawerOpen(true);
  }

  function showReceipts() {
    if (view === "monitor") navigateToScanCards(preset, state, remainingScanMs());
    else rosterTitle.current?.focus();
  }

  function reviewAction(student: Student | undefined, issue: ReviewIssue, title: string) {
    if (!student) return null;
    return <Button size="sm" variant="outline" data-review-action={issue} aria-haspopup={view === "cards" ? "dialog" : undefined}
      onClick={event => {
        if (view === "monitor") navigateToScanCards(preset, state, remainingScanMs(), student.id, issue);
        else {
          setSelectedSeat(student.id);
          setPaperRequest(current => ({ student: student.id, key: (current?.key ?? 0) + 1 }));
          openDetail(event, { type: "paper", student, locate: issue === "parse-issue" });
        }
      }}>{title}</Button>;
  }

  const scanAction = <Button variant="outline" size="sm" disabled={state.scanMode === "finished"}
    onClick={() => dispatch({ type: "toggle-scanning" })}>
    <ScanLine aria-hidden="true" />
    {scanning ? "暂停模拟扫描" : state.scanMode === "idle" ? "开始模拟扫描" : state.scanMode === "paused" ? "继续模拟扫描" : "模拟扫描已结束"}
  </Button>;
  const stages: ScanTaskStage[] = [
    {
      name: "收卷", label, count: readout, detail: receiptDetail, progressLabel: "答卷扫描进度",
      value: counts.received, total,
      actions: <>
        {reviewAction(missingStudent, "missing-back", "核对缺背面")}
        <Button ref={receiptAction} size="sm" variant="link" onClick={showReceipts}>查看收卷</Button>
        <OtherScanTasks />
      </>,
    },
    {
      name: "试卷解析", label: parseLabel, count: parseReadout, detail: parseDetail, progressLabel: "完整答卷的试卷解析进度",
      upstream: counts.missing ? `${counts.missing} 份待补页` : undefined,
      value: counts.parsed, total: parseTotal,
      actions: reviewAction(parseStudent, "parse-issue", "核对第 8 题"),
    },
    {
      name: "AI 批阅", label: gradingLabel, count: gradingReadout, detail: `${counts.verified} 份可批 · ${counts.verified - counts.graded} 份待批`,
      upstream: counts.received > counts.verified ? `${counts.received - counts.verified} 份等待上游` : undefined,
      progressLabel: "可批答卷的批阅进度", value: counts.graded, total: counts.verified,
      actions: state.gradingStarted
        ? <Button size="sm" variant="link" aria-haspopup="dialog" onClick={event => openDetail(event, { type: "grading" })}>查看进度</Button>
        : <Button size="sm" variant="outline" disabled={!counts.verified} onClick={() => dispatch({ type: "start-grading" })}>开始模拟批阅</Button>,
    },
  ];

  return <div className="teacher-scan-scene" data-stage-specimen="" data-visual-scope="component"
    data-scan-view={view} data-scan-preset={preset} data-scan-mode={state.scanMode}>
    <div role="status" aria-live="polite" aria-atomic="true" className="sr-only">{state.announcement}</div>
    <ScanTaskDeck state={state} activeSeat={activeSeat} stages={stages} scanAction={scanAction} />
    {view === "cards" && <ScanOpticalWorkspace state={state} activeSeat={activeSeat} getScanElapsed={getScanElapsed}
      paperRequest={paperRequest} onStudentSelected={setSelectedSeat} rosterHeadingRef={rosterTitle}
      onReview={(event, student, locate) => openDetail(event, { type: "paper", student, locate })} />}
    <Drawer position="right" open={drawerOpen} onOpenChange={setDrawerOpen}>
      <DrawerPopup initialFocus={close} finalFocus={() => trigger.current?.isConnected ? trigger.current : rosterTitle.current ?? receiptAction.current}
        className="teacher-scan-drawer motion-reduce:transition-none" data-visual-scope="component">
        <DrawerHeader className="shrink-0 pr-16" allowSelection>
          <DrawerTitle>{detail?.type === "paper" ? `${detail.student.name}的答卷` : "AI 批阅进度"}</DrawerTitle>
          <DrawerDescription>{detail?.type === "paper"
            ? `${seat(detail.student.id)} 号 · ${scanClass} · 第 ${selectedSheet?.batch} 批`
            : `${scanTitle} · ${scanClass}`}</DrawerDescription>
          <DrawerClose ref={close} render={<Button size="icon-sm" variant="ghost" className="absolute top-4 right-4" />}
            aria-label="关闭扫描详情"><X aria-hidden="true" /></DrawerClose>
        </DrawerHeader>
        <DrawerPanel scrollFade={false} className="teacher-scan-drawer-panel">
          {detail?.type === "paper" && selectedSheet && <StudentPaperReview key={reviewSession} student={detail.student} sheet={selectedSheet} locate={detail.locate}
            onVerify={issue => { dispatch({ type: "verify", student: detail.student.id, issue }); close.current?.focus(); }} />}
          {detail?.type === "grading" && <div className="teacher-scan-grading-detail">
            <Badge className="justify-self-start" variant={gradingActive ? "info" : "outline"}>{gradingLabel}</Badge>
            <p className="teacher-scan-monitor-readout"><strong>{gradingReadout}</strong> · {counts.verified - counts.graded} 份待批</p>
            {counts.verified > 0 && <ScanProgress label="可批答卷的批阅进度" value={counts.graded} total={counts.verified} readout={gradingReadout} />}
            <p className="teacher-scan-meta">核对完成的答卷进入批阅队列。收卷可同时继续。</p>
            <ul className="teacher-scan-grading-roster" aria-label="已收答卷的批阅状态">
              {scanRoster.filter(student => state.sheets[student.id]).map(student => {
                const sheet = state.sheets[student.id];
                const entry = sheetStatus(sheet);
                const status = sheet?.parse === "ready" && !sheet.graded ? "待批" : entry.label;
                return <li key={student.id}><span className="teacher-scan-seat">{seat(student.id)}</span><span>{student.name}</span>
                  <Badge variant={status === "待批" ? "outline" : entry.variant}>{status}</Badge></li>;
              })}
            </ul>
          </div>}
        </DrawerPanel>
        <DrawerFooter className="shrink-0 border-t border-border">
          <DrawerClose render={<Button variant="outline" size="sm" />}>关闭详情</DrawerClose>
        </DrawerFooter>
      </DrawerPopup>
    </Drawer>
  </div>;
}

export default function TeacherScanSpecimen({ state, view = "cards" }: { state: string; view?: "cards" | "monitor" }) {
  const preset = scanPreset(state);
  return <ScanScene key={`${view}:${preset}`} preset={preset} view={view} />;
}

export function TeacherMonitorSpecimen({ state }: { state: string }) {
  return <TeacherScanSpecimen state={state} view="monitor" />;
}
