import { lazy, Suspense, useId, useLayoutEffect, useRef, useState, useSyncExternalStore, type ReactNode } from "react";
import {
  Accordion,
  AccordionItem,
  AccordionPanel,
  AccordionTrigger,
  Button,
  ContextMenu,
  ContextMenuItem,
  ContextMenuPopup,
  ContextMenuSub,
  ContextMenuSubPopup,
  ContextMenuSubTrigger,
  ContextMenuTrigger,
  DataTable,
  FilterBar,
  FilterBarActions,
  FilterBarBody,
  FilterBarChips,
  FilterBarHeader,
  FilterChipOptions,
  FilterChipShell,
  useDataTable,
  type ColumnDef,
  type OleDensity,
  Dialog,
  DialogClose,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogPanel,
  DialogPopup,
  DialogTitle,
  DialogTrigger,
  Field,
  FieldLabel,
  Input,
  Pagination,
  PaginationContent,
  PaginationItem,
  PaginationLink,
  PaginationNext,
  PaginationPrevious,
  Popover,
  PopoverClose,
  PopoverDescription,
  PopoverPopup,
  PopoverTitle,
  PopoverTrigger,
  PreviewCard,
  PreviewCardPopup,
  PreviewCardTrigger,
  Select,
  SelectItem,
  SelectPopup,
  SelectTrigger,
  SelectValue,
  Sheet,
  SheetDescription,
  SheetHeader,
  SheetPanel,
  SheetPopup,
  SheetTitle,
  SheetTrigger,
  Tabs,
  TabsList,
  TabsPanel,
  TabsTab,
  ToastPrimitive,
  ToastProvider,
  ToggleGroup,
  ToggleGroupItem,
} from "@ole/ui";
import { ArrowUpRight, Check, Layers, PanelRightOpen } from "lucide-react";
import { DemoSection } from "./demo-section";
import { SearchablePickerDemo, SliderDemo } from "./control-demos";
import { DraftConfirmation } from "./draft-confirmation";
import { InlineAlertDemo, ReminderDemo, StatusLabelsDemo } from "./feedback-demos";
import { UploadFeedbackDemo } from "./file-upload-demo";
import { EmbeddedDocument, readEmbeddedDisplay, subscribeToEmbeddedDisplay } from "./gallery-embedded";
import { SandboxControls } from "./gallery-sandbox";
import { GallerySelect } from "./gallery-select";
import { GalleryReview } from "./gallery-index";
import { GalleryLibrary } from "./gallery-library";
import { GalleryOverview } from "./gallery-overview";
import { GalleryDocumentationShell } from "./gallery-documentation-shell";
import { GalleryPreview, LegacyGalleryShell } from "./gallery-shell";
import { GalleryStream } from "./gallery-stream";
import {
  galleryHref, galleryLocationHref, legacyHrefForEntry, previewHref, readGalleryRoute, subscribeToGalleryLocation, type GalleryEntry,
} from "./gallery-routes";
import { BreadcrumbDemo, NavigationButtonsDemo, PaginationDemo, TabsDemo, ToolbarDemo } from "./navigation-demos";
import { BasicControlStates, ButtonExamples, Foundations } from "./pack-a-demos";
import { DataTextureDemo } from "./data-texture-demo";
import { LoadingStatesDemo } from "./loading-states-demo";
import { InlineSubmissionDemo } from "./inline-submission-demo";
import { AgentLoadingDemo } from "./agent-loading-demo";
import { PageStatesDemo, ProgressAndBadges, ScopedOverlaysDemo } from "./pack-b-demos";
import { TeacherTopbarDemo, WorkbenchSearchDemo } from "./teacher-topbar-demo";
import { QueryFiltersDemo } from "./query-filters-demo";
import { ExamStepperDemo } from "./exam-stepper-demo";
import { GradingTimelineDemo } from "./grading-timeline-demo";
import { ChapterTreeDemo } from "./chapter-tree-demo";
import { PaperSortableDemo } from "./paper-sortable-demo";
import { DataTableCandidateDemo } from "./reui-data-table-demo";
import { DatePickerDemo, EditableDemo, ResizablePanelsDemo, TagsInputDemo, VirtualListDemo } from "./wave-two-demos";
import { ShowcaseFrame } from "./showcase-frame";
import { SpecimenShell } from "./specimen-shell";

