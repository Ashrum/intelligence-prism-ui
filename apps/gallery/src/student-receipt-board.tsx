import {
  Button, Collapsible, CollapsiblePanel, CollapsibleTrigger, Empty, EmptyHeader, EmptyTitle,
  Progress, ProgressIndicator, ProgressTrack, ToggleGroup, ToggleGroupItem,
} from "@ole/ui";
import { ChevronDown } from "lucide-react";
import { useId, useState, type MouseEvent, type ReactNode, type RefObject } from "react";
import { StudentReceiptCard } from "./student-receipt-card";
import { type ScanStudent, seat } from "./teacher-scan-media";
import { scanClass, scanMetrics, scanRoster, scanTitle, type ScanState } from "./teacher-scan-model";
import "./student-receipt-board.css";

type Filter = "all" | "waiting" | "review";

export function StudentReceiptBoard({ state, activeSeat, getScanElapsed, scanAction, rosterHeadingRef, currentFilterRef, onOpen, children }: {
  state: ScanState;
  activeSeat?: number;
  getScanElapsed: () => number;
  scanAction: ReactNode;
  rosterHeadingRef: RefObject<HTMLHeadingElement | null>;
  currentFilterRef: RefObject<HTMLButtonElement | null>;
  onOpen: (event: MouseEvent<HTMLButtonElement>, student: ScanStudent) => void;
  children: ReactNode;
}) {
  const [filter, setFilter] = useState<Filter>("all");
  const headingId = useId();
  const metrics = scanMetrics(state);
  const total = scanRoster.length;
  const filters = [
    { id: "all", name: "全部", count: total },
    { id: "waiting", name: "待收", count: total - metrics.received },
    { id: "review", name: "待核对", count: metrics.missing + metrics.parseIssues },
  ] as const;
  const students = scanRoster.filter(({ id }) => {
    const sheet = state.sheets[id];
    if (filter === "waiting") return !sheet;
    if (filter === "review") return sheet?.receipt === "missing-back" || sheet?.parse === "question";
    return true;
  });
  const active = scanRoster.find(({ id }) => id === activeSeat);

  return <section className="student-receipt-board" aria-labelledby={headingId}>
    <header className="student-receipt-board-header">
      <div>
        <h2 id={headingId} ref={rosterHeadingRef} tabIndex={-1}>{scanClass}答卷</h2>
        <p>{scanTitle} · A4 双面</p>
      </div>
      <div className="student-receipt-board-controls"><span>画廊模拟</span>{scanAction}</div>
    </header>
    <div className="student-receipt-summary">
      <div className="student-receipt-readout">
        <span>已收 <strong>{metrics.received}</strong> / {total} 份</span>
        <span>{active ? `${seat(active.id)} 号 ${active.name} · ${state.scanMode === "paused" ? "进纸暂停" : "正在进纸"}` : `已接收 ${metrics.pages} 页`}</span>
      </div>
      <Progress value={metrics.received} max={total} aria-label="班级收卷进度" aria-valuetext={`已收 ${metrics.received}/${total} 份`}>
        <ProgressTrack className="h-1 rounded-full border-0 bg-muted"><ProgressIndicator className="motion-reduce:transition-none" /></ProgressTrack>
      </Progress>
    </div>
    <ToggleGroup size="sm" className="student-receipt-filters" aria-label="筛选学生答卷" value={[filter]}
      onValueChange={([value]) => { if (value) setFilter(value as Filter); }}>
      {filters.map(({ id, name, count }) => <ToggleGroupItem key={id} value={id} aria-label={name}
        ref={id === filter ? currentFilterRef : undefined} data-receipt-filter={id}>
        {name}<span className="tabular-nums">{count}</span>
      </ToggleGroupItem>)}
    </ToggleGroup>
    {students.length > 0 ? <ol className="student-receipt-grid" aria-label="按座号排列的学生答卷">
      {students.map(student => <StudentReceiptCard key={student.id} student={student} sheet={state.sheets[student.id]}
        scanning={student.id === activeSeat} paused={student.id === activeSeat && state.scanMode === "paused"}
        getScanElapsed={getScanElapsed} onOpen={onOpen} />)}
    </ol> : <Empty className="student-receipt-empty"><EmptyHeader>
      <EmptyTitle>{filter === "waiting" ? "全班答卷均已收到" : "当前没有待核对的答卷"}</EmptyTitle>
    </EmptyHeader><Button variant="outline" size="sm" onClick={() => {
      setFilter("all");
      rosterHeadingRef.current?.focus();
    }}>查看全部答卷</Button></Empty>}
    <Collapsible className="student-receipt-tasks">
      <CollapsibleTrigger render={<Button variant="ghost" size="sm" />} aria-label="任务进度">
        任务进度<ChevronDown aria-hidden="true" />
      </CollapsibleTrigger>
      <CollapsiblePanel>{children}</CollapsiblePanel>
    </Collapsible>
  </section>;
}
