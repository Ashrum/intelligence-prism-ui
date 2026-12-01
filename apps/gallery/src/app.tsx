import { useEffect, useRef, useState } from "react";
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
  PortalScope,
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
import sceneSource from "./layout-fixtures.tsx?scene-source";
import { DemoSection } from "./demo-section";
import { SearchablePickerDemo, SliderDemo } from "./control-demos";
import { DraftConfirmation } from "./draft-confirmation";
import { InlineAlertDemo, ReminderDemo, StatusLabelsDemo } from "./feedback-demos";
import { GallerySelect } from "./gallery-select";
import { ComponentDirectory, GalleryReview, ReferenceLinks, componentDirectorySearchId } from "./gallery-index";
import { releaseReferences } from "./gallery-pack-e-catalog";
import { LayoutFixtureLinks, LayoutFixtures, readLayoutFixture } from "./layout-fixtures";
import { BreadcrumbDemo, NavigationButtonsDemo, PaginationDemo, TabsDemo, ToolbarDemo } from "./navigation-demos";
import { BasicControlStates, ButtonExamples, Foundations } from "./pack-a-demos";
import { LoadingStatesDemo } from "./loading-states-demo";
import { PageStatesDemo, ProgressAndBadges, ScopedOverlaysDemo } from "./pack-b-demos";
import { PackEFixtures, PackESceneLinks, readPackEExample } from "./pack-e-fixtures";
import { TeacherTopbarDemo, WorkbenchSearchDemo } from "./teacher-topbar-demo";
import { QueryFiltersDemo } from "./query-filters-demo";
import { ExamStepperDemo } from "./exam-stepper-demo";
import { GradingTimelineDemo } from "./grading-timeline-demo";
import { ChapterTreeDemo } from "./chapter-tree-demo";
import { PaperSortableDemo } from "./paper-sortable-demo";
import { DataTableCandidateDemo } from "./reui-data-table-demo";
import { WaveTwoDemos } from "./wave-two-demos";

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
  return (
    <DemoSection id="controls" title="Controls">
      <Tabs defaultValue={buttons ? "buttons" : "states"}>
        <TabsList aria-label="Control examples">
          <TabsTab value="states">Control states</TabsTab>
          <TabsTab value="buttons">Buttons</TabsTab>
        </TabsList>
        <TabsPanel value="states">
          <BasicControlStates />
        </TabsPanel>
        <TabsPanel value="buttons">
          <ButtonExamples />
        </TabsPanel>
      </Tabs>
      <Accordion aria-label="Assignment help">
        <AccordionItem value="visibility">
          <AccordionTrigger>Who can see a draft?</AccordionTrigger>
          <AccordionPanel>Draft assignments stay private until you share them.</AccordionPanel>
        </AccordionItem>
      </Accordion>
    </DemoSection>
  );
}

function FocusDemo() {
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
            <Input id="dialog-name" ref={titleInput} defaultValue="Linear equations" />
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
  const toast = ToastPrimitive.useToastManager();
  const contextTrigger = useRef<HTMLDivElement>(null);
  const [contextOpen, setContextOpen] = useState<"pointer" | "keyboard" | null>(null);
  const [confirmationFooter, setConfirmationFooter] = useState<"default" | "bare">("default");
  return (
    <DemoSection id="overlays" title="Overlays">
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
          <PreviewCardTrigger href="#data" className="text-ui-action underline underline-offset-4">
            Preview assignments
          </PreviewCardTrigger>
          <PreviewCardPopup>View assignment titles, subjects and review statuses.</PreviewCardPopup>
        </PreviewCard>
      </div>
      <div className="button-examples">
        <GallerySelect label="确认框操作区" showLabel options={{ default: "分隔底栏", bare: "同底色" }}
          value={confirmationFooter} onValueChange={setConfirmationFooter} />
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
    </DemoSection>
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
    <DemoSection id="data" title="Data display">
      <FilterBar aria-label="Assignment filters">
        <FilterBarHeader expanded={expanded}>
          <span className="text-ui-action">Filters</span>
          {status && (
            <FilterBarChips aria-label="Applied assignment filters">
              <FilterChipShell label="Status" removeLabel={`Remove status filter: ${status}`} onRemove={() => {
                filterBy("");
                expandButton.current?.focus();
              }}>
                <FilterChipOptions options={assignmentStatuses} value={status} valueLabel={status}
                  triggerLabel={`Change status filter: ${status}`} optionsLabel="Status options" onValueChange={filterBy} />
              </FilterChipShell>
            </FilterBarChips>
          )}
          <FilterBarActions
            reset={{ children: "Reset", disabled: !status, onClick: () => filterBy("") }}
            toggle={{
              ref: expandButton, "aria-expanded": expanded, "aria-controls": "assignment-filter-options",
              children: expanded ? "Collapse filters" : "Expand filters", onClick: () => setExpanded(!expanded),
            }}
          />
        </FilterBarHeader>
        <FilterBarBody id="assignment-filter-options" expanded={expanded}>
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
    </DemoSection>
  );
}