const LayoutFixtures = lazy(async () => ({ default: (await import("./layout-fixtures")).LayoutFixtures }));
const PackEFixtures = lazy(async () => ({ default: (await import("./pack-e-fixtures")).PackEFixtures }));
const AgentContractFixture = lazy(async () => ({ default: (await import("./agent-contract/agent-contract-fixture")).AgentContractFixture }));

const themes = {
  light: "Light",
  dark: "Dark",
};
type Theme = keyof typeof themes;

const themeKey = "ole-gallery-theme";
const densityKey = "ole-gallery-density";
const subjects = [
  { value: "math", label: "Mathematics" },
  { value: "science", label: "Science" },
  { value: "language", label: "Language arts" },
];
const assignmentRows = [
  { id: "linear-equations", title: "Linear equations", subject: "Mathematics", status: "Ready", submitted: 28, reviewed: 28, due: "Nov 24", reviewer: "R. Chen" },
  { id: "states-of-matter", title: "States of matter", subject: "Science", status: "In review", submitted: 31, reviewed: 19, due: "Nov 25", reviewer: "M. Lin" },
  { id: "reading-inference", title: "Reading inference", subject: "Language arts", status: "Draft", submitted: 0, reviewed: 0, due: "Nov 27", reviewer: "S. Wu" },
  { id: "fractions", title: "Equivalent fractions", subject: "Mathematics", status: "Ready", submitted: 24, reviewed: 24, due: "Nov 28", reviewer: "R. Chen" },
];

function readPreference(key: string) {
  try {
    return localStorage.getItem(key);
  } catch {
    return null;
  }
}

function savePreference(key: string, value: string) {
  try {
    localStorage.setItem(key, value);
  } catch {
    // The preference still applies to this page when storage is unavailable.
  }
}

function initialTheme(): Theme {
  const saved = readPreference(themeKey);
  if (saved === "light" || saved === "dark") return saved;
  if (saved === "blueprint" || saved === "blueprint-night" || saved === "paper") {
    const theme = saved === "blueprint-night" ? "dark" : "light";
    savePreference(themeKey, theme);
    return theme;
  }
  return window.matchMedia("(prefers-color-scheme: dark)").matches ? "dark" : "light";
}

function SubjectSelect({ label }: { label: string }) {
  return (
    <Select items={subjects} defaultValue="math">
      <SelectTrigger aria-label={label}>
        <SelectValue />
      </SelectTrigger>
      <SelectPopup alignItemWithTrigger={false}>
        {subjects.map((subject) => (
          <SelectItem key={subject.value} value={subject.value}>
            {subject.label}
          </SelectItem>
        ))}
      </SelectPopup>
    </Select>
  );
}

function Controls() {
  const buttons = new URLSearchParams(window.location.search).get("controls") === "buttons";
  const [generation, setGeneration] = useState(0);
  const startTab = useRef<HTMLButtonElement>(null);
  useLayoutEffect(() => {
    if (generation) startTab.current?.focus();
  }, [generation]);

  return (
    <ShowcaseFrame id="controls" title="Controls" lang="en" token="Field / Button"
      onReset={() => setGeneration((value) => value + 1)}>
      <div className="controls-pilot-content" key={`${buttons}-${generation}`}>
        <Tabs defaultValue={buttons ? "buttons" : "states"}>
          <TabsList aria-label="Control examples">
            <TabsTab value="states" ref={buttons ? undefined : startTab}>Control states</TabsTab>
            <TabsTab value="buttons" ref={buttons ? startTab : undefined}>Buttons</TabsTab>
          </TabsList>
          <TabsPanel value="states">
            <BasicControlStates />
          </TabsPanel>
          <TabsPanel value="buttons">
            <ToastProvider toastManager={undefined}><ButtonExamples /></ToastProvider>
          </TabsPanel>
        </Tabs>
        <Accordion aria-label="Assignment help">
          <AccordionItem value="visibility">
            <AccordionTrigger>Who can see a draft?</AccordionTrigger>
            <AccordionPanel>Draft assignments stay private until you share them.</AccordionPanel>
          </AccordionItem>
        </Accordion>
        <div className="pilot-form-links" lang="zh">
          <Button variant="link" size="sm" render={<a href={galleryHref("#inline-submission")} />}>原位保存草稿</Button>
          <Button variant="link" size="sm" render={<a href={galleryHref("?fixture=form")} />}>评分规则表单</Button>
        </div>
      </div>
    </ShowcaseFrame>
  );
}

