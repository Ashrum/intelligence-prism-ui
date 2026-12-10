"use client";

import { Fragment, useId, type ComponentPropsWithoutRef, type ReactNode } from "react";
import { cn } from "../cn.js";
import { Badge, type BadgeProps } from "../coss/badge.js";
import { Popover, PopoverTrigger, PopoverPopup, PopoverTitle } from "../coss/popover.js";
import { Progress, ProgressTrack } from "../coss/progress.js";
import { NumericText } from "../typography.js";
import { OpticalBatchTrack, sliceBatch, type ScanBatchStageId, type ScanBatchStageSnapshot } from "./scan-batch-optical-track.js";

export type ScanBatchScanMode = "idle" | "running" | "paused" | "finished";
export type ScanBatchFlowState = "idle" | "flowing" | "paused" | "exception" | "complete";

export type ScanBatchSnapshot = {
  batch: number;
  state: ScanBatchFlowState;
  scanMode: ScanBatchScanMode;
  gradingStarted: boolean;
  flowPaused: boolean;
  stages: Readonly<Record<ScanBatchStageId, ScanBatchStageSnapshot>>;
  pages: number;
};

export interface ScanTaskDeckStageOverride {
  count?: ReactNode;
  detail?: ReactNode;
  upstream?: ReactNode;
  statusLabel?: string;
  statusVariant?: BadgeProps["variant"];
  progressLabel?: string;
  progressValueText?: string;
}

export interface ScanTaskDeckProps extends Omit<ComponentPropsWithoutRef<"section">, "children" | "title"> {
  snapshot: ScanBatchSnapshot;
  title?: ReactNode;
  badge?: ReactNode;
  subtitle?: ReactNode;
  scanAction?: ReactNode;
  stageActions?: Partial<Record<ScanBatchStageId, ReactNode>>;
  receiptEstimateSeconds?: number;
  stageOverrides?: Partial<Record<ScanBatchStageId, ScanTaskDeckStageOverride>>;
  [attribute: `data-${string}`]: string | number | boolean | null | undefined;
}

const phases = ["receipt", "parse", "grading"] as const;
const phaseLabels = {
  receipt: {
    name: "收卷", progress: "答卷扫描进度", count: "已收", active: "正在扫描", paused: "收卷已暂停",
    complete: "收卷完成", waiting: "等待接收", issue: "缺页待核对",
  },
  parse: {
    name: "试卷解析", progress: "全批答卷的解析进度", count: "已解析", active: "正在解析", paused: "解析已暂停",
    complete: "解析完成", waiting: "等待完整答卷", issue: "识别待核对",
  },
  grading: {
    name: "AI 批阅", progress: "全批答卷的批阅进度", count: "已批", active: "正在批阅", paused: "批阅已暂停",
    complete: "批阅完成", waiting: "等待可批答卷", issue: "批阅待核对",
  },
} as const;

const safeCount = (value: number) => Number.isFinite(value) && value > 0 ? value : 0;

function getStageStatus(snapshot: ScanBatchSnapshot, phase: ScanBatchStageId, paused: boolean): {
  label: string;
  variant: BadgeProps["variant"];
} {
  const stage = snapshot.stages[phase];
  const labels = phaseLabels[phase];
  const total = safeCount(stage.total);
  const complete = safeCount(stage.complete);
  const active = safeCount(stage.active);
  const queued = safeCount(stage.queued);
  const issues = safeCount(stage.issues);

  if (issues > 0) {
    return { label: labels.issue, variant: "action-required" };
  }
  if (active > 0) {
    return paused ? { label: labels.paused, variant: "outline" } : { label: labels.active, variant: "info" };
  }
  if (total > 0 && complete === total) {
    return { label: labels.complete, variant: "success" };
  }
  if (phase === "receipt" && snapshot.scanMode === "paused") {
    return { label: labels.paused, variant: "outline" };
  }
  if (phase === "grading" && !snapshot.gradingStarted && queued > 0) {
    return { label: "待开始批阅", variant: "outline" };
  }
  return { label: labels.waiting, variant: "outline" };
}

