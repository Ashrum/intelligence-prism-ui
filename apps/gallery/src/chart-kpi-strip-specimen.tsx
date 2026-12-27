import { useState } from "react";
import { ToggleGroup, ToggleGroupItem } from "@ole/ui";
import { PrismSparkStat, PrismSparkStatGrid, MetricStrip } from "@ole/ui/charts";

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
    seriesIndex: 1,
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
    seriesIndex: 3,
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
    seriesIndex: 2,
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
  if (state === "strip") return <ReviewMetrics />;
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

function ReviewMetrics() {
  const [week, setWeek] = useState("current");
  const [loading, setLoading] = useState(false);
  const current = week === "current";
  const anomalies = current ? 2 : 3, suggestions = current ? 7 : 4;
  return <section data-stage-specimen="" data-visual-scope="component" className="mx-auto grid w-full min-w-0 max-w-3xl gap-4">
    <div className="flex flex-wrap items-center justify-between gap-2">
      <h3 className="text-ui-body font-semibold">第 8 题 · 复核进度</h3>
      <ToggleGroup aria-label="测验" size="sm" value={[week]} multiple={false}
        onValueChange={([id]) => { if (id) setWeek(id); }}>
        <ToggleGroupItem value="previous">上周测验</ToggleGroupItem>
        <ToggleGroupItem value="current">本周测验</ToggleGroupItem>
      </ToggleGroup>
    </div>
    <MetricStrip loading={loading} ariaLabel={current ? "本周复核概览" : "上周复核概览"} metrics={[
      { id: "total", label: "答卷", value: 36, unit: "份" },
      { id: "done", label: "已核定", value: 36 - anomalies - suggestions, unit: "份" },
      { id: "suggestions", label: "AI 建议", value: suggestions, unit: "份", tone: "accent" },
      { id: "exceptions", label: "待处理异常", value: anomalies, unit: "份", tone: "negative" },
    ]} />
    <footer role="group" aria-label="演示控制" className="flex flex-wrap items-center justify-between gap-2">
      <span className="text-ui-meta text-(--ole-text-secondary)">演示状态</span>
      <ToggleGroup variant="segmented" size="sm" aria-label="指标显示状态" value={[loading ? "loading" : "ready"]}
        onValueChange={([value]) => { if (value) setLoading(value === "loading"); }}>
        <ToggleGroupItem value="loading">加载占位</ToggleGroupItem>
        <ToggleGroupItem value="ready">加载完成</ToggleGroupItem>
      </ToggleGroup>
    </footer>
  </section>;
}
