import { Badge, Button, Card, Empty, EmptyDescription, EmptyHeader, EmptyTitle, PaperStage, Toggle, ToggleGroup, ToggleGroupItem } from "@ole/ui";
import { ArrowDown, ArrowUpRight, LocateFixed } from "lucide-react";
import { type MouseEvent, type RefObject, useEffect, useId, useRef, useState } from "react";
import { ScanOpticalMatrix } from "./scan-optical-matrix";
import { nextGrading, nextReceipt, scanClass, scanRoster, type ScanSheet, type ScanState } from "./teacher-scan-model";
import { scanImage, seat, type ScanSide, type ScanStudent } from "./teacher-scan-media";
import "./scan-optical-workspace.css";

type Phase = "waiting" | "scanning" | "parsing" | "ready" | "missing" | "question";
type PreviewMode = "matrix" | "original";
type Inspection = { seat: number; side: ScanSide; mode: PreviewMode; locate: boolean };
type Filter = "all" | "active" | "alert" | "ready" | "queued";
type FilterOption = { id: Filter; label: string; phases?: readonly Phase[] };
type PaperRequest = { student: number; key: number };
type ImageStatus = "loading" | "ready" | "failed";
type RosterEntry = { student: ScanStudent; sheet?: ScanSheet; phase: Phase };

const paperWidth = 1240;
const paperHeight = 1754;

const filters: readonly [FilterOption, ...FilterOption[]] = [
  { id: "all", label: "全部" },
  { id: "active", label: "处理中", phases: ["scanning", "parsing"] },
  { id: "alert", label: "异常", phases: ["missing", "question"] },
  { id: "ready", label: "已就绪", phases: ["ready"] },
  { id: "queued", label: "待收", phases: ["waiting"] },
];

const phaseReadouts: Record<Phase, { label: string; detail: string; readout: string }> = {
  waiting: { label: "待收", detail: "等待接收答卷", readout: "待收" },
  scanning: { label: "扫描进纸", detail: "正在采集卷面", readout: "收卷中" },
  parsing: { label: "试卷解析中", detail: "已收齐 · 正在识别作答", readout: "解析中" },
  ready: { label: "解析就绪", detail: "作答识别完成 · 可进入批阅", readout: "已就绪" },
  missing: { label: "缺背面", detail: "正面已收 · 背面待补扫", readout: "缺页" },
  question: { label: "第 8 题待核对", detail: "原卷正面 · 第 8 题待核对", readout: "待核对" },
};

function receiptPhase(sheet: ScanSheet | undefined, scanning: boolean): Phase {
  if (!sheet) return scanning ? "scanning" : "waiting";
  if (sheet.receipt === "missing-back") return "missing";
  if (sheet.parse === "question") return "question";
  return sheet.parse === "pending" ? "parsing" : "ready";
}

function latestReceipt(state: ScanState) {
  let latest: { seat: number; time: number; phase: Phase } | undefined;
  for (const student of scanRoster) {
    const sheet = state.sheets[student.id];
    if (sheet?.arrivedAt !== undefined && (!latest || sheet.arrivedAt >= latest.time)) {
      latest = { seat: student.id, time: sheet.arrivedAt, phase: receiptPhase(sheet, false) };
    }
  }
  return latest;
}

async function readPaperImage(image: HTMLImageElement, settle: (status: "ready" | "failed") => void) {
  const source = image.getAttribute("src");
  const status = await image.decode().then<"ready" | "failed", "ready" | "failed">(
    () => image.complete && image.naturalWidth === paperWidth && image.naturalHeight === paperHeight ? "ready" : "failed",
    () => "failed",
  );
  if (image.isConnected && image.getAttribute("src") === source) settle(status);
}

function ReceiptThumbnail({ student, phase, received, paused, getScanElapsed, descriptionId }: {
  student: ScanStudent; phase: Phase; received: boolean; paused: boolean; getScanElapsed?: () => number; descriptionId: string;
}) {
  const src = phase === "waiting" ? "" : scanImage(student, "front") ?? "";
  const paperSrc = received ? src : "";
  const [preview, setPreview] = useState<{ src: string; status: ImageStatus }>({ src: paperSrc, status: "loading" });
  if (preview.src !== paperSrc) setPreview({ src: paperSrc, status: "loading" });
  const status = paperSrc ? preview.status : "failed";
  const ready = received && status === "ready";
  const failed = received && status === "failed";
  const windowState = received ? (ready ? "paper" : failed ? "unavailable" : "loading") : phase;
  const matrixPhase = failed ? "waiting" : phase;

  return <span className="scan-optical-thumb" data-receipt-window="" data-window-state={windowState}
    data-thumb-ready={ready || undefined} data-thumb-failed={failed || undefined}>
    {!ready && <ScanOpticalMatrix src={src} phase={matrixPhase} side="front" compact paused={paused} getScanElapsed={getScanElapsed} />}
    {paperSrc && <img key={paperSrc} src={paperSrc} alt="" width={paperWidth} height={paperHeight} decoding="async"
      data-image-ready={ready || undefined} onLoad={event => void readPaperImage(event.currentTarget, next => setPreview({ src: paperSrc, status: next }))}
      onError={() => setPreview({ src: paperSrc, status: "failed" })} />}
    <span id={descriptionId} className="scan-optical-thumb-error">{failed ? "预览失败" : ""}</span>
  </span>;
}

