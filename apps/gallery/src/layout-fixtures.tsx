import { Check, ShieldCheck, Sparkles, UserCheck } from "lucide-react";
import { Fragment, useEffect, useId, useLayoutEffect, useRef, useState, type ComponentProps, type FormEvent, type MouseEvent, type ReactNode, type Ref, type RefObject } from "react";
import {
  AppShell, Badge, BasketTrigger, Button, Checkbox, DrawerChannelHost, DrawerChannelProvider, Field, FieldDescription, FieldError, FieldLabel,
  FilterChipShell, FilterSummaryList, Input, InspectorSlot,
  LayoutForm, LayoutList, LayoutSplit, LeaveConfirmDialog, LeaveGuardProvider, PageStatePanel, PaperStage,
  Popover, PopoverPopup, PopoverTrigger, PortalScope, PrismRulerShell, ProcessHost, Select, SelectItem, SelectPopup, SelectTrigger, SelectValue,
  Tabs, TabsList, TabsTab, Textarea, ToastPrimitive, ToastProvider, ToggleGroup, ToggleGroupItem, ToggleGroupSeparator, WorkbenchDialog,
  useBasketDrawer, useDrawerChannel, useLeaveGuard,
  type AppShellProps, type DrawerChannelView, type LeaveGuardHost, type OleContext, type OleDensity, type ProcessAction,
} from "@ole/ui";
import { GallerySelect } from "./gallery-select";
import { componentDirectorySearchId } from "./gallery-index";
import { galleryHref, galleryLocationChange, layoutFixtureHref, layoutFixtureLabels as fixtures, type LayoutFixtureId as Fixture } from "./gallery-routes";
import { FixtureSelection } from "./fixture-selection";
import { FixtureDrawerViewport } from "./fixture-viewport";
import { EmbeddedPresets } from "./gallery-presets";
import { GallerySandbox, SandboxControls, useFixtureDelay, useSessionStorageEnabled } from "./gallery-sandbox";
import { SubmissionForm, SubmissionTitleField, useTitleSubmission } from "./inline-submission-demo";
import { PaperPilotFrame, PaperReadingHelp } from "./pack-a-demos";
import "./embedded-fixtures.css";
import { specimenProfiles } from "./specimen-profiles";
import { hasEmbeddedSpecimenToolbar } from "./gallery-embedded";

export function LayoutFixtureLinks() {
  return (
    <nav className="flex flex-wrap gap-2" aria-label="工作台场景" lang="zh">
      {(Object.keys(fixtures) as Fixture[]).map((id) => (
        <Button key={id} variant="outline" size="sm" render={<a href={layoutFixtureHref(id, false)} />}>
          {fixtures[id]}
        </Button>
      ))}
    </nav>
  );
}

function Action({ children, onClick, primary, disabled, label }: {
  children: ReactNode; onClick?: () => void; primary?: boolean; disabled?: boolean; label?: string;
}) {
  return (
    <Button size="sm" variant={primary ? "default" : "outline"} disabled={disabled}
      aria-label={label} onClick={onClick}>{children}</Button>
  );
}

function FixtureResetButton({ onReset }: { onReset: () => void }) {
  return <Button size="sm" variant="ghost" data-role="sandbox-control" onClick={onReset}>重置演示</Button>;
}

function FixtureReset({ onReset }: { onReset: () => void }) {
  return (
    <section className="pilot-fixture-reset" data-slot="sandbox-controls" aria-label="演示设置">
      <FixtureResetButton onReset={onReset} />
    </section>
  );
}

function FixtureIdentity({ switcher, routeLink, onRouteClick }: {
  switcher: ReactNode; routeLink?: ReactNode; onRouteClick?: (event: MouseEvent<HTMLDivElement>) => void;
}) {
  return <div className="flex min-w-0 flex-wrap items-center gap-(--ole-inline-gap)" onClick={onRouteClick}>
    {switcher}{routeLink}
  </div>;
}

function navigationLink(event: MouseEvent): HTMLAnchorElement | undefined {
  if (event.defaultPrevented || event.button !== 0 || event.metaKey || event.ctrlKey || event.shiftKey || event.altKey) return;
  return (event.target instanceof Element ? event.target.closest("a[href]") : null) ?? undefined;
}

function drawer(id: string, title: string, kind: DrawerChannelView["kind"], size: DrawerChannelView["size"] = "md"): DrawerChannelView {
  return { id, title, kind, size, host: "layout-fixture", mode: "readonly" };
}

function NavigationRails() {
  return <ul data-fixture-navigation="" className="space-y-4 p-1.5 text-center text-sm"><li>教学</li><li>资源</li><li>批阅</li></ul>;
}

type FixtureSandbox = {
  controlsHost: RefObject<HTMLDivElement | null>;
  stage: RefObject<HTMLDivElement | null>;
  onReset: () => void;
  embedded: boolean;
};

function FixtureShell({
  switcher, actions, children, navigation, overlays, sandbox, embedded = sandbox?.embedded ?? false, ...props
}: {
  switcher: ReactNode;
  actions?: ReactNode;
  children: ReactNode;
  navigation?: ReactNode;
  overlays?: ReactNode;
  sandbox?: FixtureSandbox;
  embedded?: boolean;
  oleContext?: OleContext;
  surface?: AppShellProps["surface"];
}) {
  const channel = useDrawerChannel();
  const overlayHost = overlays ?? <DrawerChannelHost closeLabel="关闭" backLabel="返回" renderView={() => <NavigationRails />} />;
  if (embedded) return <>
    {switcher}
    {actions && <div className="fixture-embedded-actions">{actions}</div>}
    {navigation}
    <div className="fixture-embedded-template">{children}</div>
    {overlayHost}
  </>;

  return (
    <AppShell {...props} scroll="page" l1={<NavigationRails />} l2={navigation ?? <div className="p-4">工作台布局</div>}
      navigationEntry={<Action onClick={() => channel.openRoot(drawer("nav", "导航", "navigation"))}>导航</Action>}
      topBar={{ context: switcher, actions }}
      overlays={overlayHost}>
      {sandbox ? <div className="grid h-full min-w-0 grid-rows-[minmax(10rem,1fr)_auto] overflow-y-auto">
        <div className="min-h-0 min-w-0" ref={sandbox.stage} tabIndex={-1} data-slot="stage" data-visual-scope="component">{children}</div>
        <section className="showcase-sandbox" data-slot="sandbox-controls" aria-label="演示设置">
          <FixtureResetButton onReset={sandbox.onReset} />
          <div ref={sandbox.controlsHost} />
        </section>
      </div> : children}
    </AppShell>
  );
}

const papers = Array.from({ length: 128 }, (_, index) => {
  const stage = index % 2 === 0 ? "初中" : "高中";
  const subject = Math.floor(index / 2) % 2 === 0 ? "数学" : "物理";
  return {
    id: index + 1, title: `第 ${index + 1} 套 · ${stage === "初中" ? "九年级" : "高一"}${subject}练习卷`,
    学段: stage, 学科: subject, 年份: String(2026 - Math.floor(index / 4) % 2),
    来源: Math.floor(index / 8) % 2 === 0 ? "校本" : "区统考",
    难度: Math.floor(index / 16) % 2 === 0 ? "基础" : "进阶",
  };
});
const facetNames = ["学段", "学科", "年份", "来源", "难度"] as const;
type PaperFacet = (typeof facetNames)[number];
const facets = facetNames.map((name) => ({
  name, options: Object.fromEntries(["全部", ...new Set(papers.map((paper) => paper[name]))].map((value) => [value, value])),
}));
const papersPerPage = 20;

