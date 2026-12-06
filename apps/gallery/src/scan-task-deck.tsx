import { Badge, Button, Popover, PopoverPopup, PopoverTitle, PopoverTrigger, Progress, ProgressTrack, Tooltip, TooltipPopup } from "@ole/ui";
import { useId, useState, type KeyboardEvent, type ReactNode } from "react";
import { createScanState, nextGrading, nextParsing, scanClass, scanRoster, scanTitle, type ScanState } from "./teacher-scan-model";
import { TeacherActivityDots, type TeacherDotsPattern } from "./teacher-activity-dots";
import "./scan-task-deck.css";

export type ScanTaskStage = {
  name: string;
  label: string;
  count: string;
  detail: string;
  upstream?: string;
  progressLabel: string;
  value: number;
  total: number;
  actions: ReactNode;
};

const phases = ["receipt", "parse", "grading"] as const;
const phaseNames = { receipt: "收卷", parse: "试卷解析", grading: "AI 批阅" } as const;
type Phase = typeof phases[number];
type SlotState = "waiting" | "blocked" | "queued" | "active" | "paused" | "received" | "complete" | "issue";
type SlotReading = { status: SlotState; label: string; sides?: readonly [SlotState, SlotState] };
type Student = typeof scanRoster[number];
type SeatReading = { student: Student; stages: Record<Phase, SlotReading> };
type SeatAnchor = { id: number; element: HTMLButtonElement };

function seatLabel(id: number) {
  return String(id).padStart(2, "0");
}

function readSeats(state: ScanState, activeSeat: number | undefined): SeatReading[] {
  const parsing = nextParsing(state);
  const grading = state.gradingStarted ? nextGrading(state) : undefined;
  const allGraded = scanRoster.every(({ id }) => state.sheets[id]?.graded);

  return scanRoster.map(student => {
    const { id } = student;
    const sheet = state.sheets[id];
    const missingBack = sheet?.receipt === "missing-back";
    const checkQuestion = sheet?.parse === "question";
    const unreceived = id === activeSeat && state.scanMode === "running" ? { status: "active", label: "正在扫描正背面" } as const
      : id === activeSeat && state.scanMode === "paused" ? { status: "paused", label: "收卷已暂停" } as const
      : { status: "waiting", label: "待收卷" } as const;
    const receipt: SlotReading = missingBack
      ? { status: "issue", label: "正面已收 · 缺背面", sides: ["received", "issue"] }
      : sheet ? { status: allGraded ? "complete" : "received", label: "正背面已收齐" } : unreceived;
    const parse: SlotReading = !sheet ? { status: "waiting", label: "等待收卷" }
      : missingBack ? { status: "blocked", label: "等待补收背面" }
      : checkQuestion ? { status: "issue", label: "第 8 题待核对" }
      : sheet.parse === "ready" ? { status: "complete", label: "解析已完成" }
      : id === parsing ? { status: "active", label: "正在解析试卷" }
      : { status: "queued", label: "待解析" };
    const gradingReading: SlotReading = sheet?.graded ? { status: "complete", label: "批阅已完成" }
      : missingBack ? { status: "blocked", label: "等待补收背面" }
      : checkQuestion ? { status: "blocked", label: "等待第 8 题核对" }
      : id === grading ? { status: "active", label: "AI 批阅中" }
      : sheet?.parse === "ready" ? { status: "queued", label: state.gradingStarted ? "已进入批阅队列" : "答卷可批 · 待开始批阅" }
      : { status: "waiting", label: "等待解析" };

    return { student, stages: { receipt, parse, grading: gradingReading } };
  });
}

function moveSeatFocus(event: KeyboardEvent<HTMLButtonElement>, index: number) {
  const last = scanRoster.length - 1;
  const destination = event.key === "ArrowRight" ? Math.min(last, index + 1)
    : event.key === "ArrowLeft" ? Math.max(0, index - 1)
    : event.key === "Home" ? 0
    : event.key === "End" ? last : undefined;
  if (destination === undefined) return;
  event.preventDefault();
  event.currentTarget.closest(".scan-task-deck-axis")?.querySelectorAll<HTMLButtonElement>("[data-monitor-axis-seat]")[destination]?.focus();
}

