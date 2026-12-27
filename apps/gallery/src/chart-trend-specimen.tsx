import { ToggleGroup, ToggleGroupItem } from "@ole/ui";
import { ChartShell, TimelineLanes, type TimelineLane, RadialTimeline, PrismAreaLineChart, seriesColor, type ChartShellStatus } from "@ole/ui/charts";
import { useState } from "react";

type MetricKey = "average" | "excellent" | "mastery";

const assessments = ["周练一", "周练二", "月考一", "周练三", "期中模拟", "一次函数测验"] as const;

const metricConfigs: Record<
  MetricKey,
  {
    label: string;
    unit: string;
    kpiValue: string;
    delta: { label: string; tone: "positive" | "negative" | "neutral" };
    reference: { value: number; label: string };
    domain: readonly [number, number];
    classValues: readonly number[];
    gradeValues: readonly number[];
  }
> = {
  average: {
    label: "班级均分",
    unit: "分",
    kpiValue: "86.4",
    delta: { label: "+3.8 分", tone: "positive" },
    reference: { value: 80, label: "达标基准 80 分" },
    domain: [70, 95],
    classValues: [78.2, 80.5, 82.1, 83.6, 82.6, 86.4],
    gradeValues: [77.8, 79.0, 80.4, 81.2, 81.9, 83.5],
  },
  excellent: {
    label: "优秀率",
    unit: "%",
    kpiValue: "45.2",
    delta: { label: "+7.1%", tone: "positive" },
    reference: { value: 40, label: "目标线 40%" },
    domain: [20, 55],
    classValues: [28.6, 33.3, 35.7, 38.1, 38.1, 45.2],
    gradeValues: [29.0, 31.2, 33.5, 34.8, 36.0, 39.4],
  },
  mastery: {
    label: "诊断资产得分率",
    unit: "%",
    kpiValue: "84.6",
    delta: { label: "+5.4%", tone: "positive" },
    reference: { value: 85, label: "熟练线 85%" },
    domain: [65, 95],
    classValues: [72.4, 75.8, 77.2, 79.5, 79.2, 84.6],
    gradeValues: [73.0, 74.6, 76.0, 77.4, 78.5, 81.2],
  },
};

export default function ChartTrendSpecimen({ state = "ready" }: { state?: string }) {
  const [metric, setMetric] = useState<MetricKey>("average");
  const [hidden, setHidden] = useState<Set<string>>(() => new Set());
  const [retried, setRetried] = useState(false);

  const status: ChartShellStatus =
    state === "loading" ? "loading" : state === "empty" ? "empty" : state === "error" && !retried ? "error" : "ready";

  const config = metricConfigs[metric];
  const series = [
    { id: "class2", label: "初二（2）班", values: config.classValues, color: "var(--ole-accent-blue-ui)", area: true },
    { id: "grade", label: "年级均线", values: config.gradeValues, color: "var(--ole-text-secondary)", dashed: true },
  ] as const;

  const legend = series.map((item, idx) => ({
    id: item.id,
    label: item.label,
    color: seriesColor(idx, item.color),
    dashed: "dashed" in item ? item.dashed : false,
    value: `${item.values[item.values.length - 1]!.toFixed(1)}${config.unit}`,
  }));

  function toggleSeries(id: string) {
    setHidden((prev) => {
      const next = new Set(prev);
      if (next.has(id)) {
        next.delete(id);
      } else if (next.size < series.length - 1) {
        next.add(id);
      }
      return next;
    });
  }

  const tableColumns = [
    { key: "exam", label: "阶段测评", align: "start" as const },
    { key: "class2", label: `初二（2）班 (${config.unit})`, align: "end" as const },
    { key: "grade", label: `年级均线 (${config.unit})`, align: "end" as const },
    { key: "diff", label: "较年级差值", align: "end" as const },
  ];

  const tableRows = assessments.map((exam, idx) => {
    const c = config.classValues[idx]!;
    const g = config.gradeValues[idx]!;
    const diff = c - g;
    return {
      exam,
      class2: c.toFixed(1),
      grade: g.toFixed(1),
      diff: `${diff >= 0 ? "+" : ""}${diff.toFixed(1)}${config.unit}`,
    };
  });

  if (state === "events") return <UpdateEventsExample />;
  if (state === "timeline") return <RadialTimelineExample />;

  return (
    <div
      data-stage-specimen=""
      data-visual-scope="component"
      data-chart-trend-specimen={state}
      className="mx-auto w-full min-w-0 max-w-4xl"
    >
      <ChartShell
        title="学情趋势与均分对比"
        subtitle="八年级数学 · 近 6 次阶段测评追踪（支持键盘 ← / → 游标读数）"
        kpiValue={config.kpiValue}
        kpiUnit={config.unit}
        kpiDelta={config.delta}
        status={status}
        onRetry={() => setRetried(true)}
        legend={legend}
        hiddenSeriesIds={hidden}
        onToggleSeries={toggleSeries}
        footnote="点击图例可单独隔离曲线；数据来自画廊匿名教学样例。"
        tableColumns={tableColumns}
        tableRows={tableRows}
        controls={
          <ToggleGroup
            variant="segmented"
            size="sm"
            aria-label="学情指标切换"
            value={[metric]}
            onValueChange={([value]) => {
              if (value === "average" || value === "excellent" || value === "mastery") setMetric(value);
            }}
          >
            <ToggleGroupItem value="average">均分</ToggleGroupItem>
            <ToggleGroupItem value="excellent">优秀率</ToggleGroupItem>
            <ToggleGroupItem value="mastery">得分率</ToggleGroupItem>
          </ToggleGroup>
        }
      >
        <PrismAreaLineChart
          categories={assessments}
          series={series}
          hiddenSeriesIds={hidden}
          referenceLine={config.reference}
          unit={config.unit}
          yDomain={config.domain}
          ariaLabel={`八年级数学${config.label}趋势图`}
        />
      </ChartShell>
    </div>
  );
}

