import { Button, ToggleGroup, ToggleGroupItem } from "@ole/ui";
import { ChartShell, PrismAreaLineChart, seriesColor, type AreaLineCategory, type ChartShellStatus } from "@ole/ui/charts";
import { useState } from "react";

type MetricKey = "average" | "excellent" | "mastery";

const assessments = [
  { id: "week-1", label: "周练一" },
  { id: "week-2", label: "周练二" },
  { id: "month-1", label: "月考一" },
  { id: "week-3", label: "周练三" },
  { id: "midterm", label: "期中模拟" },
  { id: "linear", label: "一次函数测验", comparable: false },
] as const satisfies readonly AreaLineCategory[];

const metricConfigs: Record<
  MetricKey,
  {
    label: string;
    unit: string;
    kpiValue: string;
    delta: { label: string; tone: "positive" | "negative" | "neutral" };
    reference: { value: number; label: string };
    domain: readonly [number, number];
    classValues: readonly (number | null)[];
    gradeValues: readonly (number | null)[];
  }
> = {
  average: {
    label: "班级均分",
    unit: "分",
    kpiValue: "86.4",
    delta: { label: "+3.8 分", tone: "positive" },
    reference: { value: 80, label: "达标基准 80 分" },
    domain: [70, 95],
    classValues: [78.2, 80.5, null, 83.6, 82.6, 86.4],
    gradeValues: [77.8, 79.0, null, 81.2, 81.9, 83.5],
  },
  excellent: {
    label: "优秀率",
    unit: "%",
    kpiValue: "45.2",
    delta: { label: "+7.1%", tone: "positive" },
    reference: { value: 40, label: "目标线 40%" },
    domain: [0, 55],
    classValues: [28.6, 33.3, 0, 38.1, 38.1, 45.2],
    gradeValues: [29.0, 31.2, 33.5, 34.8, 36.0, 39.4],
  },
  mastery: {
    label: "诊断资产得分率",
    unit: "%",
    kpiValue: "84.6",
    delta: { label: "+5.4%", tone: "positive" },
    reference: { value: 85, label: "熟练线 85%" },
    domain: [65, 95],
    classValues: [72.4, 75.8, 77.2, 79.5, 79.2, 84.6],
    gradeValues: [73.0, 74.6, 76.0, 77.4, 78.5, 81.2],
  },
};

export default function ChartTrendSpecimen({ state = "ready" }: { state?: string }) {
  const [selected, setSelected] = useState<string | null>(null);
  const [metric, setMetric] = useState<MetricKey>("average");
  const [hidden, setHidden] = useState<Set<string>>(() => new Set());
  const [retried, setRetried] = useState(false);

  const status: ChartShellStatus =
    state === "loading" ? "loading" : state === "empty" ? "empty" : state === "error" && !retried ? "error" : "ready";

  const config = metricConfigs[metric];
  const series = [
    { id: "class2", label: "初二（2）班", values: config.classValues, color: "var(--ole-accent-blue-ui)", area: true },
    { id: "grade", label: "年级均线", values: config.gradeValues, color: "var(--ole-text-secondary)", dashed: true },
  ] as const;

  const legend = series.map((item, idx) => ({
    id: item.id,
    label: item.label,
    color: seriesColor(idx, item.color),
    dashed: "dashed" in item ? item.dashed : false,
    value: `${item.values[item.values.length - 1]!.toFixed(1)}${config.unit}`,
  }));

  function toggleSeries(id: string) {
    setHidden((prev) => {
      const next = new Set(prev);
      if (next.has(id)) {
        next.delete(id);
      } else if (next.size < series.length - 1) {
        next.add(id);
      }
      return next;
    });
  }

  const tableColumns = [
    { key: "exam", label: "阶段测评", align: "start" as const },
    { key: "class2", label: `初二（2）班 (${config.unit})`, align: "end" as const },
    { key: "grade", label: `年级均线 (${config.unit})`, align: "end" as const },
    { key: "diff", label: "较年级差值", align: "end" as const },
  ];

  const tableRows = assessments.map((exam, idx) => {
    const c = config.classValues[idx];
    const g = config.gradeValues[idx];
    const diff = c != null && g != null ? c - g : null;
    return {
      exam: "comparable" in exam && !exam.comparable ? exam.label + " · 不可比" : exam.label,
      class2: c?.toFixed(1) ?? null,
      grade: g?.toFixed(1) ?? null,
      diff: "comparable" in exam && !exam.comparable ? "不可比" : diff === null ? null :
        (diff >= 0 ? "+" : "") + diff.toFixed(1) + config.unit,
    };
  });

  return (
    <div
      data-stage-specimen=""
      data-visual-scope="component"
      data-chart-trend-specimen={state}
      className="mx-auto w-full min-w-0 max-w-4xl"
    >
      <ChartShell
        title="学情趋势与均分对比"
        subtitle="八年级数学 · 近 6 次阶段测评追踪（方向键预览、Enter 或空格锁定）"
        kpiValue={config.kpiValue}
        kpiUnit={config.unit}
        kpiDelta={config.delta}
        status={status}
        onRetry={() => setRetried(true)}
        legend={legend}
        hiddenSeriesIds={hidden}
        onToggleSeries={toggleSeries}
        footnote="断线对应缺失读数，菱形标记不可比专题测次。图表与明细表共用同一锁定。"
        tableColumns={tableColumns}
        tableRows={tableRows}
        getTableRowAction={(_, index) => {
          const exam = assessments[index]!;
          const locked = selected === exam.id;
          return {
            id: exam.id,
            label: locked ? "解除锁定" : "锁定测次",
            accessibleLabel: (locked ? "解除锁定 " : "锁定 ") + exam.label,
            selected: locked,
            onAction: () => setSelected(locked ? null : exam.id),
          };
        }}
        controls={
          <>
          <ToggleGroup
            variant="segmented"
            size="sm"
            aria-label="学情指标切换"
            value={[metric]}
            onValueChange={([value]) => {
              if (value === "average" || value === "excellent" || value === "mastery") setMetric(value);
            }}
          >
            <ToggleGroupItem value="average">均分</ToggleGroupItem>
            <ToggleGroupItem value="excellent">优秀率</ToggleGroupItem>
            <ToggleGroupItem value="mastery">得分率</ToggleGroupItem>
          </ToggleGroup>
          <Button variant="outline" size="sm" aria-disabled={selected === null || undefined} onClick={() => setSelected(null)}>
            解除测次锁定
          </Button>
          </>
        }
      >
        <section className="space-y-2" aria-label="紧凑趋势示例">
          <h3 className="text-ui-action">紧凑趋势</h3>
          <PrismAreaLineChart variant="spark" categories={[{ id: "a", label: "第一次", detail: "均分 60 / 100" }, { id: "b", label: "第二次", detail: "均分 75 / 100" }]}
            series={[{ id: "class", label: "得分率", values: [60, 75] }]} yDomain={[50, 90]}
            referenceLine={{ label: "目标线", value: 70 }} unit="%" ariaLabel="班级得分趋势" />
        </section>
        <PrismAreaLineChart
          categories={assessments}
          selectedCategoryId={selected}
          onSelectCategory={setSelected}
          series={series}
          hiddenSeriesIds={hidden}
          referenceLine={config.reference}
          unit={config.unit}
          yDomain={config.domain}
          ariaLabel={`八年级数学${config.label}趋势图`}
        />
      </ChartShell>
    </div>
  );
}
