import {
  Badge, Button, Card, Collapsible, CollapsiblePanel, CollapsibleTrigger,
  Drawer, DrawerClose, DrawerDescription, DrawerFooter, DrawerHeader, DrawerPanel, DrawerPopup, DrawerTitle, DrawerTrigger,
  PageStatePanel, Tabs, TabsList, TabsPanel, TabsTab, type BadgeProps,
} from "@ole/ui";
import { ArrowRight, ChevronDown, ChevronUp } from "lucide-react";
import { useId, useRef, useState, type ReactNode } from "react";
import { GallerySelect } from "./gallery-select";
import { gradingQueueExamples, type GradingQueueItem, type GradingQueueStatus } from "./grading-queue-data";

const tabs = [
  { value: "all", label: "全部" },
  { value: "mine", label: "待我处理" },
  { value: "processing", label: "处理中" },
] as const;
type QueueTab = (typeof tabs)[number]["value"];

const allClasses = "all";
const previewLimit = 3;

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
  variant: BadgeProps["variant"];
  action: string;
}>;

function compareQueueItems(first: GradingQueueItem, second: GradingQueueItem) {
  return queueStatuses[second.status].priority - queueStatuses[first.status].priority
    || first.createdAt.localeCompare(second.createdAt)
    || first.id.localeCompare(second.id);
}

function TaskDetail({ item }: { item: GradingQueueItem }) {
  const trigger = useRef<HTMLButtonElement>(null);
  const close = useRef<HTMLButtonElement>(null);
  const { action } = queueStatuses[item.status];

  return (
    <Drawer position="right">
      <DrawerTrigger ref={trigger} aria-label={`${action} · ${item.title}`}
        render={<Button variant="outline" size="sm" />}>
        {action}<ArrowRight aria-hidden="true" />
      </DrawerTrigger>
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
              <dd className="text-ui-body tabular-nums"><time dateTime={item.createdAt}>{item.createdAt.slice(0, 10)}</time></dd>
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

export function GradingQueueList({ items, renderInspect }: {
  items: readonly GradingQueueItem[];
  renderInspect: (item: GradingQueueItem) => ReactNode;
}) {
  const heading = useId();
  const classFilter = useRef<HTMLButtonElement>(null);
  const [tab, setTab] = useState<QueueTab>("all");
  const [selectedClass, setSelectedClass] = useState(allClasses);
  const [expanded, setExpanded] = useState(false);

  const classes = new Map(items.map(({ classId, className }) => [classId, className]));
  const classOptions = Object.fromEntries([[allClasses, "全部班级"], ...[...classes]
    .sort(([, first], [, second]) => first.localeCompare(second, "zh-CN"))]);
  const scope = classes.has(selectedClass) ? selectedClass : allClasses;
  const scopedItems = items.filter(({ classId }) => scope === allClasses || classId === scope);
  const byTab = {
    all: scopedItems,
    mine: scopedItems.filter(({ status }) => queueStatuses[status].category === "mine"),
    processing: scopedItems.filter(({ status }) => queueStatuses[status].category === "processing"),
  };
  const visibleItems = [...byTab[tab]].sort(compareQueueItems);
  const preview = visibleItems.slice(0, previewLimit);
  const remainder = visibleItems.slice(previewLimit);

  function resetClassFilter() {
    setSelectedClass(allClasses);
    classFilter.current?.focus();
  }

  const renderRow = (item: GradingQueueItem) => {
    const status = queueStatuses[item.status];
    return (
      <li key={item.id} data-grading-queue-row={item.id}
        className="grid min-w-0 grid-cols-[minmax(0,1fr)_auto] items-center gap-x-3 gap-y-2 px-3 py-2.5 transition-colors hover:bg-muted/40 @min-[34rem]:grid-cols-[minmax(0,1fr)_6.5rem_7rem] @min-[34rem]:px-4">
        <div className="col-span-full min-w-0 @min-[34rem]:col-span-1">
          <h3 className="text-ui-body wrap-anywhere font-medium">{item.title}</h3>
          <p className="text-ui-meta wrap-anywhere text-muted-foreground tabular-nums">{item.className} · {item.summary}</p>
        </div>
        <div><Badge variant={status.variant}>{status.text}</Badge></div>
        <div className="justify-self-end">{renderInspect(item)}</div>
      </li>
    );
  };

  return (
    <Card render={<section />} aria-labelledby={heading} data-visual-scope="component" data-stage-specimen="" data-grading-queue-specimen=""
      className="@container mx-auto w-full min-w-0 max-w-4xl border-border shadow-(--ole-shadow-tooltip)">
      <header className="flex flex-wrap items-center justify-between gap-x-4 gap-y-2 px-3 py-3 @min-[34rem]:px-4">
        <h2 id={heading} className="text-ui-title">批阅待办</h2>
        <GallerySelect label="班级筛选" options={classOptions} value={scope}
          onValueChange={setSelectedClass} triggerRef={classFilter} size="sm" />
      </header>
      <Tabs className="min-w-0 gap-0" value={tab} onValueChange={(value) => {
        if (value === "all" || value === "mine" || value === "processing") setTab(value);
      }}>
        <TabsList aria-label="批阅任务状态" size="sm" variant="underline"
          className="w-full min-w-0 justify-start px-3 @min-[34rem]:px-4">
          {tabs.map(({ value, label }) => (
            <TabsTab key={value} value={value} className="grow-0 px-2.5">
              {label} <span className="text-ui-meta text-muted-foreground tabular-nums">{byTab[value].length}</span>
            </TabsTab>
          ))}
        </TabsList>
        {tabs.map(({ value, label }) => (
          <TabsPanel key={value} value={value}>
            {value === tab && (visibleItems.length > 0 ? (
              <Collapsible open={expanded && remainder.length > 0} onOpenChange={setExpanded}>
                <ul className="divide-y divide-border">{preview.map(renderRow)}</ul>
                {remainder.length > 0 && <>
                  <CollapsiblePanel>
                    <ul className="divide-y divide-border border-t border-border">{remainder.map(renderRow)}</ul>
                  </CollapsiblePanel>
                  <div className="flex justify-center border-t border-border px-3 py-1.5">
                    <CollapsibleTrigger render={<Button variant="ghost" size="sm" />}>
                      {expanded ? <>收起其余项<ChevronUp aria-hidden="true" /></> : <>展开其余 {remainder.length} 项<ChevronDown aria-hidden="true" /></>}
                    </CollapsibleTrigger>
                  </div>
                </>}
              </Collapsible>
            ) : scope === allClasses ? (
              <PageStatePanel state="empty" title={value === "all" ? "暂无批阅待办" : `暂无${label}任务`} />
            ) : (
              <PageStatePanel state="no-results" title="没有符合条件的批阅任务" onReset={resetClassFilter} />
            ))}
          </TabsPanel>
        ))}
      </Tabs>
    </Card>
  );
}

export default function GradingQueueSpecimen() {
  return <GradingQueueList items={gradingQueueExamples} renderInspect={(item) => <TaskDetail item={item} />} />;
}
