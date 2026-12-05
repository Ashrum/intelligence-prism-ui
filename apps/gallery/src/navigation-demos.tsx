import {
  Alert, AlertAction, AlertDescription, Badge, Breadcrumb, BreadcrumbItem, BreadcrumbLink, BreadcrumbList,
  BreadcrumbPage, BreadcrumbSeparator, Button, Menu, MenuItem, MenuPopup, MenuTrigger, Pagination,
  PaginationContent, PaginationEllipsis, PaginationItem, PaginationLink, PaginationNext, PaginationPrevious,
  Select, SelectItem, SelectPopup, SelectTrigger, SelectValue,
  Toggle, ToggleGroup, ToggleGroupItem, Toolbar, ToolbarButton, ToolbarGroup,
} from "@ole/ui";
import { ArrowLeft, BookOpen, ChevronLeft, ChevronRight, CircleAlert, ClipboardCheck, Ellipsis, Maximize, MoveHorizontal } from "lucide-react";
import { useEffect, useLayoutEffect, useRef, useState, type ComponentProps, type ReactNode } from "react";
import { DemoSection } from "./demo-section";
import { GallerySelect } from "./gallery-select";
import { SandboxControls } from "./gallery-sandbox";
import { galleryHref, specimenHref } from "./gallery-routes";
import { GradingRecordsTabs, ReviewPeriodTabs } from "./tabs-specimen";
import { GradingReminderDot } from "./teacher-topbar-demo";

type WorkbenchDestination = "question-bank" | "papers" | "review";

export function workbenchNavigationDestination(value: string | null): WorkbenchDestination {
  return value === "question-bank" || value === "review" ? value : "papers";
}

function navigationHref(destination: WorkbenchDestination) {
  return specimenHref("navigation-buttons", `?navigation=${destination}`);
}

export function WorkbenchNavigationLinks({ current, linkProps = (destination) => ({ href: navigationHref(destination) }) }: {
  current: WorkbenchDestination;
  linkProps?: (destination: WorkbenchDestination) => Pick<ComponentProps<"a">, "href" | "onClick">;
}) {
  const resourcesActive = current !== "review";
  return (
    <div className="grid gap-(--ole-inline-gap)">
      <nav aria-label="一级导航示例" className="flex flex-wrap gap-(--ole-inline-gap)">
        <Button size="sm" variant={resourcesActive ? "secondary" : "ghost"}
          aria-current={resourcesActive ? "location" : undefined}
          render={<a {...linkProps("papers")} />}>
          <BookOpen aria-hidden="true" fill={resourcesActive ? "currentColor" : "none"} data-teacher-area-icon="resources" />
          教学资源
        </Button>
        <Button size="sm" variant={resourcesActive ? "ghost" : "secondary"}
          aria-current={resourcesActive ? undefined : "location"}
          render={<a {...linkProps("review")} />}>
          <ClipboardCheck aria-hidden="true" fill={resourcesActive ? "none" : "currentColor"} data-teacher-area-icon="grading" />
          智能批阅
          <GradingReminderDot />
        </Button>
      </nav>
      <nav aria-label="二级导航示例" className="flex flex-wrap gap-(--ole-inline-gap)">
        {resourcesActive ? (
          <>
            <Button size="sm" variant={current === "question-bank" ? "secondary" : "ghost"}
              aria-current={current === "question-bank" ? "page" : undefined}
              render={<a {...linkProps("question-bank")} />}>题库</Button>
            <Button size="sm" variant={current === "papers" ? "secondary" : "ghost"}
              aria-current={current === "papers" ? "page" : undefined}
              render={<a {...linkProps("papers")} />}>试卷库</Button>
          </>
        ) : (
          <Button size="sm" variant="secondary" aria-current="page"
            render={<a {...linkProps("review")} />}>待复核</Button>
        )}
      </nav>
    </div>
  );
}

export function NavigationButtonsDemo() {
  const destination = new URLSearchParams(window.location.search).get("navigation");
  const current = workbenchNavigationDestination(destination);
  const resourcesActive = current !== "review";

  return (
    <DemoSection id="navigation-buttons" title="导航按钮 · Button" lang="zh">
      <WorkbenchNavigationLinks current={current} />
      <div className="flex flex-wrap gap-(--ole-inline-gap)">
        <Button size="icon-sm" variant="outline" aria-label="返回组件目录"
          render={<a href={galleryHref("?view=library")} />}><ArrowLeft aria-hidden="true" /></Button>
        <Button size="sm" variant="outline" render={<a href={specimenHref(resourcesActive ? "list" : "grading", "")} />}>
          {resourcesActive ? "打开清单样例" : "打开批阅样例"}
        </Button>
      </div>
    </DemoSection>
  );
}

