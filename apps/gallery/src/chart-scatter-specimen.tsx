import { Badge, Checkbox, Label, ToggleGroup, ToggleGroupItem } from "@ole/ui";
import {
  ChartShell,
  PrismScatterChart,
  PrismCorrelationScatter,
  defaultScatterQuadrants,
  knowledgeQuadrants,
  type ChartShellStatus,
  type ScatterPointDatum,
} from "@ole/ui/charts";
import { useEffect, useId, useState } from "react";

type QuadrantView = "knowledge" | "student";

const knowledgePoints: readonly ScatterPointDatum[] = [
  { id: "k1", label: "公式法", x: 67.0, y: 57.6, quadrant: "priority", labelPlacement: "right", detail: "错因模式：判别式符号与求根公式分母 2a 漏算，建议优先核查" },
  { id: "k2", label: "因式分解法", x: 66.2, y: 52.0, quadrant: "priority", labelPlacement: "bottom-right", detail: "错因模式：十字相乘符号配对错误，错题补回率偏低" },
  { id: "k3", label: "二次函数与方程", x: 72.8, y: 63.9, quadrant: "consolidate", labelPlacement: "left", detail: "与 x 轴交点个数和判别式转化仍需强化" },
  { id: "k4", label: "二次函数的应用", x: 73.5, y: 61.5, quadrant: "consolidate", labelPlacement: "bottom-right", detail: "利润/面积最值建模中自变量取值范围易遗漏" },
  { id: "k5", label: "开口与图像变换", x: 75.2, y: 67.4, quadrant: "consolidate", labelPlacement: "top-left", detail: "左右平移「左加右减」符号偶发混淆" },
  { id: "k6", label: "圆周角定理", x: 77.8, y: 71.6, quadrant: "consolidate", labelPlacement: "bottom-right", detail: "同弧所对圆周角与圆心角关系已基本掌握，补回趋势向好" },
  { id: "k7", label: "中心对称", x: 79.5, y: 76.2, quadrant: "stable", labelPlacement: "top-left", detail: "原点对称坐标变换稳定达标" },
  { id: "k8", label: "图形的旋转", x: 81.4, y: 79.5, quadrant: "stable", labelPlacement: "top-left", detail: "旋转三要素与对应点作图掌握牢固" },
  { id: "k9", label: "二次函数的概念", x: 83.2, y: 81.0, quadrant: "stable", labelPlacement: "right", detail: "一般式与顶点式识别稳固，班级表现领先" },
];

const studentPoints: readonly ScatterPointDatum[] = [
  { id: "s01", label: "01 林知夏", x: 24, y: 96, quadrant: "lead", labelPlacement: "right", detail: "一次函数图像识读准确，用时领先班级均值 11 分钟" },
  { id: "s02", label: "02 周叙白", x: 27, y: 92, quadrant: "lead", labelPlacement: "right", detail: "解析式与数形结合题全对" },
  { id: "s04", label: "04 许明川", x: 31, y: 94, quadrant: "lead", labelPlacement: "top", detail: "行程建模步骤清晰完整" },
  { id: "s05", label: "05 沈清晏", x: 33, y: 86, quadrant: "lead", labelPlacement: "left", detail: "纵截距与斜率计算稳定" },
  { id: "s06", label: "06 苏时雨", x: 36, y: 90, quadrant: "steady", labelPlacement: "right", detail: "审题细致，压轴分段函数得分 9/10" },
  { id: "s08", label: "08 唐书言", x: 40, y: 85, quadrant: "steady", labelPlacement: "bottom", detail: "解析式待定系数法准确" },
  { id: "s10", label: "10 江晚舟", x: 44, y: 83, quadrant: "steady", labelPlacement: "top", detail: "整体达成良好，可提速选填" },
  { id: "s11", label: "11 谢知遥", x: 26, y: 74, quadrant: "fast", labelPlacement: "right", detail: "选填节奏偏快，横纵截距误读" },
  { id: "s12", label: "12 梁嘉禾", x: 30, y: 71, quadrant: "fast", labelPlacement: "bottom", detail: "审题漏看坐标单位，建议放慢审题" },
  { id: "s14", label: "14 韩若宁", x: 38, y: 66, quadrant: "support", labelPlacement: "right", detail: "错因模式：斜率增量倒置 + 行程折点归零遗漏" },
  { id: "s16", label: "16 冯思远", x: 43, y: 58, quadrant: "support", labelPlacement: "right", detail: "错因模式：行程建模时间轴起点未归零，建议优先面批" },
];

