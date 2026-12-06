import {
  Avatar, AvatarFallback, Badge, Button, Card, Drawer, DrawerClose, DrawerDescription, DrawerFooter, DrawerHeader, DrawerPanel,
  DrawerPopup, DrawerTitle, PaperStage,
  Progress, ProgressIndicator, ProgressTrack, type BadgeProps,
} from "@ole/ui";
import { ArrowUpRight, FileCheck2, ScanLine, X } from "lucide-react";
import { OtherScanTasks } from "./teacher-other-scan-tasks";
import { opticalParseDuration, opticalScanDuration } from "./scan-optical-matrix";
import { ScanOpticalWorkspace } from "./scan-optical-workspace";
import { ScanTaskDeck, type ScanTaskStage } from "./scan-task-deck";
import { ScanTaskReview } from "./scan-task-review";
import { scanImage, seat, type ScanStudent as Student, type ScanSide as Side } from "./teacher-scan-media";
import { TeacherActivityDots, type TeacherDotsPattern } from "./teacher-activity-dots";
import { type MouseEvent, type ReactNode, useCallback, useEffect, useId, useLayoutEffect, useReducer, useRef, useState } from "react";
import {
  changeScanState, createScanState, estimateScanSeconds, nextGrading, nextParsing, nextReceipt, scanClass, scanMetrics,
  scanPreset, scanRoster, scanTitle,
  type ScanPreset, type ScanSheet,
} from "./teacher-scan-model";
import "./teacher-media-motion.css";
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

function StudentScanCard({ student, sheet, onOpen }: {
  student: Student; sheet?: ScanSheet;
  onOpen: (event: MouseEvent<HTMLButtonElement>, detail: Detail) => void;
}) {
  const [imageReady, setImageReady] = useState(false);
  const [imageFailed, setImageFailed] = useState(false);
  const status = sheetStatus(sheet);
  const wantsReview = sheet && (sheet.receipt === "missing-back" || sheet.parse === "question");
  const action = wantsReview ? "核对卷面" : "查看答卷";
  const [wasWaiting] = useState(!sheet);
  const arrived = wasWaiting && sheet?.arrivedAt !== undefined;
  const captionId = useId();

  async function showDecodedImage(image: HTMLImageElement) {
    try {
      await image.decode();
    } catch {
      if (!image.naturalWidth && image.isConnected) setImageFailed(true);
    }
    if (image.naturalWidth && image.isConnected) setImageReady(true);
  }

  return (
    <Card render={<li />} className="teacher-scan-card" data-scan-student={seat(student.id)}
      data-receipt={sheet?.receipt ?? "waiting"} data-parse={sheet?.parse} data-arrival={arrived || undefined}>
      <Avatar className="teacher-scan-seat" id={`${captionId}-seat`} aria-label={`座号 ${seat(student.id)}`}>
        <AvatarFallback className={sheet ? "teacher-scan-seat-fill" : undefined}>{seat(student.id)}</AvatarFallback>
      </Avatar>
      <strong className="teacher-scan-name" title={student.name}>{student.name}</strong>
      {sheet && <div className="teacher-scan-thumbnail">
        {imageFailed && <span className="teacher-scan-meta">卷面图加载失败</span>}
        <img className={arrived ? "teacher-media-reveal" : undefined} src={scanImage(student, "front")}
          alt="" width="1240" height="1754" decoding="async" loading={arrived ? "eager" : "lazy"}
          data-image-ready={imageReady || undefined} onLoad={event => void showDecodedImage(event.currentTarget)}
          onError={() => setImageFailed(true)} />
      </div>}
      <div className="teacher-scan-card-caption" id={captionId}>
        {wantsReview
          ? <Badge variant={status.variant}>{status.label}</Badge>
          : <span className="teacher-scan-card-status">{status.label}</span>}
        {sheet && <span className="teacher-scan-page-count">
          <span className="teacher-scan-meta">{sheet.receipt === "missing-back" ? "1/2 页" : "2 页"}</span>
          <ArrowUpRight className="teacher-scan-open-icon" aria-hidden="true" />
        </span>}
      </div>
      {arrived && imageReady && <div className="teacher-scan-arrival"><TeacherActivityDots pattern="scan-bar" once /></div>}
      {sheet && <Button size="icon-xs" variant="ghost" className="teacher-scan-open" aria-haspopup="dialog"
        aria-label={`${action} · ${student.name}`} aria-describedby={`${captionId}-seat ${captionId}`} title={action}
        onClick={event => onOpen(event, { type: "paper", student })} />}
    </Card>
  );
}

