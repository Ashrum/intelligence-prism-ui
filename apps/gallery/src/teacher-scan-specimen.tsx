import {
  Button, Drawer, DrawerClose, DrawerDescription, DrawerFooter, DrawerHeader, DrawerPanel,
  DrawerPopup, DrawerTitle,
} from "@ole/ui";
import { X } from "lucide-react";
import { ScanBatchMonitor } from "./scan-batch-monitor";
import { opticalParseDuration, opticalScanDuration } from "./scan-optical-matrix";
import { ScanOpticalWorkspace } from "./scan-optical-workspace";
import { openScanCardState, scanBatchSnapshotFromScanState } from "./scan-card-monitor-adapter";
import { consumeScanSpecimenIssue, readScanSpecimenHandoff, saveScanSpecimenHandoff } from "./scan-specimen-navigation";
import { seat, type ScanStudent as Student } from "./teacher-scan-media";
import { StudentPaperReview } from "./student-paper-review";
import { type MouseEvent, useCallback, useEffect, useLayoutEffect, useReducer, useRef, useState } from "react";
import {
  changeScanState, estimateScanSeconds, nextGrading, nextParsing, nextReceipt, scanClass, scanMetrics,
  scanPreset, scanRoster,
  type ScanPreset, type ScanState,
} from "./teacher-scan-model";
import "./teacher-scan-specimen.css";

type PaperDetail = { student: Student; locate?: boolean };
type ReviewIssue = "missing-back" | "parse-issue";

// Keep the last opened paper workspace local to #95 so returning preserves a teacher's corrections.
let lastPaperVisit: { session: string; round: number; state: ScanState } | undefined;

