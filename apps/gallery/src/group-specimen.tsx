import { Button, Group, GroupSeparator, GroupText, Input, ScrollArea, Toggle } from "@ole/ui";
import { ChevronLeft, ChevronRight, Minus, MoveHorizontal, Plus } from "lucide-react";
import { useEffect, useId, useRef, useState, type KeyboardEvent } from "react";

type ExamQuestion = { number: number; prompt: string; choices?: string[] };
type ExamPage = { title: string; questions: [ExamQuestion, ...ExamQuestion[]] };

const examPages: [ExamPage, ...ExamPage[]] = [
  {
    title: "一、选择题",
    questions: [
      { number: 1, prompt: "下列各点中，位于第二象限的是（　　）。", choices: ["A. (2, 3)", "B. (−2, 3)", "C. (−2, −3)", "D. (2, −3)"] },
      { number: 2, prompt: "一个不透明袋内装有 3 个红球和 2 个白球。随机取出一个球，取到白球的概率为（　　）。", choices: ["A. 1／5", "B. 2／5", "C. 3／5", "D. 1／2"] },
    ],
  },
  {
    title: "二、填空题",
    questions: [
      { number: 3, prompt: "若三个连续整数的和为 42，则这三个整数中最小的是 ______。" },
      { number: 4, prompt: "某等腰三角形的顶角为 40°，则它的一个底角为 ______。" },
    ],
  },
  {
    title: "三、解答题",
    questions: [
      { number: 5, prompt: "一间长方形教室的周长为 28 米，长比宽多 2 米。求教室的面积，写出求解过程。" },
      { number: 6, prompt: "甲、乙两组各投篮 20 次，分别命中 12 次和 15 次。求两组的命中率，并比较结果。" },
    ],
  },
];

const minZoom = 75;
const maxZoom = 200;
const zoomStep = 25;
const initialZoom = 100;
const zoomStops = Array.from({ length: (maxZoom - minZoom) / zoomStep + 1 }, (_, index) => minZoom + index * zoomStep);
const paperWidth = 448;

const groupedButtonClassName = "border-input aria-disabled:not-data-loading:border-input";
const readoutClassName = "justify-center border-input bg-background text-ui-body text-foreground tabular-nums sm:text-ui-body";
const zoomBarButtonClassName = "border-0 hover:bg-muted not-aria-disabled:active:bg-accent aria-disabled:not-data-loading:hover:bg-muted";

function clampZoom(value: number) {
  return Math.max(minZoom, Math.min(maxZoom, value));
}

function ExamQuestions({ questions }: { questions: ExamPage["questions"] }) {
  return (
    <ol start={questions[0].number} className="ms-[1.45em] list-decimal space-y-[0.9em] pt-[0.75em] leading-relaxed marker:tabular-nums">
      {questions.map(question => (
        <li key={question.number} className="wrap-anywhere ps-[0.15em]">
          {question.prompt}
          {question.choices && (
            <ul className="mt-[0.3em] grid grid-cols-2 gap-x-[0.75em] gap-y-[0.1em] text-[0.875em] tabular-nums">
              {question.choices.map(choice => <li key={choice}>{choice}</li>)}
            </ul>
          )}
        </li>
      ))}
    </ol>
  );
}

