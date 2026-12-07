import {
  Badge, Button, Card, CardAction, CardDescription, CardFooter, CardHeader, CardPanel, CardTitle,
  Dialog, DialogClose, DialogDescription, DialogHeader, DialogPopup, DialogTitle, DialogTrigger,
  Kbd, Progress, ProgressIndicator, ProgressTrack, ToggleGroup, ToggleGroupItem,
} from "@ole/ui";
import { AiMotionMatrix, AiStateChip } from "@ole/ui/ai";
import { ScanLine, ZoomIn } from "lucide-react";
import { useId, useRef, useState, type RefObject } from "react";
import { teachingFigures, type FigureVersion, type ImageWorkspaceProps } from "./teacher-image-model";
import { TeachingOpticalMatrix } from "./teaching-optical-matrix";
import "@ole/ui/styles/ai-task-state-chip.css";
import "./teaching-image-workspace.css";

const lessonTitle = "光从空气射入玻璃";
const lessonContext = "八年级物理 · 光的折射 · 画廊模拟";
const zoomLevels = ["100", "150", "200"] as const;
type ZoomLevel = (typeof zoomLevels)[number];

const synthesisPhases = [
  { start: 0, label: "构建空气与玻璃介质场" },
  { start: 0.25, label: "定位法线与入射点 O" },
  { start: 0.5, label: "求解斯涅尔光路（45° → 28.1°）" },
  { start: 0.84, label: "固化矢量图并校验光路" },
];

const failureMessages = {
  physics: { title: "物理校验异常", detail: "折射光线未向法线偏折，已拦截异常配图。" },
  request: { title: "配图生成失败", detail: "本次生成未完成，可以重试。" },
  decode: { title: "配图读取失败", detail: "矢量配图无法读取，可以重新生成。" },
};

function isWorking(stage: ImageWorkspaceProps["stage"]) {
  return stage === "accepted" || stage === "generating" || stage === "decoding";
}

function FigureImage({ version }: { version: FigureVersion }) {
  const figure = teachingFigures[version];
  return <img className="teaching-image-figure" src={figure.src} alt={figure.alt} width={680} height={425} />;
}

function FigureLightbox({ version, fallback }: { version: FigureVersion; fallback: RefObject<HTMLElement | null> }) {
  const trigger = useRef<HTMLButtonElement>(null);
  const close = useRef<HTMLButtonElement>(null);
  const [zoom, setZoom] = useState<ZoomLevel>("100");
  const [openedVersion, setOpenedVersion] = useState(version);
  const figure = teachingFigures[openedVersion];

  return <Dialog onOpenChange={(open) => {
    if (open) {
      setOpenedVersion(version);
      setZoom("100");
    }
  }}>
    <DialogTrigger ref={trigger} render={<Button size="xs" variant="ghost" />}>
      <ZoomIn aria-hidden="true" />放大预览
    </DialogTrigger>
    <DialogPopup className="teaching-image-lightbox max-w-none" bottomStickOnMobile={false}
      showCloseButton={false} initialFocus={close} finalFocus={() => trigger.current ?? fallback.current}
      viewportProps={{ className: "grid-rows-[minmax(0,1fr)_auto_minmax(0,1fr)]" }}
      data-visual-scope="component">
      <DialogHeader className="teaching-image-lightbox__toolbar">
        <div className="teaching-image-lightbox__title">
          <DialogTitle className="text-ui-body leading-normal">{lessonTitle}</DialogTitle>
          <Badge variant="secondary">{figure.version}</Badge>
          <DialogDescription className="sr-only">{figure.description}</DialogDescription>
        </div>
        <div className="teaching-image-lightbox__controls">
          <ToggleGroup variant="segmented" size="sm" aria-label="预览缩放" value={[zoom]}
            onValueChange={([next]) => {
              const selected = zoomLevels.find((level) => level === next);
              if (selected) setZoom(selected);
            }}>
            {zoomLevels.map((level) => <ToggleGroupItem value={level} key={level} className="font-mono tabular-nums">
              {level}%
            </ToggleGroupItem>)}
          </ToggleGroup>
          <DialogClose ref={close} render={<Button size="sm" variant="outline" />} aria-label="关闭配图预览">
            <Kbd>Esc</Kbd>关闭
          </DialogClose>
        </div>
      </DialogHeader>
      <div className="teaching-image-lightbox__stage" data-ole-context="paperForcedLight" data-synthesis-zoom={zoom}
        role="region" aria-label="配图滚动区域" tabIndex={0}>
        <div className="teaching-image-lightbox__paper"><FigureImage version={openedVersion} /></div>
      </div>
    </DialogPopup>
  </Dialog>;
}

