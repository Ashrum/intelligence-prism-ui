import { useId, useState } from "react";
import {
  Badge, Card, CardFooter, CardHeader, CardPanel, CardTitle,
  Table, TableBody, TableCell, TableHead, TableHeader, TableRow,
  Tabs, TabsList, TabsPanel, TabsTab,
} from "@ole/ui";
import { GallerySelect } from "./gallery-select";
import { renderBankMathText } from "./question-bank-text";
import { draftResponseKinds, draftResponseQuestions, DraftResponsePreview, type DraftResponseQuestion } from "./question-draft-response-examples";

const questionKinds = {
  multiple: "多选题",
  boolean: "判断题",
  composite: "材料·复合题",
  ...draftResponseKinds,
} as const;

type QuestionKind = keyof typeof questionKinds;
type Viewer = "student" | "teacher";
type Solution = { answer: string; explanation: string };
type QuestionMetadata = { subject: string; points: number; source: string };
type PreviewQuestion = DraftResponseQuestion | (QuestionMetadata & (
  | {
      kind: "multiple";
      stem: string;
      options: { id: string; content: string }[];
      answerIds: string[];
      explanation: string;
    }
  | { kind: "boolean"; stem: string; passage: string; correct: boolean; explanation: string }
  | {
      kind: "composite";
      material: string;
      salesRows: { priceIncrease: number; sales: number }[];
      parts: ({ id: string; stem: string; points: number } & Solution)[];
    }
));

const questions = {
  multiple: {
    kind: "multiple",
    subject: "物理",
    points: 4,
    source: "题面来源为画廊原创演示草稿",
    stem: "用刻度尺测量铅笔的长度。下列做法正确的有哪些？",
    options: [
      { id: "A", content: "让刻度线紧靠铅笔，尺边与铅笔平行。" },
      { id: "B", content: "从尺的斜上方读数。" },
      { id: "C", content: "读数时，视线正对铅笔末端所对应的刻度线。" },
      { id: "D", content: "只记录测量所得的数字，省略单位。" },
    ],
    answerIds: ["A", "C"],
    explanation: "刻度线紧靠铅笔、尺边与铅笔平行，才能量到铅笔两端间的距离。读数时正对刻度线可减小视差，记录长度还要写明单位。",
  },
  boolean: {
    kind: "boolean",
    subject: "英语",
    points: 2,
    source: "题面来源为画廊原创演示草稿",
    passage: "Lena missed the first bus. She caught the next one and arrived at school before class started.",
    stem: "Lena was late for class.",
    correct: false,
    explanation: "“before class started”说明莉娜在上课前到校。她错过了第一班公交车，但上课没有迟到。",
  },
  composite: {
    kind: "composite",
    subject: "数学",
    points: 12,
    source: "题面取自工作台 Word 导入样例《九年级数学第一学期第一次月考》第 13、14 题",
    // Workbench at 1cd846865d4f, public/samples/word-intake-sample.docx.
    material: "某商店把进价为每件 8 元的商品按每件 10 元出售，每天可卖出 100 件。经调查发现，若售价每提高 1 元，每天的销售量就减少 10 件。设每件售价提高 x 元（x 为整数），每天的利润为 y 元。",
    salesRows: [{ priceIncrease: 0, sales: 100 }, { priceIncrease: 1, sales: 90 }],
    parts: [
      {
        id: "13",
        points: 6,
        stem: "写出 y 与 x 之间的函数关系式，并写出 x 的取值范围。",
        answer: "y = −10x² + 80x + 200，0 ≤ x ≤ 10 且 x 为整数。",
        explanation: "每件利润为 x + 2，销量为 100 − 10x，相乘得到关系式。",
      },
      {
        id: "14",
        points: 6,
        stem: "每件售价定为多少元时，每天的利润最大？最大利润是多少？",
        answer: "14 元；360 元。",
        explanation: "配方得 y = −10(x − 4)² + 360，x = 4 时取得最大值。",
      },
    ],
  },
  ...draftResponseQuestions,
} satisfies Record<QuestionKind, PreviewQuestion>;

function AnswerDetails({ answer, explanation, math = false }: Solution & { math?: boolean }) {
  return (
    <dl data-question-create-answer="" className="grid min-w-0 gap-3 pt-1">
      <div className="rounded-lg bg-success px-4 py-3 text-success-foreground">
        <dt className="text-ui-meta">参考答案</dt>
        <dd className="question-answer-value mt-1 wrap-anywhere">{math ? renderBankMathText(answer) : answer}</dd>
      </div>
      <div className="px-1">
        <dt className="text-ui-meta text-muted-foreground">解析</dt>
        <dd className="question-explanation mt-1 wrap-anywhere">{math ? renderBankMathText(explanation) : explanation}</dd>
      </div>
    </dl>
  );
}

