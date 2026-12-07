import { Badge } from "@ole/ui";
import {
  ChartShell,
  PrismScatterChart,
  defaultScatterQuadrants,
  type ChartShellStatus,
  type ScatterPointDatum,
} from "@ole/ui/charts";
import { useState } from "react";

const students: readonly ScatterPointDatum[] = [
  { id: "s01", label: "01 林知夏", x: 24, y: 96, quadrant: "lead", detail: "一次函数图像识读准确，用时领先班级均值 11 分钟" },
  { id: "s02", label: "02 周叙白", x: 27, y: 92, quadrant: "lead", detail: "解析式与数形结合题全对" },
  { id: "s03", label: "03 陈予安", x: 29, y: 89, quadrant: "lead", detail: "基础与巩固题零失误" },
  { id: "s04", label: "04 许明川", x: 31, y: 94, quadrant: "lead", detail: "行程建模步骤清晰完整" },
  { id: "s05", label: "05 沈清晏", x: 33, y: 86, quadrant: "lead", detail: "纵截距与斜率计算稳定" },
  { id: "s06", label: "06 苏时雨", x: 36, y: 90, quadrant: "steady", detail: "审题细致，压轴分段函数得分 9/10" },
  { id: "s07", label: "07 顾景行", x: 38, y: 88, quadrant: "steady", detail: "步骤规范，后段计算耗时略长" },
  { id: "s08", label: "08 唐书言", x: 40, y: 85, quadrant: "steady", detail: "解析式待定系数法准确" },
  { id: "s09", label: "09 陆星野", x: 42, y: 82, quadrant: "steady", detail: "图像交点题验算耗时较多" },
  { id: "s10", label: "10 江晚舟", x: 44, y: 84, quadrant: "steady", detail: "整体达成良好，可提速选填" },
  { id: "s11", label: "11 谢知遥", x: 26, y: 74, quadrant: "fast", detail: "选填节奏偏快，第 2 题横纵截距误读" },
  { id: "s12", label: "12 梁嘉禾", x: 29, y: 71, quadrant: "fast", detail: "审题漏看坐标单位，建议放慢审题" },
  { id: "s13", label: "13 程子谦", x: 32, y: 76, quadrant: "fast", detail: "符号计算粗心失分 8 分" },
  { id: "s14", label: "14 韩若宁", x: 38, y: 66, quadrant: "support", detail: "错因模式：斜率增量倒置 + 行程折点归零遗漏" },
  { id: "s15", label: "15 宋云深", x: 41, y: 62, quadrant: "support", detail: "错因模式：分段函数定义域端点漏判" },
  { id: "s16", label: "16 冯思远", x: 43, y: 58, quadrant: "support", detail: "错因模式：行程建模时间轴起点未归零，建议优先面批" },
  { id: "s17", label: "17 曹以沫", x: 45, y: 68, quadrant: "support", detail: "耗时偏高且解析式代入反复修改" },
];

export default function ChartScatterSpecimen({ state = "quadrant" }: { state?: string }) {
  const [hidden, setHidden] = useState<Set<string>>(() => new Set());
  const [selected, setSelected] = useState<ScatterPointDatum>(students[15]!);

  const status: ChartShellStatus = state === "loading" ? "loading" : "ready";

  const legend = defaultScatterQuadrants.map((q) => ({
    id: q.key,
    label: q.label,
    color: q.color,
    value: `${students.filter((s) => s.quadrant === q.key).length} 人`,
  }));

  function toggleQuadrant(id: string) {
    setHidden((prev) => {
      const next = new Set(prev);
      if (next.has(id)) next.delete(id);
      else if (next.size < defaultScatterQuadrants.length - 1) next.add(id);
      return next;
    });
  }

  const tableColumns = [
    { key: "label", label: "学生", align: "start" as const },
    { key: "quadrant", label: "学情象限", align: "start" as const },
    { key: "x", label: "耗时 (分)", align: "end" as const },
    { key: "y", label: "得分率 (%)", align: "end" as const },
  ];

  const quadrantLabelMap = Object.fromEntries(defaultScatterQuadrants.map((q) => [q.key, q.label]));
  const tableRows = students.map((s) => ({
    label: s.label,
    quadrant: quadrantLabelMap[s.quadrant] ?? s.quadrant,
    x: s.x,
    y: s.y,
  }));

  return (
    <div
      data-stage-specimen=""
      data-visual-scope="component"
      data-chart-scatter-specimen={state}
      className="mx-auto w-full min-w-0 max-w-4xl"
    >
      <ChartShell
        title="四象限学情定位散点图"
        subtitle="初二（2）班 · 作答耗时 × 得分率（点击图例筛选象限，点击学生点查看个体诊断）"
        kpiValue="35.1"
        kpiUnit="分钟均耗"
        kpiDelta={{ label: "4 人重点帮扶", tone: "neutral" }}
        status={status}
        legend={legend}
        hiddenSeriesIds={hidden}
        onToggleSeries={toggleQuadrant}
        footnote="基准十字线按班级均值（35 分钟 · 80%）划分，采用 OLE 曜蓝 / 青柠绿 / 曜紫红语义编码。"
        tableColumns={tableColumns}
        tableRows={tableRows}
      >
        <div className="grid gap-3">
          <PrismScatterChart
            points={students}
            xLabel="作答耗时（分钟）"
            yLabel="得分率（%）"
            xUnit=" 分"
            yUnit="%"
            xSplit={35}
            ySplit={80}
            xDomain={[20, 50]}
            yDomain={[50, 100]}
            hiddenQuadrants={hidden}
            selectedId={selected.id}
            onSelectPoint={setSelected}
          />
          <div
            role="region"
            aria-label="选中学生诊断摘要"
            className="flex flex-wrap items-center justify-between gap-2 rounded-xl border border-border bg-muted/25 px-3.5 py-2.5 text-ui-meta"
          >
            <div className="flex flex-wrap items-center gap-2">
              <strong className="text-ui-body font-semibold text-foreground">{selected.label}</strong>
              <Badge
                variant={selected.quadrant === "support" ? "error" : selected.quadrant === "lead" ? "success" : "secondary"}
                size="sm"
              >
                {quadrantLabelMap[selected.quadrant]}
              </Badge>
              <span className="text-muted-foreground">{selected.detail}</span>
            </div>
            <span className="font-medium text-foreground tabular-nums">
              {selected.x} 分钟 · {selected.y}%
            </span>
          </div>
        </div>
      </ChartShell>
    </div>
  );
}
