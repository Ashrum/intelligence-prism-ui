import { ToggleGroup, ToggleGroupItem } from "@ole/ui";
import { ChartShell, PrismDumbbellChart, type ChartShellStatus, type DumbbellRow } from "@ole/ui/charts";
import { useState } from "react";

const rows: readonly DumbbellRow<number | null>[] = [
  { id: "d1", label: "公式法求解", before: 57.6, after: 78.4 },
  { id: "d2", label: "因式分解法", before: 52.0, after: 71.2 },
  { id: "d3", label: "二次函数与方程", before: 63.9, after: 79.5 },
  { id: "d4", label: "开口与图像变换", before: 67.4, after: 82.0 },
  { id: "d5", label: "行程建模应用", before: 68.5, after: 65.2 },
  { id: "d6", label: "圆周角定理", before: 71.6, after: null },
];

export default function ChartDumbbellSpecimen({ state = "retest" }: { state?: string }) {
  const [metric, setMetric] = useState("score");
  const errors = metric === "errors";
  const status: ChartShellStatus = state === "loading" ? "loading" : "ready";
  const readings = rows.map((row) => errors ? {
    ...row,
    before: row.before === null ? null : Number((100 - row.before).toFixed(1)),
    after: row.after === null ? null : Number((100 - row.after).toFixed(1)),
  } : row);
  const tableColumns = [
    { key: "label", label: "评价图谱诊断资产", align: "start" as const },
    { key: "before", label: "讲评前 (%)", align: "end" as const },
    { key: "after", label: "补练后 (%)", align: "end" as const },
    { key: "delta", label: "变化幅度", align: "end" as const },
  ];
  const tableRows = readings.map((row) => ({
    label: row.label,
    before: row.before?.toFixed(1) ?? null,
    after: row.after?.toFixed(1) ?? null,
    delta: row.after === null || row.before === null ? null : (row.after - row.before).toFixed(1),
  }));
  const deltas = readings.flatMap((row) => row.before === null || row.after === null ? [] : [row.after - row.before]);
  const improved = deltas.filter((delta) => errors ? delta < 0 : delta > 0).length;
  const averageChange = deltas.reduce((sum, delta) => sum + delta, 0) / deltas.length;

  return (
    <div data-stage-specimen="" data-visual-scope="component" data-chart-dumbbell-specimen={state} className="mx-auto w-full min-w-0 max-w-4xl">
      <ChartShell
        title="前后测哑铃变化图"
        subtitle="初二（2）班 · 讲评前与错题补练后"
        kpiValue={(averageChange > 0 ? "+" : "") + averageChange.toFixed(1)}
        kpiUnit="百分点平均变化"
        kpiDelta={{ label: improved + " / " + deltas.length + " 个已配对资产改善", tone: "positive" }}
        status={status}
        controls={
          <ToggleGroup variant="segmented" size="sm" aria-label="前后测指标" value={[metric]} onValueChange={([next]) => {
            if (next === "score" || next === "errors") setMetric(next);
          }}>
            <ToggleGroupItem value="score">得分率</ToggleGroupItem>
            <ToggleGroupItem value="errors">错误率</ToggleGroupItem>
          </ToggleGroup>
        }
        legend={[
          { id: "before", label: "讲评前基线", color: "var(--ole-text-muted)" },
          { id: "up", label: "改善", color: "var(--ole-accent-blue-ui)" },
          { id: "down", label: "回落", color: "var(--ole-accent-magenta-ui)" },
        ]}
        footnote={errors ? "错误率下降表示改善。缺少一侧测次时只保留已取得的点。" : "得分率上升表示改善。缺少一侧测次时只保留已取得的点。"}
        tableColumns={tableColumns}
        tableRows={tableRows}
      >
        <PrismDumbbellChart rows={readings} domain={[0, 100]} improvementDirection={errors ? "decrease" : "increase"} />
      </ChartShell>
    </div>
  );
}
