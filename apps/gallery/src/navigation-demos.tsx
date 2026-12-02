import {
  Alert, AlertAction, AlertDescription, Badge, Breadcrumb, BreadcrumbItem, BreadcrumbLink, BreadcrumbList,
  BreadcrumbPage, BreadcrumbSeparator, Button, Menu, MenuItem, MenuPopup, MenuTrigger, Pagination,
  PaginationContent, PaginationEllipsis, PaginationItem, PaginationLink, PaginationNext, PaginationPrevious,
  Tabs, TabsList, TabsPanel, TabsTab, Toggle, ToggleGroup, ToggleGroupItem, Toolbar, ToolbarButton, ToolbarGroup,
} from "@ole/ui";
import { ArrowLeft, BookOpen, ChevronLeft, ChevronRight, CircleAlert, ClipboardCheck, Ellipsis, Maximize, MoveHorizontal } from "lucide-react";
import { useEffect, useRef, useState } from "react";
import { DemoSection } from "./demo-section";
import { componentDirectorySearchId } from "./gallery-index";
import { GallerySelect } from "./gallery-select";
import { SandboxControls } from "./gallery-sandbox";
import { galleryHref } from "./gallery-routes";
import { GradingReminderDot } from "./teacher-topbar-demo";

function navigationHref(destination: "question-bank" | "papers" | "review") {
  return `?navigation=${destination}#navigation-buttons`;
}

export function NavigationButtonsDemo() {
  const destination = new URLSearchParams(window.location.search).get("navigation");
  const current = destination === "question-bank" || destination === "review" ? destination : "papers";
  const resourcesActive = current !== "review";

  return (
    <DemoSection id="navigation-buttons" title="导航按钮 · Button" lang="zh">
      <div className="grid gap-(--ole-inline-gap)">
        <nav aria-label="一级导航示例" className="flex flex-wrap gap-(--ole-inline-gap)">
          <Button size="sm" variant={resourcesActive ? "secondary" : "ghost"}
            aria-current={resourcesActive ? "location" : undefined}
            render={<a href={navigationHref("papers")} />}>
            <BookOpen aria-hidden="true" fill={resourcesActive ? "currentColor" : "none"} data-teacher-area-icon="resources" />
            教学资源
          </Button>
          <Button size="sm" variant={resourcesActive ? "ghost" : "secondary"}
            aria-current={resourcesActive ? undefined : "location"}
            render={<a href={navigationHref("review")} />}>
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
                render={<a href={navigationHref("question-bank")} />}>题库</Button>
              <Button size="sm" variant={current === "papers" ? "secondary" : "ghost"}
                aria-current={current === "papers" ? "page" : undefined}
                render={<a href={navigationHref("papers")} />}>试卷库</Button>
            </>
          ) : (
            <Button size="sm" variant="secondary" aria-current="page"
              render={<a href={navigationHref("review")} />}>待复核</Button>
          )}
        </nav>
      </div>
      <div className="flex flex-wrap gap-(--ole-inline-gap)">
        <Button size="icon-sm" variant="outline" aria-label="返回组件目录"
          render={<a href={galleryHref(`#${componentDirectorySearchId}`)} />}><ArrowLeft aria-hidden="true" /></Button>
        <Button size="sm" variant="outline" render={<a href={galleryHref(resourcesActive ? "?fixture=list" : "?fixture=grading")} />}>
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
          <BreadcrumbItem><BreadcrumbLink href={galleryHref(navigationHref("papers"))}>教学资源</BreadcrumbLink></BreadcrumbItem>
          <BreadcrumbSeparator />
          <BreadcrumbItem><BreadcrumbLink href={galleryHref("?fixture=list")}>试卷库</BreadcrumbLink></BreadcrumbItem>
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
      <Tabs defaultValue="today" className="min-w-0">
        <TabsList aria-label="检查时间" size="sm">
          <TabsTab value="today">今天</TabsTab>
          <TabsTab value="term">本学期</TabsTab>
        </TabsList>
        <TabsPanel value="today"><span className="text-ui-body">今天已复核 8 份。</span></TabsPanel>
        <TabsPanel value="term"><span className="text-ui-body">本学期已复核 92 份。</span></TabsPanel>
      </Tabs>
      <Button size="sm" variant="outline" className="justify-self-start" render={<a href={galleryHref("?fixture=list")} />}>
        打开窄屏切换示例
      </Button>
    </DemoSection>
  );
}

