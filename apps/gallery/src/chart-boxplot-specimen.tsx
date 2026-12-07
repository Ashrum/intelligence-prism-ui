import { ChartShell, PrismBoxPlotChart, type BoxPlotGroup, type ChartShellStatus } from "@ole/ui/charts";

const classBoxes: readonly BoxPlotGroup[] = [
  { id: "c1", label: "初二（1）班", min: 62, q1: 76, median: 84, q3: 91, max: 98, outliers: [54] },
  { id: "c2", label: "初二（2）班", min: 68, q1: 81, median: 87, q3: 93, max: 100, highlight: true },
  { id: "c3", label: "初二（3）班", min: 58, q1: 72, median: 81, q3: 89, max: 97, outliers: [46, 51] },
  { id: "c4", label: "初二（4）班", min: 64, q1: 77, median: 85, q3: 91, max: 99, outliers: [55] },
];

export default function ChartBoxPlotSpecimen({ state = "classes" }: { state?: string }) {
  const status: ChartShellStatus = state === "loading" ? "loading" : "ready";

  const tableColumns = [
    { key: "label", label: "班级", align: "start" as const },
    { key: "min", label: "最低分", align: "end" as const },
    { key: "q1", label: "Q1 (25%)", align: "end" as const },
    { key: "median", label: "中位数", align: "end" as const },
    { key: "q3", label: "Q3 (75%)", align: "end" as const },
    { key: "max", label: "最高分", align: "end" as const },
    { key: "iqr", label: "四分位距 IQR", align: "end" as const },
  ];

  const tableRows = classBoxes.map((g) => ({
    label: g.label,
    min: g.min,
    q1: g.q1,
    median: g.median,
    q3: g.q3,
    max: g.max,
    iqr: g.q3 - g.q1,
  }));

  return (
    <div
      data-stage-specimen=""
      data-visual-scope="component"
      data-chart-boxplot-specimen={state}
      className="mx-auto w-full min-w-0 max-w-4xl"
    >
      <ChartShell
        title="班级成绩箱线分布对比"
        subtitle="八年级数学 · 一次函数单元测验（识别中位数差异、四分位离散度与离群低分点）"
        kpiValue="87"
        kpiUnit="分中位（2班）"
        kpiDelta={{ label: "IQR 仅 12 分 · 最稳定", tone: "positive" }}
        status={status}
        legend={[
          { id: "c2", label: "当前关注：初二（2）班", color: "var(--ole-accent-blue-ui)" },
          { id: "other", label: "年级平行班", color: "var(--ole-text-secondary)" },
          { id: "outlier", label: "离群低分预警点", color: "var(--ole-accent-magenta-ui)" },
        ]}
        footnote="曜蓝高亮当前授课班级，曜紫红圆点标记需重点跟进的离群低分答卷。"
        tableColumns={tableColumns}
        tableRows={tableRows}
      >
        <PrismBoxPlotChart
          groups={classBoxes}
          yDomain={[40, 100]}
          referenceLine={{ value: 80, label: "达标基准 80 分" }}
          ariaLabel="八年级四个班一次函数单元测验成绩箱线分布图"
        />
      </ChartShell>
    </div>
  );
}