function FocusDemo() {
  const titleId = useId();
  const titleInput = useRef<HTMLInputElement>(null);
  const noteInput = useRef<HTMLInputElement>(null);
  const toast = ToastPrimitive.useToastManager();

  return (
    <Dialog>
      <DialogTrigger render={<Button />}>
        <Layers aria-hidden="true" /> Open focus demo
      </DialogTrigger>
      <DialogPopup initialFocus={titleInput}>
        <DialogHeader>
          <DialogTitle>Edit assignment</DialogTitle>
          <DialogDescription>
            Press Tab to move within the dialog. Open the nested popover and press Escape to return to its trigger.
          </DialogDescription>
        </DialogHeader>
        <DialogPanel className="grid gap-4">
          <Field>
            <FieldLabel>Assignment title</FieldLabel>
            <Input id={titleId} ref={titleInput} defaultValue="Linear equations" />
          </Field>
          <SubjectSelect label="Assignment subject" />
          <Popover>
            <PopoverTrigger render={<Button variant="outline" className="justify-self-start" />}>
              Add a note
            </PopoverTrigger>
            <PopoverPopup initialFocus={noteInput} className="w-64">
              <PopoverTitle>Assignment note</PopoverTitle>
              <PopoverDescription>Keep a reminder with the draft.</PopoverDescription>
              <Input ref={noteInput} aria-label="Note" placeholder="Add a reminder" className="mt-2" />
              <PopoverClose render={<Button variant="outline" size="sm" className="mt-3" />}>
                Done
              </PopoverClose>
            </PopoverPopup>
          </Popover>
        </DialogPanel>
        <DialogFooter>
          <DialogClose render={<Button variant="outline" />}>Cancel</DialogClose>
          <DialogClose render={<Button />} onClick={() => toast.add({
            title: "Assignment saved",
            type: "success",
          })}>Save assignment</DialogClose>
        </DialogFooter>
      </DialogPopup>
    </Dialog>
  );
}

function Overlays() {
  return <DemoSection id="overlays" title="Overlays">
    <ToastProvider toastManager={undefined}><OverlaysContent /></ToastProvider>
  </DemoSection>;
}

