import { ChartShell, PrismDumbbellChart, type ChartShellStatus, type DumbbellRow } from "@ole/ui/charts";

const rows: readonly DumbbellRow[] = [
  { id: "d1", label: "公式法求解", before: 57.6, after: 78.4 },
  { id: "d2", label: "因式分解法", before: 52.0, after: 71.2 },
  { id: "d3", label: "二次函数与方程", before: 63.9, after: 79.5 },
  { id: "d4", label: "开口与图像变换", before: 67.4, after: 82.0 },
  { id: "d5", label: "行程建模应用", before: 68.5, after: 65.2 },
  { id: "d6", label: "圆周角定理", before: 71.6, after: 84.8 },
];

export default function ChartDumbbellSpecimen({ state = "retest" }: { state?: string }) {
  const status: ChartShellStatus = state === "loading" ? "loading" : "ready";

  const tableColumns = [
    { key: "label", label: "评价图谱诊断资产", align: "start" as const },
    { key: "before", label: "讲评前 (%)", align: "end" as const },
    { key: "after", label: "补练后 (%)", align: "end" as const },
    { key: "delta", label: "变化幅度", align: "end" as const },
  ];

  const tableRows = rows.map((r) => {
    const d = Number((r.after - r.before).toFixed(1));
    return {
      label: r.label,
      before: r.before.toFixed(1),
      after: r.after.toFixed(1),
      delta: `${d >= 0 ? "+" : ""}${d}%`,
    };
  });

  return (
    <div
      data-stage-specimen=""
      data-visual-scope="component"
      data-chart-dumbbell-specimen={state}
      className="mx-auto w-full min-w-0 max-w-4xl"
    >
      <ChartShell
        title="前后测哑铃变化图"
        subtitle="初二（2）班 · 讲评前 vs 错题补练后（曜蓝表示显著提升，曜紫红预警回落项）"
        kpiValue="+13.4"
        kpiUnit="% 平均跃升"
        kpiDelta={{ label: "5 / 6 项显著补回", tone: "positive" }}
        status={status}
        legend={[
          { id: "before", label: "讲评前基线", color: "var(--ole-text-muted)" },
          { id: "up", label: "补练后提升", color: "var(--ole-accent-blue-ui)" },
          { id: "down", label: "补练后回落预警", color: "var(--ole-accent-magenta-ui)" },
        ]}
        footnote="「公式法求解 (+20.8%)」补回效果最佳；「行程建模应用 (-3.3%)」需二次讲评。"
        tableColumns={tableColumns}
        tableRows={tableRows}
      >
        <PrismDumbbellChart rows={rows} />
      </ChartShell>
    </div>
  );
}
