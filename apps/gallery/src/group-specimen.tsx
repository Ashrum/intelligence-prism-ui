import { Button, Group, GroupSeparator, GroupText, Input, ScrollArea } from "@ole/ui";
import { ChevronLeft, ChevronRight } from "lucide-react";
import { useId, useState, type KeyboardEvent, type ReactNode } from "react";
import { ExamPaper, examPages, examPaperHeight, examPaperWidth, examTitle } from "./exam-preview";
import coordinateImage from "./fixtures/coordinate-example.png";
import { PreviewZoomControls, usePreviewZoom, type PreviewZoom } from "./preview-zoom";

const handoutWidth = 448;
const handoutHeight = handoutWidth * Math.SQRT2;
const imageWidth = 480;
const imageHeight = 240;

const groupedButtonClassName = "border-border aria-disabled:not-data-loading:border-border";
const readoutClassName = "justify-center border-border bg-background text-ui-body text-foreground tabular-nums sm:text-ui-body";

function HandoutPage() {
  return (
    <>
      <header className="mb-[1.25em] border-b border-border pb-[0.75em]">
        <h4 className="text-[1.35em] leading-snug font-semibold">一次函数课堂练习</h4>
        <p className="mt-[0.45em] text-[0.875em] text-muted-foreground">观察图像，比较横坐标与函数值的变化。</p>
      </header>
      <img src={coordinateImage} alt="坐标平面上的上升直线经过 A、B、C 三点" width={imageWidth} height={imageHeight} className="h-auto w-full" />
      <ol className="mt-[1.25em] list-decimal space-y-[0.9em] ps-[1.45em] leading-relaxed">
        <li>读出 A、B、C 三点的坐标，说明哪一点位于纵轴上。</li>
        <li>从 A 移动到 B，再从 B 移动到 C。分别记录横坐标和函数值的改变量。</li>
        <li>比较两次算得的变化率，并用一句话描述直线的走势。</li>
      </ol>
    </>
  );
}

function ZoomViewport({ zoom, label, heightClassName, center, page, children }: {
  zoom: PreviewZoom;
  label: string;
  heightClassName: string;
  center?: boolean;
  page?: number;
  children: ReactNode;
}) {
  return (
    <div ref={zoom.viewportRef} data-group-zoom-viewport="" className={`min-w-0 ${heightClassName}`}>
      <ScrollArea key={page} clampContentMinWidth={false} role="region" aria-label={label}>
        <div className={`flex w-max min-w-full justify-center ${center ? "items-center" : "py-(--ole-spacing-16)"}`}
          style={center ? { minHeight: zoom.viewportHeight } : undefined}>
          {children}
        </div>
      </ScrollArea>
    </div>
  );
}

function ResourceZoomSpecimen({ state }: { state: "image" | "handout" }) {
  const headingId = useId();
  const previewId = useId();
  const image = state === "image";
  const title = image ? "坐标图预览" : "讲义预览";
  const width = image ? imageWidth : handoutWidth;
  const height = image ? imageHeight : handoutHeight;
  const zoom = usePreviewZoom({ width, height, initialMode: image ? "page" : "width" });
  const fitLabel = zoom.mode === "width" ? "适宽，" : zoom.mode === "page" ? "完整图，" : "";
  const previewData = {
    "data-group-zoom": zoom.percent,
    "data-group-zoom-mode": zoom.mode === "manual" ? "manual" : "fit",
    "data-preview-fit": zoom.mode,
  };

  return (
    <section className="mx-auto w-full min-w-0 max-w-2xl overflow-hidden rounded-(--ole-radius-floating) border border-border bg-card text-card-foreground"
      aria-labelledby={headingId} data-stage-specimen="" data-visual-scope="component" data-group-specimen={state}>
      <header className="flex min-h-12 items-center border-b border-border px-(--ole-spacing-16)">
        <h3 id={headingId} className="text-ui-title font-semibold">{title}</h3>
      </header>

      <div className="min-w-0 bg-muted px-(--ole-spacing-16)">
        <ZoomViewport zoom={zoom} label={image ? "图片阅读区" : "讲义阅读区"}
          heightClassName={image ? "h-64" : "h-96"} center={image}>
          {image ? (
            <img id={previewId} src={coordinateImage} alt="坐标平面上的上升直线经过 A、B、C 三点"
              width={imageWidth} height={imageHeight} className="h-auto max-w-none shrink-0"
              style={{ width: width * zoom.scale }} {...previewData} />
          ) : (
            <article id={previewId} aria-label="一次函数课堂练习" data-ole-context="paperForcedLight" data-group-page={1} {...previewData}
              className="shrink-0 border border-border bg-background p-[1.7em] text-foreground"
              style={{
                width: width * zoom.scale,
                minHeight: height * zoom.scale,
                fontSize: `calc(var(--ole-typography-scale-reading-body-font-size) * ${zoom.scale})`,
              }}>
              <HandoutPage />
            </article>
          )}
        </ZoomViewport>

        <div className="flex justify-end py-(--ole-spacing-12)">
          <PreviewZoomControls zoom={zoom} controls={previewId} label={image ? "图片缩放" : "讲义缩放"}
            fit={image ? "page" : "width"} />
        </div>
      </div>
      <p role="status" className="sr-only">{fitLabel}缩放比例 {zoom.percent}%</p>
    </section>
  );
}