function OverlaysContent() {
  const toast = ToastPrimitive.useToastManager();
  const contextTrigger = useRef<HTMLDivElement>(null);
  const [contextOpen, setContextOpen] = useState<"pointer" | "keyboard" | null>(null);
  const [confirmationFooter, setConfirmationFooter] = useState<"default" | "bare">("default");
  return (
    <>
      <div className="overlay-demo">
        <div>
          <h3 className="text-ui-action">Nested overlay focus</h3>
          <p className="text-ui-hint text-muted-foreground">Dialog, Select and Popover share a portal host.</p>
        </div>
        <FocusDemo />
      </div>
      <div className="button-examples">
        <Sheet>
          <SheetTrigger render={<Button variant="outline" />}>
            <PanelRightOpen aria-hidden="true" /> Open sheet
          </SheetTrigger>
          <SheetPopup side="right">
            <SheetHeader>
              <SheetTitle>Assignment details</SheetTitle>
              <SheetDescription>Review the learning objective and subject.</SheetDescription>
            </SheetHeader>
            <SheetPanel className="space-y-2">
              <h3 className="text-block-title">Linear equations</h3>
              <p className="text-read-body">Solve and interpret one-variable equations using equivalent expressions.</p>
            </SheetPanel>
          </SheetPopup>
        </Sheet>
        <Popover>
          <PopoverTrigger render={<Button variant="outline" />}>
            <ArrowUpRight aria-hidden="true" /> Open popover
          </PopoverTrigger>
          <PopoverPopup className="w-64">
            <PopoverTitle>Subject guide</PopoverTitle>
            <PopoverDescription>Use the subject field to organize related assignments.</PopoverDescription>
          </PopoverPopup>
        </Popover>
        <PreviewCard>
          <PreviewCardTrigger href={galleryHref("#data")} className="inline-flex min-h-(--ole-interaction-min-hit-target) items-center text-ui-action underline underline-offset-4">
            Preview assignments
          </PreviewCardTrigger>
          <PreviewCardPopup>View assignment titles, subjects and review statuses.</PreviewCardPopup>
        </PreviewCard>
      </div>
      <SandboxControls>
        <GallerySelect label="确认框操作区" showLabel options={{ default: "分隔底栏", bare: "同底色" }}
          value={confirmationFooter} onValueChange={setConfirmationFooter} />
      </SandboxControls>
      <div className="button-examples">
        <DraftConfirmation action="Discard" variant={confirmationFooter} onConfirm={() => toast.add({ title: "Draft discarded" })} />
      </div>
      <ContextMenu open={contextOpen !== null} onOpenChange={(open) => setContextOpen(open ? "pointer" : null)}>
        <ContextMenuTrigger ref={contextTrigger} tabIndex={0} className="rounded-lg border border-dashed p-4 text-ui-body"
          onKeyDown={(event) => {
            if (event.key !== "ContextMenu" && !(event.shiftKey && event.key === "F10")) return;
            event.preventDefault();
            setContextOpen("keyboard");
          }}>
          Right-click or press Shift+F10 for assignment actions
        </ContextMenuTrigger>
        <ContextMenuPopup anchor={contextOpen === "keyboard" ? contextTrigger : undefined} finalFocus={contextTrigger}>
          <ContextMenuItem onClick={() => toast.add({ title: "Assignment duplicated" })}>Duplicate assignment</ContextMenuItem>
          <ContextMenuSub>
            <ContextMenuSubTrigger>Move to</ContextMenuSubTrigger>
            <ContextMenuSubPopup>
              <ContextMenuItem onClick={() => toast.add({ title: "Assignment moved to drafts" })}>Drafts</ContextMenuItem>
              <ContextMenuItem disabled>Archived course</ContextMenuItem>
            </ContextMenuSubPopup>
          </ContextMenuSub>
          <ContextMenuItem variant="destructive" onClick={() => toast.add({ title: "Assignment unpinned" })}>
            Unpin assignment
          </ContextMenuItem>
        </ContextMenuPopup>
      </ContextMenu>
    </>
  );
}

const assignmentColumns: ColumnDef<(typeof assignmentRows)[number]>[] = [
  { accessorKey: "title", header: "Assignment" },
  { accessorKey: "subject", header: "Subject" },
  { accessorKey: "status", header: "Status" },
  { accessorKey: "submitted", header: "Submissions" },
  { accessorKey: "reviewed", header: "Reviewed" },
  { accessorKey: "due", header: "Due date" },
  { accessorKey: "reviewer", header: "Reviewer" },
];
const assignmentStatuses = ["Ready", "In review", "Draft", "Archived"].map((status) => ({
  id: status, label: status, count: assignmentRows.filter((row) => row.status === status).length,
}));

function DataDisplay() {
  return <DemoSection id="data" title="Data display"><DataDisplayContent /></DemoSection>;
}