function PaperZoomBarSpecimen() {
  const headingId = useId();
  const paperId = useId();
  const viewport = useRef<HTMLDivElement>(null);
  const [zoom, setZoom] = useState(initialZoom);
  const [fitWidth, setFitWidth] = useState(paperWidth);
  const [fitToWidth, setFitToWidth] = useState(false);
  const scale = fitToWidth ? fitWidth / paperWidth : zoom / 100;
  const percent = Math.round(scale * 100);
  const smallerZoom = zoomStops.filter(stop => stop < percent).at(-1);
  const largerZoom = zoomStops.find(stop => stop > percent);

  useEffect(() => {
    const frame = viewport.current;
    if (!frame) return;
    const observer = new ResizeObserver(([entry]) => {
      if (entry && entry.contentRect.width > 0) setFitWidth(entry.contentRect.width);
    });
    observer.observe(frame);
    return () => observer.disconnect();
  }, []);

  function setManualZoom(value: number) {
    setZoom(value);
    setFitToWidth(false);
  }

  return (
    <section className="mx-auto w-full min-w-0 max-w-2xl overflow-hidden rounded-(--ole-radius-floating) border border-border bg-card text-card-foreground"
      aria-labelledby={headingId} data-stage-specimen="" data-visual-scope="component" data-group-specimen="zoom-bar">
      <header className="flex min-h-12 items-center border-b border-border px-(--ole-spacing-16)">
        <h3 id={headingId} className="text-ui-title font-semibold">试卷预览</h3>
      </header>

      <div className="min-w-0 bg-muted px-(--ole-spacing-16)">
        <div ref={viewport} data-group-zoom-viewport="">
          <ScrollArea className="h-96 min-w-0" role="region" aria-label="试卷阅读区">
            <div className="flex w-max min-w-full justify-center py-(--ole-spacing-16)">
              <article id={paperId} aria-label="九年级数学单元测验" data-ole-context="paperForcedLight"
                data-group-page={1} data-group-zoom={percent} data-group-zoom-mode={fitToWidth ? "fit" : "manual"}
                className="shrink-0 border border-border bg-background p-[1.7em] text-foreground"
                style={{
                  width: paperWidth * scale,
                  minHeight: paperWidth * scale * Math.SQRT2,
                  fontSize: `calc(var(--ole-typography-scale-reading-body-font-size) * ${scale})`,
                }}>
                <header className="mb-[1.25em] border-b border-border pb-[0.75em] text-center">
                  <h4 className="text-[1.35em] leading-snug font-semibold">九年级数学单元测验</h4>
                  <p className="mt-[0.65em] text-[0.8em] text-muted-foreground">姓名 __________　班级 __________</p>
                </header>
                <div className="space-y-[1.15em]">
                  {examPages.map(page => (
                    <section key={page.title}>
                      <h5 className="text-[1.05em] leading-snug font-semibold">{page.title}</h5>
                      <ExamQuestions questions={page.questions} />
                    </section>
                  ))}
                </div>
              </article>
            </div>
          </ScrollArea>
        </div>

        <div className="flex justify-end py-(--ole-spacing-12)">
          <Group aria-label="卷面缩放" orientation="horizontal"
            className="overflow-hidden rounded-md border border-border bg-card shadow-(--ole-shadow-sticky-bar) contrast-more:border-input forced-colors:border-[CanvasText] forced-colors:*:focus-visible:outline-2 forced-colors:*:focus-visible:-outline-offset-2 forced-colors:*:focus-visible:outline-[Highlight]">
            <Button aria-label="缩小" aria-controls={paperId} aria-disabled={smallerZoom === undefined}
              data-group-zoom-action="out" size="icon-sm" variant="ghost" focusMode="inset" className={zoomBarButtonClassName}
              onClick={() => { if (smallerZoom !== undefined) setManualZoom(smallerZoom); }}>
              <Minus aria-hidden="true" />
            </Button>
            <Button aria-label={`当前 ${percent}%，重置为 100%`} aria-controls={paperId}
              data-group-zoom-action="reset" size="sm" variant="ghost" focusMode="inset" className={`${zoomBarButtonClassName} min-w-14 tabular-nums`}
              onClick={() => setManualZoom(initialZoom)}>
              {percent}%
            </Button>
            <Button aria-label="放大" aria-controls={paperId} aria-disabled={largerZoom === undefined}
              data-group-zoom-action="in" size="icon-sm" variant="ghost" focusMode="inset" className={zoomBarButtonClassName}
              onClick={() => { if (largerZoom !== undefined) setManualZoom(largerZoom); }}>
              <Plus aria-hidden="true" />
            </Button>
            <GroupSeparator className="my-1 bg-border" />
            <Toggle aria-controls={paperId} pressed={fitToWidth} onPressedChange={setFitToWidth} data-group-zoom-action="fit"
              size="sm" variant="default" className="gap-1.5 border-0 px-2.5 focus-visible:ring-inset focus-visible:ring-offset-0 forced-colors:aria-pressed:underline">
              <MoveHorizontal aria-hidden="true" />
              适宽
            </Toggle>
          </Group>
        </div>
      </div>
      <p role="status" className="sr-only">{fitToWidth ? `适宽，缩放比例 ${percent}%` : `缩放比例 ${percent}%`}</p>
    </section>
  );
}

