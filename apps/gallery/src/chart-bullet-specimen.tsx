import { ChartShell, PrismBulletChart, type BulletItem, type ChartShellStatus } from "@ole/ui/charts";

const items: readonly BulletItem[] = [
  { id: "b1", label: "初二（2）班", sublabel: "王老师 · 42 人", actual: 88.6, target: 82 },
  { id: "b2", label: "初二（4）班", sublabel: "李老师 · 39 人", actual: 85.2, target: 82 },
  { id: "b3", label: "初二（1）班", sublabel: "陈老师 · 40 人", actual: 82.8, target: 82 },
  { id: "b4", label: "初二（5）班", sublabel: "周老师 · 41 人", actual: 79.4, target: 82 },
  { id: "b5", label: "初二（3）班", sublabel: "赵老师 · 41 人", actual: 74.1, target: 82 },
];

export default function ChartBulletSpecimen({ state = "ranking" }: { state?: string }) {
  const status: ChartShellStatus = state === "loading" ? "loading" : "ready";

  const tableColumns = [
    { key: "label", label: "班级", align: "start" as const },
    { key: "actual", label: "实际达成 (%)", align: "end" as const },
    { key: "target", label: "年级目标 (%)", align: "end" as const },
    { key: "delta", label: "较目标差值", align: "end" as const },
  ];

  const tableRows = items.map((item) => {
    const d = Number((item.actual - item.target).toFixed(1));
    return {
      label: item.label,
      actual: `${item.actual}%`,
      target: `${item.target}%`,
      delta: `${d >= 0 ? "+" : ""}${d}%`,
    };
  });

  return (
    <div
      data-stage-specimen=""
      data-visual-scope="component"
      data-chart-bullet-specimen={state}
      className="mx-auto w-full min-w-0 max-w-4xl"
    >
      <ChartShell
        title="目标达成子弹排行图"
        subtitle="八年级数学 · 各班单元达标率 vs 年级目标刻度线（82%）"
        kpiValue="3 / 5"
        kpiUnit="班已达标"
        kpiDelta={{ label: "2 个班待跟进", tone: "neutral" }}
        status={status}
        legend={[
          { id: "top", label: "优秀领先 (≥85%)", color: "var(--ole-accent-lime-ui)" },
          { id: "met", label: "已达目标 (82–84%)", color: "var(--ole-accent-blue-ui)" },
          { id: "below", label: "未达目标 (<82%)", color: "var(--ole-accent-magenta-ui)" },
        ]}
        footnote="竖向实线刻度为年级目标（82%），背景三段灰带区分待提升 / 达标 / 优秀区间。"
        tableColumns={tableColumns}
        tableRows={tableRows}
      >
        <PrismBulletChart items={items} />
      </ChartShell>
    </div>
  );
}
