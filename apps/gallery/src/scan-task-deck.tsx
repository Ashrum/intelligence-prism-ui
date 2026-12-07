import { Badge, PrismRulerShell, Progress, ProgressTrack, ToggleGroup, ToggleGroupItem, type BadgeProps } from "@ole/ui";
import { Plus } from "lucide-react";
import { useId, useState, type ReactNode } from "react";
import {
  createScanBatchSnapshot, scanBatchClass, scanBatchTaskTitle,
  type ScanBatchSnapshot, type ScanBatchStageId,
} from "./scan-batch-monitor-model";
import { BatchTrack } from "./scan-batch-optical-track";
import "./scan-task-deck.css";

const phases = ["receipt", "parse", "grading"] as const;
const phaseLabels = {
  receipt: {
    name: "收卷", progress: "答卷扫描进度", count: "已收", active: "正在扫描", paused: "收卷已暂停",
    complete: "收卷完成", waiting: "等待接收", issue: "缺页待核对",
  },
  parse: {
    name: "试卷解析", progress: "完整答卷的试卷解析进度", count: "已解析", active: "正在解析", paused: "解析已暂停",
    complete: "解析完成", waiting: "等待完整答卷", issue: "识别待核对",
  },
  grading: {
    name: "AI 批阅", progress: "可批答卷的批阅进度", count: "已批", active: "正在批阅", paused: "批阅已暂停",
    complete: "批阅完成", waiting: "等待可批答卷", issue: "批阅待核对",
  },
} as const;

function getStageStatus(snapshot: ScanBatchSnapshot, phase: ScanBatchStageId, paused: boolean): {
  label: string;
  variant: BadgeProps["variant"];
} {
  const stage = snapshot.stages[phase];
  const labels = phaseLabels[phase];

  if (stage.issues) {
    return { label: labels.issue, variant: "action-required" };
  }
  if (stage.active) {
    return paused ? { label: labels.paused, variant: "outline" } : { label: labels.active, variant: "info" };
  }
  if (stage.total > 0 && stage.complete === stage.total) {
    return { label: labels.complete, variant: "success" };
  }
  if (phase === "receipt" && snapshot.scanMode === "paused") {
    return { label: labels.paused, variant: "outline" };
  }
  if (phase === "grading" && !snapshot.gradingStarted && stage.queued) {
    return { label: "待开始批阅", variant: "outline" };
  }
  return { label: labels.waiting, variant: "outline" };
}

function stageReadout(snapshot: ScanBatchSnapshot, phase: ScanBatchStageId, receiptEstimateSeconds?: number) {
  const { active, blocked, complete, issues, queued, total, waiting } = snapshot.stages[phase];

  if (phase === "receipt") {
    const estimated = active > 0 && snapshot.scanMode === "running" && !snapshot.flowPaused &&
      receiptEstimateSeconds !== undefined && Number.isFinite(receiptEstimateSeconds) && receiptEstimateSeconds > 0;
    return {
      value: complete + issues,
      eligible: total,
      details: [
        `第 ${snapshot.batch} 批`, `${snapshot.pages} 页`,
        active > 0 && `${snapshot.flowPaused || snapshot.scanMode === "paused" ? "暂停" : "扫描中"} ${active} 份`, queued > 0 && `待收 ${queued} 份`,
        issues > 0 && `${issues} 份缺背面`,
        estimated && `预计约 ${Math.ceil(receiptEstimateSeconds)} 秒`,
      ],
      upstream: undefined,
    };
  }
  if (phase === "parse") {
    return {
      value: complete + issues,
      eligible: total - blocked - waiting,
      details: [
        active > 0 && `${snapshot.flowPaused ? "暂停" : "解析中"} ${active} 份`, queued > 0 && `待解析 ${queued} 份`,
        issues > 0 && `${issues} 份识别待核对`, waiting > 0 && `${waiting} 份待收齐`,
      ],
      upstream: blocked > 0 ? `${blocked} 份待补页` : undefined,
    };
  }

  return {
    value: complete,
    eligible: total - blocked - waiting,
    details: [
      active > 0 && `${snapshot.flowPaused ? "暂停" : "批阅中"} ${active} 份`, queued > 0 && `待批 ${queued} 份`,
      waiting > 0 && `${waiting} 份待上游处理`,
    ],
    upstream: blocked > 0 ? `${blocked} 份待上游核对` : undefined,
  };
}

