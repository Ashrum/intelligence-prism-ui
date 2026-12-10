import { Button, Popover, PopoverPopup, PopoverTitle, PopoverTrigger, ScanTaskDeck } from "@ole/ui";
import { Pause, Play, ScanLine } from "lucide-react";
import { useMemo, type MouseEvent, type RefObject } from "react";
import { BatchGradingProgress } from "./batch-grading-progress";
import { scanBatchClass, scanBatchTaskTitle, withMonitorPaperOrder, type GalleryScanBatchSnapshot, type ScanBatchPreset } from "./scan-batch-monitor-model";
import { OtherScanTasks } from "./teacher-other-scan-tasks";

type ReviewIssue = "missing-back" | "parse-issue";

type Props = {
  preset: ScanBatchPreset;
  snapshot: GalleryScanBatchSnapshot;
  location: "monitor" | "cards";
  receiptActionRef?: RefObject<HTMLButtonElement | null>;
  receiptEstimateSeconds?: number;
  onSizeChange?: (size: number) => void;
  onToggle: () => void;
  onViewReceipts: () => void;
  onReview: (event: MouseEvent<HTMLButtonElement>, issue: ReviewIssue) => void;
  onStartGrading: () => void;
  onGradingOpenChange?: (open: boolean) => void;
};

export function ScanBatchMonitor({
  preset, snapshot, location, receiptActionRef, receiptEstimateSeconds,
  onSizeChange, onToggle, onViewReceipts, onReview, onStartGrading, onGradingOpenChange,
}: Props) {
  const { receipt, parse, grading } = snapshot.stages;
  const concurrent = preset === "concurrent";
  const complete = snapshot.state === "complete";
  const frozen = snapshot.flowPaused;
  const scanLabel = { idle: "开始模拟扫描", running: "暂停模拟扫描", paused: "继续模拟扫描", finished: "模拟扫描已结束" }[snapshot.scanMode];
  const endOfPaperReview = concurrent && complete && location === "cards";
  const toggleLabel = concurrent
    ? endOfPaperReview ? "模拟流水线已结束" : frozen ? "继续模拟流水线" : "暂停模拟流水线"
    : scanLabel;
  const ordered = useMemo(() => location === "monitor" ? withMonitorPaperOrder(snapshot) : snapshot, [location, snapshot]);
  const large = location === "monitor" && receipt.total > 12;
  // The paper specimen owns only 12 sample originals. Larger simulated batches stay in their own summary.
  function largeDetails(label: string, phase: "receipt" | "parse", issuesOnly = false) {
    const stage = ordered.stages[phase];
    const issues = (stage.paperStates ?? []).flatMap((state, i) => state === "issues" ? [`第 ${i + 1} 份`] : []);
    return <Popover><PopoverTrigger render={<Button variant="ghost" size="sm" />}>{label}</PopoverTrigger>
      <PopoverPopup align="end" className="scan-bucket-popup">
        <PopoverTitle className="text-sm font-medium">{phase === "receipt" ? "收卷记录" : "解析记录"}</PopoverTitle>
        {!issuesOnly && <p>已收 {receipt.complete + receipt.issues}/{receipt.total} 份 · {snapshot.pages} 页</p>}
        <p>异常 {stage.issues} 份{issues.length > 0 && ` · ${issues.join("、")}`}</p>
        {issuesOnly && <p>{phase === "receipt" ? "缺背面，需补扫原卷。" : "第 8 题识别结果待核对。"}</p>}
      </PopoverPopup></Popover>;
  }
  function reviewButton(issue: ReviewIssue, label: string) {
    return large ? largeDetails(label, issue === "missing-back" ? "receipt" : "parse", true)
      : <Button size="sm" variant="ghost" data-review-action={issue} aria-haspopup={location === "cards" ? "dialog" : undefined}
        onClick={event => onReview(event, issue)}>{label}</Button>;
  }
  const toggle = <Button variant="ghost" size="sm" disabled={concurrent ? endOfPaperReview : snapshot.scanMode === "finished"} onClick={onToggle}>
    {concurrent ? frozen ? <Play aria-hidden="true" /> : <Pause aria-hidden="true" /> : <ScanLine aria-hidden="true" />}{toggleLabel}
  </Button>;
  return <><ScanTaskDeck snapshot={ordered} receiptEstimateSeconds={receiptEstimateSeconds}
    subtitle={<>{scanBatchTaskTitle} · {receipt.total > 144 ? "全年级" : scanBatchClass} · 应收 {receipt.total} 份</>}
    scanAction={location === "cards" ? toggle : undefined} stageActions={{
    receipt: <>
      {receipt.issues > 0 && reviewButton("missing-back", "核对缺背面")}
      {large ? largeDetails("查看收卷", "receipt") : <Button ref={receiptActionRef} size="sm" variant="ghost" onClick={onViewReceipts}>查看收卷</Button>}
      <OtherScanTasks />
    </>,
    parse: parse.issues > 0 ? reviewButton("parse-issue", "核对第 8 题") : <Popover>
      <PopoverTrigger render={<Button size="sm" variant="ghost" />}>查看解析详情</PopoverTrigger>
      <PopoverPopup align="end" className="grid gap-2 text-sm" data-visual-scope="component">
        <PopoverTitle>试卷解析</PopoverTitle>
        <dl className="grid grid-cols-[1fr_auto] gap-x-6 gap-y-1 tabular-nums">
          <dt>已解析</dt><dd>{parse.complete} 份</dd>
          <dt>{frozen ? "已暂停" : "解析中"}</dt><dd>{parse.active} 份</dd>
          <dt>待解析</dt><dd>{parse.queued} 份</dd>
          <dt>待收齐</dt><dd>{parse.waiting} 份</dd>
          <dt>待补页</dt><dd>{parse.blocked} 份</dd>
        </dl>
      </PopoverPopup>
    </Popover>,
    grading: snapshot.gradingStarted ? <BatchGradingProgress snapshot={snapshot} onOpenChange={onGradingOpenChange} />
      : <Button size="sm" variant="outline" disabled={!grading.queued} onClick={onStartGrading}>开始模拟批阅</Button>,
  }} />
    {location === "monitor" && <footer className="teacher-monitor-lab" aria-label="画廊模拟">
      <span>画廊模拟</span>
      <div role="group" aria-label="答卷规模">{[12, 48, 320].map((size, i) =>
        <Button key={size} variant="ghost" size="sm" aria-pressed={receipt.total === size}
          onClick={() => onSizeChange?.(size)}>{size} 份{["", "（整班）", "（年级）"][i]}</Button>)}</div>
      {concurrent && <span>第 {snapshot.round} 轮演示</span>}{toggle}
    </footer>}
  </>;
}
