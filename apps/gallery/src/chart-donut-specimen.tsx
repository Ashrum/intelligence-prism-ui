import { ToggleGroup, ToggleGroupItem } from "@ole/ui";
import { ChartShell, ProgressRing, PrismDonutChart, type ChartShellStatus, type DonutSlice } from "@ole/ui/charts";
import { useEffect, useState } from "react";

type DonutMode = "misconception" | "question-type";

const misconceptionSlices: readonly DonutSlice[] = [
  { id: "m1", label: "行程建模起点未归零", value: 16, color: "var(--ole-accent-magenta-ui)" },
  { id: "m2", label: "斜率增量分子分母倒置", value: 11, color: "var(--ole-accent-blue-ui)" },
  { id: "m3", label: "分段端点定义域漏判", value: 7, color: "var(--ole-accent-lime-ui)" },
  { id: "m4", label: "横纵截距概念混淆", value: 4, color: "var(--ole-text-secondary)" },
];

const questionTypeSlices: readonly DonutSlice[] = [
  { id: "q1", label: "解答题（建模与综合）", value: 48, color: "var(--ole-accent-blue-ui)" },
  { id: "q2", label: "选择题（概念与读图）", value: 24, color: "var(--ole-accent-lime-ui)" },
  { id: "q3", label: "填空题（解析式求解）", value: 18, color: "var(--ole-text-secondary)" },
  { id: "q4", label: "易错压轴附加问", value: 10, color: "var(--ole-accent-magenta-ui)" },
];

export default function ChartDonutSpecimen({ state = "misconception" }: { state?: string }) {
  const initialMode: DonutMode = state === "question-type" ? "question-type" : "misconception";
  const [mode, setMode] = useState<DonutMode>(initialMode);
  const [layout, setLayout] = useState<"bar" | "donut">("bar");

  useEffect(() => {
    if (state === "misconception" || state === "question-type") setMode(state);
  }, [state]);

  const status: ChartShellStatus = state === "loading" ? "loading" : "ready";
  const isMisconception = mode === "misconception";
  const slices = isMisconception ? misconceptionSlices : questionTypeSlices;
  const unit = isMisconception ? " 题次" : " 分";
  const total = slices.reduce((sum, s) => sum + s.value, 0);

  const tableColumns = [
    { key: "label", label: isMisconception ? "错因模式" : "题型类别", align: "start" as const },
    { key: "value", label: isMisconception ? "出现题次" : "分值", align: "end" as const },
    { key: "share", label: "占比", align: "end" as const },
  ];

  const tableRows = slices.map((s) => ({
    label: s.label,
    value: `${s.value}${unit}`,
    share: `${((s.value / total) * 100).toFixed(1)}%`,
  }));

  if (state === "progress") return <ProgressRingExample />;

  return (
    <div
      data-stage-specimen=""
      data-visual-scope="component"
      data-chart-donut-specimen={mode}
      className="mx-auto w-full min-w-0 max-w-4xl"
    >
      <ChartShell
        title={isMisconception ? "错因模式归因分布" : "试卷题型分值占比"}
        subtitle={
          isMisconception
            ? "初二（2）班 · 一次函数单元测验 38 项次典型错因结构"
            : "八年级数学 · 一次函数单元测验 100 分卷面结构"
        }
        kpiValue={isMisconception ? "42.1%" : "48 分"}
        kpiUnit={isMisconception ? "首要错因占比" : "解答题权重"}
        kpiDelta={{ label: isMisconception ? "优先讲评行程建模" : "结构均衡", tone: isMisconception ? "neutral" : "positive" }}
        status={status}
        footnote="悬停扇区或右侧明细项，中心读数即时联动切换。"
        tableColumns={tableColumns}
        tableRows={tableRows}
        controls={
          <div className="flex flex-wrap items-center gap-2">
            <ToggleGroup
              variant="segmented"
              size="sm"
              aria-label="展示形态切换"
              value={[layout]}
              onValueChange={([value]) => {
                if (value === "bar" || value === "donut") setLayout(value);
              }}
            >
              <ToggleGroupItem value="bar">分段占比条</ToggleGroupItem>
              <ToggleGroupItem value="donut">现代环</ToggleGroupItem>
            </ToggleGroup>
            <ToggleGroup
              variant="segmented"
              size="sm"
              aria-label="环形图维度切换"
              value={[mode]}
              onValueChange={([value]) => {
                if (value === "misconception" || value === "question-type") setMode(value);
              }}
            >
              <ToggleGroupItem value="misconception">错因归因</ToggleGroupItem>
              <ToggleGroupItem value="question-type">题型占比</ToggleGroupItem>
            </ToggleGroup>
          </div>
        }
      >
        <PrismDonutChart
          slices={slices}
          layout={layout}
          totalLabel={isMisconception ? "错因总计" : "试卷满分"}
          unit={unit}
          ariaLabel={isMisconception ? "错因模式归因构成图" : "试卷题型分值占比构成图"}
        />
      </ChartShell>
    </div>
  );
}

function ProgressRingExample() {
  return <div data-stage-specimen="" data-visual-scope="component" className="mx-auto w-full min-w-0 max-w-4xl">
    <ChartShell title="批阅与用量" subtitle="有明确上限时显示比例，无上限时保留实际次数。">
      <div className="flex flex-wrap justify-around gap-6 py-5">
        {[
          {label:"答卷批阅", value:28, max:35, unit:"份"},
          {label:"已完成复核", value:12, max:12, unit:"份"},
          {label:"超出预算", value:105, max:100, unit:"次"},
          {label:"未设上限", value:46, max:null, unit:"次"},
        ].map(({ label, value, max, unit }) => <div key={label} className="grid justify-items-center gap-2 text-ui-body">
          <ProgressRing ariaLabel={label} value={value} max={max} unit={unit} size={84} />
          <strong>{label}</strong><span className="text-ui-meta text-muted-foreground">{value}{max ? " / " + max : ""} {unit}</span>
        </div>)}
      </div>
    </ChartShell>
  </div>;
}