function ZoomInput({ paperId, zoom, onZoomChange }: {
  paperId: string;
  zoom: number;
  onZoomChange: (zoom: number) => void;
}) {
  const hintId = useId();
  const [draft, setDraft] = useState<string>();
  const value = draft ?? String(zoom);

  function readZoom() {
    const text = value.trim();
    return /^\d+\s*%?$/.test(text) ? Number.parseInt(text, 10) : zoom;
  }

  function commitZoom(nextZoom: number) {
    onZoomChange(clampZoom(nextZoom));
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
      commitZoom(readZoom() + (event.key === "ArrowUp" ? zoomStep : -zoomStep));
    }
  }

  return (
    <Group aria-label="缩放比例输入" orientation="horizontal">
      <Input aria-label="缩放比例" aria-describedby={hintId} aria-controls={paperId}
        type="text" inputMode="numeric" size="default" value={value}
        className="w-16 border-input tabular-nums has-focus-visible:ring-inset has-focus-visible:ring-offset-0"
        onValueChange={setDraft} onBlur={() => commitZoom(readZoom())} onKeyDown={handleKeyDown} />
      <GroupSeparator className="bg-border" />
      <GroupText aria-hidden="true" className="border-input px-2.5 text-(color:--ole-text-secondary)">%</GroupText>
      <span className="sr-only" id={hintId}>{minZoom} 至 {maxZoom} 百分比，按回车应用，按上下方向键调整。</span>
    </Group>
  );
}

function ExamGroupSpecimen({ state }: { state: string }) {
  const preset = state === "vertical" || state === "suffix" ? state : "horizontal";
  const paperId = useId();
  const headingId = useId();
  const [pageIndex, setPageIndex] = useState(0);
  const [zoom, setZoom] = useState(initialZoom);
  const page = examPages[pageIndex] ?? examPages[0];
  const scale = zoom / 100;

  return (
    <section className="mx-auto w-full min-w-0 max-w-2xl overflow-hidden rounded-(--ole-radius-floating) border border-border bg-card text-card-foreground"
      aria-labelledby={headingId} data-stage-specimen="" data-visual-scope="component" data-group-specimen={preset}>
      <header className="flex min-h-16 flex-wrap items-center justify-between gap-2 border-b border-border px-4 py-2.5">
        <div>
          <h3 id={headingId} className="text-ui-title font-semibold">试卷预览</h3>
          <p className="text-ui-meta text-muted-foreground">九年级数学单元测验</p>
        </div>
        {preset === "horizontal" && (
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
        )}
        {preset === "suffix" && <ZoomInput paperId={paperId} zoom={zoom} onZoomChange={setZoom} />}
      </header>

      <div className={preset === "vertical" ? "grid grid-cols-[auto_minmax(0,1fr)] bg-muted ps-3" : "bg-muted"}>
        {preset === "vertical" && (
          <Group aria-label="试卷缩放" orientation="vertical"
            className="mt-3 w-[calc(var(--ole-control-height-md)+var(--ole-spacing-20))] self-start sm:mt-4">
            <Button aria-label="放大" aria-controls={paperId} variant="outline" size="icon" focusMode="inset"
              className={groupedButtonClassName}
              disabled={zoom === maxZoom} onClick={() => setZoom(current => clampZoom(current + zoomStep))}>
              <Plus aria-hidden="true" className="opacity-100" />
            </Button>
            <GroupSeparator orientation="horizontal" className="bg-border" />
            <GroupText className={`${readoutClassName} min-h-(--ole-control-height-md) px-1.5`}
              aria-hidden="true">
              {zoom}%
            </GroupText>
            <GroupSeparator orientation="horizontal" className="bg-border" />
            <Button aria-label="缩小" aria-controls={paperId} variant="outline" size="icon" focusMode="inset"
              className={groupedButtonClassName}
              disabled={zoom === minZoom} onClick={() => setZoom(current => clampZoom(current - zoomStep))}>
              <Minus aria-hidden="true" className="opacity-100" />
            </Button>
          </Group>
        )}
        <ScrollArea key={pageIndex} className="h-72 min-w-0" role="region" aria-label="试卷阅读区">
          <div className="px-3 py-3 sm:px-5 sm:py-4">
            <article id={paperId} aria-label={`第 ${pageIndex + 1} 页 · ${page.title}`} data-ole-context="paperForcedLight"
              data-group-page={pageIndex + 1} data-group-zoom={zoom}
              className="mx-auto w-full min-w-0 border border-border bg-background p-[1em] text-foreground"
              style={{ maxWidth: `${28 * scale}rem`, fontSize: `calc(var(--ole-typography-scale-reading-body-font-size) * ${scale})` }}>
              <h4 className="border-b border-border pb-[0.45em] text-[1.125em] leading-snug font-semibold">
                {page.title}
              </h4>
              <ExamQuestions questions={page.questions} />
            </article>
          </div>
        </ScrollArea>
      </div>
      <p role="status" className="sr-only">
        {preset === "horizontal" ? `第 ${pageIndex + 1} 页，共 ${examPages.length} 页` : `缩放比例 ${zoom}%`}
      </p>
    </section>
  );
}

export default function GroupSpecimen({ state }: { state: string }) {
  return state === "zoom-bar" ? <PaperZoomBarSpecimen /> : <ExamGroupSpecimen state={state} />;
}
