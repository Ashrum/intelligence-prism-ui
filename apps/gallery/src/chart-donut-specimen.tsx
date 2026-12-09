import { ToggleGroup, ToggleGroupItem } from "@ole/ui";
import { ChartShell, PrismDonutChart, PrismSegmentedBar, type ChartShellStatus, type DonutSlice } from "@ole/ui/charts";
import { useEffect, useState } from "react";

type DonutMode = "misconception" | "question-type";

const misconceptionSlices: readonly DonutSlice[] = [
  { id: "m1", label: "行程建模起点未归零", value: 16, color: "var(--ole-accent-magenta-ui)" },
  { id: "m2", label: "斜率增量分子分母倒置", value: 11, color: "var(--ole-accent-blue-ui)" },
  { id: "m3", label: "分段端点定义域漏判", value: 7, color: "var(--ole-accent-lime-ui)" },
  { id: "m4", label: "横纵截距概念混淆", value: 4, color: "var(--ole-text-secondary)" },
];

const questionTypeSlices: readonly DonutSlice[] = [
  { id: "q1", label: "解答题（建模与综合）", value: 48, detail: "4 题 · 48 分 · 48.0%", color: "var(--ole-accent-blue-ui)" },
  { id: "q2", label: "选择题（概念与读图）", value: 24, detail: "8 题 · 24 分 · 24.0%", color: "var(--ole-accent-lime-ui)" },
  { id: "q3", label: "填空题（解析式求解）", value: 18, color: "var(--ole-text-secondary)" },
  { id: "q4", label: "易错压轴附加问", value: 10, disabled: true, detail: "1 题 · 10 分 · 10.0% · 无可定位题目", color: "var(--ole-accent-magenta-ui)" },
];

export default function ChartDonutSpecimen({ state = "misconception" }: { state?: string }) {
  const initialMode: DonutMode = state === "question-type" ? "question-type" : "misconception";
  const [mode, setMode] = useState<DonutMode>(initialMode);
  const [layout, setLayout] = useState<"bar" | "donut">("bar");
  const [selectedSegment, setSelectedSegment] = useState("");
  const [selected, setSelected] = useState<string>();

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
        <section className="space-y-2" aria-label="紧凑分段条示例">
          <h3 className="text-ui-action">紧凑分段条</h3>
          <PrismSegmentedBar label="题目完成进度" segments={[{ id: "done", label: "已完成", value: 3, tone: "success" }, { id: "review", label: "待复核", value: .01, tone: "warning" }, { id: "pending", label: "待确认", value: .01, tone: "info" }]} total={6} unit="题" legend="none" onSelect={(segment) => setSelectedSegment(segment.label)} />
          <PrismSegmentedBar label="常规分段进度" segments={[{ id: "normal", label: "常规完成", value: 3, tone: "success" }, { id: "normal-review", label: "常规复核", value: 1, tone: "warning" }]} total={6} unit="题" legend="none" onSelect={(segment) => setSelectedSegment(segment.label)} />
          <output data-segment-demo-result="">{selectedSegment ? `已选择：${selectedSegment}` : "选择分段查看"}</output>
        </section>
        <PrismDonutChart
          slices={slices}
          layout={layout}
          totalLabel={isMisconception ? "错因总计" : "试卷满分"}
          unit={unit}
          ariaLabel={isMisconception ? "错因模式归因构成图" : "试卷题型分值占比构成图"}
          onSelectSlice={isMisconception ? undefined : setSelected}
        />
        {!isMisconception && <p role="status" className="text-ui-meta">{selected ? `已选择 ${slices.find(slice => slice.id === selected)?.label}` : "可选择有定位目标的题型"}</p>}
      </ChartShell>
    </div>
  );
}
