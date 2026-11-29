import {
  Badge, Button, Command, CommandDialog, CommandDialogPopup, CommandDialogPrimitive, CommandDialogTrigger,
  CommandEmpty, CommandInput, CommandItem, CommandList, CommandPanel, Kbd, Popover, PopoverClose, PopoverPopup,
  PopoverTitle, PopoverTrigger, Sheet, SheetHeader, SheetPanel, SheetPopup, SheetTitle, SheetTrigger, TopBar,
} from "@ole/ui";
import {
  Bell, BellDot, BookOpen, ChartColumnBig, ChartNoAxesCombined, Circle, CircleCheck, ClipboardCheck,
  Clock3, Inbox, ListChecks, Menu, Search, Sparkles,
} from "lucide-react";
import { useEffect, useId, useState } from "react";
import { DemoSection } from "./demo-section";

const areas = [
  { id: "agent", label: "Agent", icon: Sparkles },
  { id: "grading", label: "智能批阅", icon: ClipboardCheck },
  { id: "resources", label: "教学资源", icon: BookOpen },
  { id: "analytics", label: "学情分析", icon: ChartNoAxesCombined },
] as const;
type Area = typeof areas[number];

const pendingGrading = 3;
const gradingStatuses = [
  { id: "all", label: "全部", icon: ListChecks, count: 20 },
  { id: "mine", label: "待我处理", icon: Inbox, count: pendingGrading },
  { id: "processing", label: "处理中", icon: Clock3, count: 1 },
  { id: "completed", label: "已完成", icon: CircleCheck, count: 16 },
] as const;

const examples = [
  { id: "compact", title: "紧凑组合", underline: true, searchOutline: true },
  { id: "daily", title: "5175 胶囊样式", underline: true, searchOutline: false },
  { id: "candidate", title: "5197 导航样式", underline: false, searchOutline: true },
] as const;
type TopbarExample = typeof examples[number];

const notices = [
  { title: "有答卷待复核", detail: "二次函数单元练习 · 3 份待处理" },
  { title: "班级学情已更新", detail: "八年级 2 班 · 本周概览" },
];

function areaHref(area: Area["id"]) {
  const params = new URLSearchParams(window.location.search);
  params.set("teacher-area", area);
  return `?${params}#teacher-topbar`;
}

export function TeacherBellIcon({ unread }: { unread: boolean }) {
  return unread ? <BellDot aria-hidden="true" className="teacher-topbar-bell-dot" /> : <Bell aria-hidden="true" />;
}

export function GradingReminderDot() {
  return <>
    <Circle aria-hidden="true" size={6} className="teacher-topbar-grading-dot size-1.5 shrink-0" />
    <span className="sr-only">有待处理事项</span>
  </>;
}

function AreaLinks({ active, example, inSheet = false }: {
  active: Area["id"];
  example: TopbarExample;
  inSheet?: boolean;
}) {
  const underline = example.underline && !inSheet;

  return (
    <nav aria-label="教师工作台一级导航" className={inSheet ? "flex flex-col gap-1" : "teacher-topbar-nav"}
      data-underline={underline || undefined}>
      {areas.map(({ id, label, icon }) => {
        const selected = id === active;
        const Icon = selected && id === "analytics" ? ChartColumnBig : icon;
        return (
          <Button key={id} size="sm" variant={selected && !underline ? "secondary" : "ghost"}
            render={<a href={areaHref(id)} />}
            aria-current={selected ? "page" : undefined}
            data-teacher-module={example.id === "candidate" ? id : undefined}
            className={inSheet ? "w-full justify-start" : undefined}>
            {!underline && <Icon aria-hidden="true" fill={selected ? "currentColor" : "none"} data-teacher-area-icon={id} />}
            <span className="teacher-topbar-nav-label">{label}</span>
            {id === "grading" && pendingGrading > 0 && <GradingReminderDot />}
          </Button>
        );
      })}
    </nav>
  );
}