const miniatureSnapshot = createScanBatchSnapshot("concurrent", 12);

export function ScanTaskDeckMiniature() {
  return <div className="scan-task-deck-miniature" aria-hidden="true">
    {phases.map(phase => <div className="scan-task-deck-miniature-row" key={phase}>
      <span>{phaseLabels[phase].name}</span>
      <BatchTrack phase={phase} counts={miniatureSnapshot.stages[phase]} motion="still" compact />
    </div>)}
  </div>;
}

export function ScanTaskDeck({ snapshot, scanAction, stageActions, receiptEstimateSeconds }: {
  snapshot: ScanBatchSnapshot;
  scanAction: ReactNode;
  stageActions?: Partial<Record<ScanBatchStageId, ReactNode>>;
  receiptEstimateSeconds?: number;
}) {
  const heading = useId();
  const [trackSurface, setTrackSurface] = useState<"dark" | "light">("dark");

  return <section className="scan-task-deck" aria-labelledby={heading} data-monitor-state={snapshot.state}>
    {["top-left", "top-right", "bottom-left", "bottom-right"].map(corner =>
      <Plus aria-hidden="true" className="scan-task-deck-register" data-corner={corner} key={corner} />)}
    <PrismRulerShell appearance="paper" className="scan-task-deck-sheet">
      <header className="scan-task-deck-header">
        <div>
          <div className="scan-task-deck-title">
            <h2 id={heading}>任务监控</h2>
            <Badge variant="outline">画廊模拟</Badge>
          </div>
          <p>{scanBatchTaskTitle} · {scanBatchClass} · 应收 {snapshot.stages.receipt.total} 份</p>
        </div>
        <div className="scan-task-deck-header-actions">
          <ToggleGroup variant="segmented" size="sm" value={[trackSurface]} aria-label="轨道底色"
            onValueChange={([value]) => { if (value === "dark" || value === "light") setTrackSurface(value); }}>
            <ToggleGroupItem value="dark" className="text-xs">深底</ToggleGroupItem>
            <ToggleGroupItem value="light" className="text-xs">浅底</ToggleGroupItem>
          </ToggleGroup>
          {scanAction}
        </div>
      </header>
      <div className="scan-task-deck-axis" aria-hidden="true">
        <span>处理阶段</span>
        <div className="scan-task-deck-scale">
          {[0, 25, 50, 75, 100].map(value => <span key={value}>{value}%</span>)}
        </div>
        <span>批次占比（约）</span>
      </div>
      {phases.map(phase => {
        const labels = phaseLabels[phase];
        const counts = snapshot.stages[phase];
        const paused = snapshot.flowPaused || (phase === "receipt" && snapshot.scanMode === "paused");
        const motion = paused ? "paused" : counts.active || counts.issues ? "running" : "still";
        const status = getStageStatus(snapshot, phase, paused);
        const { value, eligible, details, upstream } = stageReadout(snapshot, phase, receiptEstimateSeconds);
        const count = `${labels.count} ${value}/${eligible} 份`;
        const detail = details.filter(Boolean).join(" · ");

        return <div className="scan-task-deck-row" key={phase} role="group" aria-label={labels.name} data-monitor-stage={phase}>
          <div className="scan-task-deck-stage">
            <strong>{labels.name}</strong>
            <Badge variant={status.variant} data-stage-status={status.variant}>
              <i aria-hidden="true" />{status.label}
            </Badge>
          </div>
          <div className="scan-task-deck-readout">
            <strong>{count}</strong>
            {detail && <span>{detail}</span>}
            {upstream && <Badge variant="outline" size="sm">{upstream}</Badge>}
          </div>
          <Progress className="sr-only w-px" value={value} max={eligible || 1} aria-label={labels.progress} aria-valuetext={count}>
            <ProgressTrack />
          </Progress>
          <BatchTrack phase={phase} counts={counts} motion={motion} settled={snapshot.state === "complete"} surface={trackSurface} />
          {stageActions?.[phase] && <div className="scan-task-deck-actions">{stageActions[phase]}</div>}
        </div>;
      })}
    </PrismRulerShell>
  </section>;
}
