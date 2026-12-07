import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@ole/ui";
import { PaginationStage } from "./navigation-demos";

const topics = [
  "整式乘法", "因式分解", "全等三角形", "轴对称", "实数", "一次函数", "二元一次方程组",
  "不等式", "勾股定理", "平行四边形", "数据分析", "分式", "期末复习",
];
const paperFormats = [
  { name: "基础练习", questions: 12 },
  { name: "专题训练", questions: 16 },
  { name: "单元测验", questions: 20 },
  { name: "综合练习", questions: 24 },
];
const papers = [
  ...topics.flatMap((topic) => paperFormats.map(({ name, questions }) => ({
    name: `${topic} · ${name}`,
    questions,
  }))),
  { name: "期末模拟卷", questions: 26 },
];

function renderPaperRows(first: number, last: number, busy: boolean) {
  return (
    <Table aria-label="当前页试卷" aria-busy={busy} className="text-ui-body">
      <TableHeader>
        <TableRow>
          <TableHead scope="col" className="bg-muted">试卷名称</TableHead>
          <TableHead scope="col" className="w-20 bg-muted text-right">题数</TableHead>
        </TableRow>
      </TableHeader>
      <TableBody>
        {papers.slice(first - 1, last).map(({ name, questions }) => (
          <TableRow key={name} className="border-border transition-colors hover:bg-muted/40">
            <TableCell className="wrap-anywhere whitespace-normal py-2">{name}</TableCell>
            <TableCell className="py-2 text-right text-muted-foreground tabular-nums">{questions}</TableCell>
          </TableRow>
        ))}
      </TableBody>
    </Table>
  );
}

export default function PaginationSpecimen({ state }: { state: string }) {
  const preset = state === "compact" || state === "range" || state === "recovery" ? state : "numbered";
  return (
    <section aria-label="试卷库翻页示例" data-stage-specimen="" data-pagination-specimen={preset}
      className="mx-auto grid w-full min-w-0 max-w-xl gap-3 rounded-(--ole-radius-floating) border border-border bg-card p-4 text-card-foreground shadow-(--ole-shadow-tooltip)">
      <h3 className="text-ui-action font-semibold">试卷库</h3>
      <PaginationStage key={preset} specimen={{
        preset: preset === "recovery" ? undefined : preset,
        paperCount: papers.length,
        renderResults: renderPaperRows,
      }} />
    </section>
  );
}
