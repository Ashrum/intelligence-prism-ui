import { useRef, useState } from "react";
import {
  Accordion,
  AccordionItem,
  AccordionPanel,
  AccordionTrigger,
  AlertDialog,
  AlertDialogClose,
  AlertDialogDescription,
  AlertDialogFooter,
  AlertDialogHeader,
  AlertDialogPopup,
  AlertDialogTitle,
  AlertDialogTrigger,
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
import { ArrowDown, ArrowUpRight, Check, Layers, PanelRightOpen } from "lucide-react";
import { DemoSection } from "./demo-section";
import { SearchablePickerDemo, SliderDemo } from "./control-demos";
import { InlineAlertDemo, ReminderDemo, StatusLabelsDemo } from "./feedback-demos";
import { GallerySelect } from "./gallery-select";
import { LayoutFixtureLinks, LayoutFixtures, readLayoutFixture } from "./layout-fixtures";
import { BreadcrumbDemo, NavigationButtonsDemo, PaginationDemo, TabsDemo, ToolbarDemo } from "./navigation-demos";
import { BasicControlStates, ButtonExamples, Foundations } from "./pack-a-demos";
import { PageStatesDemo, ProgressAndBadges, ScopedOverlaysDemo } from "./pack-b-demos";
import { TeacherTopbarDemo, WorkbenchSearchDemo } from "./teacher-topbar-demo";
import { WaveTwoDemos } from "./wave-two-demos";

const themes = {
  light: "Light",
  dark: "Dark",
};
type Theme = keyof typeof themes;

const themeKey = "ole-gallery-theme";
const densityKey = "ole-gallery-density";
const sections = [
  { id: "teacher-topbar", label: "教师工作台顶栏", lang: "zh" },
  { id: "foundations", label: "Foundations" },
  { id: "controls", label: "Controls" },
  { id: "status-labels", label: "状态标签", lang: "zh" },
  { id: "pagination", label: "列表翻页", lang: "zh" },
  { id: "reminders", label: "提醒气泡", lang: "zh" },
  { id: "navigation-buttons", label: "导航按钮", lang: "zh" },
  { id: "workbench-search", label: "工作台搜索", lang: "zh" },
  { id: "tabs", label: "Tabs" },
  { id: "sliders", label: "滑块", lang: "zh" },
  { id: "toolbar", label: "文档工具栏", lang: "zh" },
  { id: "inline-alerts", label: "页内提示条", lang: "zh" },
  { id: "searchable-picker", label: "可搜索选择器", lang: "zh" },
  { id: "breadcrumbs", label: "面包屑", lang: "zh" },
  { id: "indicators", label: "Indicators" },
  { id: "overlays", label: "Overlays" },
  { id: "scoped-overlays", label: "Scoped overlays" },
  { id: "data", label: "Data display" },
  { id: "page-states", label: "Page states" },
  { id: "virtual-list", label: "Virtual list" },
  { id: "resizable-panels", label: "Resizable panels" },
  { id: "date-picker", label: "Date picker" },
  { id: "editable", label: "Editable" },
  { id: "tags-input", label: "Tags input" },
  { id: "file-upload", label: "File picker" },
];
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
  return (
    <DemoSection id="controls" title="Controls">
      <Tabs defaultValue="states">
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
          <div className="grid gap-1.5">
            <label htmlFor="dialog-name" className="text-ui-action">Assignment title</label>
            <Input id="dialog-name" ref={titleInput} defaultValue="Linear equations" />
          </div>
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
        <AlertDialog>
          <AlertDialogTrigger render={<Button variant="outline" />}>Discard draft</AlertDialogTrigger>
          <AlertDialogPopup>
            <AlertDialogHeader>
              <AlertDialogTitle>Discard this draft?</AlertDialogTitle>
              <AlertDialogDescription>Unsaved assignment changes will be lost.</AlertDialogDescription>
            </AlertDialogHeader>
            <AlertDialogFooter>
              <AlertDialogClose render={<Button variant="ghost" />}>Keep draft</AlertDialogClose>
              <AlertDialogClose render={<Button variant="destructive" />}
                onClick={() => toast.add({ title: "Draft discarded" })}>Discard</AlertDialogClose>
            </AlertDialogFooter>
          </AlertDialogPopup>
        </AlertDialog>
        <PreviewCard>
          <PreviewCardTrigger href="#data" className="text-ui-action underline underline-offset-4">
            Preview assignments
          </PreviewCardTrigger>
          <PreviewCardPopup>View assignment titles, subjects and review statuses.</PreviewCardPopup>
        </PreviewCard>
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
            </ContextMenuSubPopup>
          </ContextMenuSub>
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
  const [portalHost, setPortalHost] = useState<HTMLDivElement | null>(null);
  function changeTheme(next: Theme) {
    setTheme(next);
    savePreference(themeKey, next);
  }
  function changeDensity(next: OleDensity) {
    setDensity(next);
    savePreference(densityKey, next);
  }

  const themeSelector = (
    <GallerySelect label={fixture ? "主题" : "Theme"} showLabel={!fixture} options={themes}
      value={theme} onValueChange={changeTheme} />
  );
  if (fixture) return <LayoutFixtures initialFixture={fixture} theme={theme} density={density} themeSelector={themeSelector} />;

  return (
    <div className="gallery" data-prism-theme={theme} data-ole-context={theme} data-ole-density={density}>
      <a className="skip-link" href="#gallery-main">Skip to components</a>
      <PortalScope container={portalHost} oleContext={theme} oleDensity={density}>
        <div className="gallery-layout">
          <header className="site-header">
            <a href="./" className="wordmark" aria-label="OLE UI gallery">
              <span className="wordmark-mark" aria-hidden="true"><span /><span /><span /></span>
              OLE<span className="wordmark-ui">UI</span>
            </a>
            {themeSelector}
          </header>

          <main id="gallery-main" tabIndex={-1}>
            <header className="gallery-heading">
              <div>
                <h1>Component Gallery</h1>
                <p className="text-read-body text-muted-foreground">
                  Shared <code>@ole/ui</code> components with visual guidance from <a className="underline underline-offset-4" href="https://vercel.com/geist/">Geist</a>.
                </p>
              </div>
              <a href="#controls" className="jump-link text-ui-action">
                Explore components <ArrowDown size={15} aria-hidden="true" />
              </a>
            </header>

            <LayoutFixtureLinks />
            <ToastProvider>
              <div className="gallery-sheet">
                <nav className="sheet-directory" aria-label="On this page">
                  {sections.map(({ id, label, lang }) => <a key={id} href={`#${id}`} lang={lang}>{label}</a>)}
                </nav>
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
                  <ProgressAndBadges />
                  <Overlays />
                  <ScopedOverlaysDemo />
                  <DataDisplay />
                  <PageStatesDemo />
                  <WaveTwoDemos />
                </div>
              </div>
            </ToastProvider>
          </main>
        </div>
      </PortalScope>
      <div ref={setPortalHost} data-gallery-portal="" />
    </div>
  );
}