export function App() {
  const [theme, setTheme] = useState(initialTheme);
  const [density, setDensity] = useState<OleDensity>(() => readPreference(densityKey) === "compact" ? "compact" : "default");
  const [fixture] = useState(readLayoutFixture);
  const [agentScene] = useState(readPackEExample);
  const view = new URLSearchParams(window.location.search).get("view");
  const review = view === "review";
  const agentGuide = view === "agent";
  const [portalHost, setPortalHost] = useState<HTMLDivElement | null>(null);
  useEffect(() => {
    if (fixture || agentScene || review || agentGuide || !window.location.hash) return;
    const section = document.getElementById(window.location.hash.slice(1));
    section?.scrollIntoView();
    if (section?.id === componentDirectorySearchId) section.focus({ preventScroll: true });
  }, [fixture, agentScene, review, agentGuide]);
  function changeTheme(next: Theme) {
    setTheme(next);
    savePreference(themeKey, next);
  }
  function changeDensity(next: OleDensity) {
    setDensity(next);
    savePreference(densityKey, next);
  }

  const themeSelector = (
    <GallerySelect label={fixture || agentScene ? "主题" : "Theme"} options={themes}
      value={theme} onValueChange={changeTheme} />
  );
  if (agentScene) return <PackEFixtures page={agentScene} theme={theme} density={density} themeSelector={themeSelector} />;
  if (fixture) return <LayoutFixtures initialFixture={fixture} theme={theme} density={density} themeSelector={themeSelector} />;

  return (
    <div className="gallery" data-prism-theme={theme} data-ole-context={theme} data-ole-density={density}>
      <a className="skip-link" href="#gallery-main">跳转到内容</a>
      <PortalScope container={portalHost} oleContext={theme} oleDensity={density}>
        <div className="gallery-layout">
          <header className="site-header">
            <a href="./" className="wordmark" aria-label="OLE UI gallery">
              <span className="wordmark-mark" aria-hidden="true"><span /><span /><span /></span>
              OLE<span className="wordmark-ui">UI</span>
            </a>
            <nav className="site-navigation" aria-label="Gallery 页面">
              <Button variant="ghost" size="sm" render={<a href="./" aria-current={!review && !agentGuide ? "page" : undefined} />}>组件</Button>
              <Button variant="ghost" size="sm" render={<a href="?view=agent" aria-current={agentGuide ? "page" : undefined} />}>Agent 操作样例</Button>
              <Button variant="ghost" size="sm" render={<a href="?view=review" aria-current={review ? "page" : undefined} />}>验收清单</Button>
            </nav>
            <div className="site-settings">{themeSelector}</div>
          </header>

          <main id="gallery-main" tabIndex={-1}>
            <header className="gallery-heading">
              <h1 className="text-read-title">{agentGuide ? "OLE Agent 操作样例" : review ? "验收清单" : "组件 Gallery"}</h1>
              {!agentGuide && <p className="text-muted-foreground">{review
                ? <>按组件、动作或场景查找。可加上变体或尺寸，例如 <code>Button ghost</code> 或 <code>Button icon-xs</code>。</>
                : "面向 OLE 工作台的公开组件、交互变体与页面范式。"}</p>}
              <div className="gallery-provenance text-ui-meta">
                <span>Gallery 构建解析 <code>@ole/ui@{sceneSource.uiVersion}</code></span>
                {sceneSource.revision
                  ? <span>组件仓源码 <code data-gallery-revision={sceneSource.revision} title={sceneSource.revision}>{sceneSource.revision.slice(0, 8)}</code></span>
                  : <span>{sceneSource.unbound}</span>}
                <a href="https://coss.com/ui/docs">COSS</a>
                <a href="https://ui.shadcn.com/docs/components">shadcn/ui</a>
                <a href="https://vercel.com/geist/">Geist</a>
              </div>
              <ReferenceLinks label="发布与业务准入依据" references={releaseReferences} />
            </header>

            {review || agentGuide ? <GalleryReview teacherOnly={agentGuide} /> : (
              <>
                <div className="grid gap-2"><LayoutFixtureLinks /><PackESceneLinks /></div>
                <ToastProvider>
                  <div className="gallery-sheet">
                    <ComponentDirectory />
                    <div className="sheet-content">
                      <TeacherTopbarDemo />
                      <Foundations density={density} onDensityChange={changeDensity} />
                      <Controls />
                      <StatusLabelsDemo />
                      <PaginationDemo />
                      <ReminderDemo />
                      <NavigationButtonsDemo />
                      <WorkbenchSearchDemo />
                      <TabsDemo />
                      <SliderDemo />
                      <ToolbarDemo />
                      <InlineAlertDemo />
                      <SearchablePickerDemo />
                      <BreadcrumbDemo />
                      <ChapterTreeDemo />
                      <ExamStepperDemo />
                      <LoadingStatesDemo />
                      <ProgressAndBadges />
                      <Overlays />
                      <ScopedOverlaysDemo />
                      <DataDisplay />
                      <DataTableCandidateDemo />
                      <PaperSortableDemo />
                      <GradingTimelineDemo />
                      <DemoSection id="filter-list-bulk" title="筛选作业与批量复核" lang="zh"><QueryFiltersDemo /></DemoSection>
                      <PageStatesDemo />
                      <WaveTwoDemos />
                    </div>
                  </div>
                </ToastProvider>
              </>
            )}
          </main>
        </div>
      </PortalScope>
      <div ref={setPortalHost} data-gallery-portal="" />
    </div>
  );
}
