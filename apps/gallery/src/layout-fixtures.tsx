import { Check } from "lucide-react";
import { Fragment, useId, useLayoutEffect, useRef, useState, type ComponentProps, type FormEvent, type MouseEvent, type ReactNode, type Ref, type RefObject } from "react";
import {
  AppShell, BasketTrigger, Button, DrawerChannelHost, DrawerChannelProvider, Field, FieldLabel,
  FilterChipShell, FilterSummaryList, Input, InspectorSlot,
  LayoutForm, LeaveConfirmDialog, LeaveGuardProvider, PageStatePanel, PaperStage,
  PortalScope, PrismRulerShell, ProcessHost,
  Tabs, TabsList, TabsTab, Textarea, ToggleGroup, ToggleGroupItem, ToggleGroupSeparator,
  useBasketDrawer, useDrawerChannel, useLeaveGuard,
  type AppShellProps, type DrawerChannelView, type OleContext, type OleDensity, type ProcessAction,
} from "@ole/ui";
import { GallerySelect } from "./gallery-select";
import { galleryLocationChange, layoutFixtureHref, layoutFixtureLabels as fixtures, type LayoutFixtureId as Fixture } from "./gallery-routes";
import { FixtureSelection } from "./fixture-selection";
import { FixtureDrawerViewport } from "./fixture-viewport";
import { EmbeddedPresets } from "./gallery-presets";
import { GallerySandbox, SandboxControls } from "./gallery-sandbox";
import { SubmissionForm, SubmissionTitleField, useTitleSubmission } from "./inline-submission-demo";
import { PaperPilotFrame, PaperReadingHelp } from "./pack-a-demos";
import "./embedded-fixtures.css";
import { specimenProfiles } from "./specimen-profiles";
import { hasEmbeddedSpecimenToolbar } from "./gallery-embedded";
import { checkScore as checkGradingScore, ReviewScoreField as GradingScoreField } from "./focus-score-field";

const currentFixtures = { list: fixtures.list, form: fixtures.form } as const;
type CurrentFixture = keyof typeof currentFixtures;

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

const maximumScore = 10;

function checkScore(rawScore: string) {
  return checkGradingScore(rawScore, maximumScore);
}

function ReviewScoreField(props: Omit<ComponentProps<typeof GradingScoreField>, "maximumScore" | "step">) {
  return <GradingScoreField {...props} maximumScore={maximumScore} />;
}

function FocusPaperScene() {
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
  const [score, setScore] = useState("");
  const [scoreError, setScoreError] = useState<string>();
  const [draft, setDraft] = useState("");
  const [saved, setSaved] = useState<number>();
  const [edge, setEdge] = useState(false);
  const [paperGeneration, setPaperGeneration] = useState(0);
  const auxiliary = drawer("review-aux", "复核辅助", "auxiliary");
  const preview = drawer("review-preview", "原卷预览", "business", "xl");
  const previewInDrawer = () => channel.pushChild(auxiliary.id, preview);
  function resetReview() {
    const root = channel.state.views[0];
    if (root) channel.invalidateView(root.id);
    inlineTabsRef.current = null;
    setPane("inspector");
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
        : view.id === preview.id ? <PaperSample readOnly heading="h2" /> : <NavigationRails />}
      returnFocus={() => scope.current?.querySelector<HTMLElement>('[data-slot="workbench-auxiliary"]:not([hidden]) [data-review-score]') ?? null} />
  );
  const paperScene = (
    <FocusStage
      edge={edge}
      embedded
      heading="h2"
      generation={paperGeneration}
      onReset={resetReview}
      portals={{ outside: outsidePortal, inside: insidePortal }}
      toolbar={<>
        <Action onClick={() => setEdge(!edge)}>{edge ? "标准留白" : "贴边"}</Action>
        <Action onClick={() => channel.openRoot(preview)}>预览</Action>
        <Action onClick={() => channel.openRoot(auxiliary)}>评分检查器</Action>
      </>}
    />
  );
  return <div ref={scope} className="contents">
    {paperScene}{overlays}
    <div ref={outsidePortal} data-paper-portals="outside" data-paper-owner="focus" data-ole-context="dark" />
    <div ref={insidePortal} data-paper-portals="inside" data-paper-owner="focus" data-ole-context="paperForcedLight" />
  </div>;
}

export function FocusPaperSpecimen() {
  return <section aria-label="原卷纸面与检查器" data-stage-specimen="" data-focus-paper-specimen=""
    className="mx-auto w-full min-w-0 max-w-4xl">
    <DrawerChannelProvider><FocusPaperScene /></DrawerChannelProvider>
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

function FocusStage({ generation, ...paper }: FocusPaperProps & { generation: number }) {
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



function FixtureSwitcher({ fixture, onChange, triggerRef, showSelection = true }: {
  fixture: Fixture; onChange: (next: Fixture) => void; triggerRef?: Ref<HTMLButtonElement>; showSelection?: boolean;
}) {
  return (
    <div className="flex min-w-0 items-center gap-1">
      <GallerySelect label="布局夹具" options={currentFixtures} value={fixture as CurrentFixture} onValueChange={onChange} triggerRef={triggerRef} />
      {showSelection && <FixtureSelection fixture={fixture} label={fixtures[fixture]} />}
    </div>
  );
}

export function LayoutFixtures({ initialFixture, preview = false, embedded = false, theme, density, routeLink }: {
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
  const stageMode = specimenProfiles[fixture]?.stageMode ?? "auto";

  useLayoutEffect(() => setFixture(initialFixture), [initialFixture]);

  useLayoutEffect(() => {
    if (generation > 0) stage.current?.focus({ preventScroll: true });
  }, [generation]);

  const sandbox: FixtureSandbox = { controlsHost, stage, embedded, onReset: () => {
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

  const content = fixture === "list"
    ? <ListFixture switcher={embedded ? null : <FixtureIdentity switcher={<FixtureSwitcher fixture={fixture} onChange={changeFixture} />}
        routeLink={standaloneLink} />} sandbox={sandbox} />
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