function RosterCard({ entry, paused = false, getScanElapsed, selection }: {
  entry: RosterEntry; paused?: boolean; getScanElapsed?: () => number;
  selection?: { pressed: boolean; viewportId: string; onSelect: (seat: number) => void };
}) {
  const { student, sheet, phase } = entry;
  const entrySeat = seat(student.id);
  const status = paused ? "收卷已暂停" : sheet?.graded ? "已批阅" : phaseReadouts[phase].label;
  const pages = sheet ? (sheet.receipt === "missing-back" ? "1/2 页" : "2 页") : "A4 双面";
  const descriptionId = useId();
  const face = <>
    <ReceiptThumbnail student={student} phase={phase} received={Boolean(sheet)} paused={paused}
      getScanElapsed={getScanElapsed} descriptionId={descriptionId} />
    <span className="scan-optical-card-copy">
      <span className="scan-optical-card-heading"><strong>{student.name}</strong><span>{entrySeat}</span></span>
      <span className="scan-optical-card-status"><i className="scan-optical-led" aria-hidden="true" />
        {phase === "question" ? "第 8 题核对" : status}</span>
      <span className="scan-optical-card-pages">{pages}</span>
    </span>
  </>;
  return <li data-scan-student={entrySeat} data-receipt={sheet?.receipt ?? "waiting"} data-parse={sheet?.parse}
    data-scan-phase={phase} data-selected={selection?.pressed || undefined} data-scan-paused={paused || undefined}>
    {selection ? <Button size="xs" variant="outline" className="scan-optical-card" aria-pressed={selection.pressed}
      aria-label={`${entrySeat} ${student.name} · ${status}`} aria-controls={selection.viewportId} aria-describedby={descriptionId}
      onClick={() => selection.onSelect(student.id)}>{face}</Button>
      : <Card render={<span />} className="scan-optical-card rounded-md border-border">{face}</Card>}
  </li>;
}

const miniatureReceipt: ScanSheet = { receipt: "complete", parse: "ready", batch: 1, graded: false };

export function StudentReceiptMiniature() {
  return <ul className="scan-optical-grid scan-optical-miniature" data-receipt-miniature="" aria-hidden="true">
    {scanRoster.slice(0, 2).map((student, index) => {
      const sheet = index === 0 ? miniatureReceipt : undefined;
      return <RosterCard key={student.id} entry={{ student, sheet, phase: receiptPhase(sheet, false) }} />;
    })}
  </ul>;
}

function OriginalPreview({ student, side, located, setLocated }: {
  student: ScanStudent; side: ScanSide; located: boolean; setLocated: (value: boolean) => void;
}) {
  const [status, setStatus] = useState<ImageStatus>("loading");
  const src = scanImage(student, side);
  const ready = Boolean(src) && status === "ready";
  const failed = !src || status === "failed";
  const isQuestionPage = student.id === 7 && side === "front";
  const showLocation = isQuestionPage && located && ready;
  const sideLabel = side === "front" ? "正面" : "背面";
  const paperId = useId();

  return <div className="scan-optical-original">
    <div className="scan-optical-original-head">
      <strong>扫描原卷</strong>
      {isQuestionPage && <Toggle size="sm" className="text-xs" pressed={located} aria-controls={paperId}
        disabled={failed} onPressedChange={setLocated}>
        <LocateFixed aria-hidden="true" />定位框
      </Toggle>}
    </div>
    <PaperStage edgeToEdge>
      <figure className="scan-optical-paper" data-ole-context="paperForcedLight">
        <div id={paperId} className="scan-optical-paper-page" aria-busy={!ready && !failed}>
          {failed ? <p role="status">原卷图像加载失败</p> : <img src={src} width={paperWidth} height={paperHeight}
            alt={`${student.name}的答卷${sideLabel}`} decoding="async" data-image-ready={ready || undefined}
            onLoad={event => void readPaperImage(event.currentTarget, setStatus)} onError={() => setStatus("failed")} />}
          {showLocation && <span className="scan-optical-question-location" data-scan-question-location aria-hidden="true"><span>第 8 题</span></span>}
        </div>
        <figcaption>{side === "front" ? "P1" : "P2"} · {sideLabel}{showLocation && " · 第 8 题定位"}</figcaption>
      </figure>
    </PaperStage>
  </div>;
}