export function BreadcrumbDemo() {
  return (
    <DemoSection id="breadcrumbs" title="面包屑 · Breadcrumb" lang="zh">
      <Breadcrumb aria-label="试卷所在位置">
        <BreadcrumbList>
          <BreadcrumbItem><BreadcrumbLink href={navigationHref("papers")}>教学资源</BreadcrumbLink></BreadcrumbItem>
          <BreadcrumbSeparator />
          <BreadcrumbItem><BreadcrumbLink href={specimenHref("list", "")}>试卷库</BreadcrumbLink></BreadcrumbItem>
          <BreadcrumbSeparator />
          <BreadcrumbItem className="min-w-0">
            <BreadcrumbPage className="wrap-anywhere">八年级数学上册阶段复习试卷</BreadcrumbPage>
          </BreadcrumbItem>
        </BreadcrumbList>
      </Breadcrumb>
    </DemoSection>
  );
}

export function TabsDemo() {
  return (
    <DemoSection id="tabs" title="标签页 · Tabs" lang="zh">
      <GradingRecordsTabs />
      <ReviewPeriodTabs />
      <Button size="sm" variant="outline" className="justify-self-start" render={<a href={specimenHref("list", "")} />}>
        打开窄屏切换示例
      </Button>
    </DemoSection>
  );
}

const pageSizeOptions = { "4": "每页 4 条", "8": "每页 8 条", "12": "每页 12 条" };
type PageSize = keyof typeof pageSizeOptions;

function visiblePages(page: number, pageCount: number) {
  if (pageCount <= 5) return Array.from({ length: pageCount }, (_, index) => index + 1);
  const firstNeighbor = Math.max(2, Math.min(page - 1, pageCount - 3));
  const neighborPages = [firstNeighbor, firstNeighbor + 1, firstNeighbor + 2];
  const lastNeighbor = firstNeighbor + 2;
  return [
    1,
    ...(firstNeighbor > 2 ? ["leading-gap"] : []),
    ...neighborPages,
    ...(lastNeighbor < pageCount - 1 ? ["trailing-gap"] : []),
    pageCount,
  ];
}

export function PaginationDemo() {
  return <DemoSection id="pagination" title="列表翻页 · Pagination" lang="zh"><PaginationStage /></DemoSection>;
}

type PaginationPreset = "numbered" | "compact" | "range";