function SynthesisViewport({ stage, progress, current, displayed, failure, chamberSurface }: ImageWorkspaceProps & { chamberSurface: "dark" | "light" }) {
  const working = isWorking(stage);
  const problem = failure ? failureMessages[failure] : null;
  const percent = Math.round(progress * 100);
  const phase = synthesisPhases.reduce((active, { start }, index) => progress >= start ? index : active, 0);
  const phaseLabel = stage === "accepted" ? "准备介质参数"
    : stage === "decoding" ? "读取矢量配图"
    : synthesisPhases[phase]?.label;

  return <div className="teaching-image-viewport" data-synthesis-viewport="" data-preview-version={displayed ?? undefined}>
    {displayed ? <>
      <div className="teaching-image-paper" data-ole-context="paperForcedLight"
        data-develop={stage === "ready" && !current ? "" : undefined}>
        <FigureImage version={displayed} />
      </div>
      {working && current && <>
        <Badge variant="ai-suggested" className="teaching-image-viewport__progress-label" aria-hidden="true">
          {stage === "decoding" ? "读取配图" : "精绘光路"} · {percent}%
        </Badge>
        <Progress className="teaching-image-viewport__progress" value={percent} aria-label="精绘光路进度">
          <ProgressTrack className="h-0.5 rounded-none border-0 bg-[var(--ole-accent-blue-subtle-bg)]">
            <ProgressIndicator className="motion-reduce:transition-none" />
          </ProgressTrack>
        </Progress>
      </>}
    </> : <div className="teaching-image-chamber" data-ole-context={chamberSurface} data-chamber-surface={chamberSurface}>
      <TeachingOpticalMatrix mode={failure === "physics" ? "error" : working ? "synthesizing" : "empty"}
        progress={progress} running={working} surface={chamberSurface} />
      {!working && !problem && <div className="teaching-image-standby">
        <ScanLine aria-hidden="true" />
        <span>暂无配图 · 光学合成台已就绪</span>
        <span className="teaching-image-standby__formula">斯涅尔定律 · 空气 n₁ = 1.00 → 玻璃 n₂ = 1.50</span>
      </div>}
      {working && <div className="teaching-image-hud">
        <div className="teaching-image-hud__phase">
          <span className="teaching-image-hud__steps" aria-hidden="true">
            {synthesisPhases.map(({ start }, index) => <span key={start}
              data-phase-state={index < phase ? "done" : index === phase ? "active" : "pending"} />)}
          </span>
          <span>{`0${phase + 1} / 04 · ${phaseLabel}`}</span>
        </div>
        <Progress className="teaching-image-hud__percent w-auto" value={percent} aria-label="光学合成进度">
          <span aria-hidden="true">{percent}%</span>
        </Progress>
      </div>}
      {problem && <div className="teaching-image-hud" data-problem="">
        {problem.detail}
      </div>}
    </div>}
  </div>;
}

function workspaceStatus({ stage, current, candidate, failure }: ImageWorkspaceProps) {
  if (failure) return { tone: "error", label: failureMessages[failure].title } as const;
  if (isWorking(stage)) return { tone: "ai", label: current ? "后台精绘中" : "光学合成中" } as const;
  if (candidate || current) return { tone: "success", label: "物理校验通过" } as const;
  return { tone: "neutral", label: "待机" } as const;
}

function footerStatus({ stage, target, failure, current, candidate }: ImageWorkspaceProps) {
  if (failure) return current ? `${failureMessages[failure].detail} 当前配图已保留。` : failureMessages[failure].title;
  if (isWorking(stage)) return stage === "decoding" ? "正在读取矢量配图"
    : target === "enhanced" ? "正在精绘折射示意图 · 添加角度和反射光" : "正在生成折射示意图";
  if (candidate) return `${teachingFigures[candidate].version}可采用`;
  if (stage === "applied" && current) return `已采用${teachingFigures[current].version}`;
  if (stage === "retained" && current) return `已保留${teachingFigures[current].version}`;
  return current ? "已校验折射方向和角度" : "按空气与玻璃的折射率生成光路";
}

function WorkspaceActions({ state, act }: { state: ImageWorkspaceProps; act: (operation: () => void) => void }) {
  const { stage, failure, current, candidate, displayed, target, onGenerate, onCancel, onChoose } = state;
  if (isWorking(stage)) return <Button size="sm" variant="outline" onClick={() => act(onCancel)}>取消生成</Button>;
  if (failure) return <>
    <Button size="sm" variant="outline" onClick={() => act(onCancel)}>{current ? "保留原图" : "返回空态"}</Button>
    <Button size="sm" onClick={() => act(() => onGenerate(target))}>{failure === "physics" ? "修正并重算" : "重试生成"}</Button>
  </>;
  if (stage === "ready" && candidate) return <>
    <Button size="sm" variant="outline" onClick={() => act(current ? () => onChoose(false) : onCancel)}>
      {current ? "保留原图" : "舍弃配图"}
    </Button>
    {candidate === displayed && <Button size="sm" onClick={() => act(() => onChoose(true))}>
      {current ? "采用新图" : "采用配图"}
    </Button>}
  </>;
  if (!current) return <Button size="sm" onClick={() => act(() => onGenerate("basic"))}>生成配图</Button>;
  if (displayed && current !== displayed) return <Button size="sm"
    onClick={() => act(() => onChoose(true))}>使用此版本</Button>;
  if (current === "basic" && !state.versions.includes("enhanced")) return <>
    <Button size="sm" variant="outline" onClick={() => act(() => onGenerate(current))}>重新生成</Button>
    <Button size="sm" onClick={() => act(() => onGenerate("enhanced"))}>生成进阶版</Button>
  </>;
  return <Button size="sm" onClick={() => act(() => onGenerate(current))}>重新生成当前版</Button>;
}

