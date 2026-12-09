import { useState } from "react";
import { Button } from "@ole/ui";
import { ChartShell, PrismComboChart, type ChartShellStatus } from "@ole/ui/charts";

const weeks = ["第1周", "第2周", "第3周", "第4周", "第5周", "第6周"] as const;
const gradedCounts = [128, 154, 142, 186, 174, 210] as const;
const masteryRates = [72.4, 75.8, 74.6, 80.2, 82.1, 86.4] as const;

export default function ChartComboSpecimen({ state = "weekly" }: { state?: string }) {
  const [month, setMonth] = useState(0);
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
      <section aria-label="气候双轴和缺测示例" className="mt-6 grid gap-3">
        <h3 className="text-item-title">气候双轴与联动</h3>
        <p>气温左轴、降水右轴；选择月份可同步两地。缺测不会绘成零。</p>
        <div className="flex flex-wrap gap-2"><Button size="sm" onClick={() => setMonth(1)}>选择二月</Button><span role="status">当前月份：{month + 1}月</span></div>
        <div className="grid gap-4 md:grid-cols-2">{["甲地", "乙地"].map((station, index) => <PrismComboChart key={station}
          ariaLabel={`${station}气候示例`} categories={["1月", "2月", "3月", "4月"]}
          barLabel="降水量" barValues={index ? [12, 0, 8, 20] : [8, 9, 12, 11]} barUnit="mm" barAxis="right" barDomain={[0, 20]}
          lineLabel="气温" lineValues={index ? [5, 6, 7, 9] : [3, null, 7, 9]} lineUnit="°C" lineDomain={[-10, 10]} lineInterpolation="linear"
          selectedIndex={month} onSelect={setMonth} height={230} />)}</div>
      </section>
    </div>
  );
}
