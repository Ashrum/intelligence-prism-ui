import { ChartShell, PrismRidgelineChart, type ChartShellStatus, type RidgelineGroup } from "@ole/ui/charts";

const classRidges: readonly RidgelineGroup[] = [
  {
    id: "c2",
    label: "初二（2）班",
    sublabel: "42 人 · 当前授课",
    median: 87,
    mean: 86.4,
    highlight: true,
    samples: [68, 74, 78, 80, 81, 83, 84, 85, 86, 87, 88, 89, 90, 91, 92, 93, 95, 98, 100],
  },
  {
    id: "c4",
    label: "初二（4）班",
    sublabel: "39 人",
    median: 85,
    mean: 83.8,
    samples: [55, 64, 70, 74, 77, 79, 81, 83, 84, 85, 86, 88, 89, 90, 91, 94, 96, 99],
  },
  {
    id: "c1",
    label: "初二（1）班",
    sublabel: "40 人",
    median: 84,
    mean: 82.6,
    samples: [54, 62, 68, 72, 75, 77, 79, 82, 83, 84, 86, 87, 89, 91, 93, 95, 98],
  },
  {
    id: "c3",
    label: "初二（3）班",
    sublabel: "41 人 · 两极分化",
    median: 80,
    mean: 78.2,
    samples: [46, 51, 56, 58, 63, 68, 72, 75, 79, 80, 82, 85, 87, 89, 91, 94, 97],
  },
];

export default function ChartRidgelineSpecimen({ state = "classes" }: { state?: string }) {
  const status: ChartShellStatus = state === "loading" ? "loading" : "ready";

  const tableColumns = [
    { key: "label", label: "班级", align: "start" as const },
    { key: "median", label: "中位数", align: "end" as const },
    { key: "mean", label: "平均分", align: "end" as const },
    { key: "low", label: "<60 分人数", align: "end" as const },
  ];

  const tableRows = classRidges.map((g) => ({
    label: g.label,
    median: `${g.median} 分`,
    mean: `${g.mean.toFixed(1)} 分`,
    low: `${g.samples.filter((s) => s < 60).length} 人`,
  }));

  return (
    <div
      data-stage-specimen=""
      data-visual-scope="component"
      data-chart-ridgeline-specimen={state}
      className="mx-auto w-full min-w-0 max-w-4xl"
    >
      <ChartShell
        title="班级成绩山脊密度分布"
        subtitle="八年级数学 · 核密度山脊曲线直观呈现各班成绩主峰位置、集中度与低分长尾"
        kpiValue="87"
        kpiUnit="分主峰（2班）"
        kpiDelta={{ label: "零低分预警 · 峰值最集中", tone: "positive" }}
        status={status}
        legend={[
          { id: "c2", label: "当前授课：初二（2）班", color: "var(--ole-accent-blue-ui)" },
          { id: "other", label: "年级平行班", color: "var(--ole-text-secondary)" },
          { id: "target", label: "达标基准 80 分", color: "var(--ole-accent-lime-ui)", dashed: true },
          { id: "warn", label: "<60 分预警区", color: "var(--ole-accent-magenta-ui)" },
        ]}
        footnote="现代山脊密度分布替代传统箱线图：初二（2）班峰高集中且右移，初二（3）班左尾拉长提示两极分化。"
        tableColumns={tableColumns}
        tableRows={tableRows}
      >
        <PrismRidgelineChart
          groups={classRidges}
          referenceLine={{ value: 80, label: "达标基准 80 分" }}
          ariaLabel="八年级四个班一次函数单元测验山脊密度分布图"
        />
      </ChartShell>
    </div>
  );
}
