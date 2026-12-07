import { ChartShell, PrismBoxPlotChart, type BoxPlotGroup, type ChartShellStatus } from "@ole/ui/charts";

const classBoxes: readonly BoxPlotGroup[] = [
  {
    id: "c1", label: "初二（1）班", min: 62, q1: 76, median: 84, q3: 91, max: 98, outliers: [54],
    samples: [62, 68, 72, 76, 78, 81, 83, 84, 86, 88, 90, 91, 94, 98],
  },
  {
    id: "c2", label: "初二（2）班", min: 68, q1: 81, median: 87, q3: 93, max: 100, highlight: true,
    samples: [68, 74, 78, 81, 83, 85, 86, 87, 89, 91, 92, 93, 96, 100],
  },
  {
    id: "c3", label: "初二（3）班", min: 58, q1: 72, median: 81, q3: 89, max: 97, outliers: [46, 51],
    samples: [58, 64, 69, 72, 75, 78, 80, 81, 84, 86, 88, 89, 93, 97],
  },
  {
    id: "c4", label: "初二（4）班", min: 64, q1: 77, median: 85, q3: 91, max: 99, outliers: [55],
    samples: [64, 70, 74, 77, 79, 82, 84, 85, 87, 89, 90, 91, 95, 99],
  },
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
        title="班级成绩蜂群区间分布"
        subtitle="八年级数学 · 区间胶囊（Q1–Q3）叠加真实学生蜂群散点，一眼识别聚集度与掉队个体"
        kpiValue="87"
        kpiUnit="分中位（2班）"
        kpiDelta={{ label: "核心区间 81–93 分 · 最稳健", tone: "positive" }}
        status={status}
        legend={[
          { id: "c2", label: "当前授课：初二（2）班", color: "var(--ole-accent-blue-ui)" },
          { id: "top", label: "优秀学生 (≥90)", color: "var(--ole-accent-lime-ui)" },
          { id: "outlier", label: "离群低分预警 (<60)", color: "var(--ole-accent-magenta-ui)" },
        ]}
        footnote="现代蜂群散点 + 区间胶囊替代传统教科书须线箱体，兼顾统计严谨性与一线教师直觉。"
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
