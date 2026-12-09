import {
  Button, Popover, PopoverPopup, PopoverTitle, PopoverTrigger, PortalScope, RulerSheet, ToggleGroup, ToggleGroupItem, type OleContext,
} from "@ole/ui";
import { ArrowLeft, ExternalLink, RotateCcw, SlidersHorizontal } from "lucide-react";
import { lazy, Suspense, useMemo, useRef, useState, useSyncExternalStore, type ComponentType, type ReactNode } from "react";
import { clearTeachingStageDraftStorage } from "./b-stage-teaching-drafts";
import { GalleryLoading } from "./gallery-loading";
import { GallerySelect } from "./gallery-select";
import { GalleryTooltip } from "./gallery-tooltip";
import { galleryLocationChange, galleryLocationHref, previewHref, subscribeToGalleryLocation } from "./gallery-routes";
import { clearScanSpecimenHandoff, scanSpecimenHistoryForOptions } from "./scan-specimen-navigation";
import {
  agentEvidenceSpecimenId, badgeEvidenceBackSteps, badgeEvidenceHistoryKey, badgeEvidenceParameter, defaultStageOptions, readBadgeEvidence,
  isAgentReadingStage, stageOptions, stageOptionsUrl, stageStates, teachingInputSpecimenId,
  type StageBackground, type StageCanvasTheme, type StageId, type StageOptions,
} from "./b-stage-routes";
import "./b-stage-preview.css";
import "./b-stage-ruler.css";

const TeachingStage = lazy(() => import("./b-stage-teaching"));

