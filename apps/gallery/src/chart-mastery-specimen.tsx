import { Badge, Button, NumericText, ToggleGroup, ToggleGroupItem } from "@ole/ui";
import {
  ChartShell,
  PrismMasteryHeatmap,
  StatusMatrix,
  type ChartShellStatus,
  type HeatmapAxisItem,
  type HeatmapCell,
  type HeatmapScaleMode,
} from "@ole/ui/charts";
import { useEffect, useState } from "react";

const classes: readonly HeatmapAxisItem[] = [
  { id: "c1", label: "初二（1）班", sublabel: "40 份" },
  { id: "c2", label: "初二（2）班", sublabel: "42 份" },
  { id: "c3", label: "初二（3）班", sublabel: "41 份" },
  { id: "c4", label: "初二（4）班", sublabel: "39 份" },
];

const assets: readonly (HeatmapAxisItem & { misconception: string; tag: string; question: string })[] = [
  { id: "intercept", label: "纵截距识读", misconception: "将横截距误读为纵截距", tag: "图像截距", question: "第 2 题" },
  { id: "slope", label: "斜率变化量", misconception: "单位增量分子分母倒置", tag: "斜率计算", question: "第 5 题" },
  { id: "formula", label: "解析式求解", misconception: "待定系数代入坐标符号遗漏", tag: "待定系数法", question: "第 7 题" },
  { id: "intersect", label: "图像交点", misconception: "方程组解与坐标轴对应错位", tag: "数形结合", question: "第 9 题" },
  { id: "motion", label: "行程建模", misconception: "分段折点时间轴起点未归零", tag: "实际应用建模", question: "第 11 题" },
  { id: "piecewise", label: "分段函数", misconception: "自变量取值范围端点漏判", tag: "分类讨论", question: "第 12 题" },
];

const masteryMatrix: Record<string, Record<string, number>> = {
  c1: { intercept: 91, slope: 82, formula: 86, intersect: 79, motion: 71, piecewise: 75 },
  c2: { intercept: 94, slope: 74, formula: 89, intersect: 85, motion: 62, piecewise: 81 },
  c3: { intercept: 84, slope: 79, formula: 81, intersect: 76, motion: 69, piecewise: 72 },
  c4: { intercept: 88, slope: 86, formula: 85, intersect: 82, motion: 76, piecewise: 80 },
};

const gradeMeanByAsset: Record<string, number> = Object.fromEntries(
  assets.map((asset) => {
    const sum = classes.reduce((acc, cls) => acc + (masteryMatrix[cls.id]?.[asset.id] ?? 0), 0);
    return [asset.id, Number((sum / classes.length).toFixed(1))];
  }),
);