function QuestionPreview({ question, viewer }: { question: PreviewQuestion; viewer: Viewer }) {
  const showSolution = viewer === "teacher";

  if (question.kind === "matching" || question.kind === "drawing" || question.kind === "writing") {
    return <DraftResponsePreview question={question} showSolution={showSolution} />;
  }

  if (question.kind === "composite") {
    return (
      <div className="grid min-w-0 gap-6">
        <section data-question-create-material="" aria-label="公共材料"
          className="grid min-w-0 gap-3 rounded-lg bg-muted px-4 py-4 sm:px-5">
          <h4 className="text-ui-action font-semibold">公共材料</h4>
          <p className="question-reading wrap-anywhere">{renderBankMathText(question.material)}</p>
          <Table aria-label="售价提高与每天销售量" className="max-w-md tabular-nums">
            <TableHeader>
              <TableRow className="bg-card hover:bg-card">
                <TableHead scope="col" className="whitespace-normal first:ps-3">售价提高（元）</TableHead>
                <TableHead scope="col" className="whitespace-normal">每天销售量（件）</TableHead>
              </TableRow>
            </TableHeader>
            <TableBody>
              {question.salesRows.map(({ priceIncrease, sales }) => (
                <TableRow key={priceIncrease} className="hover:bg-transparent">
                  <TableCell className="ps-3">{priceIncrease}</TableCell>
                  <TableCell>{sales}</TableCell>
                </TableRow>
              ))}
            </TableBody>
          </Table>
        </section>
        <ol role="list" aria-label="材料小问" className="grid divide-y divide-border">
          {question.parts.map(({ id, points, stem, answer, explanation }) => (
            <li key={id} data-question-create-part={id} className="grid min-w-0 gap-3 py-4 first:pt-0 last:pb-0">
              <h4 className="flex flex-wrap items-baseline gap-x-2 text-ui-meta tabular-nums">
                <span className="font-semibold">第 {id} 题</span>
                <span className="text-muted-foreground">{points} 分</span>
              </h4>
              <p className="question-prompt wrap-anywhere">{renderBankMathText(stem)}</p>
              {showSolution && <AnswerDetails answer={answer} explanation={explanation} math />}
            </li>
          ))}
        </ol>
      </div>
    );
  }

  if (question.kind === "boolean") {
    return (
      <div className="grid min-w-0 gap-4">
        <p lang="en" className="question-reading rounded-lg bg-muted px-4 py-3">{question.passage}</p>
        <div className="grid gap-1">
          <p lang="en" className="question-prompt">{question.stem}（　）</p>
          <p className="text-ui-meta text-muted-foreground">请判断正误（√ / ×）</p>
        </div>
        {showSolution && (
          <AnswerDetails answer={question.correct ? "正确（√）" : "错误（×）"} explanation={question.explanation} />
        )}
      </div>
    );
  }

  return (
    <div className="grid min-w-0 gap-5">
      <p className="question-prompt">{question.stem}</p>
      <ol role="list" aria-label="选项"
        className="grid grid-cols-[repeat(auto-fit,minmax(min(100%,16rem),1fr))] gap-1 rounded-lg bg-muted p-2 text-read-body">
        {question.options.map(({ id, content }) => {
          const correct = showSolution && question.answerIds.includes(id);
          return (
            <li key={id} data-question-create-correct-option={correct ? id : undefined}
              className="flex min-w-0 items-start gap-3 rounded-md px-3 py-2.5 data-[question-create-correct-option]:bg-success data-[question-create-correct-option]:text-success-foreground">
              <span className="mt-0.5 grid size-6 shrink-0 place-items-center rounded-md bg-card font-mono text-ui-meta font-medium text-muted-foreground">
                {id}
              </span>
              <span className="min-w-0 flex-1 wrap-anywhere">{content}</span>
              {correct && (
                <span className="shrink-0 font-semibold">
                  <span aria-hidden="true">✓</span>
                  <span className="sr-only">正确选项</span>
                </span>
              )}
            </li>
          );
        })}
      </ol>
      {showSolution && <AnswerDetails answer={question.answerIds.join("、")} explanation={question.explanation} />}
    </div>
  );
}

export default function QuestionCreatePreviewSpecimen() {
  const titleId = useId();
  const [kind, setKind] = useState<QuestionKind>("multiple");
  const [viewer, setViewer] = useState<Viewer>("student");
  const question = questions[kind];

  function changeKind(nextKind: QuestionKind) {
    setKind(nextKind);
    setViewer("student");
  }

  return (
    <Card render={<section />} aria-labelledby={titleId} className="mx-auto w-full min-w-0 max-w-3xl font-sans"
      data-stage-specimen="" data-visual-scope="component" data-question-create-preview=""
      data-preview-kind={kind} data-preview-viewer={viewer}>
      <Tabs value={viewer} onValueChange={setViewer} className="min-w-0 gap-0">
        <CardHeader className="flex flex-wrap items-center justify-between gap-3 border-b border-border px-5 py-3 sm:px-7">
          <CardTitle render={<h3 id={titleId} />} className="sr-only">新建题目预览</CardTitle>
          <GallerySelect label="题型" showLabel size="sm" options={questionKinds} value={kind}
            onValueChange={changeKind} />
          <TabsList aria-label="预览视角" size="sm">
            <TabsTab value="student">学生预览</TabsTab>
            <TabsTab value="teacher">教师预览</TabsTab>
          </TabsList>
        </CardHeader>
        <CardPanel className="grid min-w-0 gap-4 px-5 py-5 sm:px-7 sm:py-6">
          <div className="flex flex-wrap items-center gap-x-3 gap-y-1.5">
            <Badge variant="outline"
              className="border-transparent bg-[color:var(--ole-accent-blue-subtle-bg)] text-[color:var(--ole-accent-blue-subtle-fg)]">
              {questionKinds[kind]}
            </Badge>
            <p className="text-ui-meta text-muted-foreground tabular-nums">{question.subject} · {question.points} 分</p>
          </div>
          <TabsPanel value="student" className="min-w-0">
            {viewer === "student" && <QuestionPreview question={question} viewer="student" />}
          </TabsPanel>
          <TabsPanel value="teacher" className="min-w-0">
            {viewer === "teacher" && <QuestionPreview question={question} viewer="teacher" />}
          </TabsPanel>
        </CardPanel>
      </Tabs>
      <CardFooter className="border-t border-border px-5 py-3 sm:px-7">
        <p data-question-create-source="" className="text-ui-meta text-muted-foreground">
          {kind in draftResponseKinds ? "来自工作台题目作者页" : "来自新建题目预览"} <span aria-hidden="true">·</span> {question.source}
        </p>
      </CardFooter>
    </Card>
  );
}
