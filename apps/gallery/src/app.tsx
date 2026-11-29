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
  type OleContext,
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
} from "@ole/ui";
import { ArrowDown, ArrowUpRight, Layers, PanelRightOpen } from "lucide-react";
import { DemoSection } from "./demo-section";
import { LayoutFixtureLinks, LayoutFixtures, readLayoutFixture } from "./layout-fixtures";
import { BasicControlStates, ButtonExamples, Foundations } from "./pack-a-demos";
import { WaveTwoDemos } from "./wave-two-demos";

const themes = {
  light: "Light",
  dark: "Dark",
  blueprint: "Blueprint",
  "blueprint-night": "Blueprint night",
  paper: "Paper",
};
type Theme = keyof typeof themes;
const themeContexts: Record<Theme, OleContext> = {
  light: "light",
  dark: "dark",
  blueprint: "light",
  "blueprint-night": "dark",
  paper: "paperForcedLight",
};

const themeKey = "ole-gallery-theme";
const densityKey = "ole-gallery-density";
const sections = [
  { id: "foundations", label: "Foundations" },
  { id: "controls", label: "Controls" },
  { id: "overlays", label: "Overlays" },
  { id: "data", label: "Data display" },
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
  { id: "linear-equations", title: "Linear equations", subject: "Mathematics", status: "Ready" },
  { id: "states-of-matter", title: "States of matter", subject: "Science", status: "In review" },
  { id: "reading-inference", title: "Reading inference", subject: "Language arts", status: "Draft" },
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
  if (saved && Object.hasOwn(themes, saved)) return saved as Theme;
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
              <AlertDialogClose render={<Button variant="outline" />}>Keep draft</AlertDialogClose>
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
];
const assignmentStatuses = ["Ready", "In review", "Draft", "Archived"].map((status) => ({
  id: status, label: status, count: assignmentRows.filter((row) => row.status === status).length,
}));

function DataDisplay() {
  const [expanded, setExpanded] = useState(false);
  const [status, setStatus] = useState("Ready");
  const expandButton = useRef<HTMLButtonElement>(null);
  const rows = status ? assignmentRows.filter((row) => row.status === status) : assignmentRows;
  const table = useDataTable({ data: rows, columns: assignmentColumns, getRowId: (row) => row.id });

  return (
    <DemoSection id="data" title="Data display">
      <FilterBar aria-label="Assignment filters">
        <FilterBarHeader expanded={expanded}>
          <span className="text-ui-action">Filters</span>
          {!expanded && status && (
            <FilterBarChips aria-label="Applied assignment filters">
              <FilterChipShell label="Status" removeLabel={`Remove status filter: ${status}`} onRemove={() => {
                setStatus("");
                expandButton.current?.focus();
              }}>
                <FilterChipOptions options={assignmentStatuses} value={status} valueLabel={status}
                  triggerLabel={`Change status filter: ${status}`} optionsLabel="Status options" onValueChange={setStatus} />
              </FilterChipShell>
            </FilterBarChips>
          )}
          <FilterBarActions
            reset={{ children: "Reset", disabled: !status, onClick: () => setStatus("") }}
            toggle={{
              ref: expandButton, "aria-expanded": expanded, "aria-controls": "assignment-filter-options",
              children: expanded ? "Collapse filters" : "Expand filters", onClick: () => setExpanded(!expanded),
            }}
          />
        </FilterBarHeader>
        <FilterBarBody id="assignment-filter-options" expanded={expanded}>
          <div className="flex flex-wrap items-center gap-1 p-2">
            {assignmentStatuses.map((option) => (
              <Button key={option.id} size="xs" variant="outline" aria-pressed={status === option.id}
                disabled={option.count === 0} onClick={() => setStatus(option.id)}>
                {option.label} <span className="tabular-nums">{option.count}</span>
              </Button>
            ))}
          </div>
        </FilterBarBody>
      </FilterBar>
      <DataTable table={table} aria-label="Example assignment statuses"
        getCellClassName={({ column }) => column.id === "title" ? "font-medium" : undefined} />
    </DemoSection>
  );
}

export function App() {
  const [theme, setTheme] = useState(initialTheme);
  const [density, setDensity] = useState<OleDensity>(() => readPreference(densityKey) === "compact" ? "compact" : "default");
  const oleContext = themeContexts[theme];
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

  if (fixture) return <LayoutFixtures initialFixture={fixture} theme={theme} oleContext={oleContext} density={density} />;

  return (
    <div className="gallery" data-prism-theme={theme} data-ole-context={oleContext} data-ole-density={density}>
      <a className="skip-link" href="#gallery-main">Skip to components</a>
      <div className="gallery-layout">
        <header className="site-header">
          <a href="./" className="wordmark" aria-label="OLE UI gallery">
            <span className="wordmark-mark" aria-hidden="true">O</span>
            OLE<span className="wordmark-ui">UI</span>
          </a>
          <label className="flex items-center gap-2 text-ui-action">
            Theme
            <select className="rounded-lg border border-input bg-card px-2 py-1 text-card-foreground focus-visible:outline-2 focus-visible:outline-ring"
              value={theme} onChange={(event) => changeTheme(event.target.value as Theme)}>
              {Object.entries(themes).map(([value, label]) => <option key={value} value={value}>{label}</option>)}
            </select>
          </label>
        </header>

        <main id="gallery-main" tabIndex={-1}>
          <header className="gallery-heading">
            <div>
              <h1>Component Gallery</h1>
              <p className="text-read-body text-muted-foreground">
                Explore the controls, overlays and Smart Prism theme in <code>@ole/ui</code>.
              </p>
            </div>
            <a href="#controls" className="jump-link text-ui-action">
              Explore components <ArrowDown size={15} aria-hidden="true" />
            </a>
          </header>

          <LayoutFixtureLinks />
          <PortalScope container={portalHost} oleContext={oleContext} oleDensity={density}>
            <ToastProvider>
              <div className="gallery-sheet">
                <nav className="sheet-directory" aria-label="On this page">
                  {sections.map(({ id, label }) => <a key={id} href={`#${id}`}>{label}</a>)}
                </nav>
                <div className="sheet-content">
                  <Foundations density={density} onDensityChange={changeDensity} />
                  <Controls />
                  <Overlays />
                  <DataDisplay />
                  <WaveTwoDemos />
                </div>
              </div>
            </ToastProvider>
          </PortalScope>
        </main>
      </div>
      <div ref={setPortalHost} data-gallery-portal="" />
    </div>
  );
}