const pageSizeOptions = { "4": "每页 4 条", "8": "每页 8 条", "12": "每页 12 条" };
type PageSize = keyof typeof pageSizeOptions;
const paperCount = 53;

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

function PaginationStage() {
  const [page, setPage] = useState(1);
  const [pageSize, setPageSize] = useState<PageSize>("4");
  const [pendingPage, setPendingPage] = useState<number | null>(null);
  const [failedPage, setFailedPage] = useState<number | null>(null);
  const [failNext, setFailNext] = useState(false);
  const request = useRef<number | null>(null);
  const currentButton = useRef<HTMLButtonElement>(null);
  const perPage = Number(pageSize);
  const pageCount = Math.ceil(paperCount / perPage);
  const first = (page - 1) * perPage + 1;
  const last = Math.min(page * perPage, paperCount);

  useEffect(() => () => {
    if (request.current !== null) window.clearTimeout(request.current);
  }, []);

  function goToPage(target: number) {
    if (request.current !== null || target === page || target < 1 || target > pageCount) return;
    const shouldFail = failNext;
    setFailNext(false);
    setFailedPage(null);
    setPendingPage(target);
    request.current = window.setTimeout(() => {
      request.current = null;
      setPendingPage(null);
      if (shouldFail) setFailedPage(target);
      else setPage(target);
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

  const directionButton = (
    <Button variant="ghost" size="icon-sm"
      className="aria-disabled:pointer-events-none aria-disabled:text-disabled-foreground" />
  );

  return (
    <>
      <div className="flex flex-wrap items-center justify-between gap-(--ole-inline-gap)">
        <p role="status" aria-atomic="true" className="text-ui-meta text-muted-foreground tabular-nums">
          第 {page} / {pageCount} 页 · 第 {first}–{last} 条，共 {paperCount} 条
          {pendingPage !== null && ` · 正在载入第 ${pendingPage} 页`}
        </p>
        <GallerySelect label="每页条数" options={pageSizeOptions} value={pageSize} onValueChange={changePageSize} />
      </div>
      <ul aria-label="当前页试卷" aria-busy={pendingPage !== null}
        className="divide-y divide-border rounded-md border border-border">
        {Array.from({ length: last - first + 1 }, (_, index) => (
          <li key={first + index} className="px-3 py-2 text-ui-body">单元复习卷 {first + index}</li>
        ))}
      </ul>
      <div className="flex flex-wrap items-center justify-between gap-(--ole-inline-gap)">
        <Pagination aria-label="试卷列表分页" className="mx-0 w-auto max-w-full">
          <PaginationContent className="flex-wrap">
            <PaginationItem>
              <PaginationPrevious render={directionButton} className="[&>span]:sr-only" aria-label="上一页"
                aria-disabled={page === 1 || pendingPage !== null} onClick={() => goToPage(page - 1)} />
            </PaginationItem>
            {visiblePages(page, pageCount).map((item) => (
              typeof item === "number" ? (
                <PaginationItem key={item}>
                  <PaginationLink isActive={page === item} aria-label={`第 ${item} 页`}
                    aria-disabled={pendingPage !== null}
                    className="data-[active=true]:border-info-border data-[active=true]:bg-info data-[active=true]:text-info-foreground aria-disabled:text-disabled-foreground"
                    render={<Button ref={page === item ? currentButton : undefined} variant="ghost" size="icon-sm" />}
                    onClick={() => goToPage(item)}>{item}</PaginationLink>
                </PaginationItem>
              ) : (
                <PaginationItem key={item}><PaginationEllipsis /></PaginationItem>
              )
            ))}
            <PaginationItem>
              <PaginationNext render={directionButton} className="[&>span]:sr-only" aria-label="下一页"
                aria-disabled={page === pageCount || pendingPage !== null} onClick={() => goToPage(page + 1)} />
            </PaginationItem>
          </PaginationContent>
        </Pagination>
      </div>
      <SandboxControls>
        <Toggle size="sm" pressed={failNext} disabled={pendingPage !== null}
          onPressedChange={setFailNext}>模拟下一次翻页失败</Toggle>
      </SandboxControls>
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

function ToolbarStage() {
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
