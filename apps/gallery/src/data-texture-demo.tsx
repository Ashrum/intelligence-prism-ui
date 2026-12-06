import { Button, Field, FieldLabel, Meter, MeterIndicator, MeterLabel, MeterTrack, MeterValue, Switch } from "@ole/ui";
import { useCallback, useRef, useState } from "react";
import { ChartLoadingDemo, chartOutcomes, useChartLoading } from "./chart-loading-demo";
import { GallerySelect } from "./gallery-select";
import { ShowcaseFrame } from "./showcase-frame";
import "./data-texture-demo.css";

const textureScenarios = { standard: "常规", nearlyDone: "接近完成", thin: "细轨道", compact: "紧凑" };

export function DataTextureDemo() {
  return <DataTextureExample />;
}

export function DataTextureStage() {
  return <DataTextureExample inStage />;
}

function DataTextureExample({ inStage = false }: { inStage?: boolean }) {
  const [active, setActive] = useState(inStage);
  const activate = useCallback(() => setActive(true), []);
  const [hatched, setHatched] = useState(true);
  const [scenario, setScenario] = useState<keyof typeof textureScenarios>("standard");
  const [outcome, setOutcome] = useState<keyof typeof chartOutcomes>("normal");
  const { load, read, reset } = useChartLoading(active);
  const figure = useRef<HTMLElement>(null);
  const marked = scenario === "nearlyDone" ? 99 : 72;
  const total = 100;

  function refresh() {
    if (load.status !== "pending") read("normal", true, load.status === "error");
  }

  function resetDemo() {
    setHatched(true);
    setScenario("standard");
    setOutcome("normal");
    reset();
    figure.current?.focus({ preventScroll: true });
  }

  const controls = (
    <div className="flex min-w-0 flex-wrap items-center gap-2">
      <div data-role="sandbox-control" className="min-w-0">
        <GallerySelect label="样例场景" showLabel options={textureScenarios} value={scenario} onValueChange={setScenario} />
      </div>
      <Field data-role="sandbox-control">
        <FieldLabel className="min-h-(--ole-interaction-min-hit-target)">
          <Switch checked={hatched} onCheckedChange={setHatched} /> 显示斜纹
        </FieldLabel>
      </Field>
      <div data-role="sandbox-control" className="min-w-0">
        <GallerySelect label="下次读取结果" showLabel value={outcome} onValueChange={setOutcome} options={chartOutcomes} />
      </div>
      <Button data-role="sandbox-control" size="sm" variant="outline" loading={load.status === "pending" && load.snapshot !== null}
        aria-disabled={load.status === "pending" || undefined}
        onClick={() => { if (load.status !== "pending") read(outcome, true); }}>
        刷新结果
      </Button>
      <Button data-role="sandbox-control" size="sm" variant="ghost" onClick={() => read(outcome, false)}>
        重新演示首次读取
      </Button>
    </div>
  );

  const sample = (
    <div className="foundation-data-examples" data-scenario={scenario}>
      <div className="grid min-w-0 content-start gap-2">
        <Meter value={marked} max={total} role="progressbar"
          getAriaValueText={() => `已批阅 ${marked} 份，共 ${total} 份`}>
          <div className="flex flex-wrap items-baseline justify-between gap-2">
            <MeterLabel>AI 批阅进度</MeterLabel><MeterValue />
          </div>
          <MeterTrack pattern={hatched ? "hatch" : "solid"} className="foundation-grading-track">
            <MeterIndicator />
          </MeterTrack>
        </Meter>
        <p className="text-ui-hint text-muted-foreground">已批阅 {marked} 份 · 待批阅 {total - marked} 份</p>
      </div>
      <ChartLoadingDemo hatched={hatched} load={load} onRefresh={refresh} figureRef={figure} />
    </div>
  );

  if (inStage) return (
    <section aria-label="进度与柱状图" lang="zh-CN" data-stage-specimen=""
      className="mx-auto grid w-full min-w-0 max-w-xl gap-4 rounded-(--ole-radius-floating) border border-border bg-card p-4 text-card-foreground sm:p-5">
      {sample}
      <div className="border-t border-border pt-3">{controls}</div>
    </section>
  );

  return (
    <ShowcaseFrame id="data-textures" headingId="texture-title" title="进度与柱状图" lang="zh-CN"
      sandboxControls={controls} onReset={resetDemo} onActivate={activate}>
      {sample}
    </ShowcaseFrame>
  );
}
