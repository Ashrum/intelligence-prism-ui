import { ToggleGroup, ToggleGroupItem } from "@ole/ui";
import { ChartShell, PrismBarChart, seriesColor, type ChartShellStatus } from "@ole/ui/charts";
import { useEffect, useState } from "react";

type DistributionView = "histogram" | "stacked" | "diverging";

const histogramCategories = ["<60", "60–69", "70–79", "80–89", "90–99", "100"] as const;
const histogramSeries = [{ id: "students", label: "学生人数", values: [2, 4, 8, 15, 11, 2] }] as const;

const stackedCategories = ["初二（1）班", "初二（2）班", "初二（3）班", "初二（4）班"] as const;
const stackedSeries = [
  { id: "excellent", label: "优秀 (≥90)", values: [34, 45, 31, 38], color: "var(--ole-accent-lime-ui)" },
  { id: "good", label: "良好 (80–89)", values: [36, 35, 38, 34], color: "var(--ole-accent-blue-ui)" },
  { id: "pass", label: "合格 (60–79)", values: [22, 16, 23, 21], color: "var(--ole-text-muted)" },
  { id: "support", label: "待提升 (<60)", values: [8, 4, 8, 7], color: "var(--ole-accent-magenta-ui)", hatched: true },
] as const;

const divergingCategories = ["纵截距识读", "斜率变化量", "解析式求解", "图像交点", "行程建模", "分段函数"] as const;
const divergingSeries = [{ id: "delta", label: "较年级均值差值", values: [8.4, -6.2, 5.1, 3.8, -7.6, 2.4] }] as const;

export default function ChartDistributionSpecimen({ state = "histogram" }: { state?: string }) {
  const initialView: DistributionView =
    state === "stacked" || state === "diverging" ? state : "histogram";
  const [view, setView] = useState<DistributionView>(initialView);
  const [hidden, setHidden] = useState<Set<string>>(() => new Set());

  useEffect(() => {
    if (state === "histogram" || state === "stacked" || state === "diverging") {
      setView(state);
      setHidden(new Set());
    }
  }, [state]);

  const status: ChartShellStatus = state === "loading" ? "loading" : "ready";

  const activeConfig =
    view === "stacked"
      ? {
          title: "各班成绩分层占比",
          subtitle: "八年级数学 · 一次函数单元测验（待提升层级支持色弱友好斜纹编码）",
          kpiValue: "80.0",
          kpiUnit: "% 优良率",
          kpiDelta: { label: "初二（2）班领先", tone: "positive" as const },
          mode: "stacked" as const,
          sequential: false,
          unit: "%",
          categories: stackedCategories,
          series: stackedSeries,
          footnote: "点击图例可筛选层级；斜纹编码遵循 Smart Prism 无障碍规范。",
        }
      : view === "diverging"
        ? {
            title: "评价图谱诊断资产 · 较年级差值",
            subtitle: "初二（2）班各项诊断资产得分率与年级均值的正负偏差",
            kpiValue: "+1.0",
            kpiUnit: "% 综合领先",
            kpiDelta: { label: "2 项需讲评补强", tone: "neutral" as const },
            mode: "diverging" as const,
            sequential: false,
            unit: "%",
            categories: divergingCategories,
            series: divergingSeries,
            footnote: "负向突出项「行程建模 (-7.6%)」「斜率变化量 (-6.2%)」建议优先纳入课堂讲评。",
          }
        : {
            title: "成绩分数段分布",
            subtitle: "初二（2）班 · 42 份已批阅答卷（连续色阶编码）",
            kpiValue: "86.4",
            kpiUnit: "分中位",
            kpiDelta: { label: "80 分以上占 66.7%", tone: "positive" as const },
            mode: "grouped" as const,
            sequential: true,
            unit: "人",
            categories: histogramCategories,
            series: histogramSeries,
            footnote: "采用 Sequential 连续色阶表现区间密度，悬停柱体查看精确人数。",
          };

  const legend =
    view === "stacked"
      ? stackedSeries.map((s, idx) => ({ id: s.id, label: s.label, color: seriesColor(idx, s.color) }))
      : undefined;

  const tableColumns = [
    { key: "category", label: view === "diverging" ? "诊断资产" : view === "stacked" ? "班级" : "分数段", align: "start" as const },
    ...activeConfig.series.map((s) => ({
      key: s.id,
      label: `${s.label} (${activeConfig.unit})`,
      align: "end" as const,
    })),
  ];

  const tableRows = activeConfig.categories.map((cat, idx) => {
    const row: Record<string, string | number> = { category: cat };
    for (const s of activeConfig.series) {
      const val = s.values[idx] ?? 0;
      row[s.id] = view === "diverging" && val > 0 ? `+${val}` : val;
    }
    return row;
  });

  function toggleSeries(id: string) {
    setHidden((prev) => {
      const next = new Set(prev);
      if (next.has(id)) next.delete(id);
      else if (next.size < activeConfig.series.length - 1) next.add(id);
      return next;
    });
  }

  return (
    <div
      data-stage-specimen=""
      data-visual-scope="component"
      data-chart-distribution-specimen={view}
      className="mx-auto w-full min-w-0 max-w-4xl"
    >
      <ChartShell
        title={activeConfig.title}
        subtitle={activeConfig.subtitle}
        kpiValue={activeConfig.kpiValue}
        kpiUnit={activeConfig.kpiUnit}
        kpiDelta={activeConfig.kpiDelta}
        status={status}
        legend={legend}
        hiddenSeriesIds={hidden}
        onToggleSeries={view === "stacked" ? toggleSeries : undefined}
        footnote={activeConfig.footnote}
        tableColumns={tableColumns}
        tableRows={tableRows}
        controls={
          <ToggleGroup
            variant="segmented"
            size="sm"
            aria-label="分布图模式切换"
            value={[view]}
            onValueChange={([value]) => {
              if (value === "histogram" || value === "stacked" || value === "diverging") {
                setView(value);
                setHidden(new Set());
              }
            }}
          >
            <ToggleGroupItem value="histogram">分数段</ToggleGroupItem>
            <ToggleGroupItem value="stacked">分层占比</ToggleGroupItem>
            <ToggleGroupItem value="diverging">正负差值</ToggleGroupItem>
          </ToggleGroup>
        }
      >
        {view === "histogram" && <section aria-label="分数段目标线示例" className="space-y-2">
          <h3 className="text-ui-action">分数段与目标线</h3>
          <PrismBarChart categories={["0–30", "30–60", "60–90", "90–100"]}
            series={[{ id: "people", label: "人数", values: [3, null, 0, 12] }]}
            categoryReferences={[{ id: "pass", label: "及格线 60 分", position: 0.5, color: "var(--ole-accent-blue-ui)" },
              { id: "excellent", label: "优秀线 90 分", position: 0.75, color: "var(--ole-accent-lime-ui)" }]}
            yDomain={[0, 12]} valueLabelFormatter={(value) => value === 0 ? "" : String(value)} unit="人"
            ariaLabel="分数段人数与目标线" />
        </section>}
        <PrismBarChart
          categories={activeConfig.categories}
          series={activeConfig.series}
          mode={activeConfig.mode}
          sequential={activeConfig.sequential}
          hiddenSeriesIds={hidden}
          unit={activeConfig.unit}
          ariaLabel={activeConfig.title}
        />
      </ChartShell>
    </div>
  );
}