function SeatDetails({ reading, popover }: { reading: SeatReading; popover?: boolean }) {
  const { student, stages } = reading;
  const heading = <>{student.name} <span>{seatLabel(student.id)} 号</span></>;
  return <div className="scan-task-deck-seat-details" data-monitor-seat-details={seatLabel(student.id)}>
    {popover
      ? <PopoverTitle className="scan-task-deck-seat-heading" aria-label={`${seatLabel(student.id)} 号 ${student.name}`}>{heading}</PopoverTitle>
      : <strong className="scan-task-deck-seat-heading">{heading}</strong>}
    <dl>
      {phases.map(phase => <div key={phase} data-monitor-seat-stage={phase}>
        <dt>{phaseNames[phase]}</dt>
        <dd><i aria-hidden="true" data-slot-state={stages[phase].status} />{stages[phase].label}</dd>
      </div>)}
    </dl>
  </div>;
}

const activityPattern: Record<Phase, TeacherDotsPattern> = { receipt: "scan-bar", parse: "radar-circle", grading: "orbit-circle" };

function SlotDots({ reading, phase }: { reading: SlotReading; phase: Phase }) {
  const [left, right] = reading.sides ?? [reading.status, reading.status];
  const live = reading.status === "active" || reading.status === "paused";
  return <span className="scan-task-deck-dots" aria-hidden="true" data-activity={live ? reading.status : undefined}>
    <span data-slot-state={left} />
    <span data-slot-state={right} />
    {live && <TeacherActivityDots pattern={activityPattern[phase]} />}
  </span>;
}

const miniatureSeats = readSeats(createScanState("exception", true), undefined);

export function ScanTaskDeckMiniature() {
  return <div className="scan-task-deck-miniature" aria-hidden="true">
    {phases.map(phase => <div className="scan-task-deck-miniature-row" key={phase}>
      <span>{phaseNames[phase]}</span>
      <div className="scan-task-deck-track" data-ole-context="dark" data-monitor-stage={phase}>
        {miniatureSeats.map(({ student, stages }) => <span className="scan-task-deck-cell" key={student.id}>
          <SlotDots reading={stages[phase]} phase={phase} />
        </span>)}
      </div>
    </div>)}
  </div>;
}