const scenes = {
  "ole-logo": lazy(() => import("./ole-logo-specimen")),
  "date-picker": lazy(() => import("./b-stage-date")),
  "exam-stepper": lazy(() => import("./b-stage-exam")),
  "classroom-question": lazy(() => import("./classroom-question-specimen")),
  "student-scan": lazy(() => import("./teacher-scan-specimen")),
  "grading-monitor": lazy(() => import("./teacher-monitor-specimen")),
  "teaching-image": lazy(() => import("./teacher-image-specimen")),
  list: lazy(() => import("./teacher-list-stage")),
  split: lazy(async () => ({ default: (await import("./answer-review-stages")).AnswerComparisonStage })),
  grading: lazy(async () => ({ default: (await import("./answer-review-stages")).RubricReviewStage })),
  [teachingInputSpecimenId]: TeachingStage,
  "agent-loading": lazy(() => import("./agent-motion-specimen")),
  "ai-message-scroller": lazy(() => import("./agent-scroller-specimen")),
  "ai-message": lazy(() => import("./agent-message-specimen")),
  "ai-trace": lazy(() => import("./agent-trace-specimen")),
  "ai-tool": lazy(() => import("./agent-tool-specimen")),
  "ai-confirmation": lazy(() => import("./agent-confirmation-specimen")),
  "ai-stage-artifact-shell": lazy(() => import("./agent-artifact-specimen")),
  [agentEvidenceSpecimenId]: lazy(() => import("./agent-evidence-specimen")),
  "split-review-pane": lazy(() => import("./agent-split-review-specimen")),
  command: lazy(async () => ({ default: (await import("./command-specimen")).CommandSpecimen })),
  card: lazy(async () => ({ default: (await import("./card-specimen")).CardSpecimen })),
  button: lazy(() => import("./button-specimen")),
  controls: lazy(() => import("./controls-stage")),
  "ai-question-basket": lazy(() => import("./agent-question-basket-specimen")),
  tabs: lazy(() => import("./tabs-specimen")),
  menu: lazy(() => import("./menu-specimen")),
  navigation: lazy(() => import("./navigation-specimen")),
  pagination: lazy(() => import("./pagination-specimen")),
  "alert-dialog": lazy(() => import("./alert-dialog-specimen")),
  input: lazy(() => import("./input-specimen")),
  textarea: lazy(() => import("./textarea-specimen")),
  "radio-group": lazy(() => import("./radio-group-specimen")),
  switch: lazy(() => import("./switch-specimen")),
  "inline-alerts": lazy(() => import("./alert-specimen")),
  "chapter-tree": lazy(() => import("./course-tree-specimen")),
  sliders: lazy(() => import("./slider-specimen")),
  "home-overlays": lazy(() => import("./material-rename-specimen")),
  "scoped-overlays": lazy(() => import("./review-scope-specimen")),
  "page-states": lazy(() => import("./export-retry-specimen")),
  "resizable-panels": lazy(() => import("./handout-split-specimen")),
  foundations: lazy(() => import("./typography-specimen")),
  "tags-input": lazy(() => import("./resource-tags-specimen")),
  tooltip: lazy(() => import("./tooltip-specimen")),
  field: lazy(() => import("./field-specimen")),
  "loading-states": lazy(() => import("./skeleton-specimen")),
  empty: lazy(() => import("./empty-specimen")),
  select: lazy(() => import("./select-specimen")),
  "searchable-picker": lazy(() => import("./combobox-specimen")),
  autocomplete: lazy(() => import("./autocomplete-specimen")),
  avatar: lazy(() => import("./avatar-specimen")),
  accordion: lazy(() => import("./accordion-specimen")),
  breadcrumbs: lazy(() => import("./breadcrumb-specimen")),
  "tag-mentions": lazy(() => import("./tag-mentions-specimen")),
  progress: lazy(() => import("./progress-specimen")),
  "checkbox-group": lazy(() => import("./checkbox-group-specimen")),
  group: lazy(() => import("./group-specimen")),
  toolbar: lazy(() => import("./toolbar-specimen")),
  reminders: lazy(() => import("./reminders-specimen")),
  "context-menu": lazy(() => import("./context-menu-specimen")),
  table: lazy(() => import("./table-specimen")),
  "status-labels": lazy(() => import("./badge-specimen")),
  dialog: lazy(() => import("./dialog-specimen")),
  "prism-colors": lazy(() => import("./prism-colors-specimen")),
  ruler: lazy(() => import("./ruler-specimen")),
  stepper: lazy(() => import("./stepper-specimen")),
  "chart-kpi-strip": lazy(() => import("./chart-kpi-strip-specimen")),
  "chart-trend": lazy(() => import("./chart-trend-specimen")),
  "chart-distribution": lazy(() => import("./chart-distribution-specimen")),
  "chart-mastery": lazy(() => import("./chart-mastery-specimen")),
  "chart-radar": lazy(() => import("./chart-radar-specimen")),
  "chart-scatter": lazy(() => import("./chart-scatter-specimen")),
  "chart-donut": lazy(() => import("./chart-donut-specimen")),
  "chart-ridgeline": lazy(() => import("./chart-ridgeline-specimen")),
  "chart-dumbbell": lazy(() => import("./chart-dumbbell-specimen")),
  "chart-funnel": lazy(() => import("./chart-funnel-specimen")),
  "chart-combo": lazy(() => import("./chart-combo-specimen")),
  "chart-bullet": lazy(() => import("./chart-bullet-specimen")),
  "chart-treemap": lazy(() => import("./chart-treemap-specimen")),
};
const originalExamples: Partial<Record<StageId, ComponentType>> = {
  "resizable-panels": lazy(async () => ({ default: (await import("./wave-two-demos")).ResizablePanelsStage })),
  foundations: lazy(async () => ({ default: (await import("./pack-a-demos")).FoundationsStage })),
  "tags-input": lazy(async () => ({ default: (await import("./wave-two-demos")).TagsInputStage })),
  "home-overlays": lazy(async () => ({ default: (await import("./app")).OverlaysStage })),
  "scoped-overlays": lazy(async () => ({ default: (await import("./pack-b-demos")).ScopedOverlaysExample })),
  "page-states": lazy(async () => ({ default: (await import("./pack-b-demos")).PageStatesStage })),
};
const sharedStatePresets = new Set<StageId>(["progress", "group", "dialog", "textarea", "grading", agentEvidenceSpecimenId, "split-review-pane"]);
const widths = { auto: "跟随画布", "720": "720 px", "960": "960 px" };
const backgrounds = { clean: "纯净", grid: "点阵", ruler: "标尺" } as const;
const canvasThemes = { auto: "跟随", light: "浅色", dark: "深色" } as const;

type StageDetail = {
  theme: Exclude<OleContext, "paperForcedLight">;
  actions: ReactNode;
  inspector: ReactNode;
  inspectorOpen: boolean;
};

const FocusPaper = lazy(async () => ({ default: (await import("./layout-fixtures")).FocusPaperSpecimen }));

