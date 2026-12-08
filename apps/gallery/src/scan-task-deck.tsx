import { OpticalBatchTrack } from "@ole/ui";
import { createScanBatchSnapshot } from "./scan-batch-monitor-model";

const stages = [
  { phase: "receipt", label: "收卷" },
  { phase: "parse", label: "试卷解析" },
  { phase: "grading", label: "AI 批阅" },
] as const;
const miniatureSnapshot = createScanBatchSnapshot("concurrent", 12);

export function ScanTaskDeckMiniature() {
  return <div className="scan-task-deck-miniature" aria-hidden="true">
    {stages.map(({ phase, label }) => <div className="scan-task-deck-miniature-row" key={phase}>
      <span>{label}</span>
      <OpticalBatchTrack phase={phase} counts={miniatureSnapshot.stages[phase]} motion="still" compact />
    </div>)}
  </div>;
}
