import { Badge, Button, Progress, ProgressIndicator, ProgressLabel, ProgressTrack, Skeleton } from "@ole/ui";
import { useEffect, useLayoutEffect, useReducer, useRef } from "react";
import { DemoSection } from "./demo-section";

const sample = [
  { title: "一次函数 · 读图", failsFirst: false },
  { title: "一次函数 · 求交点", failsFirst: true },
  { title: "一次函数 · 比较斜率", failsFirst: false },
  { title: "一次函数 · 应用题", failsFirst: false },
];
const rowLabels = { queued: "待批阅", running: "批阅中", done: "已完成", failed: "失败" } as const;
type Row = (typeof sample)[number] & { status: keyof typeof rowLabels; attempts: number };
type Phase = "idle" | "reading" | "processing" | "retrying" | "partial" | "complete";
type Queue = { phase: Phase; rows: Row[]; paused: boolean };
const initial: Queue = { phase: "idle", rows: [], paused: false };
type Action = { type: "start" } | { type: "pause" } | { type: "receipt"; from: Queue };

function receiving(phase: Phase) {
  return phase === "reading" || phase === "processing" || phase === "retrying";
}

function nextRow(rows: Row[], phase: "processing" | "retrying"): Queue {
  const next = rows.findIndex((row) => row.status === "queued");
  if (next < 0) return { phase: rows.some((row) => row.status === "failed") ? "partial" : "complete", rows, paused: false };
  return { phase, paused: false, rows: rows.map((row, index) =>
    index === next ? { ...row, status: "running", attempts: row.attempts + 1 } : row) };
}

function reduceQueue(queue: Queue, action: Action): Queue {
  if (action.type === "start") {
    if (queue.phase === "partial") {
      return nextRow(queue.rows.map((row) => row.status === "failed" ? { ...row, status: "queued" } : row), "retrying");
    }
    return queue.phase === "idle" || queue.phase === "complete" ? { ...initial, phase: "reading" } : queue;
  }
  if (action.type === "pause") return receiving(queue.phase) ? { ...queue, paused: !queue.paused } : queue;
  if (action.from !== queue || queue.paused) return queue;
  if (queue.phase === "reading") {
    return nextRow(sample.map((item) => ({ ...item, status: "queued", attempts: 0 })), "processing");
  }
  if (queue.phase !== "processing" && queue.phase !== "retrying") return queue;
  return nextRow(queue.rows.map((row) => row.status !== "running" ? row : {
    ...row, status: row.failsFirst && row.attempts === 1 ? "failed" : "done",
  }), queue.phase);
}

const actionLabel: Record<Phase, string> = {
  idle: "读取批阅队列", reading: "正在读取队列", processing: "正在批阅", retrying: "正在重试",
  partial: "只重试失败项", complete: "重新演练",
};

export function LoadingStatesDemo() {
  const [queue, dispatch] = useReducer(reduceQueue, initial);
  const primary = useRef<HTMLButtonElement>(null);
  const pauseFocused = useRef(false);
  const { phase, rows, paused } = queue;
  const busy = receiving(phase);
  useLayoutEffect(() => {
    if (!busy && pauseFocused.current && document.activeElement === document.body) {
      primary.current?.focus({ preventScroll: true });
      pauseFocused.current = false;
    }
  }, [busy]);
  useEffect(() => {
    if (!busy || paused) return;
    const timer = window.setTimeout(() => dispatch({ type: "receipt", from: queue }), phase === "reading" ? 2400 : 1800);
    return () => window.clearTimeout(timer);
  }, [queue, phase, paused, busy]);

  const done = rows.filter((row) => row.status === "done").length;
  const failed = rows.filter((row) => row.status === "failed").length;
  const summary: Record<Phase, string> = {
    idle: "读取清单后开始批阅本组示例答卷。",
    reading: "正在读取答卷清单，份数待确认。",
    processing: `清单已返回，共 ${rows.length} 份答卷，正在逐份批阅。`,
    retrying: `正在重试失败的答卷，保留已完成的 ${done} 份。`,
    partial: `${done} 份已完成，${failed} 份失败。失败项可重新批阅。`,
    complete: `${done} 份答卷已全部完成。`,
  };
  return <DemoSection id="loading-states" title="加载与进行中 · 批阅队列" lang="zh">
    <div className="grid max-w-xl gap-3">
      <div className="flex flex-wrap gap-2">
        <Button ref={primary} loading={busy} onClick={() => dispatch({ type: "start" })}>{actionLabel[phase]}</Button>
        {busy && <Button variant="outline" aria-pressed={paused} onFocus={() => { pauseFocused.current = true; }}
          onBlur={(event) => { if (event.relatedTarget) pauseFocused.current = false; }} onClick={() => dispatch({ type: "pause" })}>
          {paused ? "继续演练" : "暂停演练"}
        </Button>}
      </div>
      <p role="status" aria-atomic="true" className="text-ui-body">
        {paused ? "演练已暂停，继续后接收下一条回执。" : summary[phase]}
      </p>
      {phase !== "idle" && <Progress value={phase === "reading" ? null : done} max={rows.length || undefined}>
        <div className="flex flex-wrap items-baseline justify-between gap-2">
          <ProgressLabel>批阅完成进度</ProgressLabel>
          {rows.length > 0 && <span className="text-ui-meta tabular-nums">{done} / {rows.length} 份</span>}
        </div>
        <ProgressTrack><ProgressIndicator /></ProgressTrack>
      </Progress>}
      <section aria-label="答卷清单" aria-busy={phase === "reading"}>
        {phase === "reading" && <div aria-hidden="true" className="grid gap-2">
          {[0, 1, 2].map((slot) => <div key={slot} className="flex h-10 items-center justify-between gap-3">
            <Skeleton animated={!paused} className="h-4 w-3/5" /><Skeleton animated={!paused} className="h-4 w-14" />
          </div>)}
        </div>}
        {rows.length > 0 && <ul className="grid gap-1">
          {rows.map((row) => <li key={row.title} className="flex min-h-10 flex-wrap items-center justify-between gap-x-2 gap-y-1 border-b py-1">
            <span className="min-w-0 text-ui-body wrap-anywhere">{row.title}</span>
            <span className="flex flex-wrap items-center gap-2">
              {row.attempts > 0 && <span className="text-ui-meta text-muted-foreground tabular-nums">第 {row.attempts} 次</span>}
              <Badge variant={row.status === "done" ? "success" : row.status === "failed" ? "error" : row.status === "running" ? "info" : "outline"}>
                {rowLabels[row.status]}
              </Badge>
            </span>
          </li>)}
        </ul>}
      </section>
    </div>
  </DemoSection>;
}