function ScanProgress({ label, value, total, readout }: {
  label: string; value: number; total: number; readout: string;
}) {
  return <Progress value={value} max={total} aria-label={label} aria-valuetext={readout}>
    <ProgressTrack className="rounded-full border-0 bg-muted"><ProgressIndicator className="motion-reduce:transition-none" /></ProgressTrack>
  </Progress>;
}

function MonitorRow({ group, label, tone, meter, count, detail, actions, activity }: {
  group: string; label: string; tone: BadgeProps["variant"]; meter?: ReactNode;
  count: string; detail: string; actions?: ReactNode; activity?: TeacherDotsPattern;
}) {
  return <div className="teacher-scan-monitor-row" aria-label={group} role="group">
    <div className="teacher-scan-monitor-identity">
      <strong>{group}</strong><Badge variant={tone}>{label}</Badge>
      {activity && <TeacherActivityDots pattern={activity} />}
    </div>
    <div className="teacher-scan-monitor-facts">
      <div className="teacher-scan-monitor-readout"><strong>{count}</strong><span>{detail}</span></div>
      {meter}
    </div>
    <div className="teacher-scan-monitor-actions">{actions}</div>
  </div>;
}

function PaperReview({ student, sheet, locate = false, onVerify }: {
  student: Student; sheet: ScanSheet; locate?: boolean; onVerify: (issue: "missing-back" | "parse-issue") => void;
}) {
  const [side, setSide] = useState<Side>("front");
  const [stagedBack, setStagedBack] = useState(false);
  const [located, setLocated] = useState(locate);
  const [confirmation, setConfirmation] = useState("");
  const previewId = useId();
  const missingBack = sheet.receipt === "missing-back";
  const parseIssue = sheet.parse === "question";
  const showingQuestion = parseIssue && located && side === "front";
  const hasBack = !missingBack || stagedBack;
  const sideName = (side === "front" ? "正面" : "背面") + (missingBack && side === "back" ? " · 待确认" : "");

  function confirm(issue: "missing-back" | "parse-issue") {
    setConfirmation(issue === "missing-back" ? "已补齐背面 · 2/2 页已收齐" : "已按原卷更正为 B · 可以进入批阅");
    onVerify(issue);
  }

  return <>
    <div className="teacher-scan-review-controls" aria-label="卷面页码" role="group">
      <Button size="sm" variant={side === "front" ? "secondary" : "ghost"} aria-pressed={side === "front"}
        aria-controls={previewId} onClick={() => setSide("front")}>正面</Button>
      <Button size="sm" variant={side === "back" ? "secondary" : "ghost"} aria-pressed={side === "back"}
        aria-controls={previewId} disabled={!hasBack} onClick={() => setSide("back")}>背面</Button>
    </div>
    {missingBack && <div className="teacher-scan-review-notice">
      <Badge variant="action-required">缺背面</Badge>
      <p>第 {sheet.batch} 批只收到了正面。补扫时核对背面的姓名和座号。</p>
      {stagedBack
        ? <Button size="sm" onClick={() => confirm("missing-back")}>确认背面并补齐</Button>
        : <Button size="sm" variant="outline" onClick={() => { setStagedBack(true); setSide("back"); }}>模拟补扫背面</Button>}
    </div>}
    {parseIssue && <div className="teacher-scan-review-notice">
      <Badge variant="review-recommended">第 8 题待核对</Badge>
      <p>正面第 8 题候选识别为 C。请按原卷圈选核对。</p>
      <div className="teacher-scan-review-controls">
        <Button size="sm" variant="outline" aria-controls={previewId} aria-pressed={showingQuestion}
          onClick={() => { setLocated(!showingQuestion); setSide("front"); }}>
          {showingQuestion ? "显示整页" : "定位第 8 题"}
        </Button>
        {showingQuestion && <Button size="sm" onClick={() => confirm("parse-issue")}>确认原卷圈选 B</Button>}
      </div>
    </div>}
    {confirmation && <p className="teacher-scan-review-result"><FileCheck2 aria-hidden="true" />{confirmation}</p>}
    <PaperStage edgeToEdge>
      <figure id={previewId} className="teacher-scan-paper" data-ole-context="paperForcedLight" data-question={showingQuestion || undefined}>
        <div className="teacher-scan-original">
          <img src={scanImage(student, side)} width="1240" height="1754"
            alt={showingQuestion ? "第 8 题，点 P 在第二象限，原卷手写圈选 B。" : `${student.name}的答卷${sideName}`} />
        </div>
        <figcaption>{showingQuestion ? "正面 · 第 8 题 · 原卷圈选 B" : sideName}</figcaption>
      </figure>
    </PaperStage>
  </>;
}

