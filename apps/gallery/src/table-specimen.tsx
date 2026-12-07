import { Table, TableBody, TableCaption, TableCell, TableFooter, TableHead, TableHeader, TableRow } from "@ole/ui";
import { useId } from "react";
import { ClassworkRecordsTable } from "./classwork-records-table";

const submissionCount = 32;
const questionTypes = ["选择题", "填空题", "解答题"] as const;

type Scores = { pointsEarned: number; maxScore: number; pendingReview: number };
type Question = Scores & {
  number: number;
  type: (typeof questionTypes)[number];
  topic: string;
};

const questions: Question[] = [
  { number: 1, type: "选择题", topic: "变量与函数", pointsEarned: 112, maxScore: 4, pendingReview: 0 },
  { number: 2, type: "选择题", topic: "正比例函数", pointsEarned: 88, maxScore: 4, pendingReview: 1 },
  { number: 3, type: "填空题", topic: "求函数解析式", pointsEarned: 144, maxScore: 6, pendingReview: 0 },
  { number: 4, type: "解答题", topic: "一次函数图像", pointsEarned: 200, maxScore: 8, pendingReview: 3 },
  { number: 5, type: "解答题", topic: "行程问题", pointsEarned: 224, maxScore: 10, pendingReview: 2 },
];

const reviewQuestions = questions
  .filter((question) => question.pendingReview > 0)
  .sort((first, second) => second.pendingReview - first.pendingReview);

function totalScores(items: Scores[]): Scores {
  return items.reduce((total, item) => ({
    pointsEarned: total.pointsEarned + item.pointsEarned,
    maxScore: total.maxScore + item.maxScore,
    pendingReview: total.pendingReview + item.pendingReview,
  }), { pointsEarned: 0, maxScore: 0, pendingReview: 0 });
}

const numberCellClassName = "px-3 py-2 text-right tabular-nums sm:px-4";

function ScoreCell({ pointsEarned, maxScore }: Pick<Scores, "pointsEarned" | "maxScore">) {
  return (
    <TableCell className={numberCellClassName}>
      <span className="inline-grid grid-cols-[auto_auto_2ch] gap-x-1">
        <span>{(pointsEarned / submissionCount).toFixed(2)}</span>{" "}
        <span className="text-muted-foreground">/</span>{" "}
        <span className="text-muted-foreground">{maxScore}</span>
      </span>
    </TableCell>
  );
}

export default function TableSpecimen({ state }: { state: string }) {
  const preset = state === "review" || state === "footer" ? state : "summary";
  const headingId = useId();
  const noteId = useId();
  if (state === "selectable") {
    return (
      <div data-table-specimen="selectable" className="mx-auto w-full min-w-0 max-w-2xl">
        <ClassworkRecordsTable layout="p-table-6" />
      </div>
    );
  }
  const isReview = preset === "review";
  const byType = preset === "footer";
  const title = byType ? "分题型汇总" : isReview ? "待复核题目" : "按题统计";
  const rows = byType
    ? questionTypes.map((type) => {
      const items = questions.filter((question) => question.type === type);
      return { label: type, detail: `${items.length} 道题`, ...totalScores(items) };
    })
    : (isReview ? reviewQuestions : questions).map((question) => ({
      ...question,
      label: `第 ${question.number} 题`,
      detail: question.topic,
    }));
  const total = totalScores(rows);

  return (
    <section aria-labelledby={headingId} data-stage-specimen="" data-visual-scope="component"
      data-table-specimen={preset}
      className="mx-auto w-full min-w-0 max-w-2xl overflow-hidden rounded-(--ole-radius-floating) border border-border bg-card text-card-foreground shadow-(--ole-shadow-tooltip)">
      <header className="flex min-h-16 flex-wrap items-start justify-between gap-x-4 gap-y-1 px-3 py-2.5 sm:items-center sm:px-4">
        <div>
          <h3 id={headingId} className="text-ui-title font-semibold">{title}</h3>
          <p className="text-ui-meta text-muted-foreground">八年级数学 · 一次函数单元测验</p>
        </div>
        <p className="text-ui-meta text-muted-foreground tabular-nums">已批阅 {submissionCount} 份</p>
      </header>

      <Table aria-labelledby={headingId} aria-describedby={noteId} className="text-ui-body">
        <TableCaption id={noteId} className="m-0 px-3 py-3 text-left text-ui-meta sm:px-4">
          {isReview && "按待复核份数从多到少排列。"}
          待复核份数按题累计，同一份答卷可涉及多题。
        </TableCaption>
        <TableHeader className="border-t border-border bg-muted">
          <TableRow className="border-border">
            <TableHead scope="col" className="px-3 sm:px-4">{byType ? "题型" : "题目"}</TableHead>
            <TableHead scope="col" className="w-1/4 whitespace-normal px-3 text-right leading-tight sm:px-4">平均分 / 满分</TableHead>
            <TableHead scope="col" className="w-1/4 whitespace-normal px-3 text-right leading-tight sm:px-4">待复核（份）</TableHead>
          </TableRow>
        </TableHeader>
        <TableBody>
          {rows.map((row) => (
            <TableRow key={row.label} className="border-border transition-colors hover:bg-muted/40">
              <TableHead scope="row" className="h-auto whitespace-normal px-3 py-2 leading-tight text-foreground sm:px-4">
                <span className="flex flex-wrap items-baseline gap-x-2 gap-y-0.5">
                  <span>{row.label}</span>
                  <span className="text-ui-meta font-normal text-muted-foreground">{row.detail}</span>
                </span>
              </TableHead>
              <ScoreCell pointsEarned={row.pointsEarned} maxScore={row.maxScore} />
              <TableCell className={`${numberCellClassName} ${row.pendingReview === 0 ? "text-muted-foreground" : "font-medium"}`}>
                {row.pendingReview}
              </TableCell>
            </TableRow>
          ))}
        </TableBody>
        <TableFooter className={byType ? "border-border font-semibold" : "border-border"}>
          <TableRow className="border-border">
            <TableHead scope="row" className="whitespace-normal px-3 text-foreground sm:px-4">
              {isReview ? "待复核题小计" : "全卷合计"}
            </TableHead>
            <ScoreCell pointsEarned={total.pointsEarned} maxScore={total.maxScore} />
            <TableCell className={numberCellClassName}>{total.pendingReview}</TableCell>
          </TableRow>
        </TableFooter>
      </Table>
    </section>
  );
}