function ListFixture({ switcher, sandbox }: { switcher: ReactNode; sandbox: FixtureSandbox }) {
  const id = useId();
  const basket = useBasketDrawer();
  const [selected, setSelected] = useState<number[]>([]);
  const [expandedFilters, setExpandedFilters] = useState(false);
  const [search, setSearch] = useState("");
  const [filters, setFilters] = useState<Partial<Record<PaperFacet, string>>>({});
  const [tab, setTab] = useState<"all" | "basket">("all");
  const [page, setPage] = useState(1);
  const [message, setMessage] = useState("");
  const searchInput = useRef<HTMLInputElement>(null);
  const activeFacets = facetNames.filter((name) => filters[name] !== undefined);
  const matches = papers.filter((paper) => (tab === "all" || selected.includes(paper.id))
    && paper.title.includes(search.trim()) && activeFacets.every((name) => paper[name] === filters[name]));
  const pageCount = Math.ceil(matches.length / papersPerPage);
  const currentPage = Math.min(page, Math.max(1, pageCount));
  const start = (currentPage - 1) * papersPerPage;
  const pagePapers = matches.slice(start, start + papersPerPage);
  function changeTab(next: typeof tab) {
    setTab(next);
    setPage(1);
  }
  function filterBy(name: PaperFacet, value: string) {
    setFilters((before) => ({ ...before, [name]: value === "全部" ? undefined : value }));
    setPage(1);
  }
  function clearFilters() {
    setSearch("");
    setFilters({});
    setPage(1);
    searchInput.current?.focus();
  }
  function toggle(id: number) {
    setSelected((before) => before.includes(id) ? before.filter((value) => value !== id) : [...before, id]);
    if (tab === "basket" && matches.some((paper) => paper.id === id)) {
      setPage(Math.min(currentPage, Math.max(1, Math.ceil((matches.length - 1) / papersPerPage))));
    }
  }
  const shellOverlays = (
    <DrawerChannelHost closeLabel="关闭" backLabel="返回"
      renderView={(view) => basket.isView(view) ? (
        <div className="space-y-3 p-4">
          {selected.length === 0 && <p>试卷篮为空</p>}
          {selected.map((id) => <p key={id} className="flex flex-wrap items-center gap-2">
            {papers[id - 1]?.title}<Action onClick={() => toggle(id)}>移除</Action>
          </p>)}
        </div>
      ) : <NavigationRails />}
      renderFooter={(view) => basket.isView(view) ? <Action onClick={() => basket.onOpenChange(false)}>完成</Action> : null}
    />
  );
  return (
    <FixtureShell switcher={switcher} sandbox={sandbox} overlays={shellOverlays} surface="layer1"
      actions={<BasketTrigger count={selected.length} aria-expanded={basket.open} onClick={() => basket.onOpenChange(true)} />}>
      <FilterSummaryList surface="layer1"
        header={{
          title: "试卷库", back: <Action onClick={() => setMessage("已返回资源入口")}>返回</Action>,
          primaryAction: { id: "new", label: "新建试卷", onSelect: () => setMessage("已打开新建入口") },
          secondaryActions: ["导入", "导出", "管理"].map((label) => ({ id: label, label, onSelect: () => setMessage(label) })),
          tabs: <Tabs value={tab} onValueChange={(value) => changeTab(value === "basket" ? "basket" : "all")}>
            <TabsList variant="underline" size="sm" aria-label="试卷分类">
              <TabsTab value="all">全部试卷</TabsTab><TabsTab value="basket">已入篮</TabsTab>
            </TabsList>
          </Tabs>,
          compactTabs: <GallerySelect label="试卷分类" options={{ all: "全部试卷", basket: "已入篮" }}
            value={tab} onValueChange={changeTab} />,
        }}
        filters={
          <div className="grid gap-2">
            <div className="flex flex-wrap items-center gap-2">
              <Field className="min-w-0 flex-row flex-wrap items-center">
                <FieldLabel>搜索试卷</FieldLabel>
                <Input id={`${id}-search`} ref={searchInput} className="w-44 max-w-full" placeholder="输入试卷名称"
                  value={search} onChange={(event) => { setSearch(event.target.value); setPage(1); }} />
              </Field>
              <Button variant="outline" size="sm" aria-expanded={expandedFilters} aria-controls={`${id}-facets`}
                onClick={() => setExpandedFilters(!expandedFilters)}>
                {expandedFilters ? "收起筛选" : "展开筛选"}
              </Button>
              {(search !== "" || activeFacets.length > 0) && <Button size="sm" variant="ghost" onClick={clearFilters}>清空筛选</Button>}
            </div>
            <div id={`${id}-facets`} hidden={!expandedFilters}>
              <div className="flex flex-wrap gap-(--ole-inline-gap)">
                {facets.map(({ name, options }) => (
                  <GallerySelect key={name} label={name} showLabel options={options}
                    value={filters[name] ?? "全部"} onValueChange={(value) => filterBy(name, value)} />
                ))}
              </div>
            </div>
            {activeFacets.length > 0 && <div role="group" aria-label="已生效筛选" className="flex flex-wrap gap-2">
              {activeFacets.map((name) => <FilterChipShell key={name} label={`${name} · ${filters[name]}`}
                removeLabel={`移除${name}筛选`} onRemove={() => { filterBy(name, "全部"); searchInput.current?.focus(); }} />)}
            </div>}
          </div>
        }
        summaryLabel="资源摘要"
        summary={<p className="py-2 tabular-nums" role="status">
          {matches.length > 0 && `第 ${start + 1}–${start + pagePapers.length} 套 · `}共 {matches.length} 套 · 已加入 {selected.length} 套
        </p>}
        bottomBar={<>
          <Button size="sm" variant="outline" disabled={currentPage === 1} onClick={() => setPage(currentPage - 1)}>上一页</Button>
          <span className="tabular-nums">{pageCount ? `第 ${currentPage} / ${pageCount} 页` : "0 页"}</span>
          <Button size="sm" variant="outline" disabled={currentPage >= pageCount} onClick={() => setPage(currentPage + 1)}>下一页</Button>
          <Button size="sm" variant="ghost" disabled={!selected.length} onClick={() => { setSelected([]); if (tab === "basket") setPage(1); }}>清空已选</Button>
        </>}>
        <output className="block" aria-live="polite">{message}</output>
        {pagePapers.length > 0 ? <ul aria-label="试卷结果">
          {pagePapers.map(({ id, title }) => (
            <li key={id} className="fixture-row flex flex-wrap items-center justify-between gap-2 py-2">
              <span>{title}</span>
              <Button size="sm" variant="outline" aria-label={`${selected.includes(id) ? "移除" : "加入试卷篮"} ${id}`} onClick={() => toggle(id)}>
                {selected.includes(id) ? "移除" : "入篮"}
              </Button>
            </li>
          ))}
        </ul> : tab === "basket" && selected.length === 0
          ? <PageStatePanel state="empty" title="试卷篮为空" description="在全部试卷中选择要加入的试卷。" />
          : <PageStatePanel state="no-results" description="当前搜索或筛选条件没有匹配的试卷。" onReset={clearFilters} />}
      </FilterSummaryList>
    </FixtureShell>
  );
}

const reviewWidths = [760, 761, 762] as const;

