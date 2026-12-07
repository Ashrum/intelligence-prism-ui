import { Badge, Button, Progress, ProgressDotTrack, ProgressLabel, Skeleton } from "@ole/ui";
import { AiMotionMatrix } from "@ole/ui/ai";
import { useEffect, useImperativeHandle, useLayoutEffect, useReducer, useRef, type Ref } from "react";
import { ShowcaseFrame } from "./showcase-frame";

const sample = [
  { title: "一次函数 · 读图", failsFirst: false },
  { title: "一次函数 · 求交点", failsFirst: true },
  { title: "一次函数 · 比较斜率", failsFirst: false },
  { title: "一次函数 · 应用题", failsFirst: false },
];
const rowLabels = { queued: "待批阅", running: "批阅中", done: "已完成", failed: "失败" } as const;
const rowClass = "grid min-h-10 grid-cols-[minmax(0,1fr)_auto] items-center gap-2 border-b border-border py-1";
const badgeClass = "w-14 rounded-full";
type Row = (typeof sample)[number] & { status: keyof typeof rowLabels; attempts: number };
type Phase = "idle" | "reading" | "ready" | "processing" | "retrying" | "stopping" | "stopped" | "partial" | "complete";
type Queue = { phase: Phase; rows: Row[]; paused: boolean };
const initial: Queue = { phase: "idle", rows: [], paused: false };
type Action = { type: "start" | "pause" | "stop" | "reset" } | { type: "receipt"; from: Queue };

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
  if (action.type === "reset") return { ...initial };
  if (action.type === "start") {
    if (queue.phase === "ready") return nextRow(queue.rows, "processing");
    if (queue.phase === "partial") {
      return nextRow(queue.rows.map((row) => row.status === "failed" ? { ...row, status: "queued" } : row), "retrying");
    }
    if (queue.phase === "stopped") {
      return queue.rows.length ? nextRow(queue.rows, "processing") : { ...initial, phase: "reading" };
    }
    return queue.phase === "idle" || queue.phase === "complete" ? { ...initial, phase: "reading" } : queue;
  }
  if (action.type === "pause") return receiving(queue.phase) ? { ...queue, paused: !queue.paused } : queue;
  if (action.type === "stop") return receiving(queue.phase) ? { ...queue, phase: "stopping", paused: false } : queue;
  if (action.type !== "receipt" || action.from !== queue || queue.paused) return queue;
  if (queue.phase === "stopping") {
    return {
      ...queue,
      phase: "stopped",
      rows: queue.rows.map((row) => row.status === "running" ? { ...row, status: "queued", attempts: row.attempts - 1 } : row),
    };
  }
  if (queue.phase === "reading") {
    return { phase: "ready", rows: sample.map((item) => ({ ...item, status: "queued", attempts: 0 })), paused: false };
  }
  if (queue.phase !== "processing" && queue.phase !== "retrying") return queue;
  return nextRow(queue.rows.map((row) => row.status !== "running" ? row : {
    ...row, status: row.failsFirst && row.attempts === 1 ? "failed" : "done",
  }), queue.phase);
}

const actionLabel: Record<Phase, string> = {
  idle: "读取批阅队列", reading: "正在读取队列", ready: "开始批阅", processing: "正在批阅", retrying: "正在重试",
  stopping: "正在取消批阅", stopped: "继续未完成项",
  partial: "只重试失败项", complete: "重新演练",
};

export function LoadingStatesDemo() {
  const reset = useRef<() => void>(null);
  return <ShowcaseFrame id="loading-states" title="加载与进行中 · 批阅队列" lang="zh" onReset={() => reset.current?.()}>
    <LoadingQueueDemo resetRef={reset} />
  </ShowcaseFrame>;
}