export function TeachingImageWorkspace(state: ImageWorkspaceProps) {
  const { preset, stage, progress, current, candidate, displayed, versions, onPreview } = state;
  const titleId = useId();
  const caption = useRef<HTMLElement>(null);
  const [chamberSurface, setChamberSurface] = useState<"dark" | "light">("dark");
  const status = workspaceStatus(state);
  const footerText = footerStatus(state);
  const working = isWorking(stage);
  const upgrading = working && current !== null;
  const summary = !displayed ? "配图预览" : `${stage === "ready" && displayed === candidate ? "待采用" : displayed === current ? "当前使用" : "正在预览"} · ${teachingFigures[displayed].version}`;

  function act(operation: () => void) {
    caption.current?.focus({ preventScroll: true });
    operation();
  }

  return <Card render={<article />} className="teaching-image-workspace overflow-hidden shadow-(--ole-shadow-tooltip)" aria-labelledby={titleId}
    data-stage-specimen="" data-visual-scope="component" data-teacher-image-specimen={preset}
    data-teacher-image-stage={stage} data-teacher-image-current={current ? teachingFigures[current].version : undefined}
    data-teacher-image-candidate={candidate ? teachingFigures[candidate].version : undefined}>
    <CardHeader className="teaching-image-workspace__header" render={<header />}>
      <CardTitle id={titleId} render={<h3 />} className="teaching-image-workspace__title">{lessonTitle}</CardTitle>
      <CardDescription>{lessonContext}</CardDescription>
      <CardAction className="flex items-center gap-2">
        {!displayed && <ToggleGroup variant="segmented" size="sm" value={[chamberSurface]} aria-label="合成台底色"
          onValueChange={([value]) => { if (value === "dark" || value === "light") setChamberSurface(value); }}>
          <ToggleGroupItem value="dark" className="text-xs">深底</ToggleGroupItem>
          <ToggleGroupItem value="light" className="text-xs">浅底</ToggleGroupItem>
        </ToggleGroup>}
        <AiStateChip tone={status.tone} className="teaching-image-workspace__status rounded-full">
          {status.label}
        </AiStateChip>
      </CardAction>
    </CardHeader>
    <CardPanel render={<figure />} className="teaching-image-workspace__panel">
      <SynthesisViewport {...state} chamberSurface={chamberSurface} />
      <figcaption ref={caption} tabIndex={-1} className="teaching-image-workspace__caption">
        {versions.length > 1 && !working ? <div className="teaching-image-workspace__versions">
          <ToggleGroup variant="segmented" size="sm" aria-label="配图版本切换"
            value={displayed ? [displayed] : []} onValueChange={([version]) => {
              const selected = versions.find((item) => item === version);
              if (selected) onPreview(selected);
            }}>
            {versions.map((version) => <ToggleGroupItem key={version} value={version}>
              {teachingFigures[version].version}
            </ToggleGroupItem>)}
          </ToggleGroup>
          <span>{summary}</span>
        </div> : <span>{summary}</span>}
        {displayed ? <FigureLightbox version={displayed} fallback={caption} />
          : <span className="teaching-image-workspace__format">矢量 SVG · 物理定律约束</span>}
      </figcaption>
    </CardPanel>
    <CardFooter className="teaching-image-workspace__footer" render={<footer />}>
      <div className="teaching-image-workspace__telemetry">
        {upgrading && <TeachingOpticalMatrix mode="upgrading" progress={progress} compact running />}
        {working && !upgrading
          ? <span className="inline-flex items-center gap-1.5 text-ui-meta text-muted-foreground">
              <AiMotionMatrix state="generating" size="sm" shape="rounded" />
              <span>{footerText}</span>
            </span>
          : <span data-error={state.failure ? "" : undefined}>{footerText}</span>}
      </div>
      <span className="sr-only" role="status" aria-live="polite" aria-atomic="true">{footerText}</span>
      <div className="teaching-image-workspace__actions"><WorkspaceActions state={state} act={act} /></div>
    </CardFooter>
  </Card>;
}

export function TeachingImageMiniature() {
  return <Card className="teaching-image-miniature border-border" aria-hidden="true">
    <div className="teaching-image-miniature__header">
      <span>{lessonTitle}</span>
      <AiStateChip tone="ai" size="sm" className="rounded-full">光学合成</AiStateChip>
    </div>
    <div className="teaching-image-miniature__chamber">
      <TeachingOpticalMatrix mode="synthesizing" progress={0.65} running={false} />
    </div>
  </Card>;
}
