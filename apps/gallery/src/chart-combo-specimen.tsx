import { ChartShell, PrismComboChart, type ChartShellStatus } from "@ole/ui/charts";

const weeks = ["第1周", "第2周", "第3周", "第4周", "第5周", "第6周"] as const;
const gradedCounts = [128, 154, 142, 186, 174, 210] as const;
const masteryRates = [72.4, 75.8, 74.6, 80.2, 82.1, 86.4] as const;

export default function ChartComboSpecimen({ state = "weekly" }: { state?: string }) {
  const status: ChartShellStatus = state === "loading" ? "loading" : "ready";

  const tableColumns = [
    { key: "week", label: "教学周", align: "start" as const },
    { key: "count", label: "批阅答卷量 (份)", align: "end" as const },
    { key: "rate", label: "平均得分率 (%)", align: "end" as const },
  ];

  const tableRows = weeks.map((week, idx) => ({
    week,
    count: gradedCounts[idx]!,
    rate: `${masteryRates[idx]!.toFixed(1)}%`,
  }));

  return (
    <div
      data-stage-specimen=""
      data-visual-scope="component"
      data-chart-combo-specimen={state}
      className="mx-auto w-full min-w-0 max-w-4xl"
    >
      <ChartShell
        title="柱线双轴组合图 · 练习量与得分率"
        subtitle="八年级数学 · 每周批阅答卷份数（左轴曜蓝柱）× 平均得分率（右轴青柠折线）"
        kpiValue="994"
        kpiUnit="份累计批阅"
        kpiDelta={{ label: "得分率升至 86.4%", tone: "positive" }}
        status={status}
        legend={[
          { id: "bars", label: "周批阅份数（左轴）", color: "var(--ole-accent-blue-ui)", value: "210 份" },
          { id: "line", label: "平均得分率（右轴）", color: "var(--ole-accent-lime-ui)", value: "86.4%" },
        ]}
        footnote="悬停任意教学周查看双轴同步读数；支持浅/深色画布自适应。"
        tableColumns={tableColumns}
        tableRows={tableRows}
      >
        <PrismComboChart
          categories={weeks}
          barLabel="周批阅份数"
          barValues={gradedCounts}
          barUnit=" 份"
          lineLabel="平均得分率"
          lineValues={masteryRates}
          lineUnit="%"
        />
      </ChartShell>
    </div>
  );
}
