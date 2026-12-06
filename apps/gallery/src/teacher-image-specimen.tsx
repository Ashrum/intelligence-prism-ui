import {
  Button, Card, CardDescription, CardFooter, CardHeader, CardPanel, CardTitle,
  Dialog, DialogDescription, DialogHeader, DialogPanel, DialogPopup, DialogTitle, DialogTrigger,
} from "@ole/ui";
import { AiStateChip, AiTaskStateChip } from "@ole/ui/ai";
import { ImageIcon, ZoomIn } from "lucide-react";
import { useEffect, useId, useRef, useState } from "react";
import { TeacherActivityDots } from "./teacher-activity-dots";
import basicImage from "./teacher-image-refraction-basic.svg?no-inline";
import annotatedImage from "./teacher-image-refraction-angles.svg?no-inline";
import "@ole/ui/styles/ai-task-state-chip.css";
import "./teacher-media-motion.css";
import "./teacher-image-specimen.css";

type Preset = "create" | "regenerate" | "retry";
type Stage = "idle" | "accepted" | "generating" | "decoding" | "ready" | "failed" | "applied" | "retained";

type Figure = {
  src: string;
  version: string;
  alt: string;
  description: string;
};

type Generation = {
  stage: Stage;
  attempt: number;
  currentFigure: Figure | null;
  candidate: Figure | null;
  previousFigure: Figure | null;
  failure?: "request" | "decode";
};

const baseline: Figure = {
  src: basicImage,
  version: "基础版",
  alt: "光向右下从空气斜射入玻璃，进入玻璃后向法线偏折。虚线与分界面垂直。",
  description: "用光线方向与法线讲解偏折现象。",
};

const annotated: Figure = {
  src: annotatedImage,
  version: "角度标注版",
  alt: "光向右下从空气斜射入玻璃。空气折射率约 1.00，示例玻璃折射率 1.50。以法线为准，入射角为 45 度，折射角约为 28 度。",
  description: "沿用基础版的光路，补充相对于法线测量的入射角和折射角。",
};

function FigureImage({ figure, reveal = false }: { figure: Figure; reveal?: boolean }) {
  return <img src={figure.src} alt={figure.alt} width={640} height={360}
    className={reveal ? "teacher-image__asset teacher-media-reveal" : "teacher-image__asset"} />;
}

function FigureZoom({ figure, label }: { figure: Figure; label: string }) {
  const trigger = useRef<HTMLButtonElement>(null);
  const close = useRef<HTMLButtonElement>(null);

  return (
    <Dialog>
      <DialogTrigger ref={trigger} render={<Button size="xs" variant="ghost" />}>
        <ZoomIn aria-hidden="true" />
        {label}
      </DialogTrigger>
      <DialogPopup className="max-w-3xl" bottomStickOnMobile={false} data-visual-scope="component"
        initialFocus={close} finalFocus={trigger} closeProps={{ ref: close, "aria-label": "关闭配图预览" }}>
        <DialogHeader className="shrink-0 pe-14">
          <DialogTitle>光的折射 · {figure.version}</DialogTitle>
          <DialogDescription>{figure.description}</DialogDescription>
        </DialogHeader>
        <DialogPanel scrollFade={false}>
          <div className="teacher-image__frame" data-ole-context="paperForcedLight">
            <FigureImage figure={figure} />
          </div>
        </DialogPanel>
      </DialogPopup>
    </Dialog>
  );
}

function statusLabel({ stage, currentFigure, failure, previousFigure }: Generation) {
  switch (stage) {
    case "accepted": return "生成请求已受理";
    case "generating": return "正在生成折射示意图";
    case "decoding": return "正在读取配图";
    case "ready": return currentFigure ? "新图可采用" : "配图可采用";
    case "failed": return failure === "decode" ? "配图读取失败" : "配图生成失败";
    case "applied": return previousFigure ? "已采用新图" : "已采用配图";
    case "retained": return "已保留原图";
    case "idle": return "";
  }
}

function ImageStatus({ stage, label, large = false }: { stage: Stage; label: string; large?: boolean }) {
  switch (stage) {
    case "generating":
    case "decoding":
      return <div className="teacher-image__activity" data-large={large || undefined}>
        <TeacherActivityDots pattern="orbit-circle" large={large} />
        <AiStateChip tone="ai">{label}</AiStateChip>
      </div>;
    case "ready":
      return <AiTaskStateChip state="completed" label={label} motion="static" announcement="off" />;
    case "accepted":
      return <AiStateChip tone="info">{label}</AiStateChip>;
    case "failed":
      return <AiStateChip tone="error">{label}</AiStateChip>;
    case "applied":
    case "retained":
      return <AiStateChip tone="success">{label}</AiStateChip>;
    case "idle":
      return null;
  }
}

