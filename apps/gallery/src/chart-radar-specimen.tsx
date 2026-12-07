import { ToggleGroup, ToggleGroupItem } from "@ole/ui";
import { ChartShell, PrismRadarChart, seriesColor, type ChartShellStatus, type RadarSeries } from "@ole/ui/charts";
import { useEffect, useState } from "react";

type RadarView = "compare" | "single";

const competencyAxes = ["数形结合", "逻辑推理", "运算求解", "建模应用", "空间想象", "数据分析"] as const;

const allSeries: readonly RadarSeries[] = [
  { id: "class2", label: "初二（2）班 · 本次", values: [91, 84, 88, 72, 85, 89], color: "var(--ole-accent-blue-ui)" },
  { id: "grade", label: "年级均线", values: [83, 81, 84, 78, 82, 84], color: "var(--ole-text-secondary)", dashed: true },
  { id: "prev", label: "初二（2）班 · 上次月考", values: [85, 80, 84, 68, 81, 83], color: "var(--ole-accent-lime-ui)" },
];

export default function ChartRadarSpecimen({ state = "compare" }: { state?: string }) {
  const initialView: RadarView = state === "single" ? "single" : "compare";
  const [view, setView] = useState<RadarView>(initialView);
  const [hidden, setHidden] = useState<Set<string>>(() => new Set(["prev"]));

  useEffect(() => {
    if (state === "single") {
      setView("single");
      setHidden(new Set());
    } else if (state === "compare") {
      setView("compare");
      setHidden(new Set(["prev"]));
    }
  }, [state]);

  const status: ChartShellStatus = state === "loading" ? "loading" : "ready";
  const activeSeries = view === "single" ? allSeries.slice(0, 1) : allSeries;

  const legend = activeSeries.map((item, idx) => {
    const avg = item.values.reduce((a, b) => a + b, 0) / item.values.length;
    return {
      id: item.id,
      label: item.label,
      color: seriesColor(idx, item.color),
      dashed: item.dashed,
      value: `均 ${avg.toFixed(1)}`,
    };
  });

  function toggleSeries(id: string) {
    setHidden((prev) => {
      const next = new Set(prev);
      if (next.has(id)) next.delete(id);
      else if (next.size < activeSeries.length - 1) next.add(id);
      return next;
    });
  }

  const tableColumns = [
    { key: "axis", label: "学科核心素养", align: "start" as const },
    ...activeSeries.map((s) => ({ key: s.id, label: s.label, align: "end" as const })),
  ];

  const tableRows = competencyAxes.map((axis, idx) => {
    const row: Record<string, string | number> = { axis };
    for (const s of activeSeries) {
      row[s.id] = `${s.values[idx] ?? 0} 分`;
    }
    return row;
  });

  return (
    <div
      data-stage-specimen=""
      data-visual-scope="component"
      data-chart-radar-specimen={view}
      className="mx-auto w-full min-w-0 max-w-4xl"
    >
      <ChartShell
        title="学科素养多维雷达"
        subtitle="八年级数学 · 6 维核心素养达成度对比（悬停顶点或按 ← / → 逐维检视）"
        kpiValue="84.8"
        kpiUnit="综合指数"
        kpiDelta={{ label: "+4.6 较上次月考", tone: "positive" }}
        status={status}
        legend={legend}
        hiddenSeriesIds={hidden}
        onToggleSeries={view === "compare" ? toggleSeries : undefined}
        footnote="「数形结合 (91)」与「数据分析 (89)」优势突出；「建模应用 (72)」低于年级均线。"
        tableColumns={tableColumns}
        tableRows={tableRows}
        controls={
          <ToggleGroup
            variant="segmented"
            size="sm"
            aria-label="雷达图模式切换"
            value={[view]}
            onValueChange={([value]) => {
              if (value === "compare" || value === "single") {
                setView(value);
                setHidden(new Set());
              }
            }}
          >
            <ToggleGroupItem value="compare">三层对比</ToggleGroupItem>
            <ToggleGroupItem value="single">本班画像</ToggleGroupItem>
          </ToggleGroup>
        }
      >
        <PrismRadarChart
          axes={competencyAxes}
          series={activeSeries}
          hiddenSeriesIds={hidden}
          ariaLabel="八年级数学学科素养六维雷达图"
        />
      </ChartShell>
    </div>
  );
}