export function PaginationStage({ specimen }: {
  specimen?: {
    preset?: PaginationPreset;
    paperCount: number;
    renderResults: (first: number, last: number, busy: boolean) => ReactNode;
  };
}) {
  const preset = specimen?.preset;
  const paperCount = specimen?.paperCount ?? 53;
  const [page, setPage] = useState(1);
  const [pageSize, setPageSize] = useState<PageSize>("4");
  const [pendingPage, setPendingPage] = useState<number | null>(null);
  const [failedPage, setFailedPage] = useState<number | null>(null);
  const [failNext, setFailNext] = useState(false);
  const request = useRef<number | null>(null);
  const currentButton = useRef<HTMLButtonElement>(null);
  const previousButton = useRef<HTMLButtonElement>(null);
  const nextButton = useRef<HTMLButtonElement>(null);
  const buttonToFocus = useRef<HTMLButtonElement | null>(null);
  const perPage = Number(pageSize);
  const pageCount = Math.ceil(paperCount / perPage);
  const first = (page - 1) * perPage + 1;
  const last = Math.min(page * perPage, paperCount);
  const busy = pendingPage !== null;
  const compact = preset === "compact";
  const range = preset === "range";
  const resultRanges = range ? Array.from({ length: pageCount }, (_, index) => ({
    value: index + 1,
    label: `${index * perPage + 1}–${Math.min((index + 1) * perPage, paperCount)}`,
  })) : [];

  useEffect(() => () => {
    if (request.current !== null) window.clearTimeout(request.current);
  }, []);

  useLayoutEffect(() => {
    buttonToFocus.current?.focus();
    buttonToFocus.current = null;
  }, [page]);

  function goToPage(target: number) {
    if (request.current !== null || target === page || target < 1 || target > pageCount) return;
    const shouldFail = failNext;
    setFailNext(false);
    setFailedPage(null);
    setPendingPage(target);
    request.current = window.setTimeout(() => {
      request.current = null;
      setPendingPage(null);
      if (shouldFail) {
        setFailedPage(target);
        return;
      }
      if (compact && target === 1 && document.activeElement === previousButton.current) {
        buttonToFocus.current = nextButton.current;
      }
      if (compact && target === pageCount && document.activeElement === nextButton.current) {
        buttonToFocus.current = previousButton.current;
      }
      setPage(target);
    }, 320);
  }

  function changePageSize(value: PageSize) {
    if (request.current !== null) window.clearTimeout(request.current);
    request.current = null;
    setPendingPage(null);
    setFailedPage(null);
    setFailNext(false);
    setPageSize(value);
    setPage(1);
  }

  function pageDirection(direction: "previous" | "next") {
    const previous = direction === "previous";
    const target = page + (previous ? -1 : 1);
    const label = previous ? "上一页" : "下一页";
    const Direction = previous ? PaginationPrevious : PaginationNext;
    const boundary = target < 1 || target > pageCount;
    const buttonProps = {
      "aria-disabled": busy || boundary,
      onClick: () => goToPage(target),
    };
    return (
      <PaginationItem>
        {compact ? (
          <Button size="sm" variant="outline" ref={previous ? previousButton : nextButton}
            disabled={boundary} {...buttonProps}>{label}</Button>
        ) : (
          <Direction aria-label={label} className="[&>span]:sr-only" {...buttonProps}
            render={<Button variant={range ? "outline" : "ghost"} size="icon-sm"
              className="aria-disabled:pointer-events-none aria-disabled:text-disabled-foreground" />} />
        )}
      </PaginationItem>
    );
  }

  const summary = (
    <p role="status" aria-atomic="true" className={range ? "sr-only" : "text-ui-meta text-muted-foreground tabular-nums"}>
      第 {page} / {pageCount} 页 · 第 {first}–{last} 条，共 {paperCount} 条
      {busy && ` · 正在载入第 ${pendingPage} 页`}
    </p>
  );

  return (
    <>
      {!preset && (
        <div className="flex flex-wrap items-center justify-between gap-(--ole-inline-gap)">
          {summary}
          <GallerySelect label="每页条数" options={pageSizeOptions} value={pageSize} onValueChange={changePageSize} />
        </div>
      )}
      {specimen ? specimen.renderResults(first, last, busy) : (
        <ul aria-label="当前页试卷" aria-busy={busy} className="divide-y divide-border rounded-md border border-border">
          {Array.from({ length: last - first + 1 }, (_, index) => (
            <li key={first + index} className="px-3 py-2 text-ui-body">单元复习卷 {first + index}</li>
          ))}
        </ul>
      )}
      <div className="flex flex-wrap items-center justify-between gap-(--ole-inline-gap)">
        {preset && !compact && summary}
        {range && (
          <div className="flex flex-wrap items-center gap-2 text-ui-meta text-muted-foreground tabular-nums">
            <span>查看</span>
            <Select<number> items={resultRanges} value={page} readOnly={busy}
              onValueChange={(target) => { if (target !== null) goToPage(target); }}>
              <SelectTrigger size="sm" aria-label="跳转至试卷范围" className="w-fit min-w-0">
                <SelectValue />
              </SelectTrigger>
              <SelectPopup alignItemWithTrigger={false}>
                {resultRanges.map(({ value, label }) => <SelectItem key={value} value={value}>{label}</SelectItem>)}
              </SelectPopup>
            </Select>
            <span>共 {paperCount} 份</span>
          </div>
        )}
        <Pagination aria-label="试卷列表分页" className={compact ? "max-w-full" : "mx-0 w-auto max-w-full"}>
          <PaginationContent className={compact ? "w-full flex-wrap justify-between gap-2" : "flex-wrap"}>
            {pageDirection("previous")}
            {compact && <PaginationItem className="order-last w-full text-center sm:order-none sm:w-auto">{summary}</PaginationItem>}
            {!compact && !range && visiblePages(page, pageCount).map((item) => {
              if (typeof item !== "number") return <PaginationItem key={item}><PaginationEllipsis /></PaginationItem>;
              const isCurrent = page === item;
              return (
                <PaginationItem key={item}>
                  <PaginationLink isActive={isCurrent} aria-label={`第 ${item} 页`}
                    aria-disabled={busy && !isCurrent}
                    render={<Button ref={isCurrent ? currentButton : undefined} variant="ghost" size="icon-sm"
                      className={isCurrent
                        ? "cursor-default border-[color:var(--ole-accent-blue-ui)] bg-(--ole-accent-blue-subtle-bg) font-semibold text-[color:var(--ole-accent-blue-subtle-fg)] hover:bg-(--ole-accent-blue-subtle-bg) data-pressed:bg-(--ole-accent-blue-subtle-bg)"
                        : "aria-disabled:pointer-events-none aria-disabled:not-data-loading:bg-card"} />}
                    onClick={() => goToPage(item)}>{item}</PaginationLink>
                </PaginationItem>
              );
            })}
            {pageDirection("next")}
          </PaginationContent>
        </Pagination>
      </div>
      {!preset && (
        <SandboxControls>
          <Toggle size="sm" pressed={failNext} disabled={busy}
            onPressedChange={setFailNext}>模拟下一次翻页失败</Toggle>
        </SandboxControls>
      )}
      {failedPage !== null && (
        <Alert variant="error">
          <CircleAlert aria-hidden="true" />
          <AlertDescription>第 {failedPage} 页加载失败，仍显示第 {page} 页。</AlertDescription>
          <AlertAction>
            <Button size="sm" variant="outline" onClick={() => {
              currentButton.current?.focus();
              goToPage(failedPage);
            }}>重试翻页</Button>
          </AlertAction>
        </Alert>
      )}
    </>
  );
}