export default function StagePreview({ id, standaloneLink = false, documentTheme, detail, readingPreview }: {
  id: StageId;
  standaloneLink?: boolean;
  documentTheme?: StageDetail["theme"];
  detail?: StageDetail;
  readingPreview?: { title: string; detailHref: string };
}) {
  const href = useSyncExternalStore(subscribeToGalleryLocation, galleryLocationHref);
  const url = new URL(href);
  const options = stageOptions(id, url);
  const { state, width, background, canvasTheme } = options;
  const [generation, setGeneration] = useState(0);
  const viewport = useRef<HTMLDivElement>(null);
  const examDraftPreset = useRef<HTMLButtonElement>(null);
  const specimen = useMemo(() => ({
    // RulerSheet reads the current node after the lazy scene has mounted or changed.
    get current() {
      return viewport.current?.querySelector<HTMLElement>("[data-stage-specimen]") ?? null;
    },
  }), []);
  const Scene = id === "ruler" && state === "paper" ? FocusPaper : scenes[id];
  const OriginalExample = state === "examples" ? originalExamples[id] : undefined;
  const fullCanvas = !!detail || documentTheme !== undefined;
  const readingCanvas = isAgentReadingStage(id);
  const theme = canvasTheme === "auto" ? detail?.theme ?? documentTheme : canvasTheme;
  const isScanSpecimen = id === "student-scan" || id === "grading-monitor";
  function navigate(nextOptions: StageOptions, resetSection = false) {
    const next = stageOptionsUrl(url, id, nextOptions);
    if (resetSection && id === "navigation") next.searchParams.delete("nav-section");
    if (resetSection && id === "ruler") {
      next.searchParams.delete("ruler-task");
      next.searchParams.delete("ruler-nav");
    }
    if (id === "breadcrumbs" && (resetSection || state !== nextOptions.state)) next.searchParams.delete("breadcrumb-resource");
    if (id === "status-labels" && (resetSection || state !== nextOptions.state)) next.searchParams.delete(badgeEvidenceParameter);
    if (next.href === href) return;
    const badgeBackSteps = id === "status-labels" ? badgeEvidenceBackSteps(history.state, url) : 0;
    const nextHistory = badgeBackSteps ? {
      ...history.state,
      [badgeEvidenceHistoryKey]: readBadgeEvidence(next) ? { href: next.href, steps: badgeBackSteps + 1 } : undefined,
    } : history.state;
    const entry = isScanSpecimen ? scanSpecimenHistoryForOptions(url, next, !resetSection && state === nextOptions.state) : nextHistory;
    history.pushState(entry, "", next);
    window.dispatchEvent(new CustomEvent(galleryLocationChange, { detail: { focusOwner: "control" } }));
  }
  function reset() {
    if (isScanSpecimen) clearScanSpecimenHandoff();
    if (id === teachingInputSpecimenId) clearTeachingStageDraftStorage();
    navigate(defaultStageOptions(id), true);
    setGeneration((value) => value + 1);
  }
  function restartExam() {
    if (state !== "draft") navigate({ ...options, state: "draft" });
    setGeneration((value) => value + 1);
    examDraftPreset.current?.focus();
  }

  const widthSetting = <GallerySelect label="视口宽度" size="sm" options={widths} value={width}
    onValueChange={(value) => navigate({ ...options, width: value })} />;
  const sheet = <RulerSheet specimenRef={specimen}
    showReadout={background === "ruler"} className="b-stage-sheet" data-stage-scene={id}
    data-stage-background={fullCanvas || readingCanvas || background !== "ruler" ? background : undefined}
    data-ole-context={theme} data-prism-theme={theme}>
    <div ref={viewport} className="b-stage-viewport" data-stage-width={width} data-stage-id={id}>
      <Suspense fallback={<GalleryLoading />}>
        <div data-stage-state={state} data-visual-scope="component" key={sharedStatePresets.has(id) ? generation : state + generation}>
          {OriginalExample ? <section lang="en" data-stage-specimen="" className="mx-auto grid w-full max-w-4xl gap-4">
            <OriginalExample />
          </section> : <Scene state={state} onRestart={restartExam} />}
        </div>
      </Suspense>
    </div>
  </RulerSheet>;

  const toolbar =
    <div className="b-stage-control-row" data-visual-scope="chrome" data-specimen-toolbar=""
      role="group" aria-label="预览画布工具栏">
      <div className="b-stage-controls">
        <ToggleGroup aria-label="场景预设" size="sm" className={fullCanvas ? "b-stage-segmented" : undefined} value={[state]}
          onValueChange={([value]) => { if (value) navigate({ ...options, state: value, variant: undefined }); }}>
          {Object.entries(stageStates[id]).map(([value, label]) =>
            <ToggleGroupItem key={value} value={value} data-preset={value}
              ref={id === "exam-stepper" && value === "draft" ? examDraftPreset : undefined}
              className={fullCanvas ? "b-stage-segment" : undefined}>{label}</ToggleGroupItem>)}
        </ToggleGroup>
        {fullCanvas && <div className="b-stage-view-options" role="group" aria-label="画布设置">
          {widthSetting}
          <ToggleGroup aria-label="画布背景" size="sm" className="b-stage-segmented" value={[background]}
            onValueChange={([value]) => { if (value) navigate({ ...options, background: value as StageBackground }); }}>
            {Object.entries(backgrounds).map(([value, label]) =>
              <ToggleGroupItem key={value} value={value} data-stage-bg={value} className="b-stage-segment">{label}</ToggleGroupItem>)}
          </ToggleGroup>
          <ToggleGroup aria-label="画布局部主题" size="sm" className="b-stage-segmented" value={[canvasTheme]}
            onValueChange={([value]) => { if (value) navigate({ ...options, canvasTheme: value as StageCanvasTheme }); }}>
            {Object.entries(canvasThemes).map(([value, label]) =>
              <ToggleGroupItem key={value} value={value} data-canvas-theme-btn={value} className="b-stage-segment">{label}</ToggleGroupItem>)}
          </ToggleGroup>
        </div>}
      </div>
      <div className="b-stage-tools" role="group" aria-label="样例设置">
        {!fullCanvas && widthSetting}
        <Button size="sm" variant="ghost" className="text-xs" onClick={reset}>
          {detail && <RotateCcw aria-hidden="true" />}重置
        </Button>
        {standaloneLink && (detail ? <GalleryTooltip description="在新窗口打开独立预览"
          trigger={<Button size="sm" variant="ghost" className="text-xs" aria-label="独立预览"
            render={<a href={previewHref(id, id === "ruler" && state === "paper" ? "?state=paper" : undefined)} target="_blank" rel="noreferrer" />} />}>
          <ExternalLink aria-hidden="true" /><span className="b-stage-action-label">独立预览</span>
        </GalleryTooltip> : <Button size="sm" variant="ghost" className="text-xs"
          render={<a href={previewHref(id, id === "ruler" && state === "paper" ? "?state=paper" : undefined)} target="_blank" rel="noreferrer" />}>
          独立预览
        </Button>)}
        {detail?.actions}
      </div>
    </div>;

  return <div className="b-stage" data-specimen-stage="" data-visual-scope="stage"
    data-many-presets={Object.keys(stageStates[id]).length >= 6 || undefined}
    data-inspector-open={detail?.inspectorOpen} data-stage-presentation={readingPreview ? "reading" : undefined}
    data-stage-canvas={readingCanvas ? "reading" : undefined}>
    {readingPreview ? <header className="b-stage-preview-header" data-visual-scope="chrome">
      <div className="b-stage-preview-header-inner">
        <GalleryTooltip description="返回样例详情"
          trigger={<Button size="icon-sm" variant="ghost" aria-label="返回样例详情"
            render={<a href={readingPreview.detailHref} />} />}>
          <ArrowLeft aria-hidden="true" />
        </GalleryTooltip>
        <h1 className="text-ui-title">{readingPreview.title}</h1>
        <Popover>
          <PopoverTrigger render={<Button size="sm" variant="ghost" />}>
            <SlidersHorizontal aria-hidden="true" />预览设置
          </PopoverTrigger>
          <PopoverPopup align="end" className="b-stage-preview-options">
            <PopoverTitle>预览设置</PopoverTitle>
            {toolbar}
          </PopoverPopup>
        </Popover>
      </div>
    </header> : toolbar}
    {theme ? <PortalScope oleContext={theme}>{sheet}</PortalScope> : sheet}
    {detail?.inspector}
  </div>;
}
