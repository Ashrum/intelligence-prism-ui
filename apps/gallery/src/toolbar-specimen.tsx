import { BookOpen, FileImage, LocateFixed, Maximize, MoveHorizontal, PencilLine } from "lucide-react";
import { useId, useRef, useState } from "react";
import { ExamPaper, examPages, examPaperHeight, examPaperWidth } from "./exam-preview";
import coordinateImage from "./fixtures/coordinate-example.png";
import {
  PreviewToolbar, PreviewToolbarButton, PreviewToolbarDivider, PreviewToolbarOptions, PreviewToolbarPager,
  PreviewToolbarReset, PreviewToolbarToggle,
} from "./preview-toolbar";
import { usePreviewZoom } from "./preview-zoom";

const questions = [
  {
    number: 6,
    prompt: "已知直线经过点（0，2）和（3，8）。求这条直线的解析式，并求横坐标为 5 时对应的纵坐标。",
    answer: ["斜率是 (8 − 2) ÷ (3 − 0) = 2。", "直线的解析式为 y = 2x + 2。", "当 x = 5 时，y = 10。"],
    note: "代入后漏加截距 2，正确结果为 12。",
    score: 6,
  },
  {
    number: 7,
    prompt: "已知一次函数的图像经过点（1，4）和（3，0）。求这个函数的解析式。",
    answer: ["斜率是 (0 − 4) ÷ (3 − 1) = −2。", "把（1，4）代入，得到截距 6。", "所以这个函数为 y = −2x + 6。"],
    note: "斜率与截距计算正确。",
    score: 8,
  },
] as const;

type PreviewMode = "marked" | "original";
const noAnnotations = "这份答卷尚无标注，当前显示扫描原稿。";

function locateInPreview(scroller: HTMLElement | null, target: HTMLElement | null) {
  if (!scroller || !target) return;
  scroller.scrollTop += target.getBoundingClientRect().top - scroller.getBoundingClientRect().top;
  target.focus({ preventScroll: true });
}