function SplitFixture({ switcher, sandbox }: { switcher: ReactNode; sandbox: FixtureSandbox }) {
  const [requestedWidth, setRequestedWidth] = useState<number>();
  const [actualWidth, setActualWidth] = useState(0);
  const [selected, setSelected] = useState(1);
  const [view, setView] = useState<"selection" | "detail">("detail");
  const frame = useRef<HTMLDivElement>(null);
  useEffect(() => {
    if (!frame.current) return;
    const observer = new ResizeObserver(([entry]) => { if (entry) setActualWidth(entry.contentRect.width); });
    observer.observe(frame.current);
    return () => observer.disconnect();
  }, []);
  return (
    <FixtureShell switcher={switcher} sandbox={sandbox}>
      <div className="flex h-full min-h-0 min-w-0 flex-col">
        <div className="flex shrink-0 flex-wrap items-center gap-2 p-2">
          <SandboxControls>
            <Field className="flex-row flex-wrap items-center">
              <FieldLabel>正文净宽</FieldLabel>
              <Input className="w-24" size="sm" type="number" min={1} placeholder="自动" value={requestedWidth ?? ""}
                onChange={(event) => setRequestedWidth(event.target.valueAsNumber > 0 ? event.target.valueAsNumber : undefined)} />
            </Field>
            <ToggleGroup aria-label="正文宽度预设" variant="outline" size="sm" multiple={false}
              value={requestedWidth === undefined ? ["auto"] : reviewWidths.some((width) => width === requestedWidth) ? [String(requestedWidth)] : []}
              onValueChange={([next]) => { if (next) setRequestedWidth(next === "auto" ? undefined : Number(next)); }}>
              {reviewWidths.map((width) => <Fragment key={width}>
                <ToggleGroupItem value={String(width)}>{width}</ToggleGroupItem>
                <ToggleGroupSeparator />
              </Fragment>)}
              <ToggleGroupItem value="auto">自动</ToggleGroupItem>
            </ToggleGroup>
          </SandboxControls>
          <output>{Math.round(actualWidth)} px</output>
        </div>
        <div className="min-h-0 max-w-full flex-1" ref={frame} style={{ width: requestedWidth }}>
          <LayoutSplit singleView={view} onSingleViewChange={setView}
            header={{ title: "对象核对" }}
            list={<ToggleGroup aria-label="核对对象" orientation="vertical" multiple={false}
              className="w-full gap-1 p-3" value={[String(selected)]} onValueChange={([next]) => {
                if (next) setSelected(Number(next));
                setView("detail");
              }}>
              {papers.slice(0, 50).map(({ id }) => <ToggleGroupItem key={id} value={String(id)} className="justify-start">
                {selected === id && <Check aria-hidden="true" />}对象 {id}
              </ToggleGroupItem>)}
            </ToggleGroup>}>
            <article className="space-y-4 p-4">
              <h2 className="text-ui-title">对象 {selected} · 详情</h2>
              {Array.from({ length: 25 }, (_, index) => <p key={index}>证据条目 {index + 1} · 此栏独立滚动。</p>)}
            </article>
          </LayoutSplit>
        </div>
      </div>
    </FixtureShell>
  );
}

const maximumScore = 10;

function checkScore(rawScore: string): { score: number } | { error: string } {
  const text = rawScore.trim().replace(/^−/, "-");
  if (!text) return { error: "请输入分数。" };
  const score = Number(text);
  if (!/^[+-]?(?:\d+(?:\.\d*)?|\.\d+)(?:e[+-]?\d+)?$/i.test(text) || !Number.isFinite(score)) {
    return { error: "请输入有效的数字。" };
  }
  if (score < 0 || score > maximumScore) return { error: `分数须在 0 至 ${maximumScore} 分之间。` };
  return { score };
}

function ReviewScoreField({ label, value, error, onChange, inputRef }: {
  label: string;
  value: string;
  error: string | undefined;
  onChange: (score: string) => void;
  inputRef?: Ref<HTMLInputElement>;
}) {
  return <Field invalid={!!error} className="w-full">
    <FieldLabel>{label}</FieldLabel>
    <Input ref={inputRef} inputMode="decimal" required className="tabular-nums" data-review-score=""
      value={value} onChange={(event) => onChange(event.target.value)} />
    <FieldDescription className="tabular-nums">请输入 0 至 {maximumScore} 分。</FieldDescription>
    {error && <FieldError match role="alert" className="tabular-nums">{error}</FieldError>}
  </Field>;
}

function FocusFixture({ switcher, themeSelector, sandbox, canvas = false }: {
  switcher?: ReactNode; themeSelector?: ReactNode; sandbox?: FixtureSandbox; canvas?: boolean;
}) {
  const channel = useDrawerChannel();
  const scope = useRef<HTMLDivElement>(null);
  const outsidePortal = useRef<HTMLDivElement>(null);
  const insidePortal = useRef<HTMLDivElement>(null);
  const [pane, setPane] = useState<"inspector" | "agent">("inspector");
  const inlineTabsRef = useRef<HTMLElement | null>(null);
  useLayoutEffect(() => {
    const host = inlineTabsRef.current;
    inlineTabsRef.current = null;
    host?.querySelector<HTMLElement>(`[data-slot="workbench-auxiliary-view"]:not([hidden]) [data-pane-choice="${pane}"]`)?.focus();
  }, [pane]);
  const [paneSize, setPaneSize] = useState<"sm" | "md">("md");
  const [shown, setShown] = useState(true);
  const [score, setScore] = useState("");
  const [scoreError, setScoreError] = useState<string>();
  const [draft, setDraft] = useState("");
  const [saved, setSaved] = useState<number>();
  const [edge, setEdge] = useState(false);
  const [paperGeneration, setPaperGeneration] = useState(0);
  const auxiliary = drawer("review-aux", "复核辅助", "auxiliary");
  const preview = drawer("review-preview", "原卷预览", "business", "xl");
  const activeView = channel.state.views.at(-1);
  const previewInDrawer = () => channel.pushChild(auxiliary.id, preview);
  function resetReview() {
    const root = channel.state.views[0];
    if (root) channel.invalidateView(root.id);
    inlineTabsRef.current = null;
    setPane("inspector");
    setPaneSize("md");
    setShown(true);
    setScore("");
    setScoreError(undefined);
    setDraft("");
    setSaved(undefined);
    setEdge(false);
    setPaperGeneration((value) => value + 1);
  }
  const tabs = <ToggleGroup aria-label="辅助视图" size="sm" variant="outline" multiple={false} value={[pane]} onValueChange={([next]) => {
    if (next !== "inspector" && next !== "agent") return;
    inlineTabsRef.current = document.activeElement?.closest<HTMLElement>('[data-slot="workbench-auxiliary"]') ?? null;
    setPane(next);
  }}>
    {(["inspector", "agent"] as const).map((choice, index) => (
      <Fragment key={choice}>
        {index > 0 && <ToggleGroupSeparator />}
        <ToggleGroupItem value={choice} data-pane-choice={choice}>
          {pane === choice && <Check aria-hidden="true" />}{choice === "inspector" ? "检查器" : "Agent"}
        </ToggleGroupItem>
      </Fragment>
    ))}
  </ToggleGroup>;
  function saveScore(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const result = checkScore(score);
    if ("error" in result) {
      setScoreError(result.error);
      event.currentTarget.querySelector<HTMLInputElement>("[data-review-score]")?.focus();
      return;
    }
    setScoreError(undefined);
    setSaved(result.score);
  }
  const content = (kind: typeof pane, inDrawer: boolean) => {
    const auxiliaryActions = <>
      <Action onClick={inDrawer ? previewInDrawer : () => channel.openRoot(preview)}>原卷预览</Action>
      {!inDrawer && <Action onClick={() => setPaneSize(paneSize === "md" ? "sm" : "md")}>
        {paneSize === "md" ? "切换到 SM" : "切换到 MD"}
      </Action>}
    </>;
    return <InspectorSlot label={kind === "inspector" ? "评分检查器" : "复核 Agent"} controls={tabs}>
      {kind === "inspector" ? (
        <form className="grid gap-2" onSubmit={saveScore} noValidate>
          <ReviewScoreField label="当前答案评分" value={score} error={scoreError} onChange={(next) => {
            setScore(next);
            setScoreError(undefined);
          }} />
          <div className="flex flex-wrap items-center gap-2">
            <Button type="submit" size="sm" variant="outline">保存评分</Button>
            {auxiliaryActions}
          </div>
          {saved !== undefined && <output className="tabular-nums">已保存 {saved} 分</output>}
        </form>
      ) : (
        <>
          <Field><FieldLabel>Agent 草稿</FieldLabel>
            <Textarea value={draft} onChange={(event) => setDraft(event.target.value)} />
          </Field>
          <div className="flex flex-wrap items-center gap-2">{auxiliaryActions}</div>
        </>
      )}
    </InspectorSlot>;
  };
  const overlays = (
    <DrawerChannelHost closeLabel="关闭" backLabel="返回" renderView={(view) =>
      view.id === auxiliary.id ? content(pane, true)
        : view.id === preview.id ? <PaperSample readOnly heading={canvas ? "h2" : "h1"} /> : <NavigationRails />}
      returnFocus={() => scope.current?.querySelector<HTMLElement>('[data-slot="workbench-auxiliary"]:not([hidden]) [data-review-score]') ?? null} />
  );
  const auxTrigger = <Action onClick={() => {
    if (shown) channel.openRoot(auxiliary);
    else setShown(true);
  }}>辅助</Action>;
  const paperScene = (auxiliaryInline: boolean) => (
    <FocusStage
      restoreInline={shown && activeView?.id === auxiliary.id && auxiliaryInline}
      onRestore={() => channel.requestExit("system")}
      edge={edge}
      embedded={canvas || sandbox?.embedded === true}
      heading={canvas ? "h2" : "h1"}
      generation={paperGeneration}
      onReset={resetReview}
      portals={{ outside: outsidePortal, inside: insidePortal }}
      toolbar={<>
        <Action onClick={() => setEdge(!edge)}>{edge ? "标准留白" : "贴边"}</Action>
        <Action onClick={() => channel.openRoot(preview)}>预览</Action>
        {themeSelector}
        {canvas && <Action onClick={() => channel.openRoot(auxiliary)}>评分检查器</Action>}
        {auxiliaryInline && <Action onClick={() => setShown(false)}>收起辅助</Action>}
      </>}
    />
  );
  const config: AppShellProps = {
    mode: "immersive",
    focusTopBar: {
      back: <Button variant="outline" data-slot="workbench-action" render={<a href={galleryHref()} />}>返回</Button>,
      identity: <div className="flex min-w-0 items-center gap-x-2">
        {switcher}<span className="min-w-0 truncate" title="人工复核 · 答案 01">人工复核 · 答案 01</span>
      </div>,
    },
    l1: <NavigationRails />,
    navigationEntry: <Action onClick={() => channel.openRoot(drawer("nav", "导航", "navigation"))}>导航</Action>,
    scroll: "page", overlays,
    budget: { paddingStart: edge ? 0 : 16, paddingEnd: edge ? 0 : 16, contentMinWidth: 720 },
    auxiliaryPane: {
      open: shown,
      size: paneSize, minSize: "sm", objectId: "answer-01", active: pane,
      inspector: content("inspector", false), agent: content("agent", false), label: "复核辅助栏",
      entry: { presentation: { kind: "drawer", size: "md" }, trigger: auxTrigger },
    },
    children: (layout) => paperScene(layout.auxiliaryPane?.kind === "inline"),
  };
  return <div ref={scope} className="contents">
    {canvas ? <>{paperScene(false)}{overlays}</> : sandbox?.embedded
      ? <div className="fixture-focus-viewport"><AppShell {...config} /></div> : <AppShell {...config} />}
    <div ref={outsidePortal} data-paper-portals="outside" data-paper-owner="focus" data-ole-context="dark" />
    <div ref={insidePortal} data-paper-portals="inside" data-paper-owner="focus" data-ole-context="paperForcedLight" />
  </div>;
}

