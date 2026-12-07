import { lazy, useId, useLayoutEffect, useRef, useState } from "react";
import { Button, Card, CardFooter, CardHeader, CardPanel, CardTitle } from "@ole/ui";
import { Check, ChevronLeft, ChevronRight } from "lucide-react";
import { bankQuestions, bankReadingParts, questionSubjects, type BankQuestion } from "./question-bank-examples";
import { GallerySelect } from "./gallery-select";
import { bankTextRenderer } from "./question-bank-text";
import { QuestionParts } from "./question-parts";
import { QuestionStructureFigure } from "./question-structure-figure";
import { QuestionAnswerFigure } from "./question-answer-figure";
import "./question-typography.css";

const QuestionBankSpecimen = lazy(() => import("./question-bank-specimen"));
const QuestionCreatePreview = lazy(() => import("./question-create-preview-specimen"));

export default function ClassroomQuestionSpecimen({ state = "bank" }: { state?: string }) {
  if (state === "create") return <QuestionCreatePreview />;
  if (state === "review") return <ClassroomReview />;
  return <QuestionBankSpecimen />;
}

type Reveal = "prompt" | "answer" | "analysis";

// Keep the original two-question projection sequence at the start of the math collection.
// q-nine-004 is from the same workbench snapshot as the bank examples.
const secondMathQuestion = {
  id: "q-nine-004",
  subject: "数学",
  kind: "单选题",
  stem: "方程 (x−2)²=25 的两根之和是多少？",
  points: 4,
  options: [
    { id: "A", content: "5" },
    { id: "B", content: "4" },
    { id: "C", content: "6" },
    { id: "D", content: "7" },
  ],
  answer: "B",
  explanation: "x−2=±5，得 x=7 或 −3，两根和为4。因此选B。",
};
type ProjectionQuestion = Pick<BankQuestion, "id" | "subject" | "kind" | "stem" | "parts" | "points" | "options" | "answer" | "explanation" | "promptStartsAt" | "answerFigure" | "diagram">;
const projectionQuestions = bankQuestions.flatMap<ProjectionQuestion>((question) =>
  question.id === "q-nine-001" ? [question, secondMathQuestion] : [question]);

function ClassroomReview() {
  const id = useId();
  const heading = useRef<HTMLHeadingElement>(null);
  const focusAfterNavigation = useRef(false);
  const [subject, setSubject] = useState("数学");
  const [questionIndex, setQuestionIndex] = useState(0);
  const [reveal, setReveal] = useState<Reveal>("prompt");
  const questions = projectionQuestions.filter((item) => item.subject === subject);
  const question = questions[questionIndex]!;
  const { prompt, passage } = bankReadingParts(question);
  const formatText = bankTextRenderer(subject);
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
    <Card render={<section />} aria-label="课堂讲评示例" data-stage-specimen=""
      data-classroom-question-specimen="" data-visual-scope="component"
      data-question-id={question.id} data-reveal={reveal}
      className="mx-auto w-full min-w-0 max-w-3xl overflow-hidden shadow-(--ole-shadow-tooltip)">
      <CardHeader className="gap-5 px-5 pt-6 sm:px-8 sm:pt-8">
        <div className="flex flex-wrap items-center gap-3 text-ui-meta text-muted-foreground">
          <GallerySelect label="学科" size="sm" options={questionSubjects} value={subject} onValueChange={(value) => {
            setSubject(value);
            setQuestionIndex(0);
            setReveal("prompt");
          }} />
          <span className="font-medium text-[var(--ole-accent-blue-subtle-fg)]">{question.kind}</span>
          <span className="tabular-nums">第 {questionIndex + 1} / {questions.length} 题</span>
          <span className="ms-auto tabular-nums">{question.points} 分</span>
        </div>
        <CardTitle render={<h3 ref={heading} tabIndex={-1} />}
          className="rounded-sm text-read-title focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-offset-4 focus-visible:ring-offset-card">
          <span className="sr-only">第 {questionIndex + 1} 题：</span><span lang={subject === "英语" ? "en" : undefined}>{formatText(prompt)}</span>
        </CardTitle>
        {passage && <p lang={subject === "英语" ? "en" : undefined}
          className="max-w-prose border-s-2 border-[var(--ole-accent-blue-ui)] ps-4 text-read-body">{formatText(passage)}</p>}
        {question.diagram && <QuestionStructureFigure diagram={question.diagram} />}
        {question.parts && <div className="text-read-body"><QuestionParts parts={question.parts} display="stem" format={formatText} /></div>}
      </CardHeader>
      <CardPanel className="px-5 sm:px-8">
        {question.options && <ul role="list" aria-label="选项" className="grid grid-cols-2 gap-x-6 gap-y-2 text-read-body tabular-nums">
          {question.options.map((option) => (
            <li key={option.id} data-answer={answerVisible && option.id === question.answer || undefined}
              className="flex items-center gap-3 rounded-lg border border-transparent px-2.5 py-2 transition-colors hover:bg-muted/40 data-[answer]:border-[color:var(--ole-feedback-success-ui)]/40 data-[answer]:bg-success data-[answer]:text-success-foreground">
              <span className="grid size-6 place-items-center rounded-md bg-muted font-mono text-ui-meta">{option.id}</span>
              <span lang={subject === "英语" ? "en" : undefined}>{formatText(option.content)}</span>
              {answerVisible && option.id === question.answer && <Check aria-hidden="true" className="ms-auto size-4" />}
            </li>
          ))}
        </ul>}
        <div id={answerId} aria-live="polite"
          className={answerVisible ? "question-solution-container mt-4 rounded-xl border border-border bg-muted/35 px-4 py-3.5" : undefined}>
          <div className="question-solution-layout" data-with-figure={answerVisible && question.answerFigure ? true : undefined}>
            <div className="grid min-w-0 gap-2">
              {answerVisible && (
                <section className="space-y-1">
                  <h4 className="text-ui-action text-muted-foreground">标准答案</h4>
                  {question.parts ? <QuestionParts parts={question.parts} display="answer" format={formatText} /> :
                  <p className="question-answer-value tabular-nums">
                    {formatText(question.options ? `${question.answer}. ${question.options.find((option) => option.id === question.answer)?.content}` : question.answer)}
                  </p>}
                </section>
              )}
              <div id={explanationId} hidden={!explanationVisible}>
                {explanationVisible && (
                  <section className="space-y-1">
                    <h4 className="text-ui-action text-muted-foreground">答案解析</h4>
                    {question.parts ? <QuestionParts parts={question.parts} display="explanation" format={formatText} />
                      : <p className="question-explanation">{formatText(question.explanation)}</p>}
                  </section>
                )}
              </div>
            </div>
            {answerVisible && question.answerFigure && <QuestionAnswerFigure figure={question.answerFigure} />}
          </div>
        </div>
      </CardPanel>
      <CardFooter className="flex-wrap justify-between gap-x-4 gap-y-3 border-t border-border px-5 py-4 sm:px-7">
        <nav aria-label="讲评题目" className="flex flex-wrap gap-2">
          <Button size="sm" variant="outline" disabled={questionIndex === 0}
            onClick={() => moveQuestion(questionIndex - 1)}><ChevronLeft aria-hidden="true" />上一题</Button>
          <Button size="sm" variant="outline" disabled={questionIndex === questions.length - 1}
            onClick={() => moveQuestion(questionIndex + 1)}>下一题<ChevronRight aria-hidden="true" /></Button>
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