function ReviewStage({ hasAnnotations }: { hasAnnotations: boolean }) {
  const [questionIndex, setQuestionIndex] = useState(0);
  const [mode, setMode] = useState<PreviewMode>(hasAnnotations ? "marked" : "original");
  const viewport = useRef<HTMLDivElement>(null);
  const answerRegion = useRef<HTMLElement>(null);
  const paperId = useId();
  const answerId = useId();
  const unavailableId = useId();
  const question = questions[questionIndex] ?? questions[0];
  const marked = mode === "marked";
  const fullCredit = question.score === 8;

  function showQuestion(index: number) {
    setQuestionIndex(index);
    if (viewport.current) viewport.current.scrollTop = 0;
  }

  return (
    <section aria-label="答卷批阅" data-stage-specimen="" data-toolbar-specimen={hasAnnotations ? "review" : "unavailable"}
      className="mx-auto w-full min-w-0 max-w-[45rem] rounded-(--ole-radius-floating) border border-border bg-card text-card-foreground">
      <header className="flex flex-wrap items-center justify-between gap-x-4 gap-y-2 px-3 py-3 sm:px-4">
        <div className="grid gap-0.5">
          <h3 className="text-item-title font-semibold">一次函数单元检测</h3>
          <p className="text-ui-meta text-muted-foreground tabular-nums">八年级（2）班 · 答卷 012</p>
        </div>
        <PreviewToolbar label="试题导航" orientation="horizontal">
          <PreviewToolbarPager groupLabel="答卷试题" previousLabel="上一题" nextLabel="下一题" current={questionIndex}
            count={questions.length} status={`第 ${question.number} 题`} controls={paperId} onChange={showQuestion} />
        </PreviewToolbar>
      </header>

      <div className={`grid min-w-0 grid-cols-[auto_minmax(0,1fr)] items-start gap-2 border-t border-border bg-(--ole-surface-layer-2) p-2 sm:gap-3 sm:p-4 ${hasAnnotations ? "rounded-b-[inherit]" : "border-b"}`}>
        <PreviewToolbar label="批阅工具" data-review-toolbar="">
          <PreviewToolbarButton label="定位作答区" Icon={LocateFixed} controls={answerId}
            onClick={() => locateInPreview(viewport.current, answerRegion.current)} />
          <PreviewToolbarDivider />
          <PreviewToolbarOptions aria-label="答卷图层" value={[mode]}
            onValueChange={([next]) => {
              if (next === "marked" || next === "original") setMode(next);
            }}>
            <PreviewToolbarToggle value="marked" label="标注效果" Icon={PencilLine} controls={paperId}
              disabled={!hasAnnotations} describedBy={hasAnnotations ? undefined : unavailableId} />
            <PreviewToolbarToggle value="original" label="扫描原稿" Icon={FileImage} controls={paperId} />
          </PreviewToolbarOptions>
        </PreviewToolbar>

        <div ref={viewport} data-review-viewport="" className="h-[19rem] min-w-0 overflow-auto rounded-lg border border-border sm:h-[21rem]">
          <article id={paperId} aria-label={`第 ${question.number} 题答卷`} data-review-paper="" data-review-mode={mode}
            data-ole-context="paperForcedLight" className="min-h-[25rem] bg-card px-3 pt-4 pb-8 text-card-foreground sm:px-6 sm:pt-5">
            <header className="flex flex-wrap items-baseline justify-between gap-x-3 gap-y-1 border-b border-border pb-2">
              <h4 className="text-ui-action font-semibold">解答题</h4>
              <span className="text-ui-meta text-muted-foreground tabular-nums">本题满分 8 分</span>
            </header>
            <p className="py-3 text-ui-body leading-relaxed">
              <span className="me-2 font-semibold tabular-nums">{question.number}.</span>{question.prompt}
            </p>
            <section ref={answerRegion} id={answerId} tabIndex={-1} aria-label={`第 ${question.number} 题作答区`} data-review-answer=""
              className="-mx-1.5 rounded-md px-1.5 py-2 focus:outline-2 focus:-outline-offset-2 focus:outline-ring">
              <h5 className="pb-1 text-ui-meta text-muted-foreground">学生作答</h5>
              <div className="border-t border-border text-ui-body leading-relaxed">
                {question.answer.map((line, index) => (
                  <p key={line} className="min-h-9 border-b border-border py-1.5 italic">
                    <span className={marked && !fullCredit && index === question.answer.length - 1
                      ? "decoration-[color:var(--ole-feedback-danger-ui)] decoration-wavy underline underline-offset-4"
                      : undefined}>{line}</span>
                  </p>
                ))}
              </div>
              {marked && (
                <aside aria-label="批阅批注" data-review-annotation=""
                  className={`mt-3 flex flex-wrap items-baseline gap-x-3 gap-y-1 border-s-2 ps-2.5 text-ui-meta ${fullCredit
                    ? "border-(--ole-feedback-success-ui) text-(--ole-feedback-success-text)"
                    : "border-border text-muted-foreground"}`}>
                  <span className="font-semibold tabular-nums">{question.score} / 8 分</span>
                  <p>{question.note}</p>
                </aside>
              )}
            </section>
          </article>
        </div>
      </div>

      {!hasAnnotations && <p role="status" id={unavailableId} className="px-3 py-2 text-ui-meta text-muted-foreground sm:px-4">
        {noAnnotations}
      </p>}
    </section>
  );
}

type FitMode = "width" | "page";

function PreviewFitTools({ mode, onChange, controls, wholeLabel, wholeText }: {
  mode: FitMode | "manual"; onChange: (mode: FitMode) => void; controls: string;
  wholeLabel: string; wholeText?: string;
}) {
  return (
    <PreviewToolbarOptions aria-label="缩放模式" value={mode === "manual" ? [] : [mode]}
      onValueChange={([next]) => {
        if (next === "width" || next === "page") onChange(next);
      }}>
      <PreviewToolbarToggle value="width" label="适合宽度" Icon={MoveHorizontal} controls={controls}>
        {wholeText && <span>适宽</span>}
      </PreviewToolbarToggle>
      <PreviewToolbarToggle value="page" label={wholeLabel} Icon={Maximize} controls={controls}>
        {wholeText && <span>{wholeText}</span>}
      </PreviewToolbarToggle>
    </PreviewToolbarOptions>
  );
}