export default function ChartMasterySpecimen({ state = "mastery" }: { state?: string }) {
  const initialMode: HeatmapScaleMode = state === "delta" ? "diverging" : "mastery";
  const [mode, setMode] = useState<HeatmapScaleMode>(initialMode);
  const [selected, setSelected] = useState<{ rowId: string; colId: string }>({ rowId: "c2", colId: "motion" });

  useEffect(() => {
    if (state === "delta") setMode("diverging");
    else if (state === "mastery") setMode("mastery");
  }, [state]);

  if (state === "matrix") return <ReviewMatrix />;

  const status: ChartShellStatus = state === "loading" ? "loading" : "ready";

  const cells: HeatmapCell[] = classes.flatMap((cls) =>
    assets.map((asset) => {
      const raw = masteryMatrix[cls.id]?.[asset.id] ?? 0;
      const value = mode === "diverging" ? Number((raw - (gradeMeanByAsset[asset.id] ?? 0)).toFixed(1)) : raw;
      return { rowId: cls.id, colId: asset.id, value };
    }),
  );

  const selectedClass = classes.find((c) => c.id === selected.rowId) ?? classes[1]!;
  const selectedAsset = assets.find((a) => a.id === selected.colId) ?? assets[4]!;
  const selectedMastery = masteryMatrix[selectedClass.id]?.[selectedAsset.id] ?? 0;
  const selectedDelta = Number((selectedMastery - (gradeMeanByAsset[selectedAsset.id] ?? 0)).toFixed(1));

  const tableColumns = [
    { key: "className", label: "班级", align: "start" as const },
    ...assets.map((asset) => ({ key: asset.id, label: asset.label, align: "end" as const })),
  ];

  const tableRows = classes.map((cls) => {
    const row: Record<string, string | number> = { className: cls.label };
    for (const asset of assets) {
      const raw = masteryMatrix[cls.id]?.[asset.id] ?? 0;
      if (mode === "diverging") {
        const d = Number((raw - (gradeMeanByAsset[asset.id] ?? 0)).toFixed(1));
        row[asset.id] = `${d > 0 ? "+" : ""}${d}%`;
      } else {
        row[asset.id] = `${raw}%`;
      }
    }
    return row;
  });

  return (
    <div
      data-stage-specimen=""
      data-visual-scope="component"
      data-chart-mastery-specimen={mode}
      className="mx-auto w-full min-w-0 max-w-4xl"
    >
      <ChartShell
        title="评价图谱诊断热力图"
        subtitle="八年级数学 · 班级 × 评价图谱中的诊断资产掌握度矩阵"
        kpiValue="80.9"
        kpiUnit="% 年级均掌握"
        kpiDelta={{ label: "重点关注：行程建模", tone: "neutral" }}
        status={status}
        footnote="采用 Smart Prism 语义热力色阶；点击任意单元格可查看对应错因模式与诊断标签。"
        tableColumns={tableColumns}
        tableRows={tableRows}
        controls={
          <ToggleGroup
            variant="segmented"
            size="sm"
            aria-label="热力图口径切换"
            value={[mode]}
            onValueChange={([value]) => {
              if (value === "mastery" || value === "diverging") setMode(value);
            }}
          >
            <ToggleGroupItem value="mastery">班级掌握度</ToggleGroupItem>
            <ToggleGroupItem value="diverging">较年级差值</ToggleGroupItem>
          </ToggleGroup>
        }
      >
        <div className="grid gap-4">
          <PrismMasteryHeatmap
            rows={classes}
            columns={assets}
            cells={cells}
            mode={mode}
            selectedCell={selected}
            onSelectCell={(cell) => setSelected({ rowId: cell.rowId, colId: cell.colId })}
            ariaLabel="八年级数学评价图谱诊断热力矩阵"
          />

          <div
            role="region"
            aria-label="选中诊断资产下钻详情"
            className="grid gap-2 rounded-xl border border-border bg-muted/25 p-3.5 text-ui-meta sm:grid-cols-[minmax(0,1fr)_auto] sm:items-center"
          >
            <div className="grid gap-1">
              <div className="flex flex-wrap items-center gap-2">
                <strong className="text-ui-body font-semibold text-foreground">
                  {selectedClass.label} · {selectedAsset.label}
                </strong>
                <Badge variant={selectedMastery < 70 ? "warning" : "success"} size="sm" className="tabular-nums">
                  掌握度 {selectedMastery}%（{selectedDelta >= 0 ? `+${selectedDelta}%` : `${selectedDelta}%`} 较年级）
                </Badge>
              </div>
              <p className="text-muted-foreground">
                <span className="font-medium text-foreground">错因模式：</span>
                {selectedAsset.misconception} · <span className="font-medium text-foreground">诊断标签：</span>
                {selectedAsset.tag}
              </p>
            </div>
            <Badge variant="outline" size="sm" className="justify-self-start tabular-nums sm:justify-self-end">
              关联讲评 · {selectedAsset.question}
            </Badge>
          </div>
        </div>
      </ChartShell>
    </div>
  );
}

const reviewStatuses = [
  { id: "exception", label: "异常", symbol: "!", tone: "danger" },
  { id: "suggestion", label: "AI 建议", symbol: "•", tone: "info" },
  { id: "done", label: "已核定", symbol: "✓", tone: "neutral" },
] as const;

const reviewAnswers = [
  "林然", "徐明", "沈安", "李泽", "周晓", "梁宁", "郑心", "赵清", "魏东", "苏米", "方舟", "王越",
  "吴佳", "施晨", "苏妍", "胡敏", "钱浩", "陈声", "王博", "许澄", "文凡", "张南", "叶轩", "高青",
  "李胜", "徐灵", "黄欣", "李舒", "郑东", "林寒", "陶涵", "夏禹", "顾遥", "沈晓", "叶一", "施敏",
].map((label, index) => {
  const code = String(index + 1).padStart(2, "0");
  const exception = code === "02" ? "答题区域不完整，需核对原件" : code === "17" ? "算式末行模糊，需核对原件" : "";
  const suggestion = ["06", "07", "10", "14", "23", "30", "35"].includes(code);
  return { id: code, code, label, status: exception ? "exception" : suggestion ? "suggestion" : "done",
    detail: exception || (suggestion ? "AI 建议 3 / 4 分，待教师确认" : "已核定 4 / 4 分") };
});

function ReviewMatrix() {
  const [selected, setSelected] = useState("02");
  const current = reviewAnswers.find(item => item.id === selected)!;
  const errors = reviewAnswers.filter(item => item.status === "exception");
  const next = errors.find(item => item.id > selected) ?? errors[0]!;
  return <section data-stage-specimen="" data-visual-scope="component" className="mx-auto w-full min-w-0 max-w-3xl">
    <ChartShell title="第 8 题 · 复核进度" subtitle="八年级（2）班 · 36 份答卷 · 示例数据"
      controls={<Button variant="outline" size="sm" onClick={() => setSelected(next.id)}>下一处异常</Button>}>
      <div className="grid min-w-0 gap-4">
        <StatusMatrix ariaLabel="第 8 题学生复核状态" statuses={reviewStatuses} items={reviewAnswers}
          selectedId={selected} onSelect={setSelected} />
        <div role="status" className="flex flex-wrap items-center justify-between gap-2 border-t border-border pt-3 text-ui-body">
          <strong className="font-medium"><NumericText>{current.code}</NumericText>　{current.label}</strong>
          <span className={current.status === "exception" ? "text-destructive-foreground" : "text-muted-foreground"}>{current.detail}</span>
        </div>
      </div>
    </ChartShell>
  </section>;
}
