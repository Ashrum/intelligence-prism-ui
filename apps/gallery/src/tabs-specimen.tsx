import { Badge, Tabs, TabsList, TabsPanel, TabsTab } from "@ole/ui";
import { House, Inbox, ListChecks, Settings, ShoppingBasket } from "lucide-react";

type TeacherTask = { title: string; context: string; status: string };

const teacherTabsSurface = "min-w-0 gap-3 rounded-lg border border-[color:var(--ole-border-subtle)] bg-card p-3 text-card-foreground sm:p-4";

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

const countedTasks = [
  ...teacherTasks,
  { title: "平行线性质验收", context: "八年级 1 班", status: "已完成" },
  { title: "整式乘法单元测验", context: "八年级 2 班", status: "已完成" },
];

const taskCountTabs = [
  { value: "all", label: "全部", tasks: countedTasks },
  { value: "pending", label: "待处理", tasks: countedTasks.filter(({ status }) => status !== "已完成") },
  { value: "completed", label: "已完成", tasks: countedTasks.filter(({ status }) => status === "已完成") },
];

const inboxMessages = [
  { title: "周练答卷已提交", context: "八年级 2 班 · 6 份答卷", unread: true },
  { title: "单元练习等待复核", context: "八年级 1 班 · 二次函数", unread: true },
  { title: "讲评资料已共享", context: "数学备课组 · 平行线性质", unread: false },
];

function TeacherTaskList({ label, tasks }: { label: string; tasks: readonly TeacherTask[] }) {
  return (
    <ul aria-label={label} className="divide-y divide-border border-t border-border">
      {tasks.map(({ title, context, status }) => (
        <li key={title} className="flex flex-wrap items-start justify-between gap-x-3 gap-y-1 py-2">
          <div className="min-w-0">
            <p className="wrap-anywhere text-ui-body font-medium">{title}</p>
            <p className="text-ui-meta text-muted-foreground">{context}</p>
          </div>
          <Badge size="sm" variant="secondary">{status}</Badge>
        </li>
      ))}
    </ul>
  );
}

function WorkspaceTabs() {
  return (
    <Tabs defaultValue="tasks" className={teacherTabsSurface}>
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
        <TeacherTaskList label="待处理任务" tasks={teacherTasks} />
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

function TaskCountTabs() {
  return (
    <Tabs defaultValue="all" data-coss-particle="p-tabs-10" className={teacherTabsSurface}>
      <TabsList aria-label="教学任务状态" size="sm" activateOnFocus className="max-w-full flex-wrap justify-start">
        {taskCountTabs.map(({ value, label, tasks }) => (
          <TabsTab key={value} value={value}>
            {label}
            <Badge size="sm" variant="outline" className="not-in-data-active:text-muted-foreground">{tasks.length}</Badge>
          </TabsTab>
        ))}
      </TabsList>
      {taskCountTabs.map(({ value, label, tasks }) => (
        <TabsPanel key={value} value={value} className="min-w-0">
          <TeacherTaskList label={`${label}教学任务`} tasks={tasks} />
        </TabsPanel>
      ))}
    </Tabs>
  );
}

function InboxCountTabs() {
  const unreadCount = inboxMessages.filter(({ unread }) => unread).length;
  return (
    <Tabs defaultValue="overview" data-coss-particle="p-tabs-12" className={teacherTabsSurface}>
      <TabsList aria-label="教师消息面板" activateOnFocus className="self-center">
        <TabsTab aria-label="概览" className="size-10!" value="overview">
          <House aria-hidden="true" />
        </TabsTab>
        <TabsTab aria-label={`收件箱，${unreadCount} 条未读消息`} className="size-10!" value="inbox">
          <Inbox aria-hidden="true" />
          <Badge aria-hidden="true" size="sm"
            className="absolute end-0 top-0 rounded-full not-in-data-active:border-border not-in-data-active:bg-card not-in-data-active:text-muted-foreground">
            {unreadCount}
          </Badge>
        </TabsTab>
        <TabsTab aria-label="设置" className="size-10!" value="settings">
          <Settings aria-hidden="true" />
        </TabsTab>
      </TabsList>
      <TabsPanel value="overview" className="border-t border-border pt-2">
        <p className="text-ui-body font-medium">教师消息概览</p>
        <p className="text-ui-meta text-muted-foreground">{unreadCount} 条未读消息，共 {inboxMessages.length} 条。</p>
      </TabsPanel>
      <TabsPanel value="inbox">
        <ul aria-label="教师收件箱" className="divide-y divide-border border-t border-border">
          {inboxMessages.map(({ title, context, unread }) => (
            <li key={title} className="flex flex-wrap items-start justify-between gap-x-3 gap-y-1 py-2">
              <div className="min-w-0">
                <p className="wrap-anywhere text-ui-body font-medium">{title}</p>
                <p className="text-ui-meta text-muted-foreground">{context}</p>
              </div>
              {unread && <Badge size="sm" variant="secondary">未读</Badge>}
            </li>
          ))}
        </ul>
      </TabsPanel>
      <TabsPanel value="settings" className="border-t border-border pt-2">
        <p className="text-ui-body font-medium">消息提醒设置</p>
        <dl className="mt-1 grid gap-1 text-ui-meta">
          <div className="flex flex-wrap justify-between gap-x-3">
            <dt>答卷提交与复核提醒</dt><dd className="text-muted-foreground">即时通知</dd>
          </div>
          <div className="flex flex-wrap justify-between gap-x-3">
            <dt>备课组资料更新</dt><dd className="text-muted-foreground">每日摘要</dd>
          </div>
        </dl>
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
  counts: TaskCountTabs,
  "icon-count": InboxCountTabs,
};

function isTabsPreset(state: string): state is keyof typeof presets {
  return Object.hasOwn(presets, state);
}

export default function TabsSpecimen({ state }: { state: string }) {
  const preset = isTabsPreset(state) ? state : "workspace";
  const Scene = presets[preset];
  const compact = preset !== "records" && preset !== "period";
  return (
    <section aria-label="教师工作台标签页" data-stage-specimen="" data-tabs-specimen={preset}
      className={`mx-auto w-full min-w-0 ${compact ? "max-w-sm" : "max-w-lg"}`}>
      <Scene />
    </section>
  );
}