function RadialTimelineExample() {
  const [selectedId, setSelectedId] = useState<string | null>(null);
  const time = (minutes: number) => [Math.floor(minutes / 60), minutes % 60].map(n => String(n).padStart(2, "0")).join(":");
  const values = [1,1,2,1,2,2,3,2,3,4,5,3,2,1,1,0,0,1,2,3,4,5,7,8,7,5,5,7,8,9,8,7,6,7,6,6,5,4,3,3,2,2,1,1,1,0,0,0];
  return <div data-stage-specimen="" data-visual-scope="component" className="mx-auto w-full min-w-0 max-w-4xl">
    <ChartShell title="上午收卷轨迹" subtitle="每根短线代表 5 分钟内收到的答卷数，越长表示收卷越多。"
      tableColumns={[{key:"time", label:"时段开始"},{key:"count",label:"收到答卷数"}]}
      tableRows={values.map((count, i) => ({time: time(480 + 5*i), count}))}>
      <RadialTimeline ariaLabel="上午按时段收卷" start={480} end={720} formatTime={time} values={values} unit="份"
        summary="十点后收卷集中" selectedId={selectedId} onSelect={setSelectedId}
        events={[
          {id:"start", time:506, label:"首批入库"},
          {id:"pause", time:558, label:"缺页待补", tone:"warning"},
          {id:"peak", time:627, label:"收卷高峰"},
          {id:"done", time:698, label:"完成核对"},
        ]} />
    </ChartShell>
  </div>;
}

const updates: readonly TimelineLane[] = [
  { id: "documents", label: "知识库", events: [
    { id: "add", start: 1, label: "新增 · 科学实验手册" },
    { id: "publish", start: 3, label: "审核通过 · 科学实验手册" },
    { id: "archive", start: 6, label: "停用 · 旧版选课指南" },
  ] },
  { id: "models", label: "模型管理", events: [
    { id: "access", start: 3, label: "调整数学组开放范围", tone: "warning" },
    { id: "quota", start: 5, label: "调整科学组额度", tone: "warning" },
  ] },
  { id: "timetable", label: "调课", events: [
    { id: "swap", start: 2, label: "周一数学与周三英语对调", tone: "success" },
    { id: "change", start: 3, label: "周四音乐课更换教室", tone: "success" },
  ] },
];

function UpdateEventsExample() {
  const [selected, setSelected] = useState("publish");
  const records = updates.flatMap(lane => lane.events.map(event => ({ ...event, lane: lane.label })));
  const active = records.find(event => event.id === selected)!;
  const details = records.filter(event => event.start === active.start);
  const time = (v: number) => "12/" + (14 + v);
  const title = "近期更新记录";
  return <section data-stage-specimen="" data-visual-scope="component" className="mx-auto w-full min-w-0 max-w-3xl">
    <ChartShell title={title} subtitle="选取事件，核对同日变更 · 示例数据">
      <div className="grid min-w-0 gap-4">
        <TimelineLanes ariaLabel={title} lanes={updates} bounds={[0, 8]}
          formatTime={time} selectedId={selected} onSelect={setSelected} />
        <div role="status" className="grid gap-2 border-t border-border pt-3 text-ui-body">
          <strong className="font-medium tabular-nums">
            {time(active.start!)} · {details.length} 项更新
          </strong>
          {details.map(event => <div key={event.id} className="flex flex-wrap items-baseline gap-x-3">
            <span className="text-ui-meta text-muted-foreground">{event.lane}</span>
            <span className={selected === event.id ? "font-medium text-foreground" : "text-muted-foreground"}>{event.label}</span>
          </div>)}
        </div>
      </div>
    </ChartShell>
  </section>;
}
