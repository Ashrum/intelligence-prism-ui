import { useState } from "react";
import { ChartShell, PrismTreemapChart, type ChartShellStatus, type TreemapNode } from "@ole/ui/charts";

const nodes: readonly TreemapNode[] = [
  {
    id: "focus",
    label: "重点关注",
    shortLabel: "重点关注",
    color: "var(--ole-accent-magenta-ui)",
    children: [
      { id: "support", label: "需优先支持", shortLabel: "优先支持", value: 2, color: "var(--ole-accent-magenta-ui)", emphasis: true },
      { id: "drop", label: "近期回落", shortLabel: "近期回落", value: 8, color: "var(--ole-feedback-warning-ui)" },
      { id: "below", label: "仍低于预期", shortLabel: "低于预期", value: 3, color: "var(--ole-feedback-danger-ui)" },
    ],
  },
  {
    id: "watch",
    label: "待观察与缺测",
    shortLabel: "待观察",
    color: "var(--ole-accent-blue-ui)",
    children: [
      { id: "verifying_ok", label: "待复测验证", shortLabel: "待验证", value: 4, color: "var(--ole-accent-blue-ui)" },
      { id: "insufficient", label: "数据不足", shortLabel: "数据不足", value: 6, color: "var(--ole-text-secondary)" },
    ],
  },
  {
    id: "steady",
    label: "稳态良好",
    shortLabel: "稳态良好",
    color: "var(--ole-feedback-success-ui)",
    children: [
      { id: "steady_ok", label: "稳态良好", shortLabel: "稳态良好", value: 22, color: "var(--ole-feedback-success-ui)" },
    ],
  },
];

export default function ChartTreemapSpecimen({ state = "triage" }: { state?: string }) {
  const status: ChartShellStatus = state === "loading" ? "loading" : "ready";
  const [selectedId, setSelectedId] = useState<string | null>("focus");

  return (
    <div
      data-stage-specimen=""
      data-visual-scope="component"
      data-chart-treemap-specimen={state}
      className="mx-auto w-full min-w-0 max-w-3xl"
    >
      <ChartShell
        variant="plain"
        title="学生关注优先级矩形树图"
        subtitle="九年级（1）班 · 45 名学生"
        kpiValue="13 / 45"
        kpiUnit="人重点关注"
        kpiDelta={{ label: "2 人需优先支持", tone: "negative" }}
        status={status}
        footnote="色块面积对应学生人数。悬浮可查看人数及占比，点击色块可突出对应分组或子项。"
      >
        <PrismTreemapChart
          nodes={nodes}
          selectedId={selectedId}
          onSelect={(node) => setSelectedId((prev) => (prev === node.id ? "focus" : node.id))}
          unit="人"
          height={230}
        />
      </ChartShell>
    </div>
  );
}
