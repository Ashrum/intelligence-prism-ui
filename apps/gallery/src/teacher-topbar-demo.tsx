import {
  Badge, Button, Command, CommandDialog, CommandDialogPopup, CommandDialogPrimitive, CommandDialogTrigger,
  CommandEmpty, CommandInput, CommandItem, CommandList, CommandPanel, Kbd, Popover, PopoverClose, PopoverPopup,
  PopoverTitle, PopoverTrigger, Sheet, SheetHeader, SheetPanel, SheetPopup, SheetTitle, SheetTrigger, ToggleGroup, ToggleGroupItem, TopBar,
} from "@ole/ui";
import {
  Bell, BellDot, BookOpen, ChartColumnBig, ChartNoAxesCombined, ChevronLeft, ChevronRight, Circle, CircleCheck, ClipboardCheck,
  Clock3, Inbox, ListChecks, Menu, Search, Sparkles,
} from "lucide-react";
import { useCallback, useEffect, useId, useRef, useState, useSyncExternalStore, type KeyboardEvent as ReactKeyboardEvent, type MouseEvent, type RefObject } from "react";
import { hasOpenModal, isSearchShortcut } from "./gallery-keyboard";
import { galleryHref, galleryLocationChange } from "./gallery-routes";
import { ShowcaseFrame } from "./showcase-frame";

const areas = [
  { id: "agent", label: "Agent", icon: Sparkles },
  { id: "grading", label: "智能批阅", icon: ClipboardCheck },
  { id: "resources", label: "教学资源", icon: BookOpen },
  { id: "analytics", label: "学情分析", icon: ChartNoAxesCombined },
] as const;
type Area = typeof areas[number];

const pendingGrading = 3;
const gradingStatuses = [
  { id: "all", label: "全部", icon: ListChecks },
  { id: "mine", label: "待我处理", icon: Inbox },
  { id: "processing", label: "处理中", icon: Clock3 },
  { id: "completed", label: "已完成", icon: CircleCheck },
] as const;
type GradingStatus = typeof gradingStatuses[number]["id"];

const examTopics = [
  "二次函数单元练习", "几何证明周练", "一次函数巩固练习", "期中数学诊断", "有理数计算", "整式与因式分解", "勾股定理作业",
  "统计图表分析", "分式综合练习", "平行线推理", "二元一次方程组", "学情复习测验", "三角形全等", "期末模拟试卷",
  "平面直角坐标系", "矩形与菱形", "反比例函数练习", "数据整理与描述", "一元二次方程", "相似三角形专题",
];
const exams = examTopics.map((title, index) => ({
  id: `paper-${String(index + 1).padStart(2, "0")}`,
  title,
  className: `八年级 ${index % 3 + 1} 班`,
  submissions: 28 + index % 7,
  status: gradingStatuses[index < pendingGrading ? 1 : index === pendingGrading ? 2 : 3],
}));
const examPageSize = 4;

const notices = [
  { title: "有答卷待复核", detail: "二次函数单元练习 · 3 份待处理" },
  { title: "班级学情已更新", detail: "八年级 2 班 · 本周概览" },
];

function areaHref(area: Area["id"], anchor = "teacher-topbar") {
  const params = new URLSearchParams(window.location.search);
  params.set("teacher-area", area);
  return `?${params}#${anchor}`;
}

function readTeacherArea(): Area["id"] {
  const selected = new URLSearchParams(window.location.search).get("teacher-area");
  return areas.find(({ id }) => id === selected)?.id ?? "grading";
}

function subscribeToTeacherArea(onChange: () => void) {
  window.addEventListener(galleryLocationChange, onChange);
  window.addEventListener("popstate", onChange);
  return () => {
    window.removeEventListener(galleryLocationChange, onChange);
    window.removeEventListener("popstate", onChange);
  };
}

function selectTeacherArea(area: Area["id"], anchor?: string) {
  const href = areaHref(area, anchor);
  if (new URL(href, window.location.href).href === window.location.href) return;
  window.history.pushState(null, "", href);
  window.dispatchEvent(new CustomEvent(galleryLocationChange, { detail: { focusOwner: "stage" } }));
}

