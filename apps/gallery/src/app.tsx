import { nestedTarget } from "./gallery-presentation";
import { aiElementExamples, aiElementStates } from "./ai-elements-catalog";
import { aiElementScenes } from "./ai-element-scenes";
import { lazy, useId, useLayoutEffect, useRef, useState, type ReactNode } from "react";
import {
  Button,
  ContextMenu,
  ContextMenuItem,
  ContextMenuPopup,
  ContextMenuSub,
  ContextMenuSubPopup,
  ContextMenuSubTrigger,
  ContextMenuTrigger,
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
  ToastPrimitive,
  ToastProvider,
} from "@ole/ui";
import { ArrowUpRight, Check, Layers, PanelRightOpen } from "lucide-react";
import { DemoSection } from "./demo-section";
import { SearchablePickerDemo, SliderDemo } from "./control-demos";
import { DraftConfirmation } from "./draft-confirmation";
import { InlineAlertDemo, ReminderDemo, StatusLabelsDemo } from "./feedback-demos";
import { SandboxControls } from "./gallery-sandbox";
import { GallerySelect } from "./gallery-select";
import { entryForSample, specimenHref, type GalleryEntry } from "./gallery-routes";
import { BreadcrumbDemo, PaginationDemo, TabsDemo, ToolbarDemo } from "./navigation-demos";
import { Foundations } from "./pack-a-demos";
import { ControlExamples } from "./controls-stage";
import { LoadingStatesDemo } from "./loading-states-demo";
import { AgentLoadingDemo } from "./agent-loading-demo";
import { PageStatesDemo, ScopedOverlaysDemo } from "./pack-b-demos";
import { TeacherTopbarDemo, WorkbenchSearchDemo } from "./teacher-topbar-demo";
import { ExamStepperDemo } from "./exam-stepper-demo";
import { ChapterTreeDemo } from "./chapter-tree-demo";
import { DatePickerDemo, ResizablePanelsDemo, TagsInputDemo } from "./wave-two-demos";
import { ShowcaseFrame } from "./showcase-frame";
import { CardSpecimen } from "./card-specimen";
import { CommandSpecimen } from "./command-specimen";
import ButtonSpecimen from "./button-specimen";
import MenuSpecimen from "./menu-specimen";
import AlertDialogSpecimen from "./alert-dialog-specimen";
import InputSpecimen from "./input-specimen";
import TextareaSpecimen from "./textarea-specimen";
import RadioGroupSpecimen from "./radio-group-specimen";
import SwitchSpecimen from "./switch-specimen";
import TooltipSpecimen from "./tooltip-specimen";
import EmptySpecimen from "./empty-specimen";
import FieldSpecimen from "./field-specimen";
import SelectSpecimen from "./select-specimen";
import AutocompleteSpecimen from "./autocomplete-specimen";
import AvatarSpecimen from "./avatar-specimen";
import AccordionSpecimen from "./accordion-specimen";
import ProgressSpecimen from "./progress-specimen";
import CheckboxGroupSpecimen from "./checkbox-group-specimen";
import GroupSpecimen from "./group-specimen";
import ContextMenuSpecimen from "./context-menu-specimen";
import TableSpecimen from "./table-specimen";
import PrismColorsSpecimen from "./prism-colors-specimen";
import StepperSpecimen from "./stepper-specimen";
import RulerSpecimen from "./ruler-specimen";
import DialogSpecimen from "./dialog-specimen";

const subjects = [
  { value: "math", label: "Mathematics" },
  { value: "science", label: "Science" },
  { value: "language", label: "Language arts" },
];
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
      <ControlExamples key={`${buttons}-${generation}`} buttons={buttons} startTab={startTab} />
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
    <OverlaysStage />
  </DemoSection>;
}

