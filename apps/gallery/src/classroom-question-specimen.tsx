import { useId, useLayoutEffect, useRef, useState } from "react";
import { Button, Card, CardFooter, CardHeader, CardPanel, CardTitle } from "@ole/ui";

type Reveal = "prompt" | "answer" | "analysis";

// Workbench mock question bank: src/mocks/workspace/math-nine-questions.ts.
const questions = [
  {
    id: "q-nine-001",
    stem: "方程 3x²−5x+2=0 的二次项系数是多少？",
    points: 4,
    options: [
      { id: "A", content: "3" },
      { id: "B", content: "4" },
      { id: "C", content: "5" },
      { id: "D", content: "6" },
    ],
    answer: "A",
    explanation: "一般形式 ax²+bx+c=0 中，a=3。因此选 A。",
  },
  {
    id: "q-nine-004",
    stem: "方程 (x−2)²=25 的两根之和是多少？",
    points: 4,
    options: [
      { id: "A", content: "5" },
      { id: "B", content: "4" },
      { id: "C", content: "6" },
      { id: "D", content: "7" },
    ],
    answer: "B",
    explanation: "x−2=±5，得 x=7 或 −3，两根和为 4。因此选 B。",
  },
];

export default function ClassroomQuestionSpecimen() {
  const id = useId();
  const heading = useRef<HTMLHeadingElement>(null);
  const focusAfterNavigation = useRef(false);
  const [questionIndex, setQuestionIndex] = useState(0);
  const [reveal, setReveal] = useState<Reveal>("prompt");
  const question = questions[questionIndex]!;
  const answerVisible = reveal !== "prompt";
  const explanationVisible = reveal === "analysis";
  const answerId = `${id}-answer`;
  const explanationId = `${id}-explanation`;

  useLayoutEffect(() => {
    if (focusAfterNavigation.current) {
      focusAfterNavigation.current = false;
      heading.current?.focus();
    }
  }, [questionIndex]);

  function moveQuestion(index: number) {
    if (index < 0 || index >= questions.length) return;
    focusAfterNavigation.current = true;
    setQuestionIndex(index);
    setReveal("prompt");
  }

  return (
    <Card render={<section />} aria-label="单选题讲评示例" data-stage-specimen=""
      data-classroom-question-specimen="" data-visual-scope="component"
      data-question-id={question.id} data-reveal={reveal}
      className="mx-auto w-full min-w-0 max-w-2xl">
      <CardHeader className="gap-3 px-5 pt-5 sm:px-7 sm:pt-7">
        <p className="text-ui-meta tabular-nums text-muted-foreground">
          第 {questionIndex + 1} / {questions.length} 题 · {question.points} 分
        </p>
        <CardTitle render={<h3 ref={heading} tabIndex={-1} />}
          className="rounded-sm text-read-title focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-offset-4 focus-visible:ring-offset-card">
          <span className="sr-only">第 {questionIndex + 1} 题：</span>{question.stem}
        </CardTitle>
      </CardHeader>
      <CardPanel className="px-5 sm:px-7">
        <ul role="list" aria-label="选项" className="grid grid-cols-2 gap-x-6 gap-y-3 text-read-body tabular-nums">
          {question.options.map((option) => (
            <li key={option.id} className="flex gap-2">
              <span className="min-w-5 font-medium text-muted-foreground">{option.id}.</span>
              <span>{option.content}</span>
            </li>
          ))}
        </ul>
        <div id={answerId} aria-live="polite"
          className={answerVisible ? "mt-5 space-y-4 border-t border-border pt-4" : undefined}>
          {answerVisible && (
            <section className="space-y-1">
              <h4 className="text-ui-action text-muted-foreground">标准答案</h4>
              <p className="text-read-body font-medium tabular-nums">
                {question.answer}. {question.options.find((option) => option.id === question.answer)?.content}
              </p>
            </section>
          )}
          <div id={explanationId} hidden={!explanationVisible}>
            {explanationVisible && (
              <section className="space-y-1">
                <h4 className="text-ui-action text-muted-foreground">答案解析</h4>
                <p className="text-read-body">{question.explanation}</p>
              </section>
            )}
          </div>
        </div>
      </CardPanel>
      <CardFooter className="flex-wrap justify-between gap-x-4 gap-y-3 border-t border-border px-5 py-4 sm:px-7">
        <nav aria-label="讲评题目" className="flex flex-wrap gap-2">
          <Button size="sm" variant="outline" disabled={questionIndex === 0}
            onClick={() => moveQuestion(questionIndex - 1)}>上一题</Button>
          <Button size="sm" variant="outline" disabled={questionIndex === questions.length - 1}
            onClick={() => moveQuestion(questionIndex + 1)}>下一题</Button>
        </nav>
        <div role="group" aria-label="答案与解析" className="flex flex-wrap gap-2">
          <Button size="sm" variant={answerVisible ? "outline" : "default"}
            aria-controls={answerId} aria-expanded={answerVisible}
            onClick={() => setReveal((current) => current === "prompt" ? "answer" : "prompt")}>
            {answerVisible ? "收起答案" : "揭示答案"}
          </Button>
          <Button size="sm" variant={reveal === "answer" ? "default" : "outline"}
            aria-controls={explanationId} aria-expanded={explanationVisible}
            onClick={() => setReveal((current) => current === "analysis" ? "answer" : "analysis")}>
            {explanationVisible ? "收起解析" : "展开解析"}
          </Button>
        </div>
      </CardFooter>
    </Card>
  );
}