export function FocusPaperSpecimen() {
  return <section aria-label="原卷纸面与检查器" data-stage-specimen="" data-focus-paper-specimen=""
    className="mx-auto w-full min-w-0 max-w-4xl">
    <DrawerChannelProvider><FocusFixture canvas /></DrawerChannelProvider>
  </section>;
}

const paperQuestionNumber = 6;
const paperColumns = ["题干", "作答记录"] as const;
const paperTitle = `原卷 · 数学第 ${paperQuestionNumber} 题`;
const paperPrompt = "已知函数 f(x) = x² − 4x + 3。求图像与坐标轴的交点，并说明对称轴的位置。";
const paperAnswer = [
  "f(x) = (x − 1)(x − 3)，当 x = 1 或 x = 3 时，f(x) = 0。",
  "图像与 x 轴交于 (1, 0) 与 (3, 0)，与 y 轴交于 (0, 3)。",
  "对称轴为 x = 2。",
];

type FocusPaperProps = {
  edge: boolean; embedded: boolean; heading: "h1" | "h2";
  toolbar: ReactNode; onReset: () => void; portals: ComponentProps<typeof PaperPilotFrame>["portals"];
};

function FocusStage({ restoreInline, onRestore, generation, ...paper }: FocusPaperProps & {
  restoreInline: boolean; onRestore: () => void; generation: number;
}) {
  useEffect(() => { if (restoreInline) onRestore(); }, [restoreInline, onRestore]);
  return <FocusPaper {...paper} key={generation} resetFocus={generation > 0} />;
}

function FocusPaper({ edge, embedded, heading: Heading, toolbar, onReset, resetFocus, portals }: FocusPaperProps & { resetFocus: boolean }) {
  const [activeColumn, setActiveColumn] = useState<(typeof paperColumns)[number]>(paperColumns[0]);
  const outsideHelp = useRef<HTMLButtonElement>(null);
  const SectionHeading = Heading === "h1" ? "h2" : "h3";
  useLayoutEffect(() => {
    if (resetFocus) outsideHelp.current?.focus();
  }, [resetFocus]);
  return (
    <PaperPilotFrame dark kind="focus" portals={portals}>{(paperPortal) => (
      <>
        <div className="focus-paper-pilot-stage" data-slot={embedded ? undefined : "stage"} data-visual-scope={embedded ? undefined : "component"}>
          <div className="pilot-paper-actions">
            <PaperReadingHelp label="纸外阅读选项" title="复核工作区" triggerRef={outsideHelp}
              description="在外框切换阅读方式，辅助栏继续保留当前草稿。" />
          </div>
          <PaperStage edgeToEdge={edge} toolbarHeight={40} toolbar={toolbar}>
            <PrismRulerShell className="fixture-focus-sheet" data-fixture-edge={edge} appearance="paper" maxWidth="none"
              readout={`第 ${paperQuestionNumber} 题 · ${activeColumn}`}>
              <PortalScope container={paperPortal} oleContext="paperForcedLight">
                <article className="fixture-paper fixture-indexed-paper" data-ole-context="paperForcedLight"
                  data-paper-body="" aria-label={paperTitle}>
                  {paperColumns.map((column) => (
                    <section key={column} aria-label={column} tabIndex={0} aria-current={column === activeColumn || undefined}
                      onPointerMove={() => setActiveColumn(column)} onFocus={() => setActiveColumn(column)}
                      onClick={() => setActiveColumn(column)}>
                      {column === "题干" ? (
                        <>
                          <Heading className="text-ui-title">{paperTitle}</Heading>
                          <p className="text-read-body">{paperPrompt}</p>
                          <PaperReadingHelp label="纸内阅读选项" title="原卷阅读"
                            description="沿顶部数字和左侧字母定位原卷。" />
                        </>
                      ) : (
                        <>
                          <SectionHeading className="text-ui-title">{column}</SectionHeading>
                          {paperAnswer.map((line) => <p key={line} className="text-read-body">{line}</p>)}
                          <Field><FieldLabel>原卷批注</FieldLabel><Input /></Field>
                        </>
                      )}
                    </section>
                  ))}
                </article>
              </PortalScope>
            </PrismRulerShell>
          </PaperStage>
        </div>
        {!embedded && <FixtureReset onReset={onReset} />}
      </>
    )}</PaperPilotFrame>
  );
}

function PaperSample({ readOnly = false, heading: Heading = "h1" }: { readOnly?: boolean; heading?: "h1" | "h2" }) {
  return (
    <article data-ole-context="paperForcedLight" className="fixture-paper m-2 min-w-0 space-y-5 border p-5">
      <Heading className="text-ui-title">{paperTitle}</Heading>
      <p className="text-read-body">{paperPrompt}</p>
      <p className="text-ui-title">作答记录</p>
      <div className="space-y-4">
        {paperAnswer.map((line) => <p className="text-read-body" key={line}>{line}</p>)}
      </div>
      {!readOnly && <Field><FieldLabel>原卷批注</FieldLabel><Input /></Field>}
    </article>
  );
}

const gradingObject = { id: "answer-01", version: "v1", label: `第 ${paperQuestionNumber} 题 · 答案 01` };
const suggestedScore = 8;
const sampleReviewer = "演示教师";
const gradingTime = new Intl.DateTimeFormat("zh-CN", { dateStyle: "medium", timeStyle: "medium" });
const gradingHistoryKey = `ole-gallery-grading:${gradingObject.id}:${gradingObject.version}`;