function DocumentStage() {
  const [page, setPage] = useState(0);
  const zoom = usePreviewZoom({ width: examPaperWidth, height: examPaperHeight, initialMode: "width" });
  const documentId = useId();

  function showPage(index: number) {
    setPage(index);
    if (zoom.viewportRef.current) zoom.viewportRef.current.scrollTop = 0;
  }

  return (
    <section aria-label="文档工具栏" data-stage-specimen="" data-toolbar-specimen="document"
      className="mx-auto grid w-full min-w-0 max-w-[45rem] gap-3">
      <PreviewToolbar label="答卷预览工具栏" orientation="horizontal">
        <PreviewToolbarPager groupLabel="答卷翻页" previousLabel="上一张答卷" nextLabel="下一张答卷" current={page}
          count={examPages.length} status={`${page + 1} / ${examPages.length} · ${zoom.percent}%`} controls={documentId} onChange={showPage} />
        <PreviewToolbarDivider />
        <PreviewFitTools mode={zoom.mode} onChange={zoom.setMode} controls={documentId} wholeLabel="显示整页" wholeText="整页" />
        <PreviewToolbarReset onReset={() => { showPage(0); zoom.setMode("width"); }} />
      </PreviewToolbar>
      <div className="rounded-lg border border-border bg-(--ole-surface-layer-2) p-2 sm:p-4">
        <div id={documentId} ref={zoom.viewportRef} role="region" aria-label="答卷预览" tabIndex={0}
          className="h-[26rem] min-w-0 overflow-auto rounded-lg focus-visible:outline-2 focus-visible:outline-ring sm:h-[34rem]">
          <div className="flex w-max min-w-full justify-center">
            <ExamPaper page={page} scale={zoom.scale} mode={zoom.mode} />
          </div>
        </div>
      </div>
    </section>
  );
}

const imageSize = { width: 480, height: 240 };

function ImageStage() {
  const [showLesson, setShowLesson] = useState(false);
  const zoom = usePreviewZoom({ ...imageSize, initialMode: "page" });
  const imageRegion = useRef<HTMLElement>(null);
  const imageId = useId();
  const lessonId = useId();

  return (
    <section aria-label="课堂图片" data-stage-specimen="" data-toolbar-specimen="image"
      className="mx-auto grid w-full min-w-0 max-w-[45rem] gap-3 rounded-(--ole-radius-floating) border border-border bg-card px-3 py-3 text-card-foreground sm:px-4">
      <header>
        <h3 className="text-item-title font-semibold">一次函数的图像</h3>
        <p className="mt-0.5 text-ui-meta text-muted-foreground">八年级数学 · 课堂读图</p>
      </header>
      <div className="grid min-w-0 grid-cols-[auto_minmax(0,1fr)] items-start gap-2 rounded-lg border border-border bg-(--ole-surface-layer-2) p-2 sm:gap-3 sm:p-4">
        <PreviewToolbar label="课堂图片工具">
          <PreviewToolbarButton label="定位图像" Icon={LocateFixed} controls={imageId}
            onClick={() => locateInPreview(zoom.viewportRef.current, imageRegion.current)} />
          <PreviewToolbarDivider />
          <PreviewFitTools mode={zoom.mode} onChange={zoom.setMode} controls={imageId} wholeLabel="显示整张图" />
          <PreviewToolbarDivider />
          <PreviewToolbarOptions aria-label="课堂讲解" value={showLesson ? ["lesson"] : []}
            onValueChange={(values) => setShowLesson(values.includes("lesson"))}>
            <PreviewToolbarToggle value="lesson" label="显示读图提示" Icon={BookOpen} controls={lessonId} />
          </PreviewToolbarOptions>
        </PreviewToolbar>
        <div ref={zoom.viewportRef} role="region" aria-label="课堂图片预览" tabIndex={0}
          className="h-48 min-w-0 overflow-auto rounded-lg focus-visible:outline-2 focus-visible:outline-ring sm:h-60">
          <div className="flex min-h-full w-max min-w-full flex-col items-center justify-center">
            <figure id={imageId} ref={imageRegion} tabIndex={-1} aria-label="一次函数坐标图"
              className="shrink-0 rounded-md focus:outline-2 focus:-outline-offset-2 focus:outline-ring">
              <img {...imageSize} src={coordinateImage} className="h-auto max-w-none rounded-md"
                style={{ width: imageSize.width * zoom.scale }} alt="坐标平面上的上升直线经过 A、B、C 三点，A 在纵轴上。" />
            </figure>
          </div>
        </div>
      </div>
      <aside id={lessonId} hidden={!showLesson} aria-label="读图提示" className="border-s-2 border-border ps-3 text-ui-body leading-relaxed">
        <h4 className="font-semibold">读图提示</h4>
        <p>A 点是直线与纵轴的交点。比较 A、B、C 的位置，观察横坐标增大时纵坐标怎样变化。</p>
      </aside>
    </section>
  );
}

export default function ToolbarSpecimen({ state }: { state: string }) {
  if (state === "document") return <DocumentStage />;
  if (state === "image") return <ImageStage />;
  return <ReviewStage key={state} hasAnnotations={state !== "unavailable"} />;
}
