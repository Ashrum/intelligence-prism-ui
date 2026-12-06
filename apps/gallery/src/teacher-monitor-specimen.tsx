import { useEffect, useLayoutEffect, useRef, useState } from "react";
import { ScanBatchMonitor } from "./scan-batch-monitor";
import {
  advanceScanBatch, createScanBatchSnapshot, hasActiveScanBatchWork, scanBatchPreset,
  startScanBatchGrading, toggleScanBatchFlow, toggleScanBatchReceipt,
  type ScanBatchPreset, type ScanBatchStageId,
} from "./scan-batch-monitor-model";
import { openBatchReceipts, readBatchMonitorHandoff, saveBatchMonitorHandoff } from "./scan-specimen-navigation";
import "./teacher-scan-specimen.css";

const tickOrder: readonly ScanBatchStageId[] = ["grading", "parse", "receipt"];
const stageDelayMs = 260;
const replayDelayMs = 2200;

function MonitorScene({ preset }: { preset: ScanBatchPreset }) {
  const [snapshot, setSnapshot] = useState(() => readBatchMonitorHandoff(preset) ?? createScanBatchSnapshot(preset));
  const [visible, setVisible] = useState(() => document.visibilityState === "visible");
  const [gradingOpen, setGradingOpen] = useState(false);
  const tick = useRef(0);
  const concurrent = preset === "concurrent";
  const advancing = visible && hasActiveScanBatchWork(snapshot);
  const replaying = visible && concurrent && snapshot.state === "complete" && !snapshot.flowPaused && !gradingOpen;

  useLayoutEffect(() => {
    saveBatchMonitorHandoff(preset, snapshot);
  }, [preset, snapshot]);

  useEffect(() => {
    const onVisibilityChange = () => setVisible(document.visibilityState === "visible");
    document.addEventListener("visibilitychange", onVisibilityChange);
    return () => document.removeEventListener("visibilitychange", onVisibilityChange);
  }, []);

  useEffect(() => {
    if (!advancing) return;
    const timer = window.setInterval(() => {
      if (document.visibilityState !== "visible") return;
      const stage = tickOrder[tick.current]!;
      tick.current = (tick.current + 1) % tickOrder.length;
      setSnapshot(current => advanceScanBatch(current, stage));
    }, stageDelayMs);
    return () => window.clearInterval(timer);
  }, [advancing]);

  useEffect(() => {
    if (!replaying) return;
    const timer = window.setTimeout(() => {
      if (document.visibilityState !== "visible") return;
      tick.current = 0;
      setSnapshot(current => current.state === "complete" && !current.flowPaused
        ? createScanBatchSnapshot("concurrent", current.stages.receipt.total, current.round + 1) : current);
    }, replayDelayMs);
    return () => window.clearTimeout(timer);
  }, [replaying]);

  return <div className="teacher-scan-scene" data-stage-specimen="" data-visual-scope="component"
    data-scan-view="monitor" data-scan-preset={preset} data-scan-mode={snapshot.scanMode}
    data-scan-batch-state={snapshot.state} data-monitor-round={concurrent ? snapshot.round : undefined}>
    <ScanBatchMonitor preset={preset} snapshot={snapshot} location="monitor"
      onToggle={() => setSnapshot(concurrent ? toggleScanBatchFlow : toggleScanBatchReceipt)}
      onViewReceipts={() => openBatchReceipts(preset, snapshot)}
      onReview={(_, issue) => openBatchReceipts(preset, snapshot, issue)}
      onStartGrading={() => setSnapshot(startScanBatchGrading)} onGradingOpenChange={setGradingOpen} />
  </div>;
}

export default function TeacherMonitorSpecimen({ state }: { state: string }) {
  const preset = scanBatchPreset(state);
  return <MonitorScene key={preset} preset={preset} />;
}
