import {
  Button, ToggleGroup, ToggleGroupItem, Toolbar, ToolbarButton, ToolbarGroup, ToolbarSeparator,
  Tooltip, TooltipPopup, TooltipProvider, TooltipTrigger,
} from "@ole/ui";
import { ChevronLeft, ChevronRight, FileImage, LocateFixed, PencilLine } from "lucide-react";
import { useId, useRef, useState } from "react";
import { ToolbarStage } from "./navigation-demos";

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

  function locateAnswer() {
    const scroller = viewport.current;
    const target = answerRegion.current;
    if (!scroller || !target) return;
    scroller.scrollTop += target.getBoundingClientRect().top - scroller.getBoundingClientRect().top;
    target.focus({ preventScroll: true });
  }

  return (
    <section aria-label="答卷批阅" data-stage-specimen="" data-toolbar-specimen={hasAnnotations ? "review" : "unavailable"}
      className="mx-auto w-full min-w-0 max-w-[45rem] rounded-(--ole-radius-floating) border border-border bg-card text-card-foreground">
      <header className="flex flex-wrap items-center justify-between gap-x-4 gap-y-2 px-3 py-3 sm:px-4">
        <div className="grid gap-0.5">
          <h3 className="text-item-title font-semibold">一次函数单元检测</h3>
          <p className="text-ui-meta text-muted-foreground tabular-nums">八年级（2）班 · 答卷 012</p>
        </div>
        <Toolbar aria-label="试题导航" className="gap-1 rounded-lg">
          <ToolbarButton render={<Button variant="ghost" size="icon-sm" />} aria-label="上一题" aria-controls={paperId}
            disabled={questionIndex === 0} focusableWhenDisabled={false} onClick={() => showQuestion(questionIndex - 1)}>
            <ChevronLeft aria-hidden="true" />
          </ToolbarButton>
          <span aria-live="polite" className="self-center whitespace-nowrap px-1 text-ui-meta tabular-nums">第 {question.number} 题</span>
          <ToolbarButton render={<Button variant="ghost" size="icon-sm" />} aria-label="下一题" aria-controls={paperId}
            disabled={questionIndex === questions.length - 1} focusableWhenDisabled={false} onClick={() => showQuestion(questionIndex + 1)}>
            <ChevronRight aria-hidden="true" />
          </ToolbarButton>
        </Toolbar>
      </header>

      <div className="grid min-w-0 grid-cols-[auto_minmax(0,1fr)] items-start gap-2 border-y border-border bg-(--ole-surface-layer-2) p-2 sm:gap-3 sm:p-4">
        <TooltipProvider>
          <Toolbar orientation="vertical" aria-label="批阅工具" data-review-toolbar="" className="flex-col gap-1 rounded-lg">
            <ToolbarGroup aria-label="作答定位" className="justify-center">
              <Tooltip>
                <TooltipTrigger render={<ToolbarButton render={<Button size="icon-sm" variant="ghost" />} />}
                  aria-label="定位作答区" aria-controls={answerId} onClick={locateAnswer}>
                  <LocateFixed aria-hidden="true" />
                </TooltipTrigger>
                <TooltipPopup side="right">定位作答区</TooltipPopup>
              </Tooltip>
            </ToolbarGroup>
            <ToolbarSeparator orientation="horizontal" />
            <ToggleGroup aria-label="答卷图层" orientation="vertical" size="sm" value={[mode]}
              onValueChange={([next]) => {
                if (next === "marked" || next === "original") setMode(next);
              }}>
              {hasAnnotations ? (
                <Tooltip>
                  <TooltipTrigger render={<ToggleGroupItem value="marked" />} aria-label="标注效果" aria-controls={paperId}>
                    <PencilLine aria-hidden="true" />
                  </TooltipTrigger>
                  <TooltipPopup side="right">标注效果</TooltipPopup>
                </Tooltip>
              ) : (
                <ToggleGroupItem value="marked" disabled aria-label="标注效果" aria-describedby={unavailableId} aria-controls={paperId}>
                  <PencilLine aria-hidden="true" />
                </ToggleGroupItem>
              )}
              <Tooltip>
                <TooltipTrigger render={<ToggleGroupItem value="original" />} aria-label="扫描原稿" aria-controls={paperId}>
                  <FileImage aria-hidden="true" />
                </TooltipTrigger>
                <TooltipPopup side="right">扫描原稿</TooltipPopup>
              </Tooltip>
            </ToggleGroup>
          </Toolbar>
        </TooltipProvider>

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

      <div role="status" className="flex items-center gap-1.5 px-3 py-2 text-ui-meta text-muted-foreground sm:px-4">
        {hasAnnotations ? (
          <>
            {marked ? <PencilLine aria-hidden="true" className="size-3.5 shrink-0" /> : <FileImage aria-hidden="true" className="size-3.5 shrink-0" />}
            <span>{marked ? "标注效果" : "扫描原稿"}</span>
          </>
        ) : <span id={unavailableId}>{noAnnotations}</span>}
      </div>
    </section>
  );
}

export default function ToolbarSpecimen({ state }: { state: string }) {
  if (state === "document") {
    return (
      <section aria-label="文档工具栏" data-stage-specimen="" data-toolbar-specimen="document"
        className="mx-auto grid w-full min-w-0 max-w-[45rem] gap-3">
        <ToolbarStage />
      </section>
    );
  }

  return <ReviewStage key={state} hasAnnotations={state !== "unavailable"} />;
}