function TeacherImageDemo({ preset }: { preset: Preset }) {
  const titleId = useId();
  const caption = useRef<HTMLParagraphElement>(null);
  const [generation, setGeneration] = useState<Generation>(() => ({
    stage: preset === "retry" ? "failed" : "idle",
    attempt: 0,
    currentFigure: preset === "create" ? null : baseline,
    candidate: null,
    previousFigure: null,
    failure: preset === "retry" ? "request" : undefined,
  }));
  const { stage, attempt, currentFigure, candidate, previousFigure } = generation;
  const replacing = currentFigure !== null;
  const shown = candidate ?? currentFigure;
  const compare = candidate ? currentFigure : previousFigure;
  const views: { figure: Figure; label: string }[] = [];
  if (shown) {
    const previewLabel = replacing && stage !== "applied"
      ? (candidate ? "放大新图" : "放大原图")
      : "放大配图";
    views.push({ figure: shown, label: previewLabel });
  }
  if (compare && compare !== shown) views.push({ figure: compare, label: "放大原图" });
  const label = statusLabel(generation);
  const captionLabel = shown
    ? `${candidate ? "待采用" : "当前使用"} · ${shown.version}`
    : "配图预览";
  const statusInFrame = !currentFigure && (stage === "accepted" || stage === "generating" || stage === "decoding");
  const actionAvailable = stage === "idle" || stage === "retained" || stage === "applied";

  useEffect(() => {
    // Advance only the generation that scheduled this work.
    function advance(next: Stage, update?: Pick<Generation, "candidate"> | Pick<Generation, "failure">) {
      setGeneration((current) => current === generation ? { ...current, stage: next, ...update } : current);
    }

    if (stage === "accepted" || stage === "generating") {
      const accepted = stage === "accepted";
      // The Gallery simulates request acceptance and generation at the two receipt boundaries.
      const timer = window.setTimeout(() => advance(accepted ? "generating" : "decoding"), accepted ? 450 : 2800);
      return () => window.clearTimeout(timer);
    }

    if (stage === "decoding") {
      let canceled = false;
      const nextFigure = currentFigure === baseline ? annotated : baseline;
      const image = new window.Image();
      image.src = nextFigure.src;
      void image.decode().then(() => {
        if (canceled) return;
        if (image.naturalWidth > 0 && image.naturalHeight > 0) advance("ready", { candidate: nextFigure });
        else advance("failed", { failure: "decode" });
      }, () => {
        if (!canceled) advance("failed", { failure: "decode" });
      });

      return () => { canceled = true; };
    }
  }, [generation, currentFigure, stage]);

  function submit() {
    caption.current?.focus({ preventScroll: true });
    setGeneration((current) => {
      if (current !== generation || (!actionAvailable && current.stage !== "failed")) return current;
      return {
        ...current, stage: "accepted", attempt: current.attempt + 1,
        candidate: null, previousFigure: null, failure: undefined,
      };
    });
  }

  function choose(next: "applied" | "retained") {
    caption.current?.focus({ preventScroll: true });
    setGeneration((current) => {
      if (current !== generation || current.stage !== "ready" || !current.candidate) return current;
      return {
        ...current, stage: next, candidate: null,
        currentFigure: next === "applied" ? current.candidate : current.currentFigure,
        previousFigure: next === "applied" ? current.currentFigure : null,
      };
    });
  }

  return (
    <Card render={<section />} aria-labelledby={titleId} data-stage-specimen="" data-visual-scope="component"
      data-teacher-image-specimen={preset} data-teacher-image-stage={stage}
      data-teacher-image-current={currentFigure?.version} data-teacher-image-candidate={candidate?.version}
      className="mx-auto w-full min-w-0 max-w-xl">
      <CardHeader className="px-4 pt-4 sm:px-5 sm:pt-5">
        <CardTitle id={titleId} render={<h3 />} className="text-ui-title">光从空气射入玻璃</CardTitle>
        <CardDescription className="text-ui-meta">八年级物理 · 光的折射 · 画廊模拟</CardDescription>
      </CardHeader>
      <CardPanel className="px-4 sm:px-5">
        <figure className="grid min-w-0 gap-1.5">
          <div className="teacher-image__frame" data-ole-context={shown ? "paperForcedLight" : undefined}>
            {shown
              ? <FigureImage key={shown.src} figure={shown} reveal={candidate !== null || stage === "applied"} />
              : <div className="teacher-image__placeholder">
                {statusInFrame ? <ImageStatus stage={stage} label={label} large /> : <>
                  <ImageIcon aria-hidden="true" />
                  <span className="text-ui-meta">暂无配图</span>
                </>}
              </div>}
          </div>
          <figcaption className="flex min-h-6 flex-wrap items-center justify-between gap-x-2 gap-y-1">
            <p ref={caption} tabIndex={-1}
              className="rounded-sm text-ui-meta text-muted-foreground focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-offset-2 focus-visible:ring-offset-card">
              {captionLabel}
            </p>
            {views.length > 0 && <div className="flex flex-wrap gap-1">
              {views.map(({ figure, label: viewLabel }) => <FigureZoom key={figure.src} figure={figure} label={viewLabel} />)}
            </div>}
          </figcaption>
        </figure>
      </CardPanel>
      <CardFooter className="min-h-15 flex-wrap justify-between gap-x-3 gap-y-2 border-t border-border px-4 py-3 sm:px-5">
        <div className="flex min-w-0 flex-wrap items-center gap-x-2 gap-y-1">
          {!statusInFrame && <ImageStatus stage={stage} label={label} />}
          {stage === "ready" && currentFigure && <span className="text-ui-meta text-muted-foreground">
            现用{currentFigure.version}
          </span>}
        </div>
        <div role="status" aria-live="polite" aria-atomic="true" className="sr-only">{attempt > 0 ? label : ""}</div>
        <div className="ms-auto flex flex-wrap gap-2">
          {actionAvailable && <Button size="sm" variant={stage === "applied" ? "outline" : "ai"} onClick={submit}>
            {replacing ? "重新生成" : "生成配图"}
          </Button>}
          {stage === "failed" && <Button size="sm" variant="ai" onClick={submit}>重试生成</Button>}
          {stage === "ready" && <>
            {replacing && <Button size="sm" variant="outline" onClick={() => choose("retained")}>保留原图</Button>}
            <Button size="sm" onClick={() => choose("applied")}>{replacing ? "采用新图" : "采用配图"}</Button>
          </>}
        </div>
      </CardFooter>
    </Card>
  );
}

export default function TeacherImageSpecimen({ state = "create" }: { state: string }) {
  const preset = state === "regenerate" || state === "retry" ? state : "create";
  return <TeacherImageDemo key={preset} preset={preset} />;
}