const previewPages = ["试卷封面", "选择题答卷", "解答题答卷"];

export function ToolbarDemo() {
  return <DemoSection id="toolbar" title="文档工具栏 · Toolbar、ToggleGroup" lang="zh"><ToolbarStage /></DemoSection>;
}

export function ToolbarStage() {
  const [page, setPage] = useState(1);
  const [fit, setFit] = useState("width");

  return (
    <>
      <Toolbar aria-label="答卷预览工具栏" className="w-fit max-w-full flex-wrap">
        <ToolbarGroup aria-label="答卷翻页">
          <ToolbarButton render={<Button variant="ghost" size="icon-sm" />} aria-label="上一张答卷"
            disabled={page === 1} onClick={() => setPage(page - 1)}><ChevronLeft aria-hidden="true" /></ToolbarButton>
          <span role="status" className="px-1 text-ui-meta tabular-nums">{page} / {previewPages.length}</span>
          <ToolbarButton render={<Button variant="ghost" size="icon-sm" />} aria-label="下一张答卷"
            disabled={page === previewPages.length} onClick={() => setPage(page + 1)}><ChevronRight aria-hidden="true" /></ToolbarButton>
        </ToolbarGroup>
        <ToggleGroup aria-label="缩放模式" size="sm" value={[fit]}
          onValueChange={(values) => { if (values[0]) setFit(values[0]); }}>
          <ToolbarButton render={<ToggleGroupItem value="width" />} aria-label="适合宽度">
            <MoveHorizontal aria-hidden="true" /><span>适宽</span>
          </ToolbarButton>
          <ToolbarButton render={<ToggleGroupItem value="page" />} aria-label="显示整页">
            <Maximize aria-hidden="true" /><span>整页</span>
          </ToolbarButton>
        </ToggleGroup>
        <Menu>
          <MenuTrigger render={<ToolbarButton render={<Button variant="ghost" size="icon-sm" />} />}
            aria-label="更多预览操作"><Ellipsis aria-hidden="true" /></MenuTrigger>
          <MenuPopup align="end">
            <MenuItem onClick={() => { setPage(1); setFit("width"); }}>还原预览</MenuItem>
          </MenuPopup>
        </Menu>
      </Toolbar>
      <div className="rounded-lg border border-border bg-muted p-(--ole-panel-padding)">
        <div className={`mx-auto rounded-md border border-border bg-card p-(--ole-panel-padding) text-ui-body ${fit === "width" ? "w-full max-w-lg" : "w-3/4 max-w-64"}`}>
          {previewPages[page - 1]}
          <Badge variant="outline" size="sm" className="ms-2">{fit === "width" ? "适宽" : "整页"}</Badge>
        </div>
      </div>
    </>
  );
}