function restoreTeacherArea(area: string | null) {
  const url = new URL(window.location.href);
  if (area === null) url.searchParams.delete("teacher-area");
  else url.searchParams.set("teacher-area", area);
  if (url.href === window.location.href) return;
  window.history.replaceState(null, "", url);
  window.dispatchEvent(new Event(galleryLocationChange));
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

function AreaLinks({ active, inSheet = false, onSelect }: {
  active: Area["id"];
  inSheet?: boolean;
  onSelect: (area: Area["id"]) => void;
}) {
  function navigate(event: MouseEvent, area: Area["id"]) {
    if (event.defaultPrevented || event.button !== 0 || event.ctrlKey || event.metaKey || event.altKey || event.shiftKey) return;
    event.preventDefault();
    onSelect(area);
  }
  return (
    <nav aria-label="教师工作台一级导航" className={inSheet ? "flex flex-col gap-1" : "teacher-topbar-nav"}>
      {areas.map(({ id, label, icon }) => {
        const selected = id === active;
        const Icon = selected && id === "analytics" ? ChartColumnBig : icon;
        return (
          <Button key={id} size="sm" variant={selected ? "secondary" : "ghost"}
            render={<a href={areaHref(id)} />} onClick={(event) => navigate(event, id)}
            aria-current={selected ? "page" : undefined}
            className={inSheet ? "w-full justify-start" : "whitespace-nowrap"}>
            <Icon aria-hidden="true" fill={selected ? "currentColor" : "none"} data-teacher-area-icon={id} />
            {label}
            {id === "grading" && pendingGrading > 0 && <GradingReminderDot />}
          </Button>
        );
      })}
    </nav>
  );
}

function GradingL2Preview({ selected, onSelect }: { selected: GradingStatus; onSelect: (status: GradingStatus) => void }) {
  const fieldId = useId();

  return (
    <section aria-labelledby={`${fieldId}-title`}
      className="w-[212px] max-w-full scroll-mt-4 rounded-lg border border-border bg-card p-(--ole-inline-gap)">
      <h3 id={`${fieldId}-title`} className="px-2 pb-1 text-ui-meta font-medium text-muted-foreground">
        L2 · 批阅状态
      </h3>
      <ToggleGroup aria-labelledby={`${fieldId}-title`} orientation="vertical" size="sm" multiple={false}
        className="w-full gap-1" value={[selected]} onValueChange={([next]) => {
          const status = gradingStatuses.find(({ id }) => id === next);
          if (status) onSelect(status.id);
        }}>
        {gradingStatuses.map(({ id, label, icon: Icon }) => {
          const countId = `${fieldId}-${id}`;
          const count = id === "all" ? exams.length : exams.filter(({ status }) => status.id === id).length;
          return (
            <ToggleGroupItem key={id} value={id} aria-label={label} aria-describedby={countId}
              className="min-h-9 w-full justify-start">
              <Icon aria-hidden="true" />{label}
              <Badge id={countId} size="sm" variant="secondary"
                className={id === "mine" && count > 0 ? "ms-auto teacher-topbar-reminder-count" : "ms-auto teacher-topbar-count"}>{count}</Badge>
            </ToggleGroupItem>
          );
        })}
      </ToggleGroup>
    </section>
  );
}

function TeacherPaperList({ filter, page, onPage }: { filter: GradingStatus; page: number; onPage: (page: number) => void }) {
  const headingId = useId();
  const detailsId = useId();
  const [expanded, setExpanded] = useState<string | null>(null);
  const filtered = filter === "all" ? exams : exams.filter(({ status }) => status.id === filter);
  const pageCount = Math.ceil(filtered.length / examPageSize);
  const visible = filtered.slice(page * examPageSize, (page + 1) * examPageSize);
  return <section className="teacher-paper-list" data-slot="teacher-paper-list" aria-labelledby={headingId}>
    <header className="teacher-paper-list-header">
      <h3 id={headingId}>批阅试卷</h3>
      <p role="status">{filtered.length} 份试卷</p>
    </header>
    <ul aria-label="试卷清单">
      {visible.map(({ id, title, className, submissions, status }) => <li key={id} data-paper-id={id}>
        <div className="teacher-paper-row">
          <Button variant="ghost" size="sm" className="teacher-paper-name" aria-expanded={expanded === id}
            aria-controls={`${detailsId}-${id}`} onClick={() => setExpanded(expanded === id ? null : id)}>
            <span>{title}</span>
          </Button>
          <span className="teacher-paper-class">{className}</span>
          <Badge variant={status.id === "mine" ? "warning" : "secondary"} size="sm">{status.label}</Badge>
        </div>
        <p id={`${detailsId}-${id}`} hidden={expanded !== id} className="teacher-paper-details">已收 {submissions} 份答卷</p>
      </li>)}
    </ul>
    {pageCount > 1 && <nav aria-label="试卷清单分页" className="teacher-paper-pagination">
      <Button size="icon-sm" variant="ghost" aria-label="上一页试卷" disabled={page === 0} onClick={() => onPage(page - 1)}><ChevronLeft aria-hidden="true" /></Button>
      <span>{page + 1} / {pageCount}</span>
      <Button size="icon-sm" variant="ghost" aria-label="下一页试卷" disabled={page + 1 === pageCount} onClick={() => onPage(page + 1)}><ChevronRight aria-hidden="true" /></Button>
    </nav>}
  </section>;
}

function WorkbenchSearchTrigger({ trigger }: { trigger: RefObject<HTMLButtonElement | null> }) {
  const shortcut = /Mac|iPad|iPhone/i.test(navigator.platform) ? "⌘ K" : "Ctrl K";
  return (
    <CommandDialogTrigger ref={trigger} aria-label="搜索工作台页面" aria-keyshortcuts="Control+K Meta+K"
      data-teacher-topbar-search="" className="teacher-topbar-search"
      render={<Button variant="outline" size="sm" />}>
      <Search aria-hidden="true" />
      <span className="teacher-topbar-search-label">搜索</span>
      <Kbd className="teacher-topbar-search-label" aria-hidden="true">{shortcut}</Kbd>
    </CommandDialogTrigger>
  );
}

function WorkbenchSearchPopup({ trigger, onSelect }: { trigger: RefObject<HTMLButtonElement | null>; onSelect: (area: Area["id"]) => void }) {
  return (
    <CommandDialogPopup className="max-w-sm" finalFocus={trigger}>
      <CommandDialogPrimitive.Title className="sr-only">搜索工作台页面</CommandDialogPrimitive.Title>
      <CommandDialogPrimitive.Description className="sr-only">在四个工作台模块中查找并切换。</CommandDialogPrimitive.Description>
      <Command items={areas} itemToStringValue={(item) => (item as Area).label}>
        <CommandInput aria-label="搜索功能模块" placeholder="搜索功能模块…" />
        <CommandPanel>
          <CommandEmpty>未找到匹配模块。</CommandEmpty>
          <CommandList>
            {(area: Area) => (
              <CommandItem key={area.id} value={area} onClick={() => onSelect(area.id)}>
                <area.icon aria-hidden="true" />{area.label}
              </CommandItem>
            )}
          </CommandList>
        </CommandPanel>
      </Command>
    </CommandDialogPopup>
  );
}

function TeacherTopbar({ active, unread, onReadAll, noticeOpen, onNoticeOpenChange, search, onSelect }: {
  active: Area["id"];
  unread: boolean;
  onReadAll: () => void;
  noticeOpen: boolean;
  onNoticeOpenChange: (open: boolean) => void;
  search: ReturnType<typeof useWorkbenchSearch>;
  onSelect: (area: Area["id"]) => void;
}) {
  const noticeLabel = unread ? "通知，有未读" : "通知";
  const [menuOpen, setMenuOpen] = useState(false);
  return (
    <div className="teacher-topbar-preview">
        <TopBar
          navigation={
            <>
              <Sheet open={menuOpen} onOpenChange={setMenuOpen}>
                <SheetTrigger aria-label="打开工作台导航" className="teacher-topbar-menu"
                  render={<Button size="icon-sm" variant="ghost" />}><Menu aria-hidden="true" /></SheetTrigger>
                <SheetPopup side="left" className="max-w-xs" closeProps={{ "aria-label": "关闭工作台导航" }}>
                  <SheetHeader><SheetTitle>工作台导航</SheetTitle></SheetHeader>
                  <SheetPanel><AreaLinks active={active} inSheet onSelect={(area) => { onSelect(area); setMenuOpen(false); }} /></SheetPanel>
                </SheetPopup>
              </Sheet>
              <span className="text-ui-action whitespace-nowrap">教师工作台</span>
            </>
          }
          context={<AreaLinks active={active} onSelect={onSelect} />}
          actions={
            <div className="teacher-topbar-actions">
              <WorkbenchSearchTrigger trigger={search.trigger} />
              <Popover open={noticeOpen} onOpenChange={onNoticeOpenChange} modal={false}>
                <PopoverTrigger aria-label={noticeLabel}
                  render={<Button variant="ghost" size="icon-sm" />}>
                  <TeacherBellIcon unread={unread} />
                </PopoverTrigger>
                <PopoverPopup align="end" collisionPadding={8} finalFocus={() => !search.open}
                  className="w-72 max-w-[var(--available-width)]">
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <PopoverTitle>最近通知</PopoverTitle>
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
            </div>
          }
        />
    </div>
  );
}

function useWorkbenchSearch(standalone: boolean, beforeOpen?: () => void) {
  const trigger = useRef<HTMLButtonElement>(null);
  const [open, setOpen] = useState(false);

  function setSearchOpen(next: boolean) {
    if (next) beforeOpen?.();
    setOpen(next);
  }

  const openFromShortcut = useCallback((event: KeyboardEvent) => {
    if (!isSearchShortcut(event) || open || hasOpenModal() || !trigger.current) return;
    event.preventDefault();
    trigger.current.focus({ preventScroll: true });
    trigger.current.click();
  }, [open]);

  useEffect(() => {
    if (!standalone) return;
    const body = document.body;
    function onBodyKeyDown(event: KeyboardEvent) {
      if (event.target === body) openFromShortcut(event);
    }
    body.addEventListener("keydown", onBodyKeyDown);
    return () => body.removeEventListener("keydown", onBodyKeyDown);
  }, [openFromShortcut, standalone]);

  function onStageKeyDown(event: ReactKeyboardEvent<HTMLDivElement>) {
    openFromShortcut(event.nativeEvent);
  }

  return { open, trigger, setSearchOpen, onStageKeyDown };
}

export function WorkbenchSearchDemo({ standalone = false }: { standalone?: boolean }) {
  const [initialArea] = useState(readTeacherArea);
  const [initialAreaParam] = useState(() => new URLSearchParams(window.location.search).get("teacher-area"));
  const [active, setActive] = useState(initialArea);
  const search = useWorkbenchSearch(standalone);
  const area = areas.find(({ id }) => id === active);

  function select(area: Area["id"]) {
    setActive(area);
    selectTeacherArea(area, standalone ? "workbench-search" : "teacher-topbar");
    search.setSearchOpen(false);
  }

  function reset() {
    setActive(initialArea);
    search.setSearchOpen(false);
    if (standalone) restoreTeacherArea(initialAreaParam);
    search.trigger.current?.focus();
  }

  return (
    <ShowcaseFrame id="workbench-search" title="工作台搜索 · Command" onStageKeyDown={search.onStageKeyDown} onReset={reset}>
      <CommandDialog open={search.open} onOpenChange={search.setSearchOpen}>
        <div className="teacher-search-result">
          <WorkbenchSearchTrigger trigger={search.trigger} />
          <p role="status">当前模块 · {area?.label}</p>
          {standalone && <Button variant="ghost" size="sm" render={<a href={galleryHref(`preview/top-bar?teacher-area=${active}`)} />}>查看模块演示</Button>}
        </div>
        <WorkbenchSearchPopup trigger={search.trigger} onSelect={select} />
      </CommandDialog>
    </ShowcaseFrame>
  );
}

export function TeacherTopbarDemo({ standalone = false }: { standalone?: boolean }) {
  const [initialAreaParam] = useState(() => new URLSearchParams(window.location.search).get("teacher-area"));
  const active = useSyncExternalStore(subscribeToTeacherArea, readTeacherArea);
  const [unread, setUnread] = useState(true);
  const [noticeOpen, setNoticeOpen] = useState(false);
  const [filter, setFilter] = useState<GradingStatus>("all");
  const [paperPage, setPaperPage] = useState(0);
  const [paperReset, setPaperReset] = useState(0);
  const search = useWorkbenchSearch(standalone, () => setNoticeOpen(false));

  function selectFilter(next: GradingStatus) {
    setFilter(next);
    setPaperPage(0);
  }

  function reset() {
    setUnread(true);
    setNoticeOpen(false);
    search.setSearchOpen(false);
    selectFilter("all");
    setPaperReset((before) => before + 1);
    restoreTeacherArea(initialAreaParam);
    search.trigger.current?.focus();
  }

  return (
    <ShowcaseFrame id="teacher-topbar" title="教师工作台顶栏" onReset={reset} onStageKeyDown={search.onStageKeyDown}>
      <CommandDialog open={search.open} onOpenChange={search.setSearchOpen}>
        <div className="teacher-app-frame" data-slot="teacher-app-frame">
          <TeacherTopbar active={active} unread={unread} onReadAll={() => setUnread(false)} noticeOpen={noticeOpen}
            onNoticeOpenChange={setNoticeOpen} search={search} onSelect={selectTeacherArea} />
          <div className="teacher-app-content">
            <GradingL2Preview selected={filter} onSelect={selectFilter} />
            <TeacherPaperList key={`${filter}-${paperReset}`} filter={filter} page={paperPage} onPage={setPaperPage} />
          </div>
        </div>
        <WorkbenchSearchPopup trigger={search.trigger} onSelect={(area) => { selectTeacherArea(area); search.setSearchOpen(false); }} />
      </CommandDialog>
    </ShowcaseFrame>
  );
}