export function ScanOpticalWorkspace({ state, activeSeat, onReview, rosterHeadingRef, getScanElapsed, paperRequest, onStudentSelected }: {
  state: ScanState;
  activeSeat?: number;
  onReview: (event: MouseEvent<HTMLButtonElement>, student: ScanStudent, locate?: boolean) => void;
  rosterHeadingRef: RefObject<HTMLHeadingElement | null>;
  getScanElapsed: () => number;
  paperRequest?: PaperRequest;
  onStudentSelected?: (student: number | undefined) => void;
}) {
  const [inspection, setInspection] = useState<Inspection | null>(null);
  const [filter, setFilter] = useState<Filter>("all");
  const [chamberSurface, setChamberSurface] = useState<"dark" | "light">("dark");
  const [seenReceipt, setSeenReceipt] = useState<string>();
  const [seenPaperRequest, setSeenPaperRequest] = useState<number>();
  const workspace = useRef<HTMLDivElement>(null);
  const previewHeading = useRef<HTMLHeadingElement>(null);
  const allFilter = useRef<HTMLButtonElement>(null);
  const focusPreview = useRef(false);
  const previewHeadingId = useId();
  const rosterHeadingId = useId();
  const rosterGridId = useId();
  const viewportId = useId();

  useEffect(() => {
    if (focusPreview.current) {
      focusPreview.current = false;
      previewHeading.current?.focus();
    }
  }, [inspection]);

  const latest = latestReceipt(state);
  const receiptKey = latest && `${latest.seat}:${latest.time}`;
  const receiptInspectable = latest?.phase !== "parsing";
  useEffect(() => {
    if (!receiptKey || !receiptInspectable) return;
    // Keep the parsed result visible briefly before following the next sheet.
    const timer = window.setTimeout(() => setSeenReceipt(receiptKey), 760);
    return () => window.clearTimeout(timer);
  }, [receiptKey, receiptInspectable]);

  const candidates = scanRoster.map(student => {
    const sheet = state.sheets[student.id];
    return { student, sheet, phase: receiptPhase(sheet, student.id === activeSeat) };
  });
  const pickedFilter = filters.find(({ id }) => id === filter) ?? filters[0];
  if (paperRequest && paperRequest.key !== seenPaperRequest) {
    setSeenPaperRequest(paperRequest.key);
    const requested = candidates.find(({ student }) => student.id === paperRequest.student);
    if (requested) {
      setInspection({ seat: requested.student.id, side: "front", mode: requested.sheet ? "original" : "matrix", locate: true });
      if (pickedFilter.phases && !pickedFilter.phases.includes(requested.phase)) setFilter("all");
    }
  }
  const firstException = state.scanMode !== "running" && state.scanRun === 0 && !latest && (
    candidates.find(({ phase }) => phase === "question") ?? candidates.find(({ phase }) => phase === "missing")
  );
  const follow = (firstException ? firstException.student.id : undefined) ??
    (receiptKey !== seenReceipt ? latest?.seat : undefined) ?? activeSeat ?? nextReceipt(state) ?? latest?.seat;
  const selected = candidates.find(({ student }) => student.id === (inspection?.seat ?? follow)) ?? candidates[0];
  if (!selected) return null;
  const { student, sheet, phase } = selected;
  const backAvailable = sheet?.receipt === "complete";
  const side: ScanSide = inspection?.side === "back" && backAvailable ? "back" : "front";
  const preference = inspection?.mode ?? "matrix";
  const mode: PreviewMode = sheet ? preference : "matrix";
  const located = inspection?.locate ?? true;
  const paused = phase === "scanning" && state.scanMode === "paused";
  const pageLabel = side === "front" ? "P1" : "P2";
  const readout = phaseReadouts[phase];
  const issue = phase === "missing" || phase === "question";
  const gradingSeat = state.gradingStarted ? nextGrading(state) : undefined;
  const previewGrade = sheet?.graded ? "已批阅" : student.id === gradingSeat ? "正在批阅" : phase === "ready" ? "待批阅" : "暂未进入";
  const previewParse = !sheet ? "待收卷" : phase === "missing" ? "待补齐" : phase === "ready" ? "已解析" : readout.readout;
  const filtered = candidates.filter(({ phase }) => !pickedFilter.phases || pickedFilter.phases.includes(phase));
  const received = candidates.filter(({ sheet }) => sheet).length;
  const ready = candidates.filter(({ phase }) => phase === "ready").length;
  const waiting = candidates.filter(({ phase }) => phase === "waiting").length;

  function setPreview(next: Partial<Omit<Inspection, "seat">>) {
    setInspection({ seat: student.id, side, mode: preference, locate: located, ...next });
  }

  function openEvidence(event: MouseEvent<HTMLButtonElement>) {
    setPreview({});
    onReview(event, student, phase === "question");
  }

  function selectStudent(nextSeat: number) {
    focusPreview.current = (workspace.current?.clientWidth ?? Infinity) <= 720;
    if (nextSeat === student.id) setPreview({});
    else setInspection({ seat: nextSeat, side: "front", mode: "matrix", locate: true });
    onStudentSelected?.(nextSeat);
  }

  return <div ref={workspace} className="scan-optical-workspace">
    <div className="scan-optical-columns">
      <section className="scan-optical-preview" data-scan-preview="" data-scan-preview-seat={seat(student.id)}
        data-scan-scope="optical" data-scan-phase={phase} data-manual-selection={inspection !== null || undefined}
        aria-labelledby={previewHeadingId}>
        <header className="scan-optical-preview-head">
          <div className="scan-optical-identity">
            <span className="scan-optical-seat" aria-label={`座号 ${seat(student.id)}`}>{seat(student.id)}</span>
            <h2 ref={previewHeading} id={previewHeadingId} tabIndex={-1}>{student.name}</h2>
            <Badge variant={issue ? "action-required" : phase === "ready" ? "success" : phase === "waiting" ? "outline" : "info"}>
              <span className="scan-optical-led" aria-hidden="true" />{paused ? "收卷已暂停" : readout.label}
            </Badge>
          </div>
          <div className="scan-optical-tools">
            <ToggleGroup size="sm" value={[side]} aria-label="双面页码" className="scan-optical-mode-group"
              onValueChange={([value]) => setPreview({ side: value === "front" || value === "back" ? value : side })}>
              <ToggleGroupItem value="front" className="text-xs" aria-controls={viewportId}>P1 正面</ToggleGroupItem>
              <ToggleGroupItem value="back" className="text-xs" aria-controls={viewportId} disabled={!backAvailable}>P2 背面</ToggleGroupItem>
            </ToggleGroup>
            <ToggleGroup size="sm" value={[mode]} aria-label="答卷视图" className="scan-optical-mode-group"
              onValueChange={([value]) => setPreview({ mode: value === "matrix" || value === "original" ? value : mode })}>
              <ToggleGroupItem value="matrix" className="text-xs" aria-controls={viewportId}>光学点阵</ToggleGroupItem>
              <ToggleGroupItem value="original" className="text-xs" aria-controls={viewportId} disabled={!sheet}>原卷</ToggleGroupItem>
            </ToggleGroup>
            {mode === "matrix" && <ToggleGroup variant="segmented" size="sm" value={[chamberSurface]} aria-label="点阵底色"
              onValueChange={([value]) => { if (value === "dark" || value === "light") setChamberSurface(value); }}>
              <ToggleGroupItem value="dark" className="text-xs">黑底</ToggleGroupItem>
              <ToggleGroupItem value="light" className="text-xs">白底</ToggleGroupItem>
            </ToggleGroup>}
          </div>
        </header>

        <div id={viewportId} className="scan-optical-viewport" data-preview-mode={mode} data-scan-side={side}>
          <div className="scan-optical-viewport-content">
            {mode === "original" ? <OriginalPreview key={`${student.id}:${side}`} student={student} side={side}
              located={located} setLocated={locate => setPreview({ locate })} /> : (
              <div className="scan-optical-chamber" data-ole-context={chamberSurface} data-chamber-surface={chamberSurface} data-scan-phase={phase}>
                <div className="scan-optical-chamber-top">
                  <span><i className="scan-optical-led" aria-hidden="true" />光学点阵 <span aria-hidden="true">·</span> 24×32</span>
                  <span>A4 · {pageLabel}</span>
                </div>
                <ScanOpticalMatrix src={phase === "waiting" ? "" : scanImage(student, side)} phase={phase} side={side}
                  paused={paused} surface={chamberSurface} getScanElapsed={getScanElapsed} />
                <div className="scan-optical-chamber-bottom">
                  <span>{paused ? "进纸已暂停 · 可继续收卷" : readout.detail}</span>
                  <strong>{paused ? "已暂停" : readout.readout}</strong>
                </div>
              </div>
            )}
            {issue && <div className="scan-optical-diagnostic">
              <div>
                <strong><i className="scan-optical-led" aria-hidden="true" />{readout.label}</strong>
                <p>{sheet?.receipt === "missing-back" ? `第 ${sheet.batch} 批只收到正面，补扫前请核对姓名和座号。` : "正面第 8 题候选识别为 C，请按扫描原卷圈选核对。"}</p>
              </div>
              <Button size="sm" variant="outline" aria-haspopup="dialog" onClick={openEvidence}>
                {phase === "missing" ? "核对缺背面" : "核对第 8 题"}<ArrowUpRight aria-hidden="true" />
              </Button>
            </div>}
          </div>
        </div>

        <dl className="scan-optical-facts" aria-label="所选答卷处理状态">
          <div><dt>已收页数</dt><dd>{sheet ? backAvailable ? "2/2 页" : "1/2 页" : "0/2 页"}</dd></div>
          <div><dt>收卷批次</dt><dd>{sheet ? `第 ${sheet.batch} 批` : "待接收"}</dd></div>
          <div><dt>试卷解析</dt><dd>{previewParse}</dd></div>
          <div><dt>AI 批阅</dt><dd>{previewGrade}</dd></div>
        </dl>
      </section>

      <Button size="sm" variant="link" className="scan-optical-mobile-roster-link" aria-controls={rosterHeadingId}
        onClick={() => rosterHeadingRef.current?.focus()}><ArrowDown aria-hidden="true" />查看名单</Button>
      <section className="scan-optical-roster" aria-labelledby={rosterHeadingId}>
        <header className="scan-optical-roster-head">
          <div className="scan-optical-roster-title">
            <div>
              <h2 id={rosterHeadingId} ref={rosterHeadingRef} tabIndex={-1}>{scanClass}答卷</h2>
              <p>已收 {received}/{scanRoster.length} · 就绪 {ready} · 待收 {waiting}</p>
            </div>
            {inspection
              ? <Button size="xs" variant="outline" onClick={() => {
                setInspection(null);
                onStudentSelected?.(undefined);
                rosterHeadingRef.current?.focus();
              }}>恢复跟随</Button>
              : <Badge variant="outline">自动跟随</Badge>}
          </div>
          <ToggleGroup size="sm" value={[filter]} aria-label="答卷筛选" className="scan-optical-filters"
            onValueChange={([value]) => {
              const next = filters.find(({ id }) => id === value);
              if (next) setFilter(next.id);
            }}>
            {filters.map(({ id, label, phases }) => <ToggleGroupItem key={id} value={id} aria-controls={rosterGridId}
              ref={id === "all" ? allFilter : undefined} data-scan-filter={id} className="gap-1 text-xs">
              {label}<span>{phases ? candidates.filter(({ phase }) => phases.includes(phase)).length : candidates.length}</span>
            </ToggleGroupItem>)}
          </ToggleGroup>
        </header>

        <div id={rosterGridId} className="scan-optical-roster-results">
          {filtered.length ? <ol className="scan-optical-grid" aria-label="按座号排列的学生答卷">
            {filtered.map(entry => <RosterCard key={entry.student.id} entry={entry}
              paused={entry.phase === "scanning" && state.scanMode === "paused"} getScanElapsed={getScanElapsed}
              selection={{ pressed: entry.student.id === student.id, viewportId, onSelect: selectStudent }} />)}
          </ol> : <Empty className="scan-optical-empty">
            <EmptyHeader><EmptyTitle className="text-sm">没有「{pickedFilter.label}」答卷</EmptyTitle>
              <EmptyDescription>可以查看全部学生答卷。</EmptyDescription></EmptyHeader>
            <Button size="sm" variant="outline" onClick={() => {
              setFilter("all");
              allFilter.current?.focus();
            }}>查看全部答卷</Button>
          </Empty>}
        </div>

        <footer className="scan-optical-legend" aria-label="答卷状态图例">
          <span data-scan-phase="scanning"><i className="scan-optical-led" aria-hidden="true" />处理中</span>
          <span data-scan-phase="ready"><i className="scan-optical-led" aria-hidden="true" />已就绪</span>
          <span data-scan-phase="question"><i className="scan-optical-led" aria-hidden="true" />异常</span>
        </footer>
      </section>
    </div>
  </div>;
}
