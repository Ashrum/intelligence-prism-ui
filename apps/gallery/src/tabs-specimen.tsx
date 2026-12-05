import { Badge, Tabs, TabsList, TabsPanel, TabsTab } from "@ole/ui";
import { ListChecks, ShoppingBasket } from "lucide-react";

const teacherTasks = [
  { title: "二次函数单元练习", context: "八年级 1 班", status: "待复核" },
  { title: "几何证明周练", context: "八年级 2 班", status: "待处理" },
  { title: "一次函数巩固练习", context: "八年级 3 班", status: "待处理" },
];

const basketQuestions = [
  { title: "根据图像判断一次函数的增减性", context: "选择题" },
  { title: "求直线与纵轴的交点坐标", context: "填空题" },
  { title: "用一次函数比较两种计费方案", context: "解答题" },
];

function WorkspaceTabs() {
  return (
    <Tabs defaultValue="tasks" data-coss-particle="p-tabs-10"
      className="min-w-0 gap-3 rounded-lg border border-[color:var(--ole-border-subtle)] bg-card p-3 text-card-foreground sm:p-4">
      <TabsList aria-label="教师工作台" size="sm" activateOnFocus className="w-full flex-wrap justify-start">
        <TabsTab value="tasks">
          <ListChecks aria-hidden="true" />
          任务 <Badge size="sm" variant="outline">{teacherTasks.length} 项</Badge>
        </TabsTab>
        <TabsTab value="basket">
          <ShoppingBasket aria-hidden="true" />
          试题篮 <Badge size="sm" variant="outline">{basketQuestions.length} 题</Badge>
        </TabsTab>
      </TabsList>
      <TabsPanel value="tasks" className="min-w-0">
        <ul aria-label="待处理任务" className="divide-y divide-border border-t border-border">
          {teacherTasks.map(({ title, context, status }) => (
            <li key={title} className="flex flex-wrap items-start justify-between gap-x-3 gap-y-1 py-2">
              <div className="min-w-0">
                <p className="wrap-anywhere text-ui-body font-medium">{title}</p>
                <p className="text-ui-meta text-muted-foreground">{context}</p>
              </div>
              <Badge size="sm" variant="secondary">{status}</Badge>
            </li>
          ))}
        </ul>
      </TabsPanel>
      <TabsPanel value="basket" className="min-w-0">
        <ul aria-label="已选试题" className="divide-y divide-border border-t border-border">
          {basketQuestions.map(({ title, context }) => (
            <li key={title} className="flex flex-wrap items-baseline justify-between gap-x-3 gap-y-1 py-2">
              <span className="min-w-0 wrap-anywhere text-ui-body font-medium">{title}</span>
              <span className="text-ui-meta text-muted-foreground">{context}</span>
            </li>
          ))}
        </ul>
      </TabsPanel>
    </Tabs>
  );
}

export function GradingRecordsTabs() {
  return (
    <Tabs defaultValue="all" className="min-w-0">
      <div className="min-w-0 p-1">
        <TabsList variant="underline" activateOnFocus aria-label="批阅工作记录" className="w-full flex-wrap justify-start">
          <TabsTab value="all">全部记录</TabsTab>
          <TabsTab value="pending">待我处理</TabsTab>
          <TabsTab value="completed">本学期已完成</TabsTab>
          <TabsTab value="archive" disabled>历史归档</TabsTab>
        </TabsList>
      </div>
      <TabsPanel value="all"><span className="text-ui-body">全部批阅记录</span></TabsPanel>
      <TabsPanel value="pending"><span className="text-ui-body">有 3 份答卷待复核。</span></TabsPanel>
      <TabsPanel value="completed"><span className="text-ui-body">本学期已完成 12 次批阅。</span></TabsPanel>
      <TabsPanel value="archive"><span className="text-ui-body">历史归档</span></TabsPanel>
    </Tabs>
  );
}

export function ReviewPeriodTabs() {
  return (
    <Tabs defaultValue="today" className="min-w-0">
      <TabsList aria-label="检查时间" size="sm">
        <TabsTab value="today">今天</TabsTab>
        <TabsTab value="term">本学期</TabsTab>
      </TabsList>
      <TabsPanel value="today"><span className="text-ui-body">今天已复核 8 份。</span></TabsPanel>
      <TabsPanel value="term"><span className="text-ui-body">本学期已复核 92 份。</span></TabsPanel>
    </Tabs>
  );
}

const presets = {
  workspace: WorkspaceTabs,
  records: GradingRecordsTabs,
  period: ReviewPeriodTabs,
};

export default function TabsSpecimen({ state }: { state: string }) {
  const preset = state === "records" || state === "period" ? state : "workspace";
  const Scene = presets[preset];
  return (
    <section aria-label="教师工作台标签页" data-stage-specimen="" data-tabs-specimen={preset}
      className={`mx-auto w-full min-w-0 ${preset === "workspace" ? "max-w-sm" : "max-w-lg"}`}>
      <Scene />
    </section>
  );
}