type GradingDraft = { session: number; originalScore: number; score: string; reason: string };
type GradingChange =
  | { kind: "saved"; score: number; originalScore: number; reason: string }
  | { kind: "withdrawn"; score: number; previousId: number };
type GradingEvent = GradingChange & { id: number; object: typeof gradingObject; actor: string; recordedAt: string };
type GradingState = { draft?: GradingDraft; history: GradingEvent[] };

function dirtyGradingDraft(draft: GradingDraft | undefined) {
  return !!draft && (draft.score !== String(draft.originalScore) || draft.reason !== "");
}

function isGradingEvent(value: unknown): value is GradingEvent {
  if (typeof value !== "object" || value === null) return false;
  const entry = value as Partial<GradingEvent>;
  if (entry.object?.id !== gradingObject.id || entry.object.version !== gradingObject.version ||
    entry.object.label !== gradingObject.label || entry.actor !== sampleReviewer || typeof entry.recordedAt !== "string" ||
    !Number.isFinite(Date.parse(entry.recordedAt)) || typeof entry.score !== "number" ||
    !Number.isFinite(entry.score) || entry.score < 0 || entry.score > maximumScore) return false;
  if (entry.kind === "saved") return typeof entry.reason === "string" && !!entry.reason.trim();
  return entry.kind === "withdrawn";
}

function readGradingState(): GradingState {
  try {
    const history: unknown = JSON.parse(sessionStorage.getItem(gradingHistoryKey) ?? "[]");
    if (Array.isArray(history) && history.every(isGradingEvent) && history.every((entry, index) => {
      if (entry.id !== index + 1) return false;
      const previous = history[index - 1];
      if (entry.kind === "saved") return previous?.kind !== "saved" && entry.originalScore === (previous?.score ?? suggestedScore);
      return previous?.kind === "saved" && entry.previousId === previous.id && entry.score === previous.originalScore;
    })) return { history };
  } catch {
    // The scene can still be used when tab storage is unavailable.
  }
  return { history: [] };
}