export function LoadingQueueDemo({ resetRef }: { resetRef?: Ref<() => void> }) {
  const [queue, dispatch] = useReducer(reduceQueue, initial);
  const primary = useRef<HTMLButtonElement>(null);
  const auxiliaryFocused = useRef(false);
  const resetFocus = useRef(false);
  const { phase, rows, paused } = queue;
  const active = receiving(phase);
  const stopping = phase === "stopping";
  const busy = active || stopping;
  const readingList = phase === "reading" || (stopping && rows.length === 0);
  const moving = active && !paused;
  useLayoutEffect(() => {
    if (resetFocus.current || (!busy && auxiliaryFocused.current && document.activeElement === document.body)) {
      primary.current?.focus({ preventScroll: true });
      resetFocus.current = false;
      auxiliaryFocused.current = false;
    }
  }, [busy, queue]);
  useEffect(() => {
    if (!busy || paused) return;
    const delay = stopping ? 600 : phase === "reading" ? 2400 : 1800;
    const timer = window.setTimeout(() => dispatch({ type: "receipt", from: queue }), delay);
    return () => window.clearTimeout(timer);
  }, [queue, phase, paused, busy, stopping]);

  const done = rows.filter((row) => row.status === "done").length;
  const failed = rows.filter((row) => row.status === "failed").length;
  const primaryLabel = phase === "stopped" && rows.length === 0 ? "重新读取队列" : actionLabel[phase];
  const summary: Record<Phase, string> = {
    idle: "读取清单后开始批阅本组示例答卷。",
    reading: "正在读取答卷清单，份数待确认。",
    ready: `清单已返回，共 ${rows.length} 份答卷，可以开始批阅。`,
    processing: `清单已返回，共 ${rows.length} 份答卷，正在逐份批阅。`,
    retrying: `正在重试失败的答卷，保留已完成的 ${done} 份。`,
    stopping: "已请求取消，等待取消回执。",
    stopped: rows.length ? `已取消批阅，保留已完成的 ${done} 份。可以继续未完成项。` : "已取消读取队列。可以重新读取清单。",
    partial: `${done} 份已完成，${failed} 份失败。失败项可重新批阅。`,
    complete: `${done} 份答卷已全部完成。`,
  };
  useImperativeHandle(resetRef, () => () => {
    resetFocus.current = true;
    dispatch({ type: "reset" });
  }, []);

  return (
    <div className="@container grid max-w-xl gap-3">
      <div className={`flex flex-wrap gap-2 ${readingList || rows.length > 0
        ? "@max-[18rem]:grid @max-[18rem]:grid-cols-[auto_auto_1fr] @max-[18rem]:grid-rows-[auto_minmax(var(--ole-control-height-md),auto)]"
        : ""}`}>
        <Button ref={primary} className="@max-[18rem]:col-span-full @max-[18rem]:justify-self-start"
          aria-busy={active || undefined} aria-disabled={active || undefined}
          disabled={stopping} onClick={() => { if (!busy) dispatch({ type: "start" }); }}>{primaryLabel}</Button>
        {active && <Button key="pause" variant="outline" aria-pressed={paused} onFocus={() => { auxiliaryFocused.current = true; }}
          onBlur={(event) => { if (event.relatedTarget) auxiliaryFocused.current = false; }} onClick={() => dispatch({ type: "pause" })}>
          {paused ? "继续演练" : "暂停演练"}
        </Button>}
        {busy && <Button key="stop" variant="outline" aria-busy={stopping || undefined} aria-disabled={stopping || undefined}
          onFocus={() => { auxiliaryFocused.current = true; }}
          onBlur={(event) => { if (event.relatedTarget) auxiliaryFocused.current = false; }}
          onClick={() => { if (!stopping) dispatch({ type: "stop" }); }}>
          {stopping ? "正在取消" : "取消批阅"}
        </Button>}
      </div>
      <p role="status" aria-atomic="true" className="flex min-h-[2lh] items-start text-ui-body sm:min-h-lh">
        <span aria-hidden="true" className="me-2 mt-0.5 inline-flex size-4 shrink-0">
          {busy && <AiMotionMatrix state={readingList ? "retrieving" : "analyzing"} size="sm" motion={moving ? "auto" : "static"} />}
        </span>
        <span>{paused ? "演练已暂停，继续后接收下一条回执。" : summary[phase]}</span>
      </p>
      {(readingList || rows.length > 0) && <div className="min-h-13">
        {readingList ? <div aria-hidden="true" className="grid gap-2">
          <div className="flex h-5 items-center justify-between gap-2">
            <Skeleton animated={moving} className="h-3 w-20" />
            <Skeleton animated={moving} className="h-3 w-10" />
          </div>
          <div className="grid h-6 items-center"><Skeleton animated={moving} className="h-2 rounded-full" /></div>
        </div> : <Progress value={done} max={rows.length}
          getAriaValueText={() => `已完成 ${done} 份，共 ${rows.length} 份`}>
          <div className="flex items-baseline justify-between gap-2 leading-5">
            <ProgressLabel>批阅完成进度</ProgressLabel>
            <span className="text-ui-meta tabular-nums">{done} / {rows.length} 份</span>
          </div>
          <ProgressDotTrack active={moving} tone={failed ? "error" : phase === "complete" ? "success" : "accent"} />
        </Progress>}
      </div>}
      <section aria-label="答卷清单" aria-busy={readingList}>
        {(readingList || rows.length > 0) && <ul aria-hidden={readingList || undefined} className="grid gap-1">
          {readingList ? sample.map(({ title }) => <li key={title} className={rowClass}>
            <div className="relative min-w-0 text-ui-body wrap-anywhere">
              <span className="invisible">{title}</span>
              <Skeleton animated={moving} className="absolute inset-s-0 top-1/2 h-4 w-3/5 max-w-32 -translate-y-1/2" />
            </div>
            <Skeleton animated={moving} className={`h-5.5 sm:h-4.5 ${badgeClass}`} />
          </li>) : rows.map((row) => <li key={row.title} className={rowClass}>
            <span className="min-w-0 text-ui-body wrap-anywhere">{row.title}</span>
            <span className="flex items-center gap-2">
              {row.attempts > 0 && <span className="text-ui-meta text-muted-foreground tabular-nums">第 {row.attempts} 次</span>}
              <Badge className={badgeClass} variant={row.status === "done" ? "success" : row.status === "failed" ? "error" : row.status === "running" ? "info" : "outline"}>
                {rowLabels[row.status]}
              </Badge>
            </span>
          </li>)}
        </ul>}
      </section>
    </div>
  );
}