function stageReadout(snapshot: ScanBatchSnapshot, phase: ScanBatchStageId, receiptEstimateSeconds?: number) {
  const stage = snapshot.stages[phase];
  const active = safeCount(stage.active);
  const blocked = safeCount(stage.blocked);
  const complete = safeCount(stage.complete);
  const issues = safeCount(stage.issues);
  const queued = safeCount(stage.queued);
  const total = safeCount(stage.total);
  const waiting = safeCount(stage.waiting);

  if (phase === "receipt") {
    const estimated = active > 0 && snapshot.scanMode === "running" && !snapshot.flowPaused &&
      receiptEstimateSeconds !== undefined && Number.isFinite(receiptEstimateSeconds) && receiptEstimateSeconds > 0;
    return {
      value: complete + issues,
      eligible: total,
      details: [
        <>第 <NumericText tone="muted">{snapshot.batch}</NumericText> 批</>,
        <><NumericText tone="muted">{snapshot.pages}</NumericText> 页</>,
        active > 0 && <>{snapshot.flowPaused || snapshot.scanMode === "paused" ? "暂停" : "扫描中"} <NumericText tone="muted">{active}</NumericText> 份</>,
        queued > 0 && <>待收 <NumericText tone="muted">{queued}</NumericText> 份</>,
        issues > 0 && <><NumericText tone="muted">{issues}</NumericText> 份缺背面</>,
        estimated && <>预计约 <NumericText tone="muted">{Math.ceil(receiptEstimateSeconds)}</NumericText> 秒</>,
      ],
      upstream: undefined,
    };
  }
  if (phase === "parse") {
    return {
      value: complete + issues,
      eligible: total,
      details: [
        active > 0 && <>{snapshot.flowPaused ? "暂停" : "解析中"} <NumericText tone="muted">{active}</NumericText> 份</>,
        queued > 0 && <>待解析 <NumericText tone="muted">{queued}</NumericText> 份</>,
        issues > 0 && <><NumericText tone="muted">{issues}</NumericText> 份识别待核对</>,
        waiting > 0 && <><NumericText tone="muted">{waiting}</NumericText> 份待收齐</>,
      ],
      upstream: blocked > 0 ? <><NumericText className="text-inherit">{blocked}</NumericText> 份待补页</> : undefined,
    };
  }

  return {
    value: complete,
    eligible: total,
    details: [
      active > 0 && <>{snapshot.flowPaused ? "暂停" : "批阅中"} <NumericText tone="muted">{active}</NumericText> 份</>,
      queued > 0 && <>待批 <NumericText tone="muted">{queued}</NumericText> 份</>,
      waiting > 0 && <><NumericText tone="muted">{waiting}</NumericText> 份待上游处理</>,
    ],
    upstream: blocked > 0 ? <><NumericText className="text-inherit">{blocked}</NumericText> 份待上游核对</> : undefined,
  };
}