function GradingFixture({ onFixtureChange, sandbox, embedded, routeLink }: {
  onFixtureChange: (fixture: Fixture) => void; sandbox: FixtureSandbox; embedded: boolean; routeLink?: ReactNode;
}) {
  const guard = useLeaveGuard();
  const channel = useDrawerChannel();
  const persist = useSessionStorageEnabled();
  const [view, setView] = useState<"selection" | "detail">("detail");
  const [grading, setGrading] = useState<GradingState>(() => persist ? readGradingState() : { history: [] });
  const live = useRef(grading);
  const [simulateFailure, setSimulateFailure] = useState(false);
  const [failed, setFailed] = useState(false);
  const [scoreError, setScoreError] = useState<string>();
  const [reasonError, setReasonError] = useState(false);
  const scoreRef = useRef<HTMLInputElement>(null);
  const reasonRef = useRef<HTMLInputElement>(null);
  const receiptRef = useRef<HTMLDivElement>(null);
  const switcherRef = useRef<HTMLButtonElement>(null);
  const leaveTrigger = useRef<HTMLElement | null>(null);
  const draftSequence = useRef(0);
  const leaveSequence = useRef(0);
  const { draft, history } = grading;
  const draftSession = draft?.session;
  const lastEvent = history.at(-1);
  const previousEvent = useRef(lastEvent);
  const activeReceipt = lastEvent?.kind === "saved" ? lastEvent : undefined;
  const currentScore = lastEvent?.score ?? suggestedScore;
  const dirty = dirtyGradingDraft(draft);
  const navigationOpen = channel.state.views.at(-1)?.kind === "navigation";

  useLayoutEffect(() => {
    if (draftSession !== undefined && view === "detail") scoreRef.current?.focus();
  }, [draftSession, view]);
  useLayoutEffect(() => {
    if (lastEvent && lastEvent !== previousEvent.current) receiptRef.current?.focus();
    previousEvent.current = lastEvent;
  }, [lastEvent]);
  useEffect(() => {
    if (!persist || !dirty) return;
    function warnBeforeUnload(event: BeforeUnloadEvent) {
      if (!dirtyGradingDraft(live.current.draft)) return;
      event.preventDefault();
      event.returnValue = "";
    }
    window.addEventListener("beforeunload", warnBeforeUnload);
    return () => window.removeEventListener("beforeunload", warnBeforeUnload);
  }, [dirty, persist]);
  useEffect(() => {
    if (!persist) return;
    function restorePage(event: PageTransitionEvent) {
      if (!event.persisted) return;
      const restored = readGradingState();
      live.current = restored;
      previousEvent.current = restored.history.at(-1);
      guard.invalidate();
      setGrading(restored);
    }
    window.addEventListener("pageshow", restorePage);
    return () => window.removeEventListener("pageshow", restorePage);
  }, [guard, persist]);

  function update(next: GradingState) {
    live.current = next;
    setGrading(next);
  }
  function updateDraft(changes: Partial<Pick<GradingDraft, "score" | "reason">>) {
    const current = live.current;
    if (current.draft) update({ ...current, draft: { ...current.draft, ...changes } });
  }
  function takeOver() {
    if (live.current.draft) return;
    setView("detail");
    setSimulateFailure(false);
    setFailed(false);
    setScoreError(undefined);
    setReasonError(false);
    update({ ...live.current, draft: { session: ++draftSequence.current, originalScore: currentScore, score: String(currentScore), reason: "" } });
  }
  function record(event: GradingChange) {
    const entries = live.current.history;
    const history = [...entries, { ...event, id: entries.length + 1, object: gradingObject,
      actor: sampleReviewer, recordedAt: new Date().toISOString() }];
    update({ history });
    if (!persist) return;
    try {
      sessionStorage.setItem(gradingHistoryKey, JSON.stringify(history));
    } catch {
      // The confirmed history is still available while this scene is open.
    }
  }
  function withdraw(receiptId: number) {
    const receipt = live.current.history.at(-1);
    if (receipt?.kind !== "saved" || receipt.id !== receiptId || receipt.object.version !== gradingObject.version) return;
    record({ kind: "withdrawn", score: receipt.originalScore, previousId: receipt.id });
  }

  function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const current = live.current.draft;
    if (!current) return;
    const result = checkScore(current.score);
    const reason = current.reason.trim();
    setReasonError(!reason);
    setScoreError("error" in result ? result.error : undefined);
    setFailed(false);
    if ("error" in result || !reason) {
      ("error" in result ? scoreRef : reasonRef).current?.focus();
      return;
    }
    if (simulateFailure) {
      setFailed(true);
      return;
    }
    record({ kind: "saved", score: result.score, originalScore: current.originalScore, reason });
  }

  function requestLeave(target: string, navigate: () => void, trigger: HTMLElement | null) {
    const id = `grading-fixture:${++leaveSequence.current}`;
    const from = window.location.href;
    guard.request({ id, target, navigate, read: () => {
      const current = live.current.draft;
      return { intentId: id, target, valid: window.location.href === from, hosts: current ? [{
        id: "grading-draft", objectId: gradingObject.id, revision: `${gradingObject.version}:${current.session}`,
        dirty: dirtyGradingDraft(current),
        discard: () => update({ history: live.current.history }),
        returnToEdit: () => { setView("detail"); scoreRef.current?.focus(); },
      }] : [] };
    } });
    const state = guard.getState();
    if (state.status === "confirming" && state.pending.intent.id === id) leaveTrigger.current = trigger;
  }
  function leaveFromLink(event: MouseEvent) {
    const link = navigationLink(event);
    if (!link || !dirtyGradingDraft(live.current.draft)) return;
    const { href } = link;
    event.preventDefault();
    requestLeave(href, () => {
      if (embedded) window.open(href, "_blank", "noopener");
      else window.location.assign(href);
    }, link);
  }

  const listHref = layoutFixtureHref("list", false, "", embedded ? undefined : window.location.pathname);
  const linkTarget = embedded ? "_blank" : undefined;
  const linkRel = embedded ? "noopener" : undefined;
  const navigation = <nav aria-label="工作台布局" className="grid justify-items-start gap-1 p-3">
    <Button variant="ghost" size="sm" render={<a href={listHref} target={linkTarget} rel={linkRel} onClick={leaveFromLink} />}>清单</Button>
    <Button variant="ghost" size="sm" render={<a href={galleryHref(`#${componentDirectorySearchId}`)} target={linkTarget} rel={linkRel} onClick={leaveFromLink} />}>组件目录</Button>
  </nav>;
  const leaveDialog = <LeaveConfirmDialog hostLabel={() => `第 ${paperQuestionNumber} 题改判草稿`} finalFocus={() => {
    const target = leaveTrigger.current;
    leaveTrigger.current = null;
    return target?.isConnected ? target : true;
  }} />;
  const takeOverButton = <Button variant="magenta" className="justify-self-start" onClick={takeOver}>接管并改判</Button>;
  const switcher = <FixtureSwitcher fixture="grading" showSelection={!embedded} triggerRef={switcherRef} onChange={(next) => {
    if (next !== "grading") requestLeave(next, () => onFixtureChange(next), switcherRef.current);
  }} />;

  return (
    <FixtureShell sandbox={sandbox} switcher={embedded ? <SandboxControls>{switcher}</SandboxControls>
      : <FixtureIdentity routeLink={routeLink} onRouteClick={leaveFromLink} switcher={switcher} />}
      navigation={navigation} overlays={<>
      <DrawerChannelHost closeLabel="关闭" backLabel="返回" renderView={() => navigation} overlay={navigationOpen ? leaveDialog : undefined} />
      {!navigationOpen && leaveDialog}
    </>}>
      <LayoutSplit header={embedded ? undefined : { title: "AI 批阅" }} singleView={view} onSingleViewChange={setView}
        list={<ul className="p-3"><li><Button variant="outline" onClick={() => setView("detail")}>第 {paperQuestionNumber} 题</Button></li></ul>}>
        <div className="grid min-w-0 gap-4 p-3">
          <PaperSample readOnly heading="h2" />
          <section className="grid justify-items-start gap-3 p-2" aria-label="批阅依据">
            <div className="flex flex-wrap gap-2">
              <Badge variant="ai-suggested"><Sparkles aria-hidden="true" /> AI 建议通过</Badge>
              <Badge variant="rule-verified"><ShieldCheck aria-hidden="true" /> 规则校验通过</Badge>
              {activeReceipt && <Badge variant="human-verified"><UserCheck aria-hidden="true" /> 人工已核验</Badge>}
            </div>
            <p className="tabular-nums">AI 建议 {suggestedScore} 分。规则校验范围为得分区间。</p>
            <p className="tabular-nums">当前得分 {currentScore} / {maximumScore} 分。</p>
            {draft ? (
              <form className="grid w-full max-w-sm gap-3" onSubmit={submit} noValidate>
                <ReviewScoreField label="改判得分" inputRef={scoreRef} value={draft.score} error={scoreError} onChange={(score) => {
                  setScoreError(undefined);
                  updateDraft({ score });
                }} />
                <Field invalid={reasonError}><FieldLabel>改判理由</FieldLabel>
                  <Input ref={reasonRef} required value={draft.reason} onChange={(event) => {
                    setReasonError(false);
                    updateDraft({ reason: event.target.value });
                  }} />
                  {reasonError && <FieldError match role="alert">请输入改判理由。</FieldError>}
                </Field>
                <SandboxControls><Field><FieldLabel>
                  <Checkbox checked={simulateFailure} onCheckedChange={setSimulateFailure} />
                  演示保存失败
                </FieldLabel></Field></SandboxControls>
                {failed && <p role="alert">本次改判未保存，已保留草稿。</p>}
                <Button type="submit" className="justify-self-start">保存改判</Button>
              </form>
            ) : !lastEvent && takeOverButton}
            {lastEvent && <div className="grid w-full gap-2" ref={receiptRef} tabIndex={-1} role="group" aria-label="人工核验回执">
              <p role="status">{lastEvent.kind === "saved" ? "已保存改判。" : "已撤回改判，原记录仍可查阅。"}</p>
              {!draft && (activeReceipt
                ? <Button variant="destructive-outline" className="justify-self-start" onClick={() => withdraw(activeReceipt.id)}>撤回改判</Button>
                : takeOverButton)}
              <ol reversed className="grid gap-3" aria-label="改判历史">
                {[...history].reverse().map((entry) => <li key={entry.id} className="grid min-w-0 gap-1 border-t border-border pt-2">
                  <h3 className="tabular-nums font-medium">{entry.kind === "saved" ? "改判记录" : "撤回记录"} {entry.id}</h3>
                  <p className="tabular-nums">{entry.object.label} · {entry.object.version}</p>
                  <dl className="grid grid-cols-[auto_1fr] gap-x-3 gap-y-1 wrap-anywhere">
                    <dt>{entry.kind === "saved" ? "核验人" : "撤回人"}</dt><dd>{entry.actor}</dd>
                    <dt>{entry.kind === "saved" ? "核验时间" : "撤回时间"}</dt>
                    <dd><time className="tabular-nums" dateTime={entry.recordedAt}>{gradingTime.format(new Date(entry.recordedAt))}</time></dd>
                    {entry.kind === "saved" ? <>
                      <dt>原得分</dt><dd className="tabular-nums">{entry.originalScore} 分</dd>
                      <dt>改判得分</dt><dd className="tabular-nums">{entry.score} 分</dd>
                      <dt>改判理由</dt><dd>{entry.reason}</dd>
                    </> : <>
                      <dt>恢复得分</dt><dd className="tabular-nums">{entry.score} 分</dd>
                      <dt>原记录</dt><dd className="tabular-nums">改判记录 {entry.previousId}</dd>
                    </>}
                  </dl>
                </li>)}
              </ol>
            </div>}
          </section>
        </div>
      </LayoutSplit>
    </FixtureShell>
  );
}

const initialFormDraft = { title: "", parameters: Array.from({ length: 12 }, (_, index) => String(index + 1)) };
const formReceipts = { next: "已进入下一步", save: "已保存", submit: "已提交" } satisfies Record<ProcessAction, string>;