function DataDisplayContent() {
  const filterOptionsId = useId();
  const [expanded, setExpanded] = useState(false);
  const [status, setStatus] = useState("Ready");
  const [page, setPage] = useState(1);
  const expandButton = useRef<HTMLButtonElement>(null);
  const rows = status ? assignmentRows.filter((row) => row.status === status) : assignmentRows;
  const pageSize = 2;
  const pageCount = Math.max(1, Math.ceil(rows.length / pageSize));
  const table = useDataTable({ data: rows.slice((page - 1) * pageSize, page * pageSize), columns: assignmentColumns, getRowId: (row) => row.id });
  const numericColumn = (id: string) => id === "submitted" || id === "reviewed";
  const pageArrow = <Button variant="ghost" className="aria-disabled:text-disabled-foreground aria-disabled:hover:bg-transparent" />;

  function filterBy(next: string) {
    setStatus(next);
    setPage(1);
  }

  return (
    <>
      <FilterBar aria-label="Assignment filters">
        <FilterBarHeader expanded={expanded} className="max-sm:flex-col max-sm:items-start max-sm:py-2">
          <span className="text-ui-action">Filters</span>
          {status && (
            <FilterBarChips aria-label="Applied assignment filters" className="max-sm:w-full max-sm:flex-wrap max-sm:overflow-x-visible">
              <FilterChipShell label="Status" removeLabel={`Remove status filter: ${status}`} onRemove={() => {
                filterBy("");
                expandButton.current?.focus();
              }}>
                <FilterChipOptions options={assignmentStatuses} value={status} valueLabel={status}
                  triggerLabel={`Change status filter: ${status}`} optionsLabel="Status options" onValueChange={filterBy} />
              </FilterChipShell>
            </FilterBarChips>
          )}
          <FilterBarActions className="max-sm:max-w-full max-sm:flex-wrap"
            reset={{ children: "Reset", disabled: !status, onClick: () => filterBy("") }}
            toggle={{
              ref: expandButton, "aria-expanded": expanded, "aria-controls": filterOptionsId,
              children: expanded ? "Collapse filters" : "Expand filters", onClick: () => setExpanded(!expanded),
            }}
          />
        </FilterBarHeader>
        <FilterBarBody id={filterOptionsId} expanded={expanded}>
          <ToggleGroup size="sm" aria-label="Assignment status" className="max-w-full flex-wrap p-2"
            value={status ? [status] : []} onValueChange={([next]) => filterBy(next ?? "")}>
            {assignmentStatuses.map((option) => (
              <ToggleGroupItem key={option.id} value={option.id} disabled={option.count === 0}>
                {status === option.id && <Check aria-hidden="true" />}
                {option.label} <span className="tabular-nums">{option.count}</span>
              </ToggleGroupItem>
            ))}
          </ToggleGroup>
        </FilterBarBody>
      </FilterBar>
      <p className="text-ui-hint text-muted-foreground">Scroll the assignment table to see due dates and reviewers.</p>
      <DataTable table={table} aria-label="Example assignment statuses" tableClassName="min-w-[84rem]"
        getHeaderClassName={({ column }) => numericColumn(column.id) ? "text-right" : undefined}
        getCellClassName={({ column }) => numericColumn(column.id) ? "text-right" : column.id === "title" ? "font-medium" : undefined} />
      <div className="flex flex-wrap items-center justify-between gap-2">
        <p className="text-ui-hint text-muted-foreground tabular-nums" role="status">
          {rows.length} {rows.length === 1 ? "assignment" : "assignments"}. Page {page} of {pageCount}.
        </p>
        <Pagination aria-label="Assignment pages" className="mx-0 w-auto">
          <PaginationContent>
            <PaginationItem>
              <PaginationPrevious render={pageArrow} aria-disabled={page === 1} onClick={() => setPage(Math.max(1, page - 1))} />
            </PaginationItem>
            {Array.from({ length: pageCount }, (_, index) => (
              <PaginationItem key={index}>
                <PaginationLink render={<Button size="icon" variant={page === index + 1 ? "outline" : "ghost"} />}
                  className={page === index + 1 ? "border-info-border bg-info text-info-foreground hover:bg-accent hover:text-accent-foreground" : undefined}
                  aria-label={`Page ${index + 1}`} isActive={page === index + 1} onClick={() => setPage(index + 1)}>
                  {index + 1}
                </PaginationLink>
              </PaginationItem>
            ))}
            <PaginationItem>
              <PaginationNext render={pageArrow} aria-disabled={page === pageCount} onClick={() => setPage(Math.min(pageCount, page + 1))} />
            </PaginationItem>
          </PaginationContent>
        </Pagination>
      </div>
    </>
  );
}