function ScanScene({ preset, view }: { preset: ScanPreset; view: "cards" | "monitor" }) {
  const optical = view === "monitor";
  const [state, dispatch] = useReducer(changeScanState, preset, initial => createScanState(initial, optical));
  const [detail, setDetail] = useState<Detail | null>(null);
  const [inlineReview, setInlineReview] = useState<{ student: Student; issue: ReviewIssue } | null>(null);
  const inlineTrigger = useRef<HTMLButtonElement>(null);
  const inlineId = useId();
  const [drawerOpen, setDrawerOpen] = useState(false);
  const [reviewSession, setReviewSession] = useState(0);
  const trigger = useRef<HTMLButtonElement>(null);
  const close = useRef<HTMLButtonElement>(null);
  const receiptAction = useRef<HTMLButtonElement>(null);
  const rosterTitle = useRef<HTMLHeadingElement>(null);
  const monitorHeading = useId();
  const rosterHeading = useId();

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
  const label = scanning ? "正在扫描" : optical && state.scanMode === "paused" && activeSeat ? "收卷已暂停"
    : counts.missing ? "缺页待核对" : state.scanMode === "finished" ? "收卷完成" : "等待接收";
  const receiptDetail = [
    `第 ${currentBatch} 批`,
    `${counts.pages} 页`, `待收 ${optical && activeSeat !== undefined ? remaining - 1 : remaining} 人`,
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

  const receiptClock = useRef<{ student: number; remaining: number; started?: number } | null>(null);
  const getScanElapsed = useCallback(() => {
    const clock = receiptClock.current;
    if (!clock) return 0;
    const runningTime = clock.started === undefined ? 0 : performance.now() - clock.started;
    return Math.min(opticalScanDuration, opticalScanDuration - clock.remaining + runningTime);
  }, []);
  useLayoutEffect(() => {
    if (scanNext === undefined) return;
    const scanDuration = optical ? opticalScanDuration : 1450;
    const delay = optical && receiptClock.current?.student === scanNext ? receiptClock.current.remaining : scanDuration;
    const started = performance.now();
    receiptClock.current = { student: scanNext, remaining: delay, started };
    const timer = window.setTimeout(() => dispatch({ type: "scan-next", student: scanNext, run: state.scanRun, time: Date.now() }), delay);
    return () => {
      window.clearTimeout(timer);
      receiptClock.current = { student: scanNext, remaining: Math.max(0, delay - (performance.now() - started)) };
    };
  }, [optical, scanNext, state.scanRun]);

  useEffect(() => {
    if (gradeNext === undefined) return;
    const timer = window.setTimeout(() => dispatch({ type: "grade-next", student: gradeNext }), 2200);
    return () => window.clearTimeout(timer);
  }, [gradeNext]);

  useEffect(() => {
    if (parseNext === undefined) return;
    const timer = window.setTimeout(() => dispatch({ type: "parse-next", student: parseNext }), optical ? opticalParseDuration : 900);
    return () => window.clearTimeout(timer);
  }, [optical, parseNext]);

  function openDetail(event: MouseEvent<HTMLButtonElement>, next: Detail) {
    trigger.current = event.currentTarget;
    setDetail(next);
    setReviewSession(session => session + 1);
    setDrawerOpen(true);
  }

  function showReceipts() {
    rosterTitle.current?.focus();
  }

  function closeInlineReview() {
    setInlineReview(null);
    const source = inlineTrigger.current;
    (source?.isConnected ? source : receiptAction.current)?.focus();
  }

  function reviewAction(student: Student | undefined, issue: ReviewIssue, title: string) {
    if (!student) return null;
    const expanded = inlineReview?.issue === issue && inlineReview.student.id === student.id;
    return <Button size="sm" variant={optical ? "outline" : "link"}
      data-review-action={issue} aria-expanded={optical ? expanded : undefined}
      aria-controls={optical && expanded ? inlineId : undefined} aria-haspopup={optical ? undefined : "dialog"}
      onClick={event => {
        if (!optical) openDetail(event, { type: "paper", student, locate: issue === "parse-issue" });
        else if (expanded) closeInlineReview();
        else {
          inlineTrigger.current = event.currentTarget;
          setInlineReview({ student, issue });
        }
      }}>{title}</Button>;
  }

  const scanAction = <Button variant="outline" size="sm" disabled={state.scanMode === "finished"}
    onClick={() => dispatch({ type: "toggle-scanning" })}>
    <ScanLine aria-hidden="true" />
    {scanning ? "暂停模拟扫描" : state.scanMode === "idle" ? "开始模拟扫描" : state.scanMode === "paused" ? "继续模拟扫描" : "模拟扫描已结束"}
  </Button>;
  const stages: (ScanTaskStage & { tone: BadgeProps["variant"]; activity?: TeacherDotsPattern })[] = [
    {
      name: "收卷", label, count: readout, detail: receiptDetail, progressLabel: "答卷扫描进度",
      value: counts.received, total, tone: !scanning && counts.missing ? "action-required" : scanning ? "info" : "outline",
      activity: scanning ? "scan-bar" : undefined,
      actions: <>
        {reviewAction(missingStudent, "missing-back", "核对缺背面")}
        <Button ref={receiptAction} size="sm" variant="link" onClick={showReceipts}>查看收卷</Button>
        <OtherScanTasks />
      </>,
    },
    {
      name: "试卷解析", label: parseLabel, count: parseReadout, detail: parseDetail, progressLabel: "完整答卷的试卷解析进度",
      upstream: counts.missing ? `${counts.missing} 份待补页` : undefined,
      value: counts.parsed, total: parseTotal, tone: counts.parseIssues ? "review-recommended" : counts.pendingParse ? "info" : "outline",
      activity: counts.pendingParse ? "radar-circle" : undefined,
      actions: reviewAction(parseStudent, "parse-issue", "核对第 8 题"),
    },
    {
      name: "AI 批阅", label: gradingLabel, count: gradingReadout, detail: `${counts.verified} 份可批 · ${counts.verified - counts.graded} 份待批`,
      upstream: counts.received > counts.verified ? `${counts.received - counts.verified} 份等待上游` : undefined,
      progressLabel: "可批答卷的批阅进度", value: counts.graded, total: counts.verified, tone: gradingActive ? "info" : "outline",
      activity: gradingActive && !scanning && !counts.pendingParse ? "orbit-circle" : undefined,
      actions: state.gradingStarted
        ? <Button size="sm" variant="link" aria-haspopup="dialog" onClick={event => openDetail(event, { type: "grading" })}>查看进度</Button>
        : <Button size="sm" variant="outline" disabled={!counts.verified} onClick={() => dispatch({ type: "start-grading" })}>开始模拟批阅</Button>,
    },
  ];
  const reviewSheet = inlineReview && state.sheets[inlineReview.student.id];

  return <div className="teacher-scan-scene" data-stage-specimen="" data-visual-scope="component"
    data-scan-view={view} data-scan-preset={preset} data-scan-mode={state.scanMode}>
    <div role="status" aria-live="polite" aria-atomic="true" className="sr-only">{state.announcement}</div>
    {optical ? <ScanTaskDeck state={state} activeSeat={activeSeat} stages={stages} scanAction={scanAction}>
      {inlineReview && reviewSheet && <div id={inlineId}>
        <ScanTaskReview student={inlineReview.student}
          sheet={reviewSheet} issue={inlineReview.issue} onClose={closeInlineReview}
          onVerify={issue => dispatch({ type: "verify", student: inlineReview.student.id, issue })} />
      </div>}
    </ScanTaskDeck> : <Card render={<section />} className="teacher-scan-monitor" aria-labelledby={monitorHeading}>
      <header className="teacher-scan-section-header">
        <div className="teacher-scan-roster-heading">
          <div className="teacher-scan-section-title">
            <h2 id={monitorHeading}>任务监控</h2><Badge variant="outline">画廊模拟</Badge>
          </div>
          <p className="teacher-scan-meta">{scanTitle} · {scanClass}</p>
        </div>
        {scanAction}
      </header>
      {stages.map((stage, index) => <MonitorRow key={stage.name} group={stage.name} label={stage.label}
        tone={stage.tone} count={stage.count} detail={stage.detail} actions={stage.actions} activity={stage.activity}
        meter={index === 0 ? <Progress value={stage.value} max={stage.total} aria-label={stage.progressLabel} aria-valuetext={stage.count}>
          <div className="teacher-scan-receipt-track" aria-hidden="true">{scanRoster.map(student => {
            const receipt = state.sheets[student.id]?.receipt ?? "waiting";
            const status = receipt === "waiting" ? "待收" : receipt === "missing-back" ? "缺背面" : "已收";
            return <span key={student.id} data-receipt={receipt} title={`${seat(student.id)} ${student.name} · ${status}`} />;
          })}</div>
        </Progress> : stage.total > 0 && <ScanProgress label={stage.progressLabel} value={stage.value} total={stage.total} readout={stage.count} />} />)}
    </Card>}
    {optical ? <ScanOpticalWorkspace state={state} activeSeat={activeSeat} getScanElapsed={getScanElapsed} rosterHeadingRef={rosterTitle}
      onReview={(event, student, locate) => openDetail(event, { type: "paper", student, locate })} />
    : <section className="teacher-scan-roster" aria-labelledby={rosterHeading}>
      <header className="teacher-scan-section-header">
        <div className="teacher-scan-roster-heading">
          <h2 id={rosterHeading} ref={rosterTitle} tabIndex={-1}>{scanClass}答卷</h2>
          <p className="teacher-scan-meta">{total} 人 · A4 双面 · 合成名单与卷面</p>
        </div>
        <p className="teacher-scan-roster-count teacher-scan-meta">
          待收 {remaining} 人{counts.missing > 0 && ` · 缺背面 ${counts.missing} 份`}{counts.parseIssues > 0 && ` · 识别待核对 ${counts.parseIssues} 份`}
        </p>
      </header>
      <ol className="teacher-scan-grid" aria-label="按座号排列的学生答卷">
        {scanRoster.map(student => <StudentScanCard key={student.id} student={student} sheet={state.sheets[student.id]} onOpen={openDetail} />)}
      </ol>
    </section>}
    <Drawer position="right" open={drawerOpen} onOpenChange={setDrawerOpen}>
      <DrawerPopup initialFocus={close} finalFocus={() => trigger.current?.isConnected ? trigger.current : receiptAction.current}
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
          {detail?.type === "paper" && selectedSheet && <PaperReview key={reviewSession} student={detail.student} sheet={selectedSheet} locate={detail.locate}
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
