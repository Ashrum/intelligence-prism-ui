import { ChartShell, FlowDiagram, PrismFunnelChart, type ChartShellStatus, type FunnelStage } from "@ole/ui/charts";

const stages: readonly FunnelStage[] = [
  { id: "f1", label: "应交答卷", value: 162, note: "八年级 4 个班总计" },
  { id: "f2", label: "已收卷解析", value: 158, note: "4 份缺页待补扫" },
  { id: "f3", label: "AI 批阅完成", value: 152, note: "6 份人工复核中" },
  { id: "f4", label: "错题已订正", value: 131, note: "21 人待提交订正" },
  { id: "f5", label: "再考验证补回", value: 118, note: "闭环达成率 72.8%" },
];

export default function ChartFunnelSpecimen({ state = "loop" }: { state?: string }) {
  const status: ChartShellStatus = state === "loading" ? "loading" : "ready";
  const top = stages[0]!.value;

  const tableColumns = [
    { key: "label", label: "教学闭环环节", align: "start" as const },
    { key: "value", label: "份数", align: "end" as const },
    { key: "overall", label: "总转化率", align: "end" as const },
    { key: "step", label: "较上步转化", align: "end" as const },
  ];

  const tableRows = stages.map((s, idx) => {
    const prev = idx > 0 ? stages[idx - 1]!.value : s.value;
    return {
      label: s.label,
      value: `${s.value} 份`,
      overall: `${((s.value / top) * 100).toFixed(1)}%`,
      step: idx === 0 ? "—" : `${((s.value / prev) * 100).toFixed(1)}%`,
    };
  });

  if (state === "flow") return <FlowDiagramExample />;

  return (
    <div
      data-stage-specimen=""
      data-visual-scope="component"
      data-chart-funnel-specimen={state}
      className="mx-auto w-full min-w-0 max-w-4xl"
    >
      <ChartShell
        title="教学闭环转化漏斗"
        subtitle="一次函数单元测验 · 从收卷解析到错题再考补回的全链路转化追踪"
        kpiValue="72.8"
        kpiUnit="% 闭环补回"
        kpiDelta={{ label: "+5.2% 较上单元", tone: "positive" }}
        status={status}
        footnote="从「AI 批阅完成」到「错题已订正」流失 13.8%，为当前最大提效环节。"
        tableColumns={tableColumns}
        tableRows={tableRows}
      >
        <PrismFunnelChart stages={stages} />
      </ChartShell>
    </div>
  );
}

function FlowDiagramExample() {
  return <div data-stage-specimen="" data-visual-scope="component" className="mx-auto grid w-full min-w-0 max-w-4xl gap-4">
    <ChartShell title="导入失败的原因" subtitle="带宽按已确认的失败行数绘制，两批共 6 行。">
      <FlowDiagram ariaLabel="失败行的来源和原因" mode="quantity" unit="行"
        sources={[{id:"a",label:"秋季名单"},{id:"b",label:"补录名单"}]}
        targets={[{id:"room",label:"班级不存在"},{id:"dup",label:"编号重复"}]}
        links={[{from:"a",to:"room",value:2},{from:"a",to:"dup",value:1},{from:"b",to:"room",value:3}]} />
    </ChartShell>
    <ChartShell title="考点关联" subtitle="前置考点经过配方法衔接到后续考点，等宽连线只表示关联。">
      <FlowDiagram ariaLabel="配方法与前后考点的关联" mode="relation" center="配方法"
        sources={[{id:"a",label:"完全平方公式"},{id:"b",label:"一元一次方程"}]}
        targets={[{id:"c",label:"公式法"},{id:"d",label:"二次函数"}]}
        links={[{from:"a",to:"c"},{from:"b",to:"d"}]} />
    </ChartShell>
  </div>;
}