const homeRenderers: Record<string, (standalone: boolean) => ReactNode> = {
  foundations: () => <Foundations />,
  controls: () => <Controls />,
  "status-labels": () => <StatusLabelsDemo />,
  "top-bar": (standalone) => <TeacherTopbarDemo standalone={standalone} />,
  "navigation-buttons": () => <NavigationButtonsDemo />,
  "workbench-search": (standalone) => <WorkbenchSearchDemo standalone={standalone} />,
  "chapter-tree": () => <ChapterTreeDemo />,
  "exam-stepper": () => <ExamStepperDemo />,
  breadcrumbs: () => <BreadcrumbDemo />,
  tabs: () => <TabsDemo />,
  pagination: () => <PaginationDemo />,
  toolbar: () => <ToolbarDemo />,
  "searchable-picker": () => <SearchablePickerDemo />,
  sliders: () => <SliderDemo />,
  "date-picker": () => <DatePickerDemo />,
  "tags-input": () => <TagsInputDemo />,
  editable: () => <EditableDemo />,
  "file-upload": () => <UploadFeedbackDemo />,
  reminders: () => <ReminderDemo />,
  "inline-alerts": () => <InlineAlertDemo />,
  "home-overlays": () => <Overlays />,
  "scoped-overlays": () => <ScopedOverlaysDemo />,
  "inline-submission": () => <InlineSubmissionDemo />,
  "loading-states": () => <LoadingStatesDemo />,
  "agent-loading": () => <DemoSection id="agent-loading" title="Agent 等待、输出与审批" lang="zh"><AgentLoadingDemo /></DemoSection>,
  "page-states": () => <PageStatesDemo />,
  "data-textures": () => <DataTextureDemo />,
  indicators: () => <ProgressAndBadges />,
  data: () => <DataDisplay />,
  "reui-data-table": () => <DataTableCandidateDemo />,
  "filter-list-bulk": () => <DemoSection id="filter-list-bulk" title="筛选作业与批量复核" lang="zh"><QueryFiltersDemo /></DemoSection>,
  "paper-sortable": () => <PaperSortableDemo />,
  "grading-timeline": () => <GradingTimelineDemo />,
  "virtual-list": () => <VirtualListDemo />,
  "resizable-panels": () => <ResizablePanelsDemo />,
};

function renderHomeSample({ canonicalId }: GalleryEntry, standalone = false) {
  const render = homeRenderers[canonicalId];
  if (!render) throw new Error(`Missing Gallery renderer for ${canonicalId}`);
  return render(standalone);
}