function FormFixture({ onFixtureChange, embedded, routeLink }: {
  onFixtureChange: (fixture: Fixture) => void; embedded: boolean; routeLink?: ReactNode;
}) {
  const guard = useLeaveGuard();
  const submission = useTitleSubmission(initialFormDraft);
  const { draft, invalid, pendingAction, receipt, titleInput, updateDraft, submit, reset, live, saved, saveForLeave, discard } = submission;
  const actions = {
    save: { pending: pendingAction === "save" },
    submit: { pending: pendingAction === "submit" },
    next: { pending: pendingAction === "next" },
  };
  const status = pendingAction ? "正在处理评分规则。"
    : receipt ? formReceipts[receipt.action] : "";
  const switcherRef = useRef<HTMLButtonElement>(null);
  const returnToField = useRef(false);
  const leaveTrigger = useRef<HTMLElement | null>(null);
  const sequence = useRef(0);
  function dirty() {
    return live.current.title !== saved.current.title || live.current.parameters.some((value, index) => value !== saved.current.parameters[index]);
  }
  function leave(target: string, navigate: () => void, trigger: HTMLElement | null) {
    const id = `form-fixture:${++sequence.current}`;
    leaveTrigger.current = trigger;
    guard.request({
      id, target, navigate,
      read: () => ({
        intentId: id, target, valid: true,
        hosts: [{
          id: "scoring-rules", objectId: "draft-rules",
          dirty: dirty(),
          save: async () => {
            if (!saveForLeave()) throw new Error("请输入规则名称后再保存。");
          },
          discard,
          returnToEdit: () => { returnToField.current = true; },
        }],
      }),
    });
  }
  function leaveFromLink(event: MouseEvent<HTMLDivElement>) {
    const link = navigationLink(event);
    if (!link || !dirty()) return;
    event.preventDefault();
    leave(link.href, () => window.location.assign(link.href), link);
  }
  const switcher = <FixtureSwitcher fixture="form" showSelection={!embedded} triggerRef={switcherRef} onChange={(next) => {
    if (next !== "form") leave(next, () => onFixtureChange(next), switcherRef.current);
  }} />;
  return (
    <FixtureShell embedded={embedded} switcher={embedded ? <SandboxControls>{switcher}</SandboxControls>
      : <FixtureIdentity routeLink={routeLink} onRouteClick={leaveFromLink} switcher={switcher} />}>
      <div className="pilot-form-fixture">
        <SubmissionForm className="pilot-assignment-form" data-slot={embedded ? undefined : "stage"}
          data-visual-scope={embedded ? undefined : "component"} onSubmit={() => submit("submit")}>
          <ProcessHost ownsHeader title="评分配置" steps={<span>当前步骤 · 设置评分规则</span>}
            actions={actions} onAction={submit}
            save={(state, run) => <Action disabled={state.disabled} onClick={run}>保存</Action>}
            submit={(state, run) => <Action disabled={state.disabled} onClick={run}>提交</Action>}
            next={(state, run) => <Action primary disabled={state.disabled} onClick={run}>下一步</Action>}>
            <LayoutForm columns={2} anchor={<ul className="space-y-2">
              <li><a href="#fixture-form-basics">基础参数</a></li>
              <li><a href="#fixture-form-name">规则名称</a></li>
            </ul>}
              header={{ title: "规则设置" }}
              bottomBar={<>
                <Button variant="default" size="sm" type="submit"
                  loading={pendingAction === "submit"}
                  disabled={pendingAction !== undefined && pendingAction !== "submit"}>校验并提交</Button>
                <output aria-live="polite" aria-atomic="true" data-submission-receipts={receipt?.count ?? 0}>{status}</output>
              </>}>
              {draft.parameters.map((value, index) => (
                <Field key={index} id={index === 0 ? "fixture-form-basics" : undefined}>
                  <FieldLabel>评分参数 {index + 1}</FieldLabel>
                  <Input type="number" value={value} onChange={(event) => {
                    const parameters = [...live.current.parameters];
                    parameters[index] = event.target.value;
                    updateDraft({ ...live.current, parameters });
                  }} />
                </Field>
              ))}
              <SubmissionTitleField id="fixture-form-name" label="规则名称" value={draft.title} inputRef={titleInput}
                description="保存或提交评分规则前必填。"
                error={invalid ? "请输入规则名称。" : undefined}
                onChange={(title) => updateDraft({ ...live.current, title })} />
            </LayoutForm>
          </ProcessHost>
        </SubmissionForm>
        {!embedded && <FixtureReset onReset={() => { guard.invalidate(); reset(); }} />}
      </div>
      <LeaveConfirmDialog hostLabel={() => "当前评分规则"} finalFocus={() => {
        const target = returnToField.current ? titleInput.current : leaveTrigger.current;
        returnToField.current = false;
        leaveTrigger.current = null;
        return target ?? true;
      }} />
    </FixtureShell>
  );
}

function OverlaysFixture({ switcher, sandbox }: { switcher: ReactNode; sandbox: FixtureSandbox }) {
  const channel = useDrawerChannel();
  const guard = useLeaveGuard();
  const delay = useFixtureDelay();
  const helpId = useId();
  const [toast] = useState(ToastPrimitive.createToastManager);
  const [dialog, setDialog] = useState(false);
  const [dialogSize, setDialogSize] = useState<"sm" | "md" | "lg">("md");
  const [drafts, setDrafts] = useState({ score: "", note: "" });
  const [failSave, setFailSave] = useState(false);
  const [status, setStatus] = useState("");
  const live = useRef(drafts);
  const fail = useRef(failSave);
  const fields = { score: useRef<HTMLInputElement>(null), note: useRef<HTMLInputElement>(null) };
  const dialogFocus = useRef<HTMLInputElement>(null);
  const leaveFocus = useRef<HTMLInputElement>(null);
  const sequence = useRef(0);
  const navigation = drawer("nav", "导航", "navigation");
  const selection = drawer("selection", "对象选择", "selection");
  const auxiliary = drawer("aux", "辅助内容", "auxiliary");
  const detail = drawer("detail", "对象详情", "business");
  const active = channel.state.views.at(-1)?.id;
  const inlineStatuses = active === navigation.id ? ["blocked", "failed"] as const : [];

  function update(key: keyof typeof drafts, value: string) {
    live.current = { ...live.current, [key]: value };
    setDrafts(live.current);
  }
  function hostLabel(id: string) {
    return id === "score" ? "评分草稿" : "批注草稿";
  }
  function editHost(key: keyof typeof drafts): LeaveGuardHost {
    return {
      id: key, objectId: "answer-01", dirty: live.current[key] !== "",
      discard: () => update(key, ""),
      async save() {
        await delay(800);
        if (fail.current) throw new Error("暂时无法保存。请重试。");
        update(key, "");
      },
      returnToEdit() {
        const root = channel.state.views[0];
        if (root) channel.invalidateView(root.id, () => fields[key].current);
        else leaveFocus.current = fields[key].current;
      },
    };
  }
  function requestLeave(target: string, hosts: readonly (keyof typeof drafts)[] = ["score", "note"]) {
    const id = `fixture-leave:${++sequence.current}`;
    guard.request({
      id, target,
      read: () => ({ intentId: id, target, valid: true, hosts: hosts.map(editHost) }),
      navigate: () => {
        if (channel.state.views[0]) channel.invalidateView(channel.state.views[0].id);
        setStatus(`已前往 ${target}`);
      },
    });
  }
  function retry(hostId: string) {
    if (hostId !== "score" && hostId !== "note") return;
    fail.current = false;
    setFailSave(false);
    requestLeave("资源入口", [hostId]);
  }
  function notify() {
    toast.add({ title: "已收到通知", description: "可以继续当前操作。" });
  }
  const leaveDialog = <LeaveConfirmDialog hostLabel={hostLabel} inlineStatuses={inlineStatuses} onRetry={retry}
    finalFocus={() => {
      const target = leaveFocus.current;
      leaveFocus.current = null;
      return target ?? true;
    }} />;
  const drawerHost = (
    <DrawerChannelHost closeLabel="关闭" backLabel="返回" overlay={active ? leaveDialog : undefined}
      renderView={(view) => {
        if (view.id === navigation.id) return (
          <div className="space-y-4 p-4">
            <div className="flex flex-wrap gap-2">
              <Action onClick={() => channel.pushChild(navigation.id, selection)}>对象选择</Action>
              <Action onClick={() => requestLeave("资源入口")}>前往资源入口</Action>
            </div>
            <LeaveConfirmDialog presentation="inline" inlineStatuses={inlineStatuses} hostLabel={hostLabel} onRetry={retry} />
          </div>
        );
        if (view.id === auxiliary.id) return (
          <div className="space-y-4 p-4">
            <p>答案 01</p>
            <Action onClick={() => channel.pushChild(auxiliary.id, detail)}>打开详情</Action>
          </div>
        );
        return (
          <div className="space-y-4 p-4">
            <p>{view.title} · 答案 01</p>
            <div className="flex flex-wrap gap-2">
              <Popover>
                <PopoverTrigger aria-describedby={helpId} render={<Button size="sm" variant="outline" />}>轻浮层</PopoverTrigger>
                <span id={helpId} className="sr-only">按 ESC 返回详情操作。</span>
                <PopoverPopup initialFocus={false} finalFocus={false}>
                  <p>按 ESC 返回详情操作。</p>
                </PopoverPopup>
              </Popover>
              <Select items={[{ value: "a", label: "答案 01" }, { value: "b", label: "答案 02" }]} defaultValue="a">
                <SelectTrigger aria-label="选择答案"><SelectValue /></SelectTrigger>
                <SelectPopup>
                  <SelectItem value="a">答案 01</SelectItem><SelectItem value="b">答案 02</SelectItem>
                </SelectPopup>
              </Select>
              <Action onClick={notify}>触发通知</Action>
            </div>
          </div>
        );
      }} />
  );
  return (
    <FixtureShell switcher={switcher} sandbox={sandbox} overlays={
      <ToastProvider toastManager={toast}>
        {drawerHost}
        {!active && leaveDialog}
        <WorkbenchDialog size={dialogSize} title="复核设置与已登记的长标题详情" description="填写备注或返回当前页面。"
          open={dialog} onOpenChange={setDialog} initialFocus={dialogFocus}
          footer={<><Action onClick={notify}>触发通知</Action><Action primary onClick={() => setDialog(false)}>完成</Action></>}>
          <Field className="my-2"><FieldLabel>备注</FieldLabel><Input ref={dialogFocus} /></Field>
          <ul className="space-y-2">{Array.from({ length: 40 }, (_, index) => <li key={index}>复核设置 {index + 1}</li>)}</ul>
        </WorkbenchDialog>
      </ToastProvider>
    }>
      <LayoutList header={{ title: "浮层与离开守卫" }}>
        <div className="grid gap-4 py-4">
          <div className="flex flex-wrap items-center gap-2">
            <Action onClick={() => channel.openRoot(navigation)}>打开导航 Drawer</Action>
            <Action onClick={() => channel.openRoot(auxiliary)}>打开辅助 Drawer</Action>
            <Action onClick={() => setDialog(true)}>打开 Dialog</Action>
          </div>
          <Field><FieldLabel>评分草稿</FieldLabel>
            <Input ref={fields.score} className="max-w-sm" value={drafts.score} onChange={(event) => update("score", event.target.value)} />
          </Field>
          <Field><FieldLabel>批注草稿</FieldLabel>
            <Input ref={fields.note} className="max-w-sm" value={drafts.note} onChange={(event) => update("note", event.target.value)} />
          </Field>
          <SandboxControls>
            <GallerySelect label="Dialog 尺寸" options={{ sm: "SM", md: "MD", lg: "LG" }}
              value={dialogSize} onValueChange={setDialogSize} />
            <Field><FieldLabel>
              <Checkbox checked={failSave} onCheckedChange={(checked) => { fail.current = checked; setFailSave(checked); }} />
              模拟保存失败
            </FieldLabel></Field>
          </SandboxControls>
          <div className="flex flex-wrap gap-2">
            <Action onClick={() => update("score", "")}>处理评分草稿</Action>
            <Action onClick={() => update("note", "")}>处理批注草稿</Action>
            <Action onClick={() => requestLeave("资源入口")}>离开编辑</Action>
          </div>
          <output aria-live="polite">{status}</output>
        </div>
      </LayoutList>
    </FixtureShell>
  );
}