function ZoomInput({ paperId, zoom }: {
  paperId: string;
  zoom: PreviewZoom;
}) {
  const hintId = useId();
  const [draft, setDraft] = useState<string>();
  const value = draft ?? String(zoom.percent);

  function readZoom() {
    const text = value.trim();
    return /^\d+\s*%?$/.test(text) ? Number.parseInt(text, 10) : zoom.percent;
  }

  function commitZoom(nextZoom: number) {
    zoom.setZoom(nextZoom);
    setDraft(undefined);
  }

  function handleKeyDown(event: KeyboardEvent<HTMLInputElement>) {
    if (event.key === "Enter") {
      event.preventDefault();
      commitZoom(readZoom());
    } else if (event.key === "Escape") {
      if (draft === undefined) return;
      event.preventDefault();
      event.stopPropagation();
      setDraft(undefined);
    } else if (event.key === "ArrowUp" || event.key === "ArrowDown") {
      event.preventDefault();
      commitZoom(readZoom() + (event.key === "ArrowUp" ? zoom.step : -zoom.step));
    }
  }

  return (
    <Group aria-label="缩放比例输入" orientation="horizontal">
      <Input aria-label="缩放比例" aria-describedby={hintId} aria-controls={paperId}
        type="text" inputMode="numeric" size="default" value={value}
        className="w-16 border-border tabular-nums has-focus-visible:ring-inset has-focus-visible:ring-offset-0"
        onValueChange={setDraft} onBlur={() => commitZoom(readZoom())} onKeyDown={handleKeyDown} />
      <GroupSeparator className="bg-border" />
      <GroupText aria-hidden="true" className="border-border px-2.5 text-(color:--ole-text-secondary)">%</GroupText>
      <span className="sr-only" id={hintId}>{zoom.min} 至 {zoom.max} 百分比，按回车应用，按上下方向键调整。</span>
    </Group>
  );
}

function ExamGroupSpecimen({ state }: { state: string }) {
  const preset = state === "zoom-bar" || state === "vertical" || state === "suffix" ? state : "horizontal";
  const paperId = useId();
  const headingId = useId();
  const [pageIndex, setPageIndex] = useState(0);
  const zoom = usePreviewZoom({ width: examPaperWidth, height: examPaperHeight });
  const page = examPages[pageIndex] ?? examPages[0];
  const fitLabel = zoom.mode === "width" ? "适宽，" : zoom.mode === "page" ? "整页，" : "";

  return (
    <section className="mx-auto w-full min-w-0 max-w-4xl overflow-hidden rounded-(--ole-radius-floating) border border-border bg-card text-card-foreground"
      aria-labelledby={headingId} data-stage-specimen="" data-visual-scope="component" data-group-specimen={preset}>
      <header className="flex min-h-12 flex-wrap items-center justify-between gap-(--ole-spacing-8) border-b border-border px-(--ole-spacing-12) py-(--ole-spacing-6)">
        <h3 id={headingId} className="sr-only">试卷预览</h3>
        <Group aria-label="试卷翻页" orientation="horizontal">
          <Button aria-label="上一页" aria-controls={paperId} variant="outline" size="icon" focusMode="inset"
            className={groupedButtonClassName}
            disabled={pageIndex === 0} onClick={() => setPageIndex(pageIndex - 1)}>
            <ChevronLeft aria-hidden="true" className="opacity-100" />
          </Button>
          <GroupSeparator className="bg-border" />
          <GroupText className={readoutClassName} aria-hidden="true">
            {pageIndex + 1} / {examPages.length}
          </GroupText>
          <GroupSeparator className="bg-border" />
          <Button aria-label="下一页" aria-controls={paperId} variant="outline" size="icon" focusMode="inset"
            className={groupedButtonClassName}
            disabled={pageIndex === examPages.length - 1} onClick={() => setPageIndex(pageIndex + 1)}>
            <ChevronRight aria-hidden="true" className="opacity-100" />
          </Button>
        </Group>
        {preset === "suffix" && <ZoomInput paperId={paperId} zoom={zoom} />}
        {preset === "zoom-bar" && (
          <div className="ms-auto">
            <PreviewZoomControls zoom={zoom} controls={paperId} label="卷面缩放" fit="both" />
          </div>
        )}
      </header>

      <div className={`min-w-0 bg-muted px-(--ole-spacing-12) ${preset === "vertical" ? "grid grid-cols-[auto_minmax(0,1fr)] gap-(--ole-spacing-12)" : ""}`}>
        {preset === "vertical" && <PreviewZoomControls zoom={zoom} controls={paperId} label="试卷缩放" orientation="vertical" />}
        <ZoomViewport zoom={zoom} label="试卷阅读区" heightClassName="h-[clamp(24rem,62vh,38rem)]" center={zoom.mode === "page"} page={pageIndex}>
          <ExamPaper id={paperId} page={pageIndex} scale={zoom.scale} mode={zoom.mode}
            label={preset === "zoom-bar" && pageIndex === 0 ? examTitle : undefined} />
        </ZoomViewport>
      </div>
      <p role="status" className="sr-only">
        第 {pageIndex + 1} 页，共 {examPages.length} 页 · {page.title}
        {preset !== "horizontal" && ` · ${fitLabel}缩放比例 ${zoom.percent}%`}
      </p>
    </section>
  );
}

export default function GroupSpecimen({ state }: { state: string }) {
  return state === "image" || state === "handout"
    ? <ResourceZoomSpecimen key={state} state={state} />
    : <ExamGroupSpecimen state={state} />;
}