function ScanScene({ preset }: { preset: ScanPreset }) {
  const [handoff] = useState(() => readScanSpecimenHandoff(preset, "cards"));
  const [state, dispatch] = useReducer(changeScanState, preset, value => {
    const sameVisit = handoff && lastPaperVisit?.session === handoff.session && lastPaperVisit.round === handoff.batch.round;
    return openScanCardState(value, handoff?.batch, sameVisit ? lastPaperVisit?.state : undefined);
  });
  const selectedAtEntry = handoff?.issue === "missing-back" ? 5 : handoff?.issue === "parse-issue" ? 7 : handoff?.student;
  const studentAtEntry = scanRoster.find(student => student.id === selectedAtEntry);
  const [selectedSeat, setSelectedSeat] = useState(selectedAtEntry);
  const [paperRequest, setPaperRequest] = useState(() => studentAtEntry ? { student: studentAtEntry.id, key: 0 } : undefined);
  const [detail, setDetail] = useState<PaperDetail | null>(() => handoff?.issue && studentAtEntry
    ? { student: studentAtEntry, locate: handoff.issue === "parse-issue" } : null);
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
  const gradeNext = !state.pipelinePaused && state.gradingStarted ? nextGrading(state) : undefined;
  const parseNext = !state.pipelinePaused ? nextParsing(state) : undefined;
  const batch = scanBatchSnapshotFromScanState(state, handoff?.batch.round ?? 1);
  const scanDuration = state.highSpeed ? 780 : opticalScanDuration;
  const missingStudent = scanRoster.find(student => state.sheets[student.id]?.receipt === "missing-back");
  const parseStudent = scanRoster.find(student => state.sheets[student.id]?.parse === "question");
  const selectedSheet = detail ? state.sheets[detail.student.id] : undefined;

  const receiptClock = useRef<{ student: number; remaining: number; started?: number } | null>(
    activeSeat !== undefined && handoff?.remainingMs !== undefined ? { student: activeSeat, remaining: handoff.remainingMs } : null,
  );
  const getScanElapsed = useCallback(() => {
    const clock = receiptClock.current;
    if (!clock) return 0;
    const runningTime = clock.started === undefined ? 0 : performance.now() - clock.started;
    return opticalScanDuration * Math.min(1, (scanDuration - clock.remaining + runningTime) / scanDuration);
  }, [scanDuration]);
  useLayoutEffect(() => {
    if (scanNext === undefined) return;
    const delay = receiptClock.current?.student === scanNext ? receiptClock.current.remaining : scanDuration;
    const started = performance.now();
    receiptClock.current = { student: scanNext, remaining: delay, started };
    const timer = window.setTimeout(() => dispatch({ type: "scan-next", student: scanNext, run: state.scanRun, time: Date.now() }), delay);
    return () => {
      window.clearTimeout(timer);
      receiptClock.current = { student: scanNext, remaining: Math.max(0, delay - (performance.now() - started)) };
    };
  }, [scanNext, state.scanRun, scanDuration]);

  useEffect(() => {
    if (gradeNext === undefined) return;
    const timer = window.setTimeout(() => dispatch({ type: "grade-next", student: gradeNext }), state.highSpeed ? 840 : 2200);
    return () => window.clearTimeout(timer);
  }, [gradeNext, state.highSpeed]);

  useEffect(() => {
    if (parseNext === undefined) return;
    const timer = window.setTimeout(() => dispatch({ type: "parse-next", student: parseNext }), state.highSpeed ? 700 : opticalParseDuration);
    return () => window.clearTimeout(timer);
  }, [parseNext, state.highSpeed]);

  const remainingScanMs = useCallback(() => activeSeat !== undefined && receiptClock.current?.student === activeSeat
    ? scanDuration * (1 - getScanElapsed() / opticalScanDuration) : undefined, [activeSeat, getScanElapsed, scanDuration]);

  useLayoutEffect(() => {
    if (!handoff?.session) return;
    const save = () => {
      lastPaperVisit = { session: handoff.session, round: handoff.batch.round, state };
      saveScanSpecimenHandoff(handoff.session, scanBatchSnapshotFromScanState(state, handoff.batch.round), remainingScanMs(), selectedSeat);
    };
    save();
    window.addEventListener("popstate", save, true);
    return () => window.removeEventListener("popstate", save, true);
  }, [handoff, state, remainingScanMs, selectedSeat]);

  useEffect(() => {
    if (handoff?.issue) consumeScanSpecimenIssue(handoff.session);
  }, [handoff]);

  function openDetail(event: MouseEvent<HTMLButtonElement>, next: PaperDetail) {
    trigger.current = event.currentTarget;
    setDetail(next);
    setReviewSession(session => session + 1);
    setDrawerOpen(true);
  }

  function reviewPaper(event: MouseEvent<HTMLButtonElement>, issue: ReviewIssue) {
    const student = issue === "missing-back" ? missingStudent : parseStudent;
    if (!student) return;
    setSelectedSeat(student.id);
    setPaperRequest(current => ({ student: student.id, key: (current?.key ?? 0) + 1 }));
    openDetail(event, { student, locate: issue === "parse-issue" });
  }

  return <div className="teacher-scan-scene" data-stage-specimen="" data-visual-scope="component"
    data-scan-view="cards" data-scan-preset={preset} data-scan-mode={state.scanMode}>
    <div role="status" aria-live="polite" aria-atomic="true" className="sr-only">{state.announcement}</div>
    <ScanBatchMonitor preset={preset} snapshot={batch} location="cards" receiptActionRef={receiptAction}
      receiptEstimateSeconds={estimateScanSeconds(state, counts.missing, total - counts.received)}
      onViewReceipts={() => rosterTitle.current?.focus()} onReview={reviewPaper}
      onToggle={() => dispatch({ type: state.highSpeed ? "toggle-pipeline" : "toggle-scanning" })}
      onStartGrading={() => dispatch({ type: "start-grading" })} />
    <ScanOpticalWorkspace state={state} activeSeat={activeSeat} getScanElapsed={getScanElapsed}
      paperRequest={paperRequest} onStudentSelected={setSelectedSeat} rosterHeadingRef={rosterTitle}
      onReview={(event, student, locate) => openDetail(event, { student, locate })} />
    <Drawer position="right" open={drawerOpen} onOpenChange={setDrawerOpen}>
      <DrawerPopup initialFocus={close} finalFocus={() => trigger.current?.isConnected ? trigger.current : rosterTitle.current ?? receiptAction.current}
        className="teacher-scan-drawer motion-reduce:transition-none" data-visual-scope="component">
        <DrawerHeader className="shrink-0 pr-16" allowSelection>
          <DrawerTitle>{detail ? `${detail.student.name}的答卷` : "学生答卷"}</DrawerTitle>
          <DrawerDescription>{detail
            ? `${seat(detail.student.id)} 号 · ${scanClass} · 第 ${selectedSheet?.batch} 批`
            : scanClass}</DrawerDescription>
          <DrawerClose ref={close} render={<Button size="icon-sm" variant="ghost" className="absolute top-4 right-4" />}
            aria-label="关闭扫描详情"><X aria-hidden="true" /></DrawerClose>
        </DrawerHeader>
        <DrawerPanel scrollFade={false} className="teacher-scan-drawer-panel">
          {detail && selectedSheet && <StudentPaperReview key={reviewSession} student={detail.student} sheet={selectedSheet} locate={detail.locate}
            onVerify={issue => { dispatch({ type: "verify", student: detail.student.id, issue }); close.current?.focus(); }} />}
        </DrawerPanel>
        <DrawerFooter className="shrink-0 border-t border-border">
          <DrawerClose render={<Button variant="outline" size="sm" />}>关闭详情</DrawerClose>
        </DrawerFooter>
      </DrawerPopup>
    </Drawer>
  </div>;
}

export default function TeacherScanSpecimen({ state }: { state: string }) {
  const preset = scanPreset(state);
  return <ScanScene key={preset} preset={preset} />;
}