export function ScanTaskDeck({
  snapshot, title = "任务监控", badge, subtitle, scanAction, stageActions, receiptEstimateSeconds, stageOverrides,
  className, ...sectionProps
}: ScanTaskDeckProps) {
  const heading = useId();
  const labelledBy = sectionProps["aria-labelledby"] ?? (sectionProps["aria-label"] === undefined ? heading : undefined);

  return <section {...sectionProps} className={cn("scan-task-deck", className)} aria-labelledby={labelledBy}
    data-monitor-state={snapshot.state}>
    <div className="scan-task-deck-sheet">
      <header className="scan-task-deck-header">
        <div>
          <div className="scan-task-deck-title">
            <h2 id={heading}>{title}</h2>
            {badge}
          </div>
          {subtitle != null && <div className="scan-task-deck-subtitle">{subtitle}</div>}
        </div>
        {scanAction}
      </header>
      <div className="scan-task-deck-axis" aria-hidden="true">
        <div className="scan-task-deck-scale">
          {[0, 25, 50, 75, 100].map(value => <NumericText key={value} tone="muted">{value}%</NumericText>)}
        </div>
        {snapshot.stages.receipt.total > 12 && <span className="scan-task-deck-unit">每格 {snapshot.stages.receipt.total % 12 ? "≈ " : ""}{Math.round(snapshot.stages.receipt.total / 12)} 份</span>}
      </div>
      {phases.map(phase => {
        const labels = phaseLabels[phase];
        const counts = snapshot.stages[phase];
        const paused = snapshot.flowPaused || (phase === "receipt" && snapshot.scanMode === "paused");
        const motion = paused ? "paused" : safeCount(counts.active) > 0 || safeCount(counts.issues) > 0 ? "running" : "still";
        const status = getStageStatus(snapshot, phase, paused);
        const {
          value: reportedValue, eligible: reportedEligible, details, upstream: defaultUpstream,
        } = stageReadout(snapshot, phase, receiptEstimateSeconds);
        const eligible = Number.isFinite(reportedEligible) ? Math.max(0, reportedEligible) : 0;
        const measured = Number.isFinite(reportedValue) ? reportedValue : 0;
        const value = eligible > 0 ? Math.min(eligible, Math.max(0, measured)) : null;
        const max = eligible || undefined;
        const defaultCount = value === null ? labels.waiting : `${labels.count} ${value}/${eligible} 份`;
        const shownDetails = details.filter(Boolean);
        const {
          count = value === null ? labels.waiting : <>{labels.count} <NumericText>{value}/{eligible}</NumericText> 份</>,
          detail = shownDetails.length > 0 ? shownDetails.map((part, index) => (
            <Fragment key={index}>{index > 0 && " · "}{part}</Fragment>
          )) : undefined,
          upstream = defaultUpstream,
          statusLabel = status.label,
          statusVariant = status.variant,
          progressLabel = labels.progress,
          progressValueText = defaultCount,
        } = stageOverrides?.[phase] ?? {};

        return <div className="scan-task-deck-row" key={phase} role="group" aria-label={labels.name} data-monitor-stage={phase}>
          <div className="scan-task-deck-summary">
            <div className="scan-task-deck-stage">
              <strong>{labels.name}</strong>
              {counts.issues > 0 && !stageOverrides?.[phase]?.statusLabel ? <Popover>
                <PopoverTrigger className="scan-task-deck-issue" aria-label={`${labels.name} · 异常 ${counts.issues} 份，查看分布`}>
                  <span data-stage-status="action-required">{statusLabel} · {counts.issues}</span>
                </PopoverTrigger>
                <PopoverPopup tooltipStyle align="start" className="scan-bucket-popup">
                  <PopoverTitle className="text-xs font-medium">异常 {counts.issues} 份</PopoverTitle>
                  {sliceBatch(counts).filter(bucket => bucket.counts.issues).map(bucket => <p key={bucket.start}>
                    第 {bucket.start}{bucket.end !== bucket.start && `–${bucket.end}`} 份 · 异常 {bucket.counts.issues}
                  </p>)}
                  {!counts.paperStates && <small>按阶段状态分布，不代表座号顺序</small>}
                </PopoverPopup>
              </Popover> : <Badge variant={statusVariant} data-stage-status={statusVariant}>
                <i aria-hidden="true" />{statusLabel}
              </Badge>}
            </div>
            <div className="scan-task-deck-readout">
              <strong>{count}</strong>
              {detail != null && detail !== false && detail !== "" && <span>{detail}</span>}
              {upstream != null && upstream !== false && upstream !== "" && <span className="scan-task-deck-upstream">{upstream}</span>}
            </div>
            {stageActions?.[phase] && <div className="scan-task-deck-actions">{stageActions[phase]}</div>}
          </div>
          <Progress className="sr-only w-px" value={value} max={max} aria-valuemax={max}
            aria-label={progressLabel} aria-valuetext={progressValueText}>
            <ProgressTrack />
          </Progress>
          <OpticalBatchTrack phase={phase} counts={counts} motion={motion} settled={snapshot.state === "complete"} />
        </div>;
      })}
    </div>
  </section>;
}