export default function ChartScatterSpecimen({ state = "knowledge" }: { state?: string }) {
  const checkboxId = useId();
  const initialView: QuadrantView = state === "student" ? "student" : "knowledge";
  const [view, setView] = useState<QuadrantView>(initialView);
  const [showLabels, setShowLabels] = useState(true);
  const [hidden, setHidden] = useState<Set<string>>(() => new Set());
  const [selectedId, setSelectedId] = useState<string>("k1");
  const [correlationSelected, setCorrelationSelected] = useState<string>();

  useEffect(() => {
    if (state === "knowledge" || state === "student") {
      setView(state);
      setHidden(new Set());
      setSelectedId(state === "knowledge" ? "k1" : "s16");
    }
  }, [state]);

  const status: ChartShellStatus = state === "loading" ? "loading" : "ready";
  const isKnowledge = view === "knowledge";
  const points = isKnowledge ? knowledgePoints : studentPoints;
  const quadrants = isKnowledge ? knowledgeQuadrants : defaultScatterQuadrants;
  const selected = points.find((p) => p.id === selectedId) ?? points[0]!;
  const quadrantLabelMap = Object.fromEntries(quadrants.map((q) => [q.key, q.label]));

  const legend = quadrants.map((q) => ({
    id: q.key,
    label: q.label,
    color: q.color,
    value: `${points.filter((p) => p.quadrant === q.key).length} 项`,
  }));

  function toggleQuadrant(id: string) {
    setHidden((prev) => {
      const next = new Set(prev);
      if (next.has(id)) next.delete(id);
      else if (next.size < quadrants.length - 1) next.add(id);
      return next;
    });
  }

  const tableColumns = [
    { key: "label", label: isKnowledge ? "评价图谱诊断资产" : "学生", align: "start" as const },
    { key: "quadrant", label: "诊断象限", align: "start" as const },
    { key: "x", label: isKnowledge ? "近期得分率 (%)" : "作答耗时 (分)", align: "end" as const },
    { key: "y", label: isKnowledge ? "错题补回率 (%)" : "得分率 (%)", align: "end" as const },
  ];

  const tableRows = points.map((p) => ({
    label: p.label,
    quadrant: quadrantLabelMap[p.quadrant] ?? p.quadrant,
    x: isKnowledge ? `${p.x.toFixed(1)}%` : `${p.x} 分`,
    y: `${p.y.toFixed(1)}%`,
  }));

  return (
    <div
      data-stage-specimen=""
      data-visual-scope="component"
      data-chart-scatter-specimen={view}
      className="mx-auto w-full min-w-0 max-w-4xl"
    >
      <ChartShell
        title={isKnowledge ? "知识点四象限分布" : "学生学情四象限分布"}
        subtitle={
          isKnowledge
            ? "近期得分率 × 错题补回率。虚线为知识点分析的班级参考值，选择知识点可核查关联证据。"
            : "作答耗时 × 得分率。虚线为班级均值参考线，选择学生节点可查看个体诊断。"
        }
        status={status}
        legend={legend}
        hiddenSeriesIds={hidden}
        onToggleSeries={toggleQuadrant}
        footnote="点击图例可筛选象限，点击气泡可核查关联证据与错因模式。"
        tableColumns={tableColumns}
        tableRows={tableRows}
        controls={
          <div className="flex flex-wrap items-center gap-3">
            <Label htmlFor={checkboxId} className="cursor-pointer gap-1.5 text-ui-meta font-normal text-foreground">
              <Checkbox id={checkboxId} checked={showLabels} onCheckedChange={(checked) => setShowLabels(Boolean(checked))} />
              <span>{isKnowledge ? "显示全部知识点标签" : "显示全部学生标签"}</span>
            </Label>
            <ToggleGroup
              variant="segmented"
              size="sm"
              aria-label="四象限维度切换"
              value={[view]}
              onValueChange={([next]) => {
                if (next === "knowledge" || next === "student") {
                  setView(next);
                  setHidden(new Set());
                  setSelectedId(next === "knowledge" ? "k1" : "s16");
                }
              }}
            >
              <ToggleGroupItem value="knowledge">知识点象限</ToggleGroupItem>
              <ToggleGroupItem value="student">学生象限</ToggleGroupItem>
            </ToggleGroup>
          </div>
        }
      >
        <div className="grid gap-3">
          <PrismScatterChart
            points={points}
            quadrants={quadrants}
            washPreset={view}
            showLabels={showLabels}
            xLabel={isKnowledge ? "近期得分率" : "作答耗时（分钟）"}
            yLabel={isKnowledge ? "错题补回率" : "得分率"}
            xUnit={isKnowledge ? "%" : "分"}
            yUnit="%"
            xSplit={isKnowledge ? 76.0 : 35}
            ySplit={isKnowledge ? 66.4 : 80}
            xSplitLabel={isKnowledge ? "平均得分 76.0%" : "均值 35 分"}
            ySplitLabel={isKnowledge ? "平均补回 66.4%" : "均值 80%"}
            xDomain={isKnowledge ? [60, 90] : [20, 50]}
            yDomain={isKnowledge ? [40, 90] : [50, 100]}
            hiddenQuadrants={hidden}
            selectedId={selected.id}
            onSelectPoint={(pt) => setSelectedId(pt.id)}
          />
          <div
            role="region"
            aria-label="选中节点关联证据"
            className="flex flex-wrap items-center justify-between gap-2 rounded-xl border border-border bg-muted/25 px-3.5 py-2.5 text-ui-meta"
          >
            <div className="flex flex-wrap items-center gap-2">
              <strong className="text-ui-body font-semibold text-foreground">{selected.label}</strong>
              <Badge
                variant={
                  selected.quadrant === "priority" || selected.quadrant === "support"
                    ? "error"
                    : selected.quadrant === "stable" || selected.quadrant === "lead"
                      ? "success"
                      : "secondary"
                }
                size="sm"
              >
                {quadrantLabelMap[selected.quadrant]}
              </Badge>
              <span className="text-muted-foreground">{selected.detail}</span>
            </div>
            <span className="font-medium text-foreground tabular-nums">
              {isKnowledge ? `得分 ${selected.x.toFixed(1)}% · 补回 ${selected.y.toFixed(1)}%` : `${selected.x} 分钟 · ${selected.y}%`}
            </span>
          </div>
        </div>
      </ChartShell>
      <section data-correlation-scatter-specimen className="mt-6 grid gap-3" aria-label="相关性散点图样例">
        <h2 className="text-section-title">相关性散点与离群点</h2>
        <PrismCorrelationScatter ariaLabel="成对数据散点图" xLabel="读数 x" yLabel="读数 y" xDomain={[0, 7]} yDomain={[0, 12]}
          groups={[{ id: "sample", label: "样例点" }, { id: "outlier", label: "离群点", symbol: "diamond" }]}
          points={[{ id: "a", label: "点 A", x: 1, y: 2, group: "sample" },
            { id: "b", label: "点 B", x: 1.2, y: 2.2, group: "sample" },
            { id: "f", label: "离群点 F", x: 6, y: 0, group: "outlier" }]}
          selectedId={correlationSelected} onSelectPoint={point => setCorrelationSelected(point.id)} />
        <p role="status" className="text-ui-meta">{correlationSelected ? `已选择 ${correlationSelected}` : "选择点查看原始坐标"}</p>
      </section>
    </div>
  );
}
