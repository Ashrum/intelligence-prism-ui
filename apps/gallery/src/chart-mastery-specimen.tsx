import { Badge, NumericText, ToggleGroup, ToggleGroupItem } from "@ole/ui";
import {
  ChartShell,
  PrismMasteryHeatmap,
  PrismValueMatrix,
  type ChartShellStatus,
  type HeatmapAxisItem,
  type HeatmapCell,
  type HeatmapScaleMode,
} from "@ole/ui/charts";
import { useEffect, useState } from "react";

const classes: readonly (HeatmapAxisItem & { sampleSize: number })[] = [
  { id: "c1", label: "初二（1）班", sublabel: "40 份", sampleSize: 40 },
  { id: "c2", label: "初二（2）班", sublabel: "42 份", sampleSize: 42 },
  { id: "c3", label: "初二（3）班", sublabel: "41 份", sampleSize: 41 },
  { id: "c4", label: "初二（4）班", sublabel: "39 份", sampleSize: 39 },
];

const assets: readonly (HeatmapAxisItem & { misconception: string; tag: string; question: string })[] = [
  { id: "intercept", label: "纵截距识读", misconception: "将横截距误读为纵截距", tag: "图像截距", question: "第 2 题" },
  { id: "slope", label: "斜率变化量", misconception: "单位增量分子分母倒置", tag: "斜率计算", question: "第 5 题" },
  { id: "formula", label: "解析式求解", misconception: "待定系数代入坐标符号遗漏", tag: "待定系数法", question: "第 7 题" },
  { id: "intersect", label: "图像交点", misconception: "方程组解与坐标轴对应错位", tag: "数形结合", question: "第 9 题" },
  { id: "motion", label: "行程建模", misconception: "分段折点时间轴起点未归零", tag: "实际应用建模", question: "第 11 题" },
  { id: "piecewise", label: "分段函数", misconception: "自变量取值范围端点漏判", tag: "分类讨论", question: "第 12 题" },
];

const masteryMatrix: Record<string, Partial<Record<string, number>>> = {
  c1: { intercept: 91, slope: 82, formula: 86, intersect: 79, motion: 71, piecewise: 75 },
  c2: { intercept: 94, slope: 74, formula: 89, intersect: 85, motion: 62, piecewise: 81 },
  c3: { intercept: 84, slope: 79, formula: 81, intersect: 76, motion: 69 },
  c4: { intercept: 88, slope: 86, formula: 85, intersect: 82, motion: 76, piecewise: 80 },
};

const gradeMeanByAsset: Record<string, number> = Object.fromEntries(
  assets.map((asset) => {
    const available = classes.flatMap((cls) => {
      const value = masteryMatrix[cls.id]?.[asset.id];
      return value === undefined ? [] : [{ value, weight: cls.sampleSize }];
    });
    const denominator = available.reduce((sum, row) => sum + row.weight, 0);
    const weightedTotal = available.reduce((sum, row) => sum + row.value * row.weight, 0);
    return [asset.id, Number((weightedTotal / denominator).toFixed(1))];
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

  const status: ChartShellStatus = state === "loading" ? "loading" : "ready";

  const cells: HeatmapCell<number | null>[] = classes.flatMap((cls) =>
    assets.map((asset) => {
      const raw = masteryMatrix[cls.id]?.[asset.id];
      const value = raw === undefined ? null : mode === "diverging" ? Number((raw - gradeMeanByAsset[asset.id]!).toFixed(1)) : raw;
      return {
        rowId: cls.id, colId: asset.id, value,
        sampleLabel: "一次函数讲评样例",
        denominator: raw === undefined ? undefined : cls.sampleSize,
        timeWindow: "期中测评后两周",
        evidenceLabel: raw === undefined ? undefined : "证据 · " + asset.question,
        note: raw === undefined ? "尚无完整记录" : undefined,
      };
    }),
  );

  const selectedClass = classes.find((c) => c.id === selected.rowId) ?? classes[1]!;
  const selectedAsset = assets.find((a) => a.id === selected.colId) ?? assets[4]!;
  const selectedMastery = masteryMatrix[selectedClass.id]?.[selectedAsset.id];
  const selectedDelta = selectedMastery === undefined ? null : Number((selectedMastery - gradeMeanByAsset[selectedAsset.id]!).toFixed(1));

  const tableColumns = [
    { key: "className", label: "班级", align: "start" as const },
    ...assets.map((asset) => ({ key: asset.id, label: asset.label, align: "end" as const })),
  ];

  const tableRows = classes.map((cls) => ({
    className: cls.label,
    ...Object.fromEntries(cells.filter((cell) => cell.rowId === cls.id).map((cell) => [cell.colId, cell.value])),
  }));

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
        footnote="采用 Smart Prism 语义热力色阶；用方向键查看单元格口径、分母、时间窗和证据。"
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
            thresholds={{ mastery: [65, 77, 89], diverging: [-5, 5] }}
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
                <Badge variant={selectedMastery === undefined ? "outline" : selectedMastery < 65 ? "warning" : "success"} size="sm">
                  {selectedMastery === undefined ? "记录缺失" : (
                    <>掌握度 <NumericText className="text-inherit" unit="%">{selectedMastery}</NumericText>（较年级 <NumericText className="text-inherit" unit="%">{selectedDelta}</NumericText>）</>
                  )}
                </Badge>
              </div>
              {selectedMastery !== undefined && <p className="text-muted-foreground">
                <span className="font-medium text-foreground">错因模式：</span>
                {selectedAsset.misconception} · <span className="font-medium text-foreground">诊断标签：</span>
                {selectedAsset.tag}
              </p>}
            </div>
            {selectedMastery !== undefined && <Badge variant="outline" size="sm" className="justify-self-start sm:justify-self-end">
              关联讲评 · <NumericText className="text-inherit">{selectedAsset.question}</NumericText>
            </Badge>}
          </div>
        </div>
      </ChartShell>
      <section data-value-matrix-specimen className="mt-6 grid gap-3" aria-label="题型与难度的分值矩阵样例">
        <h2 className="text-section-title">题型 × 难度分值</h2>
        <p className="text-ui-meta text-muted-foreground">颜色只表示当前矩阵的相对分值；缺测与零分分别展示。</p>
        <PrismValueMatrix ariaLabel="题型与难度分值矩阵" rowHeader="题型" unit=" 分"
          rows={[{ id: "choice", label: "选择题" }, { id: "answer", label: "解答题" }]}
          columns={[{ id: "basic", label: "基础" }, { id: "advance", label: "提升" }]}
          cells={[{ rowId: "choice", colId: "basic", value: 0 }, { rowId: "choice", colId: "advance", value: null },
            { rowId: "answer", colId: "basic", value: 2 }, { rowId: "answer", colId: "advance", value: 5 }]} />
      </section>
    </div>
  );
}