export function ScanTaskDeck({ state, activeSeat, stages, scanAction, children }: {
  state: ScanState;
  activeSeat: number | undefined;
  stages: readonly ScanTaskStage[];
  scanAction: ReactNode;
  children?: ReactNode;
}) {
  const heading = useId();
  const tooltipId = useId();
  const [hovered, setHovered] = useState<SeatAnchor>();
  const [focused, setFocused] = useState<SeatAnchor>();
  const [pinned, setPinned] = useState<number>();
  const [axisIndex, setAxisIndex] = useState(0);
  const seats = readSeats(state, activeSeat);
  const tooltipAnchor = hovered ?? focused;
  const activeColumn = pinned ?? tooltipAnchor?.id;
  const preview = pinned === undefined && tooltipAnchor ? seats.find(({ student }) => student.id === tooltipAnchor.id) : undefined;
  const selected = seats.find(({ student }) => student.id === pinned);

  function seatTrigger(reading: SeatReading, index: number, phase?: Phase) {
    const { id, name } = reading.student;
    const slot = phase && reading.stages[phase];
    const needsReview = reading.stages.receipt.status === "issue" || reading.stages.parse.status === "issue";
    const number = seatLabel(id);
    const [left, right] = slot ? slot.sides ?? [slot.status, slot.status] : [];
    return <span key={id} className="scan-task-deck-cell">
      <PopoverTrigger
        render={<Button variant="ghost" size="xs" focusMode="inset" className={slot
          ? "scan-task-deck-slot min-w-0 px-0 hover:bg-transparent data-pressed:bg-transparent"
          : "scan-task-deck-axis-button min-w-0 px-0"} />}
        aria-label={`${number} 号 ${name}${phase && slot ? `，${phaseNames[phase]}，${slot.label}` : ""}`}
        aria-describedby={preview?.student.id === id && focused?.id === id && !phase ? tooltipId : undefined}
        data-monitor-seat={slot ? number : undefined}
        data-monitor-axis-seat={slot ? undefined : number}
        data-monitor-axis-issue={!slot && needsReview ? true : undefined}
        data-monitor-state={slot ? slot.status : undefined}
        data-monitor-front={phase === "receipt" ? left : undefined}
        data-monitor-back={phase === "receipt" ? right : undefined}
        data-active={activeColumn === id || undefined}
        tabIndex={!slot && index === axisIndex ? 0 : -1}
        onPointerEnter={event => {
          if (event.pointerType !== "touch") setHovered({ id, element: event.currentTarget });
        }}
        onPointerLeave={() => setHovered(current => current?.id === id ? undefined : current)}
        onFocus={event => {
          if (!slot) setAxisIndex(index);
          if (event.currentTarget.matches(":focus-visible")) {
            setHovered(undefined);
            setFocused({ id, element: event.currentTarget });
          }
        }}
        onBlur={() => setFocused(current => current?.id === id ? undefined : current)}
        onKeyDown={event => { if (!slot) moveSeatFocus(event, index); }}
      >
        {slot && phase ? <SlotDots reading={slot} phase={phase} /> : number}
      </PopoverTrigger>
    </span>;
  }

  return <section className="scan-task-deck" aria-labelledby={heading}>
    <header className="scan-task-deck-header">
      <div>
        <div className="scan-task-deck-title">
          <h2 id={heading}>任务监控</h2>
          <Badge variant="outline" size="sm">画廊模拟</Badge>
        </div>
        <p>{scanTitle} · {scanClass}</p>
      </div>
      <div className="scan-task-deck-header-actions">{scanAction}</div>
    </header>
    <Popover onOpenChange={(open, event) => {
      const triggerSeat = event.trigger?.getAttribute("data-monitor-axis-seat") ?? event.trigger?.getAttribute("data-monitor-seat");
      setPinned(open && triggerSeat ? Number(triggerSeat) : undefined);
      setHovered(undefined);
      if (!open) setFocused(undefined);
    }}>
      <Tooltip open={Boolean(preview)} disableHoverablePopup onOpenChange={(open, event) => {
        if (!open && event.reason === "escape-key") {
          setHovered(undefined);
          setFocused(undefined);
        }
      }}>
        <div className="scan-task-deck-rows" onKeyDown={event => {
          if (event.key === "Escape" && pinned === undefined) {
            setHovered(undefined);
            setFocused(undefined);
          }
        }}>
          <div className="scan-task-deck-axis-row">
            <span className="scan-task-deck-axis-label" aria-hidden="true">座号</span>
            <div className="scan-task-deck-axis" role="toolbar" aria-label="班级座号">
              {seats.map((reading, index) => seatTrigger(reading, index))}
            </div>
            <span className="scan-task-deck-axis-hint">点选座号，查看三项状态</span>
          </div>
          {phases.map((phase, index) => {
            const stage = stages[index];
            if (!stage) return null;
            const hasState = (status: SlotState) => seats.some(reading => reading.stages[phase].status === status);
            const badge = hasState("issue") ? phase === "receipt" ? "action-required" : "review-recommended"
              : hasState("active") ? "info"
              : seats.every(reading => reading.stages[phase].status === "complete") ? "success" : "outline";
            return <div className="scan-task-deck-row" key={phase} role="group" aria-label={stage.name} data-monitor-stage={phase}>
              <div className="scan-task-deck-stage">
                <strong>{stage.name}</strong>
                <Badge size="sm" variant={badge}>{stage.label}</Badge>
              </div>
              <div className="scan-task-deck-readout">
                <strong>{stage.count}</strong>
                {stage.detail && <span>{stage.detail}</span>}
                {stage.upstream && <Badge size="sm" variant="outline">{stage.upstream}</Badge>}
              </div>
              <Progress className="sr-only" value={stage.value} max={stage.total} aria-label={stage.progressLabel} aria-valuetext={stage.count}>
                <ProgressTrack />
              </Progress>
              <div className="scan-task-deck-track" data-ole-context="dark">
                {seats.map((reading, seatIndex) => seatTrigger(reading, seatIndex, phase))}
              </div>
              <div className="scan-task-deck-actions">{stage.actions}</div>
            </div>;
          })}
        </div>
        {preview && tooltipAnchor && <TooltipPopup anchor={tooltipAnchor.element} id={tooltipId} role="tooltip" sideOffset={6}
          className="scan-task-deck-preview motion-reduce:transition-none">
          <SeatDetails reading={preview} />
        </TooltipPopup>}
      </Tooltip>
      <PopoverPopup className="scan-task-deck-preview motion-reduce:transition-none" side="top" sideOffset={6} initialFocus={false}>
        {selected && <SeatDetails reading={selected} popover />}
      </PopoverPopup>
    </Popover>
    {children}
  </section>;
}
