import {
  Button,
  Card,
  Progress,
  ProgressDotTrack,
  ProgressIndicator,
  ProgressLabel,
  ProgressTrack,
  ProgressValue,
  ToggleGroup,
  ToggleGroupItem,
  type ProgressDotTrackTone,
} from "@ole/ui";
import { Zap } from "lucide-react";
import { useEffect, useState } from "react";

const totalPapers = 24;
const initialCompleted = 16;
const progressLabel = "答卷批阅进度";

function GradingProgress({ state }: { state: string }) {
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

const dotCardClass = "mx-auto w-full min-w-0 max-w-lg gap-4 rounded-(--ole-radius-floating) border-border bg-card p-4 shadow-xs sm:p-5";

const syncTones = [
  { value: "accent", label: "曜蓝", iconClass: "text-[color:var(--ole-accent-blue-ui)]" },
  { value: "magenta", label: "曜紫红", iconClass: "text-[color:var(--ole-accent-magenta-ui)]" },
  { value: "lime", label: "曜青绿", iconClass: "text-[color:var(--ole-accent-lime-ui)]" },
] as const;

function DotProgress() {
  const [value, setValue] = useState(76);
  const [playing, setPlaying] = useState(true);
  const [tone, setTone] = useState<(typeof syncTones)[number]["value"]>("accent");
  const complete = value === 100;
  const detail = complete ? "同步完成" : value === 0 ? "等待同步" : `预计 ${(100 - value) * 6} 秒完成`;
  const activeTone = syncTones.find((entry) => entry.value === tone) ?? syncTones[0];

  useEffect(() => {
    if (!playing) return;
    const timer = window.setInterval(() => {
      setValue((current) => current >= 99 ? 62 : current + 1);
    }, 750);
    return () => window.clearInterval(timer);
  }, [playing]);

  return (
    <Card
      aria-label="模型权重同步演示"
      data-stage-specimen=""
      data-progress-specimen="dot-progress"
      className={dotCardClass}
      render={<section />}
    >
      <Progress locale="zh-CN" value={value} className="gap-3">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <ProgressLabel className="flex items-center gap-2">
            <Zap aria-hidden="true" className={`size-4 ${activeTone.iconClass}`} />
            模型权重同步
          </ProgressLabel>
          <ProgressValue className="font-semibold" />
        </div>
        <ProgressDotTrack columns={56} mode="progress" tone={tone} active={playing && value > 0 && value < 100} />
      </Progress>
      <p className="text-ui-meta text-muted-foreground">{detail} · 本地推理节点</p>
      <div className="flex flex-wrap items-center justify-between gap-x-3 gap-y-2 border-t border-border pt-3">
        <div className="flex flex-wrap gap-1">
          <Button variant="outline" size="sm" onClick={() => setPlaying((current) => !current)}>
            {playing ? "暂停演示" : "继续同步"}
          </Button>
          <Button variant="outline" size="sm" aria-disabled={complete || undefined}
            onClick={complete ? undefined : () => { setPlaying(false); setValue((current) => Math.min(100, current + 12)); }}>
            +12%
          </Button>
          <Button variant="outline" size="sm" aria-disabled={complete || undefined}
            onClick={complete ? undefined : () => { setPlaying(false); setValue(100); }}>
            满载 100%
          </Button>
          <Button variant="ghost" size="sm" onClick={() => { setPlaying(false); setValue(0); }}>重置</Button>
        </div>
        <ToggleGroup aria-label="进度色调" variant="segmented" size="sm" value={[tone]}
          onValueChange={([next]) => {
            const selected = syncTones.find(({ value }) => value === next);
            if (selected) setTone(selected.value);
          }}>
          {syncTones.map(({ value, label }) => (
            <ToggleGroupItem key={value} value={value}>{label}</ToggleGroupItem>
          ))}
        </ToggleGroup>
      </div>
    </Card>
  );
}

const nodeLabels = ["华东教研节点", "华南同步节点", "校内扫描网关"];
const latencySamples = [[38, 92, 214], [44, 128, 196]] as const;
const settleDelays = [850, 1600, 2500] as const;
const maxLatency = 250;

function latencyTone(latency: number): ProgressDotTrackTone {
  if (latency >= 180) return "magenta";
  return latency >= 120 ? "lime" : "accent";
}

function DotScan() {
  const [sample, setSample] = useState(0);
  const [probeId, setProbeId] = useState(0);
  const [rowScanning, setRowScanning] = useState<readonly [boolean, boolean, boolean]>([false, false, false]);
  const latencies = latencySamples[sample]!;
  const anyScanning = rowScanning.some(Boolean);

  useEffect(() => {
    if (probeId === 0) return;
    const nextSample = probeId % latencySamples.length;
    setSample(nextSample);
    setRowScanning([true, true, true]);
    const timers = settleDelays.map((delay, index) => window.setTimeout(() => {
      setRowScanning((current) => current.map((flag, i) => i === index ? false : flag) as [boolean, boolean, boolean]);
    }, delay));
    return () => { timers.forEach((timer) => window.clearTimeout(timer)); };
  }, [probeId]);

  return (
    <Card
      aria-label="节点延迟演示"
      data-stage-specimen=""
      data-progress-specimen="dot-scan"
      className={`${dotCardClass} @container`}
      render={<section />}
    >
      <div className="divide-y divide-border">
        {latencies.map((latency, index) => {
          const scanning = rowScanning[index]!;
          return (
            <Progress
              key={nodeLabels[index]}
              locale="zh-CN"
              max={maxLatency}
              value={scanning ? null : latency}
              getAriaValueText={() => scanning ? "测速中" : `${latency} ms`}
              className="grid grid-cols-[minmax(0,6em)_minmax(0,1fr)_3.75rem] items-center gap-2 py-2 first:pt-0 last:pb-0 sm:gap-3 @max-[224px]:grid-cols-[minmax(0,1fr)_3.75rem]"
            >
              <ProgressLabel className="text-ui-action">{nodeLabels[index]}</ProgressLabel>
              <ProgressDotTrack className="mx-auto max-w-[180px] @max-[224px]:col-span-2 @max-[224px]:row-start-2"
                columns={22} mode="scan-progress" tone={scanning ? "accent" : latencyTone(latency)} scanning={scanning} />
              <ProgressValue className="text-right text-muted-foreground @max-[224px]:col-start-2 @max-[224px]:row-start-1">
                {() => scanning ? "— ms" : `${latency} ms`}
              </ProgressValue>
            </Progress>
          );
        })}
      </div>
      <Button variant="outline" size="sm" className="self-center rounded-full" aria-disabled={anyScanning || undefined}
        onClick={anyScanning ? undefined : () => setProbeId((id) => id + 1)}>
        {anyScanning ? "探测中…" : "重新测速"}
      </Button>
      <p role="status" className="sr-only">
        {anyScanning ? "正在重新测速" : nodeLabels.map((label, index) => `${label} ${latencies[index]} ms`).join("，")}
      </p>
    </Card>
  );
}

export default function ProgressSpecimen({ state }: { state: string }) {
  if (state === "dot-progress") return <DotProgress />;
  if (state === "dot-scan") return <DotScan />;
  return <GradingProgress state={state} />;
}
