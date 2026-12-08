import { Badge, Button, Popover, PopoverPopup, PopoverTitle, PopoverTrigger, ScanTaskDeck } from "@ole/ui";
import { Pause, Play, ScanLine } from "lucide-react";
import type { MouseEvent, RefObject } from "react";
import { BatchGradingProgress } from "./batch-grading-progress";
import { scanBatchClass, scanBatchTaskTitle, type GalleryScanBatchSnapshot, type ScanBatchPreset } from "./scan-batch-monitor-model";
import { OtherScanTasks } from "./teacher-other-scan-tasks";

type ReviewIssue = "missing-back" | "parse-issue";

type Props = {
  preset: ScanBatchPreset;
  snapshot: GalleryScanBatchSnapshot;
  location: "monitor" | "cards";
  receiptActionRef?: RefObject<HTMLButtonElement | null>;
  receiptEstimateSeconds?: number;
  onToggle: () => void;
  onViewReceipts: () => void;
  onReview: (event: MouseEvent<HTMLButtonElement>, issue: ReviewIssue) => void;
  onStartGrading: () => void;
  onGradingOpenChange?: (open: boolean) => void;
};

export function ScanBatchMonitor({
  preset, snapshot, location, receiptActionRef, receiptEstimateSeconds,
  onToggle, onViewReceipts, onReview, onStartGrading, onGradingOpenChange,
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
  function reviewButton(issue: ReviewIssue, label: string) {
    return <Button size="sm" variant="outline" data-review-action={issue} aria-haspopup={location === "cards" ? "dialog" : undefined}
      onClick={event => onReview(event, issue)}>{label}</Button>;
  }
  return <ScanTaskDeck snapshot={snapshot} receiptEstimateSeconds={receiptEstimateSeconds}
    badge={<Badge variant="outline">画廊模拟</Badge>}
    subtitle={<>{scanBatchTaskTitle} · {scanBatchClass} · 应收 {receipt.total} 份</>} scanAction={<>
    {concurrent && <span className="text-xs tabular-nums text-muted-foreground">第 {snapshot.round} 轮演示</span>}
    <Button variant="outline" size="sm" disabled={concurrent ? endOfPaperReview : snapshot.scanMode === "finished"} onClick={onToggle}>
      {concurrent ? frozen ? <Play aria-hidden="true" /> : <Pause aria-hidden="true" /> : <ScanLine aria-hidden="true" />}
      {toggleLabel}
    </Button>
  </>} stageActions={{
    receipt: <>
      {receipt.issues > 0 && reviewButton("missing-back", "核对缺背面")}
      <Button ref={receiptActionRef} size="sm" variant="link" onClick={onViewReceipts}>查看收卷</Button>
      <OtherScanTasks />
    </>,
    parse: parse.issues > 0 ? reviewButton("parse-issue", "核对第 8 题") : <Popover>
      <PopoverTrigger render={<Button size="sm" variant="link" />}>查看解析详情</PopoverTrigger>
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
  }} />;
}
