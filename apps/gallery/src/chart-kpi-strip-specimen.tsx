import { PrismSparkStat, PrismSparkStatGrid } from "@ole/ui/charts";

const kpiCards = [
  {
    label: "班级均分",
    value: "86.4",
    unit: "分",
    delta: { label: "+3.8 分", tone: "positive" as const },
    meta: "高于年级 +2.9",
    variant: "area" as const,
    seriesIndex: 0,
    valueFormatter: (v: number) => v.toFixed(1),
    data: [
      { label: "周练一", value: 78.2 },
      { label: "周练二", value: 80.5 },
      { label: "月考一", value: 82.1 },
      { label: "周练三", value: 83.6 },
      { label: "期中模拟", value: 82.6 },
      { label: "一次函数测验", value: 86.4 },
    ],
  },
  {
    label: "错因补回率",
    value: "84.2",
    unit: "%",
    delta: { label: "+6.5%", tone: "positive" as const },
    meta: "32 / 38 项次",
    variant: "bar" as const,
    seriesIndex: 2,
    valueFormatter: (v: number) => v.toFixed(1),
    data: [
      { label: "周练一", value: 68.0 },
      { label: "周练二", value: 72.4 },
      { label: "月考一", value: 74.8 },
      { label: "周练三", value: 77.7 },
      { label: "期中模拟", value: 79.1 },
      { label: "一次函数测验", value: 84.2 },
    ],
  },
  {
    label: "实考人数",
    value: "42",
    unit: "人",
    delta: { label: "100% 实考", tone: "neutral" as const },
    meta: "初二（2）班",
    variant: "bar" as const,
    seriesIndex: 4,
    data: [
      { label: "周练一", value: 41 },
      { label: "周练二", value: 42 },
      { label: "月考一", value: 40 },
      { label: "周练三", value: 41 },
      { label: "期中模拟", value: 42 },
      { label: "一次函数测验", value: 42 },
    ],
  },
  {
    label: "待复核题次",
    value: "6",
    unit: "题次",
    delta: { label: "-4 题次", tone: "positive" as const },
    meta: "AI 批阅异常",
    variant: "area" as const,
    seriesIndex: 1,
    data: [
      { label: "周练一", value: 18 },
      { label: "周练二", value: 15 },
      { label: "月考一", value: 14 },
      { label: "周练三", value: 11 },
      { label: "期中模拟", value: 10 },
      { label: "一次函数测验", value: 6 },
    ],
  },
] as const;

export default function ChartKpiStripSpecimen({ state = "overview" }: { state?: string }) {
  const loading = state === "loading";
  const compact = state === "compact";

  return (
    <section
      aria-label="教研学情指标卡带"
      data-stage-specimen=""
      data-visual-scope="component"
      data-chart-kpi-specimen={state}
      className={compact ? "mx-auto w-full min-w-0 max-w-2xl" : "mx-auto w-full min-w-0 max-w-5xl"}
    >
      <PrismSparkStatGrid className={compact ? "lg:grid-cols-2" : undefined}>
        {kpiCards.map((card) => (
          <PrismSparkStat key={card.label} {...card} loading={loading} />
        ))}
      </PrismSparkStatGrid>
    </section>
  );
}