export function OverlaysStage() {
  return <ToastProvider toastManager={undefined}><OverlaysContent /></ToastProvider>;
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
          <PreviewCardTrigger href={specimenHref("table", "?state=selectable")} className="inline-flex min-h-(--ole-interaction-min-hit-target) items-center text-ui-action underline underline-offset-4">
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

const ClassroomQuestionSpecimen = lazy(() => import("./classroom-question-specimen"));
const TeacherScanSpecimen = lazy(() => import("./teacher-scan-specimen"));
const TeacherMonitorSpecimen = lazy(() => import("./teacher-monitor-specimen"));
const TeacherImageSpecimen = lazy(() => import("./teacher-image-specimen"));
const ChartKpiStripSpecimen = lazy(() => import("./chart-kpi-strip-specimen"));
const ChartTrendSpecimen = lazy(() => import("./chart-trend-specimen"));
const ChartDistributionSpecimen = lazy(() => import("./chart-distribution-specimen"));
const ChartMasterySpecimen = lazy(() => import("./chart-mastery-specimen"));
const ChartRadarSpecimen = lazy(() => import("./chart-radar-specimen"));
const ChartScatterSpecimen = lazy(() => import("./chart-scatter-specimen"));
const ChartDonutSpecimen = lazy(() => import("./chart-donut-specimen"));
const ChartRidgelineSpecimen = lazy(() => import("./chart-ridgeline-specimen"));
const ChartDumbbellSpecimen = lazy(() => import("./chart-dumbbell-specimen"));
const ChartFunnelSpecimen = lazy(() => import("./chart-funnel-specimen"));
const ChartComboSpecimen = lazy(() => import("./chart-combo-specimen"));
const ChartBulletSpecimen = lazy(() => import("./chart-bullet-specimen"));
const ChartTreemapSpecimen = lazy(() => import("./chart-treemap-specimen"));
const OleLogoSpecimen = lazy(() => import("./ole-logo-specimen"));

const homeRenderers: Record<string, (standalone: boolean) => ReactNode> = {
  ...Object.fromEntries(aiElementExamples.map(({ id, label }) => {
    const Scene = aiElementScenes[id];
    const target = nestedTarget(id);
    return [id, () => <ShowcaseFrame id={id} title={label} resettable>
      {target ? <div data-stage-id={target.id} data-stage-state={target.state} data-requested-id={id}>
        <Scene state={target.state} />
      </div> : <Scene state={Object.keys(aiElementStates[id])[0]!} />}
    </ShowcaseFrame>];
  })),
  "ole-logo": () => <ShowcaseFrame id="ole-logo" title="OLE 品牌标识"><OleLogoSpecimen /></ShowcaseFrame>,
  textarea: () => <ShowcaseFrame id="textarea" title="多行文本框" resettable><TextareaSpecimen state="edit" /></ShowcaseFrame>,
  "radio-group": () => <ShowcaseFrame id="radio-group" title="单选组" resettable><RadioGroupSpecimen state="basic" /></ShowcaseFrame>,
  switch: () => <ShowcaseFrame id="switch" title="开关" resettable><SwitchSpecimen state="texture" /></ShowcaseFrame>,
  tooltip: () => <ShowcaseFrame id="tooltip" title="工具提示" resettable><TooltipSpecimen state="icon-short" /></ShowcaseFrame>,
  field: () => <ShowcaseFrame id="field" title="表单字段" resettable><FieldSpecimen state="publish" /></ShowcaseFrame>,
  empty: () => <ShowcaseFrame id="empty" title="空状态" resettable><EmptySpecimen state="materials" /></ShowcaseFrame>,
  table: () => <ShowcaseFrame id="table" title="表格" resettable><TableSpecimen state="summary" /></ShowcaseFrame>,
  "prism-colors": () => <ShowcaseFrame id="color-specimen" entry={entryForSample("prism-colors")} title="颜色" resettable><PrismColorsSpecimen state="light" /></ShowcaseFrame>,
  ruler: () => <ShowcaseFrame id="ruler" title="内容区标尺" resettable><RulerSpecimen state="compare" /></ShowcaseFrame>,
  stepper: () => <ShowcaseFrame id="stepper" title="步骤条" resettable><StepperSpecimen state="horizontal" /></ShowcaseFrame>,
  dialog: () => <ShowcaseFrame id="dialog" title="对话框" resettable><DialogSpecimen state="answer" /></ShowcaseFrame>,
  input: () => <ShowcaseFrame id="input" title="输入框" resettable><InputSpecimen state="edit" /></ShowcaseFrame>,
  select: () => <ShowcaseFrame id="select" title="选择器" resettable><SelectSpecimen state="filter" /></ShowcaseFrame>,
  autocomplete: () => <ShowcaseFrame id="autocomplete" title="自动补全" resettable><AutocompleteSpecimen state="grouped" /></ShowcaseFrame>,
  avatar: () => <ShowcaseFrame id="avatar" title="头像" resettable><AvatarSpecimen state="members" /></ShowcaseFrame>,
  accordion: () => <ShowcaseFrame id="accordion" title="折叠面板" resettable><AccordionSpecimen state="single" /></ShowcaseFrame>,
  progress: () => <ShowcaseFrame id="progress" title="进度条" resettable><ProgressSpecimen state="basic" /></ShowcaseFrame>,
  "checkbox-group": () => <ShowcaseFrame id="checkbox-group" title="复选框组" resettable><CheckboxGroupSpecimen state="basic" /></ShowcaseFrame>,
  group: () => <ShowcaseFrame id="group" title="控件组" resettable><GroupSpecimen state="horizontal" /></ShowcaseFrame>,
  "context-menu": () => <ShowcaseFrame id="context-menu" title="右键菜单" resettable><ContextMenuSpecimen state="actions" /></ShowcaseFrame>,
  button: () => <ShowcaseFrame id="button" title="按钮" resettable><ButtonSpecimen state="overview" /></ShowcaseFrame>,
  menu: () => <ShowcaseFrame id="menu" title="操作菜单" resettable><MenuSpecimen state="actions" /></ShowcaseFrame>,
  "alert-dialog": () => <ShowcaseFrame id="alert-dialog" title="确认弹窗" resettable><AlertDialogSpecimen state="delete" /></ShowcaseFrame>,
  card: () => <ShowcaseFrame id="card" title="卡片" resettable><CardSpecimen /></ShowcaseFrame>,
  command: () => <ShowcaseFrame id="command" title="命令面板" resettable><CommandSpecimen /></ShowcaseFrame>,
  foundations: () => <Foundations />,
  controls: () => <Controls />,
  "status-labels": () => <StatusLabelsDemo />,
  "top-bar": (standalone) => <TeacherTopbarDemo standalone={standalone} />,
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
  reminders: () => <ReminderDemo />,
  "inline-alerts": () => <InlineAlertDemo />,
  "home-overlays": () => <Overlays />,
  "scoped-overlays": () => <ScopedOverlaysDemo />,
  "loading-states": () => <LoadingStatesDemo />,
  "agent-loading": () => <DemoSection id="agent-loading" title="Agent 等待、输出与审批" lang="zh"><AgentLoadingDemo /></DemoSection>,
  "page-states": () => <PageStatesDemo />,
  "classroom-question": () => <ShowcaseFrame id="classroom-question" title="题目卡片" resettable><ClassroomQuestionSpecimen /></ShowcaseFrame>,
  "student-scan": () => <ShowcaseFrame id="student-scan" title="学生答卷扫描卡" resettable><TeacherScanSpecimen state="scanning" /></ShowcaseFrame>,
  "grading-monitor": () => <ShowcaseFrame id="grading-monitor" title="批阅任务监控器" resettable><TeacherMonitorSpecimen state="concurrent" /></ShowcaseFrame>,
  "teaching-image": () => <ShowcaseFrame id="teaching-image" title="教学配图生成" resettable><TeacherImageSpecimen /></ShowcaseFrame>,
  "chart-kpi-strip": () => <ShowcaseFrame id="chart-kpi-strip" title="教研指标卡带" resettable><ChartKpiStripSpecimen /></ShowcaseFrame>,
  "chart-trend": () => <ShowcaseFrame id="chart-trend" title="学情趋势与均分对比" resettable><ChartTrendSpecimen /></ShowcaseFrame>,
  "chart-distribution": () => <ShowcaseFrame id="chart-distribution" title="成绩分布与分层对比" resettable><ChartDistributionSpecimen /></ShowcaseFrame>,
  "chart-mastery": () => <ShowcaseFrame id="chart-mastery" title="评价图谱诊断热力图" resettable><ChartMasterySpecimen /></ShowcaseFrame>,
  "chart-radar": () => <ShowcaseFrame id="chart-radar" title="学科素养多维雷达" resettable><ChartRadarSpecimen /></ShowcaseFrame>,
  "chart-scatter": () => <ShowcaseFrame id="chart-scatter" title="四象限学情定位散点图" resettable><ChartScatterSpecimen /></ShowcaseFrame>,
  "chart-donut": () => <ShowcaseFrame id="chart-donut" title="环形构成与错因归因" resettable><ChartDonutSpecimen /></ShowcaseFrame>,
  "chart-ridgeline": () => <ShowcaseFrame id="chart-ridgeline" title="班级成绩山脊密度分布" resettable><ChartRidgelineSpecimen /></ShowcaseFrame>,
  "chart-dumbbell": () => <ShowcaseFrame id="chart-dumbbell" title="前后测哑铃变化图" resettable><ChartDumbbellSpecimen /></ShowcaseFrame>,
  "chart-funnel": () => <ShowcaseFrame id="chart-funnel" title="教学闭环转化漏斗" resettable><ChartFunnelSpecimen /></ShowcaseFrame>,
  "chart-combo": () => <ShowcaseFrame id="chart-combo" title="柱线双轴组合图" resettable><ChartComboSpecimen /></ShowcaseFrame>,
  "chart-bullet": () => <ShowcaseFrame id="chart-bullet" title="目标达成子弹排行图" resettable><ChartBulletSpecimen /></ShowcaseFrame>,
  "chart-treemap": () => <ShowcaseFrame id="chart-treemap" title="分层占比矩形树图" resettable><ChartTreemapSpecimen /></ShowcaseFrame>,
  "resizable-panels": () => <ResizablePanelsDemo />,
};

export default function HomeSample({ entry: { canonicalId }, standalone = false }: { entry: GalleryEntry; standalone?: boolean }) {
  const render = homeRenderers[canonicalId];
  if (!render) throw new Error(`Missing Gallery renderer for ${canonicalId}`);
  return render(standalone);
}
