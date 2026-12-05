import { Accordion, AccordionItem, AccordionPanel, AccordionTrigger, Badge, Button } from "@ole/ui";
import { useId, useLayoutEffect, useRef, useState } from "react";

const questions = [
  {
    number: 17,
    title: "求一次函数的表达式",
    points: 6,
    criteria: [
      { label: "将两点坐标代入一次函数表达式", points: 2 },
      { label: "解方程组，求出斜率和截距", points: 2 },
      { label: "写出完整的函数表达式", points: 2 },
    ],
  },
  {
    number: 18,
    title: "根据图像比较函数值",
    points: 6,
    criteria: [
      { label: "读出直线从左向右的变化趋势", points: 2 },
      { label: "依据自变量的顺序比较函数值", points: 2 },
      { label: "写出比较结果并说明理由", points: 2 },
    ],
  },
  {
    number: 19,
    title: "比较两种计费方案",
    points: 8,
    criteria: [
      { label: "分别列出两种方案的费用关系", points: 4 },
      { label: "求出两种方案费用相同的用量", points: 2 },
    ],
    missing: "补充按用量区间选择方案的给分标准。",
  },
];

const pendingQuestion = 19;
const totalPoints = questions.reduce((total, question) => total + question.points, 0);

type RubricPreset = "single" | "multiple" | "review";

function ScoringRubric({ preset }: { preset: RubricPreset }) {
  const titleId = useId();
  const multiple = preset === "multiple";
  const review = preset === "review";
  const [openQuestions, setOpenQuestions] = useState(multiple ? [17, 18] : [17]);
  const pendingTrigger = useRef<HTMLButtonElement>(null);
  const focusPending = useRef(false);

  useLayoutEffect(() => {
    if (focusPending.current) {
      focusPending.current = false;
      pendingTrigger.current?.focus();
    }
  }, [openQuestions]);

  function openPendingQuestion() {
    focusPending.current = true;
    setOpenQuestions([pendingQuestion]);
  }

  return (
    <section
      aria-labelledby={titleId}
      data-accordion-specimen={preset}
      data-stage-specimen=""
      className="mx-auto w-full min-w-0 max-w-xl rounded-(--ole-radius-floating) border border-border bg-card px-4 pt-4 pb-1 text-card-foreground sm:px-5 sm:pt-5"
    >
      <header className="flex flex-wrap items-center justify-between gap-x-4 gap-y-2 border-b border-border pb-3">
        <div className="grid min-w-0 gap-1">
          <h3 id={titleId} className="text-ui-action font-semibold">试题评分细则</h3>
          <p className="text-ui-meta text-muted-foreground">八年级数学 · 一次函数单元测验</p>
        </div>
        {review ? (
          <Button type="button" variant="outline" size="sm" onClick={openPendingQuestion}
            aria-label={`1 题待补充，定位第 ${pendingQuestion} 题`}>
            1 题待补充
          </Button>
        ) : (
          <p className="text-ui-meta text-muted-foreground tabular-nums">{questions.length} 题 · 共 {totalPoints} 分</p>
        )}
      </header>

      <Accordion multiple={multiple} value={openQuestions} onValueChange={setOpenQuestions}>
        {questions.map(({ number, title, points, criteria, missing }) => (
          <AccordionItem key={number} value={number} className="border-border">
            <AccordionTrigger
              ref={number === pendingQuestion ? pendingTrigger : undefined}
              className="min-w-0 items-center gap-2 px-2 py-3 hover:bg-accent"
            >
              <span className="flex min-w-0 flex-1 flex-wrap items-center gap-x-2 gap-y-1.5">
                <span className="whitespace-nowrap text-ui-meta text-muted-foreground tabular-nums">第 {number} 题</span>
                <span className="min-w-0 wrap-anywhere text-ui-body font-medium">{title}</span>
                {missing && <Badge size="sm" variant="warning">待补充</Badge>}
              </span>
              <span className="shrink-0 whitespace-nowrap text-ui-meta text-muted-foreground tabular-nums">{points} 分</span>
            </AccordionTrigger>
            <AccordionPanel className="px-2 pt-1 pb-3">
              <dl className="grid gap-1.5 text-ui-body">
                {criteria.map(({ label, points: criterionPoints }) => (
                  <div key={label} className="grid grid-cols-[minmax(0,1fr)_auto] gap-3">
                    <dt className="wrap-anywhere">{label}</dt>
                    <dd className="whitespace-nowrap tabular-nums">{criterionPoints} 分</dd>
                  </div>
                ))}
              </dl>
              {missing && <p className="mt-2 text-ui-meta text-muted-foreground">待补充：{missing}</p>}
            </AccordionPanel>
          </AccordionItem>
        ))}
      </Accordion>
    </section>
  );
}

export default function AccordionSpecimen({ state }: { state: string }) {
  const preset = state === "multiple" || state === "review" ? state : "single";
  return <ScoringRubric key={preset} preset={preset} />;
}
