import {
  Button,
  Card,
  Progress,
  ProgressIndicator,
  ProgressLabel,
  ProgressTrack,
  ProgressValue,
} from "@ole/ui";
import { useState } from "react";

const totalPapers = 24;
const initialCompleted = 16;
const progressLabel = "答卷批阅进度";

export default function ProgressSpecimen({ state }: { state: string }) {
  const preset = state === "percent" || state === "count" ? state : "basic";
  const [completed, setCompleted] = useState(initialCompleted);
  const isComplete = completed === totalPapers;

  return (
    <Card
      aria-label="答卷批阅演示"
      data-stage-specimen=""
      data-progress-specimen={preset}
      className="mx-auto w-full min-w-0 max-w-md gap-4 rounded-(--ole-radius-floating) border-border p-4"
      render={<section />}
    >
      <h3 className="text-ui-action font-semibold">二次函数单元测验</h3>
      {preset === "basic" ? (
        <Progress aria-label={progressLabel} locale="zh-CN" max={totalPapers} value={completed} />
      ) : (
        <Progress
          getAriaValueText={preset === "count" ? () => `已批阅 ${completed} 份，共 ${totalPapers} 份` : undefined}
          locale="zh-CN"
          max={totalPapers}
          value={completed}
        >
          <div className="flex flex-wrap items-baseline justify-between gap-x-3 gap-y-1">
            <ProgressLabel>{progressLabel}</ProgressLabel>
            {preset === "count" ? (
              <ProgressValue>{(_formatted, value) => `${value} / ${totalPapers}`}</ProgressValue>
            ) : (
              <ProgressValue />
            )}
          </div>
          <ProgressTrack>
            <ProgressIndicator />
          </ProgressTrack>
        </Progress>
      )}
      <div className="grid gap-2">
        <div className="flex flex-wrap gap-2">
          <Button
            size="sm"
            aria-disabled={isComplete || undefined}
            onClick={isComplete ? undefined : () => setCompleted((current) => Math.min(current + 1, totalPapers))}
          >
            批阅 1 份
          </Button>
          <Button
            size="sm"
            variant="outline"
            aria-disabled={isComplete || undefined}
            onClick={isComplete ? undefined : () => setCompleted(totalPapers)}
          >
            完成剩余
          </Button>
          <Button size="sm" variant="ghost" onClick={() => setCompleted(initialCompleted)}>
            重置进度
          </Button>
        </div>
        <p role="status" className="text-ui-meta text-muted-foreground empty:sr-only">
          {isComplete ? "本批答卷已全部批阅。" : null}
        </p>
      </div>
    </Card>
  );
}