export function App() {
  const href = useSyncExternalStore(subscribeToGalleryLocation, galleryLocationHref);
  const url = new URL(href);
  const route = readGalleryRoute(url);
  const embedded = (route.kind === "fixture" || route.kind === "agent-example") && route.embedded;
  const [theme, setTheme] = useState(() => embedded || route.kind === "agent-contract" && url.searchParams.has("theme")
    ? readEmbeddedDisplay(url.searchParams).theme : initialTheme());
  const [density, setDensity] = useState<OleDensity>(() => embedded ? readEmbeddedDisplay(url.searchParams).density
    : readPreference(densityKey) === "compact" ? "compact" : "default");

  useLayoutEffect(() => {
    if (embedded) return subscribeToEmbeddedDisplay((display) => {
      setTheme(display.theme);
      setDensity(display.density);
    });
  }, [embedded]);

  useLayoutEffect(() => {
    const { dataset } = document.documentElement;
    const previous = { oleContext: dataset.oleContext, prismTheme: dataset.prismTheme, oleDensity: dataset.oleDensity };
    const next = { oleContext: theme, prismTheme: theme, oleDensity: density };
    Object.assign(dataset, next);
    return () => {
      for (const key of Object.keys(previous) as Array<keyof typeof previous>) {
        const value = previous[key];
        if (value === undefined) delete dataset[key];
        else dataset[key] = value;
      }
    };
  }, [theme, density]);
  function changeTheme(next: Theme) {
    setTheme(next);
    savePreference(themeKey, next);
  }
  function changeDensity(next: OleDensity) {
    setDensity(next);
    savePreference(densityKey, next);
  }

  const preferences = (
    <>
      <GallerySelect label="Theme" size="sm" options={themes} value={theme} onValueChange={changeTheme} />
      <GallerySelect label="Density" size="sm" options={{ default: "Default", compact: "Compact" }} value={density} onValueChange={changeDensity} />
    </>
  );
  if (route.kind === "agent-contract") {
    return <GalleryPreview theme={theme} density={density} preferences={preferences} title="Agent UI 0.7.0 候选">
      <Suspense fallback={<p role="status">正在加载演示…</p>}>
        <AgentContractFixture theme={theme} initialScenario={url.searchParams.get("state") === "completed" ? "completed" : undefined} />
      </Suspense>
    </GalleryPreview>;
  }
  if (route.kind === "fixture" || route.kind === "agent-example") {
    const { entry, preview } = route;
    const themeSelector = !embedded && <GallerySelect label="主题" options={themes} value={theme} onValueChange={changeTheme} />;
    const routeLink = !embedded && <Button type="button" size="sm" variant="ghost"
      render={<a href={preview ? legacyHrefForEntry(entry) : previewHref(entry.canonicalId)} />}>
      {preview ? "在原入口打开样例" : "独立预览"}
    </Button>;
    const host = route.kind === "fixture" ? <LayoutFixtures initialFixture={route.fixtureId}
      preview={preview} embedded={embedded} theme={theme} density={density} themeSelector={themeSelector} routeLink={routeLink} />
      : <PackEFixtures key={entry.canonicalId} page={{ example: entry.example, fixture: entry.kind === "fixture" }}
        embedded={embedded} theme={theme} density={density} themeSelector={<>{themeSelector}{routeLink}</>} />;
    return <Suspense fallback={<p role="status">正在加载演示…</p>}>
      {embedded ? <EmbeddedDocument entry={entry} theme={theme} density={density}>{host}</EmbeddedDocument> : host}
    </Suspense>;
  }

  if (route.kind === "missing") {
    return <GalleryPreview theme={theme} density={density} preferences={preferences} title="找不到预览"
      missingId={route.id}>{null}</GalleryPreview>;
  }
  if (route.kind === "preview") {
    const { entry } = route;
    return <GalleryPreview key={entry.canonicalId} theme={theme} density={density} preferences={preferences}
      title={`${entry.example.label} · 独立预览`} legacyHref={legacyHrefForEntry(entry)}
      focusStage={entry.canonicalId === "top-bar" || entry.canonicalId === "workbench-search"}>
      {renderHomeSample(entry, true)}
    </GalleryPreview>;
  }

  let content: ReactNode;
  switch (route.view) {
    case "specimen":
      content = <SpecimenShell key={route.entry.canonicalId} entry={route.entry} theme={theme} density={density} renderHomeSample={renderHomeSample} />;
      break;
    case "overview":
      content = <GalleryOverview />;
      break;
    case "library":
      content = <GalleryLibrary renderHomeSample={renderHomeSample} theme={theme} density={density} />;
      break;
    case "components":
    case "audit":
      content = <GalleryStream theme={theme} density={density} renderSample={renderHomeSample} audit={route.view === "audit"} />;
      break;
    default:
      content = <GalleryReview teacherOnly={route.view === "agent"} />;
  }

  if (route.view === "components" || route.view === "agent" || route.view === "review") {
    return <LegacyGalleryShell view={route.view} theme={theme} density={density} preferences={preferences}>
      {content}
    </LegacyGalleryShell>;
  }
  return <GalleryDocumentationShell view={route.view} theme={theme} density={density} onThemeChange={changeTheme}>
    {content}
  </GalleryDocumentationShell>;
}