function GradingL2Preview() {
  const [selected, setSelected] = useState<typeof gradingStatuses[number]["id"]>("all");
  const fieldId = useId();

  return (
    <section id="teacher-l2-counts" aria-labelledby={`${fieldId}-title`}
      className="w-52 max-w-full scroll-mt-4 rounded-lg border border-border bg-card p-(--ole-inline-gap)">
      <h3 id={`${fieldId}-title`} className="px-2 pb-1 text-ui-meta font-medium text-muted-foreground">
        L2 · 批阅状态
      </h3>
      <div className="grid gap-1">
        {gradingStatuses.map(({ id, label, icon: Icon, count }) => {
          const countId = `${fieldId}-${id}`;
          return (
            <Button key={id} size="sm" variant={selected === id ? "secondary" : "ghost"}
              aria-label={label} aria-pressed={selected === id} aria-describedby={countId}
              className="min-h-9 w-full justify-start" onClick={() => setSelected(id)}>
              <Icon aria-hidden="true" />{label}
              <Badge id={countId} size="sm" variant="secondary"
                className={id === "mine" && count > 0 ? "ms-auto teacher-topbar-reminder-count" : "ms-auto"}>{count}</Badge>
            </Button>
          );
        })}
      </div>
    </section>
  );
}

function WorkbenchSearchTrigger({ outline = true }: { outline?: boolean }) {
  const shortcut = /Mac|iPad|iPhone/i.test(navigator.platform) ? "⌘ K" : "Ctrl K";
  return (
    <CommandDialogTrigger aria-label="搜索工作台页面" aria-keyshortcuts="Control+K Meta+K"
      data-teacher-topbar-search="" className="teacher-topbar-search"
      render={<Button variant={outline ? "outline" : "ghost"} size="sm" />}>
      <Search aria-hidden="true" />
      <span className="teacher-topbar-search-label">搜索</span>
      <Kbd className="teacher-topbar-search-label" aria-hidden="true">{shortcut}</Kbd>
    </CommandDialogTrigger>
  );
}

function WorkbenchSearchPopup() {
  return (
    <CommandDialogPopup className="max-w-sm">
      <CommandDialogPrimitive.Title className="sr-only">搜索工作台页面</CommandDialogPrimitive.Title>
      <CommandDialogPrimitive.Description className="sr-only">在四个工作台模块中查找并切换。</CommandDialogPrimitive.Description>
      <Command items={areas} itemToStringValue={(item) => (item as Area).label}>
        <CommandInput aria-label="搜索功能模块" placeholder="搜索功能模块…" />
        <CommandPanel>
          <CommandEmpty>未找到匹配模块。</CommandEmpty>
          <CommandList>
            {(area: Area) => (
              <CommandItem key={area.id} value={area} onClick={() => window.location.assign(areaHref(area.id))}>
                <area.icon aria-hidden="true" />{area.label}
              </CommandItem>
            )}
          </CommandList>
        </CommandPanel>
      </Command>
    </CommandDialogPopup>
  );
}

