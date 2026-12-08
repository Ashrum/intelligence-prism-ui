import {
  Badge, Button, GradingQueueList, NumericText,
  Drawer, DrawerClose, DrawerDescription, DrawerFooter, DrawerHeader, DrawerPanel, DrawerPopup, DrawerTitle, DrawerTrigger,
  type GradingQueueRowItem, type GradingQueueStatusProps, type GradingQueueTab,
} from "@ole/ui";
import { useRef, useState, type ReactElement } from "react";
import { GallerySelect } from "./gallery-select";
import { gradingQueueExamples, type GradingQueueItem, type GradingQueueStatus } from "./grading-queue-data";

const tabs = [
  { value: "all", label: "全部" },
  { value: "mine", label: "待我处理" },
  { value: "processing", label: "处理中" },
] as const;
type QueueTab = (typeof tabs)[number]["value"];

const allClasses = "all";

// GR-01 task categories, priority and preview limit at ole-workbench/gitlab/main@1cd846865d4fccc25fb86921dc6cd082aaaaaad0.
// src/features/teacher/grading/list-model.ts:65–71, next/grading-home-model.ts:29–61 and next/GradingQueueList.tsx:9–61.
const queueStatuses = {
  "scan-issue": { category: "mine", priority: 3, text: "扫描异常", variant: "action-required", action: "核对卷面" },
  review: { category: "mine", priority: 2, text: "待人工复核", variant: "review-recommended", action: "查看待复核" },
  receiving: { category: "processing", priority: 1, text: "扫描中", variant: "info", action: "查看收卷" },
  "ready-to-scan": { category: "mine", priority: 0, text: "待扫描", variant: "action-required", action: "查看收卷要求" },
  grading: { category: "processing", priority: 0, text: "AI 批阅中", variant: "info", action: "查看进度" },
} as const satisfies Record<GradingQueueStatus, {
  category: Exclude<QueueTab, "all">;
  priority: number;
  text: string;
  variant: GradingQueueStatusProps["variant"];
  action: string;
}>;

function compareQueueItems(first: GradingQueueItem, second: GradingQueueItem) {
  return queueStatuses[second.status].priority - queueStatuses[first.status].priority
    || first.createdAt.localeCompare(second.createdAt)
    || first.id.localeCompare(second.id);
}

function TaskDetail({ item, button }: { item: GradingQueueItem; button: ReactElement }) {
  const trigger = useRef<HTMLButtonElement>(null);
  const close = useRef<HTMLButtonElement>(null);

  return (
    <Drawer position="right">
      <DrawerTrigger ref={trigger} render={button} />
      <DrawerPopup data-visual-scope="component" initialFocus={close} finalFocus={trigger}>
        <DrawerHeader className="shrink-0" allowSelection>
          <DrawerTitle className="wrap-anywhere leading-tight">{item.title}</DrawerTitle>
          <DrawerDescription>{item.className} · {item.subject} · 样例记录</DrawerDescription>
        </DrawerHeader>
        <DrawerPanel className="grid content-start gap-4">
          <dl className="grid gap-3">
            <div className="grid gap-1">
              <dt className="text-ui-meta text-muted-foreground">当前状态</dt>
              <dd><Badge variant={queueStatuses[item.status].variant}>{queueStatuses[item.status].text}</Badge></dd>
            </div>
            <div className="grid gap-1">
              <dt className="text-ui-meta text-muted-foreground">创建日期</dt>
              <dd className="text-ui-body"><time dateTime={item.createdAt}><NumericText>{item.createdAt.slice(0, 10)}</NumericText></time></dd>
            </div>
            {item.facts.map(({ label, value }) => (
              <div key={label} className="grid gap-1">
                <dt className="text-ui-meta text-muted-foreground">{label}</dt>
                <dd className="text-ui-body wrap-anywhere">{value}</dd>
              </div>
            ))}
          </dl>
          <div className="grid gap-1 border-t border-border pt-3">
            <h3 className="text-ui-body font-medium">教师下一步</h3>
            <p className="text-ui-body wrap-anywhere text-muted-foreground">{item.nextStep}</p>
          </div>
        </DrawerPanel>
        <DrawerFooter className="mt-auto shrink-0">
          <DrawerClose ref={close} render={<Button variant="outline" />}>关闭</DrawerClose>
        </DrawerFooter>
      </DrawerPopup>
    </Drawer>
  );
}

export default function GradingQueueSpecimen() {
  const classFilter = useRef<HTMLButtonElement>(null);
  const [selectedClass, setSelectedClass] = useState(allClasses);

  const classes = new Map(gradingQueueExamples.map(({ classId, className }) => [classId, className]));
  const classOptions = Object.fromEntries([[allClasses, "全部班级"], ...[...classes]
    .sort(([, first], [, second]) => first.localeCompare(second, "zh-CN"))]);
  const scopedItems = gradingQueueExamples
    .filter(({ classId }) => selectedClass === allClasses || classId === selectedClass)
    .sort(compareQueueItems);

  function resetClassFilter() {
    setSelectedClass(allClasses);
    classFilter.current?.focus();
  }

  const rows = scopedItems.map((item) => ({
    category: queueStatuses[item.status].category,
    row: {
      id: item.id,
      title: item.title,
      metadata: `${item.className} · ${item.summary}`,
      needsAttention: queueStatuses[item.status].category === "mine",
      status: { label: queueStatuses[item.status].text, variant: queueStatuses[item.status].variant },
      timestamp: { label: item.createdAt.slice(0, 10), dateTime: item.createdAt },
      primaryAction: {
        label: queueStatuses[item.status].action,
        render: (button) => <TaskDetail item={item} button={button} />,
      },
    } satisfies GradingQueueRowItem,
  }));
  const queueTabs = tabs.map(({ value, label }): GradingQueueTab => ({
    value,
    label,
    items: rows.filter(({ category }) => value === "all" || value === category).map(({ row }) => row),
    emptyState: selectedClass === allClasses
      ? { state: "empty", title: value === "all" ? "暂无批阅待办" : `暂无${label}任务` }
      : { state: "no-results", title: "没有符合条件的批阅任务", onReset: resetClassFilter },
  }));

  return (
    <GradingQueueList title="批阅待办" tabsLabel="批阅任务状态" tabs={queueTabs}
      headerTrailing={<GallerySelect label="班级筛选" options={classOptions} value={selectedClass}
        onValueChange={setSelectedClass} triggerRef={classFilter} size="sm" />}
      data-visual-scope="component" data-stage-specimen="" data-grading-queue-specimen=""
      className="mx-auto max-w-4xl shadow-(--ole-shadow-tooltip)" />
  );
}