function StatesFixture({ switcher, sandbox }: { switcher: ReactNode; sandbox: FixtureSandbox }) {
  const [action, setAction] = useState("");
  return (
    <FixtureShell switcher={switcher} sandbox={sandbox}>
      <LayoutList header={sandbox.embedded ? undefined : { title: "页面状态" }} bottomBar={<output aria-live="polite">{action}</output>}>
        <div className="grid gap-3 py-3">
          <PageStatePanel state="loading" description="正在读取当前资源。" />
          <PageStatePanel state="error" description="读取资源时连接中断。" onRetry={() => setAction("正在重试加载")} />
          <PageStatePanel state="forbidden" description="当前账号无法查看此资源。" />
          <PageStatePanel state="empty" description="当前还没有资源。" />
          <PageStatePanel state="no-results" description="没有资源符合当前筛选条件。" onReset={() => setAction("筛选条件已重置")} />
          <PageStatePanel state="partial-success" description="已处理 8 项，另有 2 项失败。" onRetryFailed={() => setAction("正在重试 2 个失败项")} />
        </div>
      </LayoutList>
    </FixtureShell>
  );
}

const components = {
  list: ListFixture, split: SplitFixture, focus: FocusFixture,
  overlays: OverlaysFixture, states: StatesFixture,
};

function FixtureSwitcher({ fixture, onChange, triggerRef, showSelection = true }: {
  fixture: Fixture; onChange: (next: Fixture) => void; triggerRef?: Ref<HTMLButtonElement>; showSelection?: boolean;
}) {
  return (
    <div className="flex min-w-0 items-center gap-1">
      <GallerySelect label="布局夹具" options={fixtures} value={fixture} onValueChange={onChange} triggerRef={triggerRef} />
      {showSelection && <FixtureSelection fixture={fixture} label={fixtures[fixture]} />}
    </div>
  );
}

export function LayoutFixtures({ initialFixture, preview = false, embedded = false, theme, density, themeSelector, routeLink }: {
  initialFixture: Fixture;
  preview?: boolean;
  embedded?: boolean;
  theme: "light" | "dark";
  density: OleDensity;
  themeSelector: ReactNode;
  routeLink?: ReactNode;
}) {
  const [fixture, setFixture] = useState(initialFixture);
  const [generation, setGeneration] = useState(0);
  const [portalHost, setPortalHost] = useState<HTMLDivElement | null>(null);
  const controlsHost = useRef<HTMLDivElement>(null);
  const stage = useRef<HTMLDivElement>(null);
  const standaloneLink = embedded ? undefined : routeLink;
  const Component = fixture === "form" || fixture === "grading" ? null : components[fixture];
  const stageMode = specimenProfiles[fixture === "overlays" ? "fixture-overlays" : fixture]?.stageMode ?? "auto";

  useLayoutEffect(() => setFixture(initialFixture), [initialFixture]);

  useLayoutEffect(() => {
    if (generation > 0) stage.current?.focus({ preventScroll: true });
  }, [generation]);

  const sandbox: FixtureSandbox = { controlsHost, stage, embedded, onReset: () => {
    if (fixture === "grading" && !embedded) {
      try { sessionStorage.removeItem(gradingHistoryKey); }
      catch { /* Reset is still available when tab storage is disabled. */ }
    }
    setGeneration((value) => value + 1);
  } };

  function changeFixture(next: Fixture) {
    if (embedded) {
      if (next !== fixture) window.open(layoutFixtureHref(next, false), "_blank", "noopener");
      return;
    }
    window.history.replaceState(null, "", layoutFixtureHref(next, preview, window.location.search));
    setFixture(next);
    window.dispatchEvent(new Event(galleryLocationChange));
  }

  const content = Component
    ? <Component switcher={embedded ? null : <FixtureIdentity switcher={<FixtureSwitcher fixture={fixture} onChange={changeFixture} />}
        routeLink={standaloneLink} />} themeSelector={themeSelector} sandbox={sandbox} />
    : fixture === "grading" ? <GradingFixture onFixtureChange={changeFixture} sandbox={sandbox} embedded={embedded} routeLink={standaloneLink} />
      : <FormFixture onFixtureChange={changeFixture} embedded={embedded} routeLink={standaloneLink} />;

  return (
    <div data-prism-theme={theme} data-ole-context={theme} data-ole-density={density} data-fixture={fixture}
      data-embedded-fixture={embedded ? "" : undefined} data-visual-scope={embedded ? undefined : "stage"}
      data-stage-mode={embedded ? undefined : stageMode} className="layout-fixture" lang="zh">
      <PortalScope container={embedded ? portalHost : undefined} oleContext={theme} oleDensity={density}>
        <GallerySandbox key={`${fixture}-${generation}`} storage={embedded ? "memory" : "session"} controlsHost={controlsHost}>
          <LeaveGuardProvider>
            <DrawerChannelProvider>
              {embedded ? <>
                <FixtureDrawerViewport />
                <div ref={stage} tabIndex={-1} data-slot="stage" data-visual-scope="component">{content}</div>
                <EmbeddedPresets external={hasEmbeddedSpecimenToolbar()} reset={<FixtureResetButton onReset={sandbox.onReset} />}>
                  <div ref={controlsHost} />
                </EmbeddedPresets>
              </> : content}
            </DrawerChannelProvider>
          </LeaveGuardProvider>
        </GallerySandbox>
      </PortalScope>
      {embedded && <div ref={setPortalHost} data-gallery-portal="" />}
    </div>
  );
}