function TeacherTopbar({ example, active, unread, onReadAll }: {
  example: TopbarExample;
  active: Area["id"];
  unread: boolean;
  onReadAll: () => void;
}) {
  const noticeLabel = unread ? "通知，有未读" : "通知";
  const dailyStyle = example.id === "daily";

  return (
    <section data-teacher-topbar-variant={example.id} aria-labelledby={`teacher-topbar-${example.id}-title`}>
      <h3 id={`teacher-topbar-${example.id}-title`} className="mb-2 text-ui-meta font-medium text-muted-foreground">
        {example.title}
      </h3>
      <div className="teacher-topbar-preview">
        <TopBar
          navigation={
            <>
              <Sheet>
                <SheetTrigger aria-label="打开工作台导航" className="teacher-topbar-menu"
                  render={<Button size="icon-sm" variant="ghost" />}><Menu aria-hidden="true" /></SheetTrigger>
                <SheetPopup side="left" className="max-w-xs" closeProps={{ "aria-label": "关闭工作台导航" }}>
                  <SheetHeader><SheetTitle>工作台导航</SheetTitle></SheetHeader>
                  <SheetPanel><AreaLinks active={active} example={example} inSheet /></SheetPanel>
                </SheetPopup>
              </Sheet>
              <span className="text-ui-action whitespace-nowrap">教师工作台</span>
            </>
          }
          context={<AreaLinks active={active} example={example} />}
          actions={
            <>
              <WorkbenchSearchTrigger outline={example.searchOutline} />
              <Popover>
                <PopoverTrigger aria-label={noticeLabel}
                  render={<Button variant="ghost" size="icon-sm" className="teacher-topbar-bell" />}>
                  <TeacherBellIcon unread={unread} />
                </PopoverTrigger>
                <PopoverPopup align="end" collisionPadding={8}
                  className={dailyStyle ? "w-80 max-w-[var(--available-width)] rounded-2xl" : "w-72 max-w-[var(--available-width)]"}>
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <PopoverTitle>{dailyStyle ? "通知" : "最近通知"}</PopoverTitle>
                    {unread && <PopoverClose render={<Button size="xs" variant="ghost" />}
                      onClick={onReadAll}>全部标为已读</PopoverClose>}
                  </div>
                  <ul className="mt-1 divide-y divide-border">
                    {notices.map(({ title, detail }) => (
                      <li className="flex items-start gap-2 py-2" key={title}>
                        <Circle aria-hidden="true" data-unread={unread || undefined}
                          size={6} fill="currentColor" stroke="none"
                          className="mt-2 shrink-0 text-(--ole-accent-magenta-ui) not-data-unread:invisible" />
                        <div className="min-w-0 space-y-1">
                          <p className="text-ui-action">
                            {title}{unread && <span className="sr-only">，未读</span>}
                          </p>
                          <p className="text-ui-meta text-muted-foreground">{detail}</p>
                        </div>
                      </li>
                    ))}
                  </ul>
                </PopoverPopup>
              </Popover>
            </>
          }
        />
      </div>
    </section>
  );
}

function useWorkbenchSearchShortcut(sectionId: "teacher-topbar" | "workbench-search") {
  useEffect(() => {
    function openSearch(event: KeyboardEvent) {
      const section = document.getElementById(sectionId);
      const focus = document.activeElement;
      if (!section || event.defaultPrevented || event.repeat || !(event.ctrlKey || event.metaKey)
        || event.key.toLowerCase() !== "k") return;
      if (focus !== document.body && !section.contains(focus)) return;
      if (focus === document.body && window.location.hash !== `#${sectionId}`) return;
      if (document.querySelector('[role="dialog"][data-open], [role="alertdialog"][data-open]')) return;
      const row = focus?.closest("[data-teacher-topbar-variant]") ?? section;
      const search = row.querySelector<HTMLButtonElement>("[data-teacher-topbar-search]");
      if (!search) return;
      event.preventDefault();
      search.focus();
      search.click();
    }
    document.addEventListener("keydown", openSearch);
    return () => document.removeEventListener("keydown", openSearch);
  }, [sectionId]);
}

export function WorkbenchSearchDemo() {
  useWorkbenchSearchShortcut("workbench-search");
  return (
    <DemoSection id="workbench-search" title="工作台搜索 · Command" lang="zh">
      <CommandDialog>
        <div className="flex"><WorkbenchSearchTrigger /></div>
        <WorkbenchSearchPopup />
      </CommandDialog>
    </DemoSection>
  );
}

export function TeacherTopbarDemo() {
  const [unread, setUnread] = useState(true);
  const selected = new URLSearchParams(window.location.search).get("teacher-area");
  const active = areas.find(({ id }) => id === selected)?.id ?? "grading";
  useWorkbenchSearchShortcut("teacher-topbar");

  return (
    <DemoSection id="teacher-topbar" title="教师工作台顶栏对照" lang="zh">
      <CommandDialog>
        <div className="grid min-w-0 gap-(--ole-section-gap)">
          {examples.map(example => <TeacherTopbar key={example.id} example={example} active={active}
            unread={unread} onReadAll={() => setUnread(false)} />)}
          <GradingL2Preview />
        </div>
        <WorkbenchSearchPopup />
      </CommandDialog>
    </DemoSection>
  );
}
