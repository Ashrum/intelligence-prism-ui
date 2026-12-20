import {
  Alert, AlertDescription, AlertTitle,
  Avatar, AvatarFallback, AvatarImage, Badge, Breadcrumb, BreadcrumbItem, BreadcrumbLink, BreadcrumbList,
  BreadcrumbPage, BreadcrumbSeparator, Button, buttonVariants, Card, CardDescription, CardHeader, CardTitle, cn, CodeId,
  Group, GroupSeparator, GroupText, Input, Kbd, NumericText, Progress, ProgressIndicator, ProgressLabel, ProgressTrack, ProgressValue, ToggleGroup, ToggleGroupItem,
  Meter, MeterIndicator, MeterTrack, Table, TableBody, TableCell, TableHead, TableHeader, TableRow,
} from "@ole/ui";
import { Bookmark } from "@ole/ui/icons";
import { AiMotionMatrix, motionMatrixStates } from "@ole/ui/ai";
import {
  AppWindow, BadgeCheck, BookOpen, CalendarDays, Check, ChevronDown, ChevronLeft, ChevronRight, ChevronUp, ChevronsUpDown,
  CircleAlert, ClipboardList, Command as CommandIcon, Copy, Download, Ellipsis, FileSpreadsheet, FormInput, Inbox, ListChecks, ListCollapse, ListMinus,
  ListFilter, ListOrdered, MessageSquare, MousePointerClick, PanelsTopLeft, PanelTop, Paperclip,
  Group as GroupIcon, MousePointer2, Pin, Route, Search, Send, ShoppingBasket, Square, SquareCheck, Table2, TextCursorInput, Users, type LucideIcon,
} from "lucide-react";
import { Activity, BarChart3, Bell, ChartScatter, Circle, CircleDot, FileImage, Grip, Grid3X3, Info, Link2, ListTree, LocateFixed, Minus, PanelLeft, Palette, PencilLine, PieChart, Plus, Radar, Ruler, Scan, ShieldCheck, SlidersHorizontal, Sparkles, TextAlignStart, ToggleRight, TrendingUp, Wrench } from "lucide-react";
import { ColorMiniature, RulerMiniature, StepperMiniature } from "./foundation-miniatures";
import { EmptyMiniature, FieldMiniature } from "./form-miniatures";
import { DeferredLibraryPreview, type DeferredMiniature } from "./gallery-deferred-miniature";
import { SkeletonMiniature } from "./skeleton-miniature";
import coordinateImage from "./fixtures/coordinate-example.png";
import type { ComponentType } from "react";
import firstMemberPortrait from "./avatar-specimen-portrait-01.jpg";
import secondMemberPortrait from "./avatar-specimen-portrait-02.jpg";
import StagePreview from "./b-stage-preview";
import { agentEvidenceSpecimenId, isStageSpecimen } from "./b-stage-routes";
import { featuredSpecimens, featuredGroupForUrl, featuredSpecimen, shortcutSpecimens, type FeaturedSpecimen } from "./gallery-featured";
import { nestedEntry } from "./gallery-presentation";
import { useGalleryNavigation } from "./gallery-filters";
import { EmptyGalleryResults } from "./gallery-index";
import { gallerySearchChord } from "./gallery-keyboard";
import { galleryLibraryGroups, librarySelectionForAnchor } from "./gallery-library-categories";
import { catalogSpecimenHref, galleryAnchor, galleryHref, type GalleryEntry } from "./gallery-routes";
import "./gallery-library.css";

function QueueMiniature() {
  return <div className="grid w-full max-w-xs gap-2 text-sm">
    <span className="flex items-center gap-2"><Inbox size={16} />发送队列 <span className="text-muted-foreground">2</span><ChevronDown size={14} /></span>
    <div className="ms-2 grid gap-2 border-s border-border ps-4">
      <span className="flex items-center gap-2"><Badge size="sm" variant="secondary">发送中</Badge>整理板书提纲</span>
      <span className="flex items-center gap-2"><Badge size="sm" variant="secondary">待发送</Badge>补充一道例题</span>
    </div>
  </div>;
}

function QuestionnaireMiniature() {
  return <div className="grid w-full max-w-xs gap-2 text-sm">
    <span className="font-medium">这节课重点讲什么？</span>
    <span className="flex items-center gap-2 rounded-lg border border-primary bg-muted px-3 py-1.5"><CircleDot className="text-primary" size={16} />理解通分</span>
    <span className="flex items-center gap-2 rounded-lg border border-input px-3 py-1.5"><Circle size={16} />辨析错例</span>
  </div>;
}

function ArtifactMiniature() {
  return <div className="w-full max-w-xs overflow-hidden rounded-lg border border-border bg-background text-sm">
    <div className="flex items-center gap-2 border-b border-border bg-muted px-3 py-2">
      <span className="me-auto font-medium">讲评稿 · 第 2 版</span><Download size={15} /><Copy size={15} />
    </div>
    <div className="grid gap-1 p-3">用纸带验证<p className="text-muted-foreground">把两条等长的纸带各分成 12 格。</p></div>
  </div>;
}

function PlanMiniature() {
  return <div className="grid gap-2 text-sm">
    <span className="flex items-center gap-2"><Route size={16} />讲评计划　2 / 4</span>
    <div className="ms-2 grid gap-2 border-s border-border ps-4">
      <span className="flex items-center gap-2 text-muted-foreground"><Check size={16} />核对评分要点</span>
      <span className="flex items-center gap-2"><CircleDot className="text-primary" size={16} />绘制纸带示意图</span>
    </div>
  </div>;
}

function ModelSelectorMiniature() {
  return <div className="flex flex-wrap items-center gap-3 text-sm">
    {["综合分析", "思考 · 标准", "规则 · 常规"].map(text =>
      <span key={text} className="flex items-center gap-1">{text}<ChevronDown size={14} /></span>)}
  </div>;
}

function EvidenceMiniature() {
  return <Card className="w-full min-w-0 max-w-xs gap-2 p-2 text-ui-meta">
    <div className="flex flex-wrap items-center justify-between gap-1">
      <strong>证据来源</strong><Badge size="sm" variant="outline">固定版本</Badge>
    </div>
    <p className="text-muted-foreground">打开获权的原文页码。</p>
    <span className="flex flex-wrap gap-2">
      <Badge size="sm" variant="outline"><Link2 aria-hidden="true" />原文</Badge>
      <Badge size="sm" variant="outline"><Link2 aria-hidden="true" />关联清单</Badge>
    </span>
  </Card>;
}


function ComposerMiniature() {
  return <div className="library-mini-composer">
    <div className="library-mini-modes">
      <span className="library-mini-mode library-mini-mode-active">通用对话</span>
      <span className="library-mini-mode"><span data-mode="teaching" />教学备课</span>
      <span className="library-mini-mode"><span data-mode="research" />教研分析</span>
      <span className="library-mini-mode"><span data-mode="administration" />教务管理</span>
    </div>
    <div className="library-mini-message">
      <p>梳理这份项目材料的重点，列出待确认事项。</p>
      <span className="library-mini-attachment"><Paperclip size={14} />项目材料.pdf · 2.4 MB</span>
    </div>
    <div className="library-mini-toolbar">
      <span>键入 / 唤起指令 · 草稿已保护</span>
      <span className="library-mini-send"><Send size={14} /></span>
    </div>
  </div>;
}

function DateMiniature() {
  return <div className="library-mini-date">
    <CalendarDays size={16} />
    <time dateTime="2026-12-10">2026 年 12 月 10 日</time>
  </div>;
}

function ExamMiniature() {
  return <ol className="library-mini-steps">
    {["考试信息", "考试范围", "确认创建"].map((step, index) => (
      <li key={step}><span>{index + 1}</span>{step}</li>
    ))}
  </ol>;
}

function CommandMiniature() {
  return <div className="library-mini-palette">
    <div><Search size={15} />搜索教学命令…</div>
    <p><ListOrdered size={14} />班级学情<Kbd>↵</Kbd></p>
  </div>;
}

function CardMiniature() {
  return <Card className="w-full max-w-64 gap-0 rounded-xl text-left">
    <CardHeader className="p-4">
      <CardTitle className="text-sm">单元复习任务</CardTitle>
      <CardDescription className="text-xs">九年级数学 · 教学任务</CardDescription>
    </CardHeader>
  </Card>;
}

function ButtonMiniature() {
  return <div className="grid w-full max-w-64 gap-3 rounded-lg border border-border bg-card p-4 text-left">
    <span className="flex items-center gap-2 text-ui-body font-medium"><FileSpreadsheet size={16} />sample-grades.csv</span>
    <div className="flex items-center justify-between gap-2">
      <span className="text-ui-meta text-muted-foreground">3 条成绩记录</span>
      <span className={buttonVariants({ size: "sm", variant: "outline" })}><Download />下载</span>
    </div>
  </div>;
}

function BasketMiniature() {
  return <Card className="w-full max-w-64 gap-0 text-left">
    <CardHeader className="p-4">
      <CardDescription>一次函数 · 4 分</CardDescription>
      <CardTitle className="text-ui-body">图像上的截距</CardTitle>
    </CardHeader>
    <div className="flex items-center justify-between border-t border-border px-4 py-2">
      <span className="inline-flex items-center gap-1 text-ui-meta"><Check size={14} />已加入</span>
      <Badge variant="outline" size="sm">1 题 · 4 分</Badge>
    </div>
  </Card>;
}

// Gallery cards are links. Keep Input's frame and text metrics without nesting a focusable field.
function MiniatureInput({ value }: { value: string }) {
  return <Input size="sm" readOnly render={({ className }) => <span className={cn(className, "block truncate")}>{value}</span>} />;
}

function ControlsMiniature() {
  return <Card className="w-full max-w-64 gap-2 border-border p-3 text-left">
    <span className="text-ui-meta text-muted-foreground">作业名称</span>
    <div className="grid grid-cols-[minmax(0,1fr)_auto] items-center gap-2">
      <MiniatureInput value="一次函数练习" />
      <span className={buttonVariants({ size: "sm", variant: "outline" })}>保存</span>
    </div>
    <div className="flex items-center justify-between gap-2 border-t border-border pt-2">
      <span className="truncate text-ui-body">课堂讲义</span>
      <span className={cn(buttonVariants({ size: "sm", variant: "outline" }),
        "border-[color:var(--ole-accent-blue-ui)] bg-(--ole-accent-blue-subtle-bg) text-(color:--ole-accent-blue-subtle-fg)")}>
        <Bookmark fill="currentColor" />已收藏
      </span>
    </div>
  </Card>;
}

function TabsMiniature() {
  return <div className="flex items-center gap-4 border-b border-border bg-card px-3 text-sm text-muted-foreground">
    <span className="inline-flex items-center gap-1.5 border-b-2 border-foreground py-2 font-medium text-foreground"><ClipboardList size={14} />任务</span>
    <span className="inline-flex items-center gap-1.5">试题篮<Badge variant="secondary" size="sm">3</Badge></span>
  </div>;
}

function MenuMiniature() {
  return <div className="grid w-full max-w-44 gap-1 rounded-lg border border-border bg-popover p-1.5 text-left text-xs text-popover-foreground">
    <span className="flex items-center gap-2 border-b border-border px-2 py-1.5"><Avatar className="size-7"><AvatarFallback>王</AvatarFallback></Avatar>王建国</span>
    <span className="px-2 py-1.5">个人信息</span>
    <span className="px-2 py-1.5">切换工作空间</span>
  </div>;
}

function PaginationMiniature() {
  return <div className="flex items-center gap-1 rounded-lg border border-border bg-card p-1 text-sm tabular-nums">
    <ChevronLeft size={16} className="mx-1 text-muted-foreground" />
    {[1, 2, 3].map(page => (
      <span key={page} className={cn(
        buttonVariants({ variant: "ghost", size: "icon-sm" }),
        "pointer-events-none",
        page === 2 && "border-[color:var(--ole-accent-blue-ui)] bg-(--ole-accent-blue-subtle-bg) font-semibold text-[color:var(--ole-accent-blue-subtle-fg)]",
      )}>{page}</span>
    ))}
    <ChevronRight size={16} className="mx-1 text-muted-foreground" />
  </div>;
}


function AlertDialogMiniature() {
  return <div className="grid w-full max-w-52 gap-3 rounded-lg border border-border bg-popover p-3 text-left text-popover-foreground">
    <strong className="text-sm">删除这份草稿？</strong>
    <div className="flex justify-end gap-1">
      <span className={buttonVariants({ variant: "ghost", size: "xs" })}>取消</span>
      <span className={buttonVariants({ variant: "destructive", size: "xs" })}>删除草稿</span>
    </div>
  </div>;
}

function InputMiniature() {
  return <div className="library-mini-form">
    <span className="library-mini-form-label">考试名称</span>
    <MiniatureInput value="九年级数学单元测验" />
  </div>;
}

function SelectMiniature() {
  return <div className="library-mini-form">
    <span className="library-mini-form-label">班级筛选</span>
    <span className="library-mini-field justify-between">八年级（2）班<ChevronsUpDown size={14} /></span>
  </div>;
}

function ComboboxMiniature() {
  return <div className="library-mini-form">
    <span className="library-mini-form-label">知识点</span>
    <span className="library-mini-field"><Search size={14} />
      <Badge variant="secondary" size="sm">一次函数的图像</Badge>
      <Badge variant="secondary" size="sm">一次函数的性质</Badge></span>
  </div>;
}

function AutocompleteMiniature() {
  return <div className="w-full max-w-56 overflow-hidden rounded-lg border border-border bg-popover text-left text-xs text-popover-foreground">
    <div className="flex items-center gap-2 border-b border-border px-3 py-2"><Search size={14} />一次函数</div>
    <div className="px-3 pt-2 text-muted-foreground">教学资料</div>
    <div className="flex items-center gap-2 px-3 pt-1 pb-2"><BookOpen size={14} />一次函数分层练习</div>
  </div>;
}

function AvatarMiniature() {
  return <div className="grid justify-items-center gap-2">
    <div className="flex items-center -space-x-2">
      {[[firstMemberPortrait, "明远"], [secondMemberPortrait, "予安"], [null, "周宁"], [null, "+2"]].map(([photo, label]) => (
        <Avatar key={label} className="size-9 ring-2 ring-background">
          {photo && <AvatarImage src={photo} alt="" />}
          <AvatarFallback className="text-xs">{label}</AvatarFallback>
        </Avatar>
      ))}
    </div>
    <span className="text-xs text-muted-foreground">共同备课成员</span>
  </div>;
}

function AccordionMiniature() {
  return <div className="w-full max-w-64 rounded-lg border border-border bg-card px-3 text-left text-xs text-card-foreground">
    <div className="flex items-center justify-between gap-2 pt-2 font-medium"><span>求一次函数的表达式</span><ChevronUp size={14} /></div>
    <div className="flex justify-between gap-2 py-1.5 text-muted-foreground"><span>写出完整的函数表达式</span><span>2 分</span></div>
    <div className="flex items-center justify-between gap-2 border-t border-border py-2 font-medium"><span>根据图像比较函数值</span><ChevronDown size={14} /></div>
  </div>;
}

function BreadcrumbMiniature() {
  return <Breadcrumb>
    <BreadcrumbList className="gap-1 text-xs sm:gap-1">
      <BreadcrumbItem>教学资源</BreadcrumbItem>
      <BreadcrumbSeparator className="[&>svg]:size-3" />
      <BreadcrumbItem>试卷库</BreadcrumbItem>
      <BreadcrumbSeparator className="[&>svg]:size-3" />
      <BreadcrumbItem><BreadcrumbPage>阶段复习试卷</BreadcrumbPage></BreadcrumbItem>
    </BreadcrumbList>
  </Breadcrumb>;
}


function ProgressMiniature() {
  const totalPapers = 24;
  return <Progress className="max-w-56" value={16} max={totalPapers}>
    <div className="flex items-baseline justify-between gap-2">
      <ProgressLabel className="text-xs">答卷批阅进度</ProgressLabel>
      <ProgressValue className="text-xs">{(_formatted, value) => `${value} / ${totalPapers}`}</ProgressValue>
    </div>
    <ProgressTrack><ProgressIndicator /></ProgressTrack>
  </Progress>;
}

function CheckboxGroupMiniature() {
  return <div className="grid gap-2 rounded-lg border border-border bg-card px-4 py-3 text-left text-xs text-card-foreground">
    <span className="font-medium">选择参考班级</span>
    <span className="flex items-center gap-2"><SquareCheck size={14} />八年级 1 班</span>
    <span className="flex items-center gap-2"><Square size={14} className="text-muted-foreground" />八年级 2 班</span>
  </div>;
}

function GroupMiniature() {
  const sizeButton = buttonVariants({ variant: "ghost", size: "icon-sm" });
  return <Group aria-hidden="true" className="pointer-events-none items-center rounded-lg border border-border bg-card p-0.5 tabular-nums">
    <span data-slot="button" className={sizeButton}><Minus /></span>
    <GroupText className="justify-center border-0 bg-transparent text-ui-meta text-foreground sm:text-ui-meta">100%</GroupText>
    <span data-slot="button" className={sizeButton}><Plus /></span>
    <GroupSeparator className="bg-border" />
    <span data-slot="button" className={buttonVariants({ variant: "ghost", size: "sm" })}>适宽</span>
  </Group>;
}

function RemindersMiniature() {
  return <Card className="w-full max-w-56 gap-0 overflow-hidden border-border text-left">
    <div className="flex items-center justify-between gap-3 border-b border-border px-3 py-2">
      <strong className="text-ui-body">最近通知</strong><Bell size={14} className="text-muted-foreground" />
    </div>
    <div className="flex items-center justify-between gap-2 p-3">
      <span className="truncate text-ui-body">答卷材料待核对</span><Badge variant="info" size="sm">未读</Badge>
    </div>
  </Card>;
}

function ToolbarMiniature() {
  return <div className="flex items-center justify-center gap-2">
    <div className="grid gap-2 rounded-lg border border-border bg-card p-1.5 text-muted-foreground">
      <FileImage size={14} /><PencilLine size={14} className="text-primary" /><LocateFixed size={14} />
    </div>
    <div data-ole-context="paperForcedLight" className="w-32 overflow-hidden rounded-sm border border-border bg-background p-2 text-foreground">
      <img src={coordinateImage} alt="" width={480} height={240} className="block h-auto w-full" />
    </div>
  </div>;
}

function ContextMenuMiniature() {
  return <div className="grid w-full max-w-40 gap-0.5 rounded-lg border border-border bg-popover p-1.5 text-left text-xs text-popover-foreground">
    <span className="flex items-center gap-2 rounded-sm bg-muted px-2 py-1"><Copy size={13} />复制作业</span>
    <span className="flex items-center gap-2 px-2 py-1"><Pin size={13} />置顶作业</span>
  </div>;
}

function TableMiniature() {
  return <div className="w-full max-w-56 overflow-hidden rounded-md border border-border bg-card text-left">
    <Table className="text-xs tabular-nums">
      <TableHeader><TableRow>
        <TableHead className="h-7 bg-muted">题目</TableHead>
        <TableHead className="h-7 bg-muted text-right">待复核</TableHead>
      </TableRow></TableHeader>
      <TableBody><TableRow>
        <TableCell className="py-2">一次函数图像</TableCell>
        <TableCell className="py-2 text-right">3</TableCell>
      </TableRow></TableBody>
    </Table>
  </div>;
}

function BadgeMiniature() {
  return <div className="flex flex-wrap items-center justify-center gap-2">
    <Badge variant="warning">12 份待复核</Badge>
    <Badge variant="human-verified"><Check />人工已核验</Badge>
  </div>;
}

function DialogMiniature() {
  return <div className="w-full max-w-52 rounded-lg border border-border bg-popover text-left text-popover-foreground">
    <div className="border-b border-border px-3 py-2 text-sm font-semibold">学生作答</div>
    <div className="flex items-center justify-between gap-2 px-3 py-2 text-xs">
      <span>一次函数图像</span><span className="text-muted-foreground tabular-nums">6 / 8 分</span>
    </div>
  </div>;
}

function TextareaMiniature() {
  return <div className="grid w-full max-w-64 gap-1.5 text-left">
    <span className="text-ui-meta font-medium">讲评备注</span>
    <div className="rounded-md border border-border bg-card px-3 py-2 text-xs leading-5 text-card-foreground">
      第 6 题先读图找截距。<br />第 8 题留两分钟订正。
    </div>
  </div>;
}

function RadioGroupMiniature() {
  return <Card className="w-full max-w-56 gap-2 border-border p-3 text-left">
    <span className="text-ui-meta font-medium">作业提交方式</span>
    <div className="flex items-center gap-3 text-xs">
      <span className="inline-flex items-center gap-1"><CircleDot size={14} />文字</span>
      <span className="inline-flex items-center gap-1"><Circle size={14} />图片</span>
      <span className="inline-flex items-center gap-1"><Circle size={14} />文档</span>
    </div>
  </Card>;
}

function SwitchMiniature() {
  return <Card className="w-full max-w-56 gap-3 border-border p-3 text-left">
    <div className="flex items-center justify-between text-ui-meta font-medium">
      <span>显示斜纹</span><ToggleRight size={20} />
    </div>
    <Meter value={72} max={100} aria-label="批阅进度">
      <MeterTrack pattern="hatch"><MeterIndicator /></MeterTrack>
    </Meter>
  </Card>;
}

function InlineAlertMiniature() {
  return <Alert variant="warning" role="presentation" className="max-w-64 text-left">
    <CircleAlert aria-hidden="true" />
    <AlertTitle>扫描件缺少第 2 页</AlertTitle>
    <AlertDescription>补齐后即可继续批阅。</AlertDescription>
  </Alert>;
}

function CourseTreeMiniature() {
  return <Card className="w-full max-w-56 gap-1 border-border p-3 text-left text-ui-meta">
    <span className="flex items-center gap-1"><ChevronDown size={14} /><span className="inline-flex items-center gap-1 rounded-full bg-muted px-2 py-1 font-medium"><BookOpen size={14} />八年级数学</span></span>
    <div className="ms-2 grid justify-items-start gap-1 border-s border-border ps-3">
      <span className="flex items-center gap-1"><ChevronDown size={14} /><span className="rounded-full bg-muted px-2 py-1">一次函数</span></span>
      <span className="ms-4 rounded-full bg-(--ole-action-primary-bg-selected) px-2 py-1 font-medium text-(--ole-action-primary-fg)">一次函数的图像</span>
    </div>
  </Card>;
}

function SliderMiniature() {
  return <Card className="w-full max-w-56 gap-3 border-border p-3 text-left">
    <div className="flex items-center justify-between text-ui-meta">
      <span className="font-medium">分数区间</span><span className="tabular-nums">45–80 分</span>
    </div>
    <div className="relative my-1 h-1 rounded-full bg-muted">
      <span className="absolute inset-y-0 left-[45%] right-[20%] rounded-full bg-primary">
        <span className="absolute start-0 top-1/2 size-3 -translate-x-1/2 -translate-y-1/2 rounded-full border border-border bg-card" />
        <span className="absolute end-0 top-1/2 size-3 translate-x-1/2 -translate-y-1/2 rounded-full border border-border bg-card" />
      </span>
    </div>
  </Card>;
}

function TooltipMiniature() {
  return <div className="grid justify-items-center gap-1">
    <span className="grid size-8 place-items-center rounded-md border border-border bg-card text-card-foreground"><Scan size={16} /></span>
    <span className="rounded-md border border-border bg-popover px-2 py-1 text-xs text-popover-foreground shadow-tooltip">按原始大小查看</span>
  </div>;
}

function RenameMiniature() {
  return <Card className="w-full max-w-60 gap-2 p-3 text-left">
    <div className="flex items-center gap-2 text-ui-meta"><Paperclip size={14} />一次函数读图练习<Ellipsis size={16} className="ms-auto" /></div>
    <span className="ms-auto inline-flex items-center gap-2 rounded-md border border-border bg-popover px-3 py-1 text-ui-meta"><PencilLine size={13} />重命名</span>
  </Card>;
}

function ReviewScopeMiniature() {
  return <Card className="w-full max-w-56 gap-2 p-3 text-left">
    <span className="text-ui-meta font-medium">讲评范围</span>
    <div className="flex gap-2"><Badge variant="secondary">八年级 1 班</Badge><Badge variant="outline">八年级 2 班</Badge></div>
  </Card>;
}

function TypographyMiniature() {
  return <Card className="grid w-full max-w-56 gap-2 p-3 text-left">
    <div className="flex items-baseline justify-between gap-2">
      <span className="font-mono ole-slashed-zero text-base font-semibold tracking-wider text-foreground">0O · 1lI</span>
      <NumericText mono slashedZero unit="%" tone="accent" className="text-xs font-semibold">98.5</NumericText>
    </div>
    <span className="text-ui-meta text-muted-foreground">Geist Sans + 带斜杠 0 等宽数字</span>
    <CodeId variant="pill" size="xs" className="w-fit">MAT-08-Q02I</CodeId>
  </Card>;
}

function TagsFilterMiniature() {
  return <div className="flex max-w-full items-center gap-2 rounded-lg border border-border bg-card px-3 py-2">
    <Search size={15} className="text-muted-foreground" /><Badge variant="secondary">一次函数</Badge><Badge variant="secondary">读图</Badge>
  </div>;
}

function SplitReadingMiniature() {
  return <Card className="grid w-full max-w-64 grid-cols-[35%_1fr] gap-0 overflow-hidden p-0 text-left">
    <span className="border-e border-border bg-muted p-3 text-ui-meta">讲义目录</span>
    <div className="grid gap-1 p-3"><span className="text-ui-body font-medium">一次函数</span><span className="text-ui-meta text-muted-foreground">观察图像与截距</span></div>
  </Card>;
}

function ExportRetryMiniature() {
  return <div className="grid gap-2 rounded-lg border border-border bg-card p-3 text-left text-ui-meta">
    <span className="inline-flex items-center gap-2 font-medium"><Download size={14} />作业导出</span>
    <div className="flex items-center gap-3"><span className="tabular-nums">已完成 8 / 12</span><Badge variant="warning">4 份待重试</Badge></div>
  </div>;
}

function ClassroomQuestionMiniature() {
  return <Card className="w-full max-w-72 gap-2 rounded-xl p-3.5 text-left">
    <p className="flex items-center gap-2 text-ui-meta text-muted-foreground">
      <span className="rounded bg-[var(--ole-accent-blue-subtle-bg)] px-1 font-mono text-[var(--ole-accent-blue-subtle-fg)]">01</span>
      <span className="font-medium text-[var(--ole-accent-blue-subtle-fg)]">单选题</span><span className="ms-auto">4 分</span>
    </p>
    <p className="text-ui-hint font-medium">方程 3x²−5x+2=0 的二次项系数是多少？</p>
    <div className="grid grid-cols-4 gap-1 text-ui-meta tabular-nums">{["3", "4", "5", "6"].map((value, index) =>
      <span className="flex items-center gap-1" key={value}><span className="font-mono text-muted-foreground">{"ABCD"[index]}</span>{value}</span>)}</div>
    <span className="flex items-center gap-1 text-ui-meta text-muted-foreground"><ChevronDown size={12} />详情</span>
  </Card>;
}

function GradingQueueMiniature() {
  return <Card className="w-full max-w-80 gap-2 p-3 text-left">
    <p className="text-ui-hint font-medium">批阅待办</p>
    <ul className="divide-y divide-border text-ui-meta">
      <li className="flex min-w-0 items-center justify-between gap-2 py-2">
        <span className="truncate">九年级数学 · 材料缺页</span><Badge variant="action-required" size="sm">扫描异常</Badge>
      </li>
      <li className="flex min-w-0 items-center justify-between gap-2 pt-2">
        <span className="truncate">二班 · 二次函数巩固练习</span><Badge variant="review-recommended" size="sm">待人工复核</Badge>
      </li>
    </ul>
  </Card>;
}



function MessageScrollerMiniature() {
  return <div className="grid w-full max-w-68 gap-2 text-left">
    <div className="justify-self-end rounded-xl bg-muted px-3 py-1.5 text-ui-hint text-foreground">怎样引入一次函数？</div>
    <p className="text-ui-hint text-foreground">从两种计费方案入手，先比较起步价与增量。</p>
    <div className="justify-self-center rounded-full border border-border bg-card px-2.5 py-0.5 text-ui-meta text-muted-foreground">↓ 返回最新消息 · 1</div>
  </div>;
}

function ThreadOutlineMiniature() {
  return <div className="flex w-full max-w-72 items-center gap-3 text-left">
    <div className="grid w-6 shrink-0 justify-items-end gap-2.5 text-muted-foreground">
      {[11, 13, 16, 20, 24, 20, 16, 13, 11].map((width, index) =>
        <span key={index} className={width === 24 ? "h-px bg-primary" : "h-px bg-current"} style={{ width }} />)}
    </div>
    <div className="grid min-w-0 flex-1 gap-1 rounded-lg border border-border bg-popover p-3 text-ui-hint text-popover-foreground shadow-tooltip">
      <span className="flex items-center justify-between gap-2 font-medium">怎样比较变化率？<Bookmark size={14} /></span>
      <span className="text-muted-foreground">比较相同时间内，两个水箱各增加了多少水。</span>
    </div>
  </div>;
}

function MessageMiniature() {
  return <div className="grid w-full max-w-68 gap-2 text-left">
    <div className="justify-self-end rounded-xl bg-muted px-3 py-1.5 text-ui-hint text-foreground">安排五分钟讲评</div>
    <div className="grid gap-1">
      <div className="flex items-center gap-1.5">
        <Badge size="sm" variant="success">事实</Badge>
        <span className="text-ui-meta text-muted-foreground">8 份作答混淆截距</span>
      </div>
      <p className="text-ui-hint text-foreground">先比较两条平行直线，再区分起点与斜率。</p>
    </div>
  </div>;
}

function TraceMiniature() {
  return <div className="grid w-full max-w-68 gap-1.5 text-left">
    <div className="flex items-center gap-1.5 text-ui-hint text-muted-foreground">
      <span className="size-1.5 rounded-full bg-muted-foreground" />
      <span>梳理第 12 题错因</span>
      <span className="ms-auto text-ui-meta">已完成 · 8 秒</span>
    </div>
    <div className="border-l border-border pl-2.5 text-ui-meta text-muted-foreground">
      核对作答步骤 → 归纳 3 条共性错因
    </div>
  </div>;
}

function ToolMiniature() {
  return <div className="grid w-full max-w-68 gap-1.5 text-left">
    <div className="flex items-center gap-1.5 text-ui-hint text-foreground">
      <Wrench className="size-3.5 text-muted-foreground" />
      <span>读取作答记录</span>
      <span className="ms-auto text-ui-meta text-destructive-foreground">失败 · 重试</span>
    </div>
    <div className="rounded-md bg-muted/70 px-2.5 py-1 font-mono text-ui-meta text-muted-foreground">class: 702 · item: Q12</div>
  </div>;
}

function ConfirmationMiniature() {
  return <div className="grid w-full max-w-68 gap-2 rounded-xl border border-border bg-card p-2.5 text-left">
    <div className="flex items-center justify-between gap-2">
      <span className="text-ui-hint font-medium text-foreground">更新讲评清单</span>
      <Badge size="sm" variant="warning">待审批</Badge>
    </div>
    <div className="flex justify-end gap-1.5">
      <span className="rounded-md border border-border px-2 py-0.5 text-ui-meta text-muted-foreground">退回</span>
      <span className="rounded-md bg-primary px-2 py-0.5 text-ui-meta text-primary-foreground">批准追加</span>
    </div>
  </div>;
}

function SplitReviewMiniature() {
  return <div className="grid w-full max-w-68 grid-cols-2 gap-2 text-left">
    <div className="grid gap-1 rounded-lg border border-border bg-card p-2">
      <span className="text-ui-meta text-muted-foreground">对话</span>
      <span className="text-ui-hint text-foreground">第 3 页引用</span>
    </div>
    <div className="grid gap-1 rounded-lg border border-border bg-muted/60 p-2">
      <span className="text-ui-meta text-muted-foreground">原文 · 50%</span>
      <span className="text-ui-hint text-foreground">首期交付范围</span>
    </div>
  </div>;
}

function MotionMatrixMiniature() {
  return <div className="grid grid-cols-3 gap-1.5" aria-hidden="true">
    {motionMatrixStates.map((state) => <span key={state} className="grid size-10 place-items-center rounded-lg border border-border bg-card">
      <AiMotionMatrix state={state} size="md" motion="static" />
    </span>)}
  </div>;
}

function ChartKpiMiniature() {
  return <div className="grid w-full max-w-60 grid-cols-2 gap-1.5 text-left" aria-hidden="true">
    <Card className="gap-1 border-border p-2">
      <span className="text-[10px] text-muted-foreground">班级均分</span>
      <span className="text-sm font-semibold tabular-nums">86.4</span>
      <svg viewBox="0 0 60 16" className="h-3.5 w-full">
        <path d="M 2 13 C 16 11, 28 8, 40 9 C 48 9, 54 4, 58 3" fill="none" stroke="var(--ole-accent-blue-ui)" strokeWidth="1.8" strokeLinecap="round" />
      </svg>
    </Card>
    <Card className="gap-1 border-border p-2">
      <span className="text-[10px] text-muted-foreground">错因补回</span>
      <span className="text-sm font-semibold tabular-nums">84.2%</span>
      <svg viewBox="0 0 60 16" className="h-3.5 w-full">
        {[6, 8, 10, 11, 12, 15].map((h, i) => (
          <rect key={i} x={i * 10 + 1} y={16 - h} width="6" height={h} rx="1.5" fill="var(--ole-accent-lime-ui)" fillOpacity={i === 5 ? 1 : 0.4} />
        ))}
      </svg>
    </Card>
  </div>;
}

function ChartTrendMiniature() {
  return <Card className="w-full max-w-60 gap-1.5 border-border p-2.5 text-left" aria-hidden="true">
    <div className="flex items-center justify-between text-[10px]">
      <span className="font-medium text-foreground">均分趋势</span>
      <span className="text-muted-foreground tabular-nums">+3.8 分</span>
    </div>
    <svg viewBox="0 0 120 42" className="h-10 w-full">
      <line x1="0" y1="22" x2="120" y2="22" stroke="var(--ole-accent-lime-ui)" strokeDasharray="2 2" />
      <path d="M 4 32 C 26 28, 48 22, 72 20 C 92 18, 106 11, 116 8" fill="none" stroke="var(--ole-accent-blue-ui)" strokeWidth="2" strokeLinecap="round" />
      <path d="M 4 34 C 28 31, 52 27, 76 25 C 96 23, 108 19, 116 17" fill="none" stroke="var(--ole-text-secondary)" strokeWidth="1.4" strokeDasharray="3 3" />
      <circle cx="116" cy="8" r="2.8" fill="var(--ole-accent-blue-ui)" />
    </svg>
  </Card>;
}

function ChartDistributionMiniature() {
  return <Card className="w-full max-w-60 gap-1.5 border-border p-2.5 text-left" aria-hidden="true">
    <div className="flex items-center justify-between text-[10px]">
      <span className="font-medium text-foreground">成绩分布</span>
      <span className="text-muted-foreground tabular-nums">42 份</span>
    </div>
    <svg viewBox="0 0 120 40" className="h-10 w-full">
      {[
        { h: 8, c: "var(--ole-accent-blue-subtle-bg)" },
        { h: 14, c: "color-mix(in srgb, var(--ole-accent-blue-ui) 55%, var(--ole-surface-layer-1))" },
        { h: 24, c: "var(--ole-accent-blue-ui)" },
        { h: 34, c: "var(--ole-accent-blue-ui)" },
        { h: 26, c: "var(--ole-accent-lime-ui)" },
        { h: 10, c: "var(--ole-accent-magenta-ui)" },
      ].map((bar, i) => (
        <rect key={i} x={6 + i * 19} y={38 - bar.h} width="12" height={bar.h} rx="2.5" fill={bar.c} />
      ))}
    </svg>
  </Card>;
}

function ChartMasteryMiniature() {
  const tones = [
    "var(--ole-accent-lime-subtle-bg)", "var(--ole-accent-blue-subtle-bg)", "var(--ole-accent-lime-subtle-bg)", "var(--ole-surface-layer-2)",
    "var(--ole-accent-lime-subtle-bg)", "var(--ole-surface-layer-2)", "var(--ole-accent-magenta-subtle-bg)", "var(--ole-accent-blue-subtle-bg)",
    "var(--ole-accent-blue-subtle-bg)", "var(--ole-accent-blue-subtle-bg)", "var(--ole-surface-layer-2)", "var(--ole-accent-lime-subtle-bg)",
  ];
  return <Card className="w-full max-w-60 gap-1.5 border-border p-2.5 text-left" aria-hidden="true">
    <div className="flex items-center justify-between text-[10px]">
      <span className="font-medium text-foreground">诊断热力矩阵</span>
      <span className="text-muted-foreground tabular-nums">4×6</span>
    </div>
    <div className="grid grid-cols-4 gap-1">
      {tones.map((bg, i) => (
        <span key={i} className="h-3 rounded-xs border border-border/40" style={{ backgroundColor: bg }} />
      ))}
    </div>
  </Card>;
}

function ChartRadarMiniature() {
  return <Card className="w-full max-w-60 items-center gap-1 border-border p-2.5 text-left" aria-hidden="true">
    <svg viewBox="0 0 80 56" className="h-12 w-20">
      <circle cx="40" cy="28" r="22" fill="none" stroke="var(--ole-border-subtle)" strokeWidth="1" />
      <circle cx="40" cy="28" r="12" fill="none" stroke="var(--ole-border-subtle)" strokeDasharray="2 2" strokeWidth="1" />
      <path d="M 40 7 C 53 9, 61 18, 57 31 C 53 43, 45 48, 35 45 C 24 42, 19 33, 23 22 C 26 12, 32 6, 40 7 Z" fill="var(--ole-accent-blue-ui)" fillOpacity="0.28" stroke="var(--ole-accent-blue-ui)" strokeWidth="1.8" />
      <circle cx="40" cy="7" r="2" fill="var(--ole-accent-blue-ui)" />
      <circle cx="57" cy="31" r="2" fill="var(--ole-accent-blue-ui)" />
      <circle cx="23" cy="22" r="2" fill="var(--ole-accent-blue-ui)" />
    </svg>
  </Card>;
}

function ChartScatterMiniature() {
  return <Card className="w-full max-w-60 gap-1 border-border p-2.5 text-left" aria-hidden="true">
    <svg viewBox="0 0 120 44" className="h-10 w-full">
      <line x1="60" y1="2" x2="60" y2="42" stroke="var(--ole-border-subtle)" strokeDasharray="2 2" />
      <line x1="4" y1="22" x2="116" y2="22" stroke="var(--ole-border-subtle)" strokeDasharray="2 2" />
      <circle cx="26" cy="11" r="3" fill="var(--ole-accent-lime-ui)" />
      <circle cx="42" cy="14" r="3" fill="var(--ole-accent-lime-ui)" />
      <circle cx="78" cy="13" r="3" fill="var(--ole-accent-blue-ui)" />
      <circle cx="96" cy="16" r="3" fill="var(--ole-accent-blue-ui)" />
      <circle cx="34" cy="31" r="2.6" fill="var(--ole-text-secondary)" />
      <circle cx="84" cy="32" r="3" fill="var(--ole-accent-magenta-ui)" />
      <circle cx="100" cy="36" r="3" fill="var(--ole-accent-magenta-ui)" />
    </svg>
  </Card>;
}

function ChartDonutMiniature() {
  return <Card className="w-full max-w-60 flex-row items-center justify-center gap-3 border-border p-2.5 text-left" aria-hidden="true">
    <svg viewBox="0 0 44 44" className="size-11 -rotate-90">
      <circle cx="22" cy="22" r="16" fill="none" stroke="var(--ole-accent-magenta-ui)" strokeWidth="6" strokeDasharray="40 101" />
      <circle cx="22" cy="22" r="16" fill="none" stroke="var(--ole-accent-blue-ui)" strokeWidth="6" strokeDasharray="28 101" strokeDashoffset="-42" />
      <circle cx="22" cy="22" r="16" fill="none" stroke="var(--ole-accent-lime-ui)" strokeWidth="6" strokeDasharray="20 101" strokeDashoffset="-72" />
    </svg>
    <div className="grid gap-0.5 text-[10px] tabular-nums">
      <span className="font-semibold text-foreground">42.1%</span>
      <span className="text-muted-foreground">错因归因</span>
    </div>
  </Card>;
}

function ChartRidgelineMiniature() {
  return <Card className="w-full max-w-60 gap-1 border-border p-2.5 text-left" aria-hidden="true">
    <svg viewBox="0 0 120 42" className="h-10 w-full">
      <line x1="78" y1="2" x2="78" y2="40" stroke="var(--ole-accent-lime-ui)" strokeDasharray="2 2" strokeWidth="1" />
      <path d="M 8 18 C 34 18, 66 2, 86 2 C 102 2, 110 18, 116 18 Z" fill="var(--ole-accent-blue-ui)" fillOpacity="0.22" stroke="var(--ole-accent-blue-ui)" strokeWidth="1.5" />
      <path d="M 8 29 C 28 29, 56 15, 76 15 C 94 15, 108 29, 116 29 Z" fill="var(--ole-text-secondary)" fillOpacity="0.14" stroke="var(--ole-text-secondary)" strokeWidth="1.2" />
      <path d="M 8 39 C 24 39, 44 26, 66 26 C 88 26, 106 39, 116 39 Z" fill="var(--ole-text-secondary)" fillOpacity="0.1" stroke="var(--ole-text-secondary)" strokeWidth="1.1" />
    </svg>
  </Card>;
}

function ChartDumbbellMiniature() {
  return <Card className="w-full max-w-60 gap-1.5 border-border p-2.5 text-left" aria-hidden="true">
    {[
      { a: 26, b: 78, c: "var(--ole-accent-blue-ui)" },
      { a: 38, b: 84, c: "var(--ole-accent-blue-ui)" },
      { a: 64, b: 52, c: "var(--ole-accent-magenta-ui)" },
    ].map((row, i) => (
      <div key={i} className="relative h-2.5 w-full">
        <span className="absolute inset-x-0 top-1/2 h-px -translate-y-1/2 bg-border" />
        <span className="absolute top-1/2 h-1 -translate-y-1/2 rounded-full" style={{ left: `${Math.min(row.a, row.b)}%`, width: `${Math.abs(row.b - row.a)}%`, backgroundColor: row.c }} />
        <span className="absolute top-1/2 size-2 -translate-x-1/2 -translate-y-1/2 rounded-full border border-muted-foreground bg-card" style={{ left: `${row.a}%` }} />
        <span className="absolute top-1/2 size-2.5 -translate-x-1/2 -translate-y-1/2 rounded-full" style={{ left: `${row.b}%`, backgroundColor: row.c }} />
      </div>
    ))}
  </Card>;
}

function ChartFunnelMiniature() {
  return <Card className="w-full max-w-60 items-center gap-1 border-border p-2.5 text-left" aria-hidden="true">
    {[100, 86, 72, 58].map((w, i) => (
      <span key={i} className="h-2 rounded-xs" style={{ width: `${w}%`, backgroundColor: i === 3 ? "var(--ole-accent-lime-ui)" : "var(--ole-accent-blue-ui)", opacity: 1 - i * 0.14 }} />
    ))}
  </Card>;
}

function ChartComboMiniature() {
  return <Card className="w-full max-w-60 gap-1 border-border p-2.5 text-left" aria-hidden="true">
    <svg viewBox="0 0 120 40" className="h-10 w-full">
      {[16, 22, 19, 28, 25, 32].map((h, i) => (
        <rect key={i} x={8 + i * 19} y={38 - h} width="10" height={h} rx="2" fill="var(--ole-accent-blue-ui)" fillOpacity="0.65" />
      ))}
      <path d="M 13 28 L 32 22 L 51 24 L 70 15 L 89 12 L 108 7" fill="none" stroke="var(--ole-accent-lime-ui)" strokeWidth="2" strokeLinecap="round" />
    </svg>
  </Card>;
}

function ChartBulletMiniature() {
  return <Card className="w-full max-w-60 gap-1.5 border-border p-2.5 text-left" aria-hidden="true">
    {[
      { v: 88, c: "var(--ole-accent-lime-ui)" },
      { v: 82, c: "var(--ole-accent-blue-ui)" },
      { v: 71, c: "var(--ole-accent-magenta-ui)" },
    ].map((row, i) => (
      <div key={i} className="relative h-2.5 w-full rounded-xs bg-muted/60">
        <span className="absolute top-1/2 left-0 h-1.5 -translate-y-1/2 rounded-r-full" style={{ width: `${row.v}%`, backgroundColor: row.c }} />
        <span className="absolute inset-y-0 w-0.5 bg-foreground" style={{ left: "80%" }} />
      </div>
    ))}
  </Card>;
}

function ChartTreemapMiniature() {
  return <Card className="w-full max-w-60 border-border p-2 text-left" aria-hidden="true">
    <div className="grid h-10 grid-cols-3 gap-1">
      <div className="rounded-xs border border-(--ole-feedback-success-ui)/40 bg-(--ole-feedback-success-ui)/12" />
      <div className="grid grid-rows-2 gap-1">
        <div className="rounded-xs border border-(--ole-feedback-warning-ui)/45 bg-(--ole-feedback-warning-ui)/12" />
        <div className="rounded-xs border border-(--ole-accent-magenta-ui)/80 bg-(--ole-accent-magenta-ui)/20" />
      </div>
      <div className="rounded-xs border border-(--ole-accent-blue-ui)/40 bg-(--ole-accent-blue-ui)/12" />
    </div>
  </Card>;
}

type FeaturedPreview = { Icon: LucideIcon } & ({ Miniature: ComponentType } | { deferred: DeferredMiniature });

const featuredPreviews: Record<FeaturedSpecimen["canonicalId"], FeaturedPreview> = {
  "ole-logo": { Icon: Palette, Miniature: () => <img src={`${import.meta.env.BASE_URL}ole-mark.svg`} alt="" width="96" height="96" /> },
  "ai-teaching-input": { Icon: MessageSquare, Miniature: ComposerMiniature },
  "agent-loading": { Icon: Grip, Miniature: MotionMatrixMiniature },
  [agentEvidenceSpecimenId]: { Icon: Link2, Miniature: EvidenceMiniature },
  "ai-thread-outline": { Icon: ListOrdered, Miniature: ThreadOutlineMiniature },
  "ai-message-scroller": { Icon: MessageSquare, Miniature: MessageScrollerMiniature },
  "ai-message": { Icon: Sparkles, Miniature: MessageMiniature },
  "ai-trace": { Icon: ListTree, Miniature: TraceMiniature },
  "ai-tool": { Icon: Wrench, Miniature: ToolMiniature },
  "ai-confirmation": { Icon: ShieldCheck, Miniature: ConfirmationMiniature },
  "ai-queue": { Icon: Inbox, Miniature: QueueMiniature },
  "ai-questionnaire": { Icon: ClipboardList, Miniature: QuestionnaireMiniature },
  "ai-artifact": { Icon: PanelsTopLeft, Miniature: ArtifactMiniature },
  "ai-plan": { Icon: ListChecks, Miniature: PlanMiniature },
  "ai-model-selector": { Icon: SlidersHorizontal, Miniature: ModelSelectorMiniature },
  "split-review-pane": { Icon: PanelsTopLeft, Miniature: SplitReviewMiniature },
  "date-picker": { Icon: CalendarDays, Miniature: DateMiniature },
  "exam-stepper": { Icon: ListOrdered, Miniature: ExamMiniature },
  "classroom-question": { Icon: ClipboardList, Miniature: ClassroomQuestionMiniature },
  "student-scan": { Icon: Scan, deferred: "student-scan" },
  "grading-monitor": { Icon: ListChecks, deferred: "grading-monitor" },
  "image-preview": { Icon: FileImage, deferred: "teaching-image" },
  "teaching-image": { Icon: FileImage, deferred: "teaching-image" },
  "chart-kpi-strip": { Icon: Activity, Miniature: ChartKpiMiniature },
  "chart-trend": { Icon: TrendingUp, Miniature: ChartTrendMiniature },
  "chart-distribution": { Icon: BarChart3, Miniature: ChartDistributionMiniature },
  "chart-mastery": { Icon: Grid3X3, Miniature: ChartMasteryMiniature },
  "chart-radar": { Icon: Radar, Miniature: ChartRadarMiniature },
  "chart-scatter": { Icon: ChartScatter, Miniature: ChartScatterMiniature },
  "chart-donut": { Icon: PieChart, Miniature: ChartDonutMiniature },
  "chart-ridgeline": { Icon: TrendingUp, Miniature: ChartRidgelineMiniature },
  "chart-dumbbell": { Icon: Activity, Miniature: ChartDumbbellMiniature },
  "chart-funnel": { Icon: ListFilter, Miniature: ChartFunnelMiniature },
  "chart-combo": { Icon: TrendingUp, Miniature: ChartComboMiniature },
  "chart-bullet": { Icon: ListChecks, Miniature: ChartBulletMiniature },
  "chart-treemap": { Icon: PanelsTopLeft, Miniature: ChartTreemapMiniature },
  list: { Icon: ListChecks, Miniature: GradingQueueMiniature },
  command: { Icon: CommandIcon, Miniature: CommandMiniature },
  card: { Icon: PanelsTopLeft, Miniature: CardMiniature },
  button: { Icon: MousePointerClick, Miniature: ButtonMiniature },
  controls: { Icon: GroupIcon, Miniature: ControlsMiniature },
  "ai-question-basket": { Icon: ShoppingBasket, Miniature: BasketMiniature },
  tabs: { Icon: PanelTop, Miniature: TabsMiniature },
  menu: { Icon: Ellipsis, Miniature: MenuMiniature },
  pagination: { Icon: ListOrdered, Miniature: PaginationMiniature },
  "alert-dialog": { Icon: CircleAlert, Miniature: AlertDialogMiniature },
  input: { Icon: TextCursorInput, Miniature: InputMiniature },
  textarea: { Icon: TextAlignStart, Miniature: TextareaMiniature },
  "radio-group": { Icon: CircleDot, Miniature: RadioGroupMiniature },
  switch: { Icon: ToggleRight, Miniature: SwitchMiniature },
  "inline-alerts": { Icon: CircleAlert, Miniature: InlineAlertMiniature },
  sliders: { Icon: SlidersHorizontal, Miniature: SliderMiniature },
  "chapter-tree": { Icon: ListTree, Miniature: CourseTreeMiniature },
  "home-overlays": { Icon: Ellipsis, Miniature: RenameMiniature },
  "scoped-overlays": { Icon: PanelsTopLeft, Miniature: ReviewScopeMiniature },
  "page-states": { Icon: ListChecks, Miniature: ExportRetryMiniature },
  foundations: { Icon: TextAlignStart, Miniature: TypographyMiniature },
  "tags-input": { Icon: ListFilter, Miniature: TagsFilterMiniature },
  "resizable-panels": { Icon: PanelLeft, Miniature: SplitReadingMiniature },
  tooltip: { Icon: Info, Miniature: TooltipMiniature },
  field: { Icon: FormInput, Miniature: FieldMiniature },
  "loading-states": { Icon: ListMinus, Miniature: SkeletonMiniature },
  empty: { Icon: Inbox, Miniature: EmptyMiniature },
  select: { Icon: ChevronsUpDown, Miniature: SelectMiniature },
  "searchable-picker": { Icon: ListFilter, Miniature: ComboboxMiniature },
  autocomplete: { Icon: Search, Miniature: AutocompleteMiniature },
  avatar: { Icon: Users, Miniature: AvatarMiniature },
  accordion: { Icon: ListCollapse, Miniature: AccordionMiniature },
  breadcrumbs: { Icon: Route, Miniature: BreadcrumbMiniature },
  progress: { Icon: ListChecks, Miniature: ProgressMiniature },
  "checkbox-group": { Icon: SquareCheck, Miniature: CheckboxGroupMiniature },
  group: { Icon: GroupIcon, Miniature: GroupMiniature },
  reminders: { Icon: Bell, Miniature: RemindersMiniature },
  toolbar: { Icon: PanelLeft, Miniature: ToolbarMiniature },
  "context-menu": { Icon: MousePointer2, Miniature: ContextMenuMiniature },
  table: { Icon: Table2, Miniature: TableMiniature },
  "prism-colors": { Icon: Palette, Miniature: ColorMiniature },
  ruler: { Icon: Ruler, Miniature: RulerMiniature },
  stepper: { Icon: ListOrdered, Miniature: StepperMiniature },
  "status-labels": { Icon: BadgeCheck, Miniature: BadgeMiniature },
  dialog: { Icon: AppWindow, Miniature: DialogMiniature },
};

function FeaturedCard({ specimen, spotlight, search }: {
  specimen: FeaturedSpecimen;
  spotlight: boolean;
  search: string;
}) {
  const { canonicalId, title, description, api, galleryNumber } = specimen;
  const preview = featuredPreviews[canonicalId];
  const { Icon } = preview;
  const titleId = `library-title-${canonicalId}`;
  const descriptionId = `library-description-${canonicalId}`;
  const numberId = `library-number-${canonicalId}`;
  const shortcut = shortcutSpecimens.includes(specimen) ? galleryNumber.toString() : undefined;
  const entryParams = new URLSearchParams(search);
  if (canonicalId === "button") entryParams.set("state", "download");
  if (canonicalId === "group") entryParams.set("state", "handout");
  if (canonicalId === "toolbar") entryParams.set("state", "image");
  if (canonicalId === "menu") entryParams.set("state", "account");
  return <a href={catalogSpecimenHref(canonicalId, entryParams.toString())} className="gallery-library-card"
    data-library-card={canonicalId} data-gallery-number={galleryNumber} data-library-featured={spotlight || undefined}
    aria-labelledby={titleId} aria-describedby={`${descriptionId} ${numberId}`} aria-keyshortcuts={shortcut}>
    <div className="gallery-library-card-header">
      <span className="gallery-library-card-icon"><Icon size={18} aria-hidden="true" /></span>
      <div className="gallery-library-card-caption">
        <h2 id={titleId}>{title}</h2>
        <p id={descriptionId}>{description}</p>
      </div>
      <Kbd aria-hidden="true">{galleryNumber}</Kbd>
    </div>
    <span id={numberId} className="sr-only">样例编号 {galleryNumber}</span>
    {"deferred" in preview ? <DeferredLibraryPreview id={preview.deferred} /> :
      <div className="gallery-library-stage" data-library-stage="" data-library-preview-ready="" aria-hidden="true">
        <preview.Miniature />
      </div>}
    <code className="gallery-library-api">{api}</code>
  </a>;
}

function LibraryResults({ entries, search }: { entries: readonly GalleryEntry[]; search: string }) {
  if (entries.length === 0) return <EmptyGalleryResults />;
  return <ul className="gallery-library-links">
    {entries.map(({ canonicalId, example }) => {
      const featured = featuredSpecimen(canonicalId);
      return <li key={canonicalId}>
        <a href={catalogSpecimenHref(canonicalId, search)}>
          <span>{featured?.title ?? example.label}</span>
          <span>{featured?.description ?? example.action}</span>
        </a>
      </li>;
    })}
  </ul>;
}

export function GalleryLibrary() {
  const { url, matchedCanonicalIds, navigate, query, scenario } = useGalleryNavigation();
  const selection = librarySelectionForAnchor(galleryAnchor(url.hash));
  const featuredGroup = featuredGroupForUrl(url);

  function changeCategory(groupId: string) {
    const group = galleryLibraryGroups.find(({ id }) => id === groupId);
    if (!group) return;
    const next = new URL(url);
    next.hash = group.anchor;
    next.searchParams.set("view", "library");
    next.searchParams.delete("group");
    navigate(next, "library", group.anchor || query || scenario ? "control" : undefined);
  }

  const requestedBrowse = url.hash.startsWith("#browse?") && new URLSearchParams(url.hash.split("?")[1]).get("sample");
  const browse = requestedBrowse === "ai-composer" ? "ai-teaching-input" : requestedBrowse === "focus" ? "ruler" : requestedBrowse;
  if (browse && isStageSpecimen(browse)) return <section className="gallery-library" aria-label="嵌入预览">
    <Button size="sm" variant="ghost" className="justify-self-start" render={<a href={galleryHref("?view=library")} />}>返回组件库</Button>
    <StagePreview id={nestedEntry(browse)?.parent ?? browse} standaloneLink />
  </section>;

  const showFeatured = !selection.anchor && !query && !scenario;
  const featured = (featuredGroup ? featuredSpecimens.filter(({ id }) => id === featuredGroup.id) : featuredSpecimens)
    .slice()
    .sort((left, right) => featuredGroup?.id === "agent" ? 0 : left.galleryNumber - right.galleryNumber);
  const grouped = featuredGroup?.id === "agent" || featuredGroup?.id === "component";
  const sections = new Map<string, FeaturedSpecimen[]>();
  if (grouped) for (const item of featured) {
    const title = item.section ?? "基础控件与反馈";
    if (!sections.has(title)) sections.set(title, []);
    sections.get(title)!.push(item);
  }
  const spotlight = featuredGroup ? [] : featured.slice(0, 3);
  const remaining = featured.filter((specimen) => !spotlight.includes(specimen));
  const entries = selection.entries.filter(({ canonicalId }) => matchedCanonicalIds.has(canonicalId) &&
    (!featuredGroup || featuredSpecimen(canonicalId)?.id === featuredGroup.id));
  const collectionLabel = featuredGroup?.label ?? selection.label;
  const inCategory = Boolean(featuredGroup || selection.anchor);
  const parentGroup = !featuredGroup && selection.anchor !== selection.group.anchor ? selection.group : undefined;

  function renderFeaturedCard(specimen: FeaturedSpecimen) {
    return <FeaturedCard key={specimen.canonicalId} specimen={specimen}
      spotlight={!featuredGroup && specimen.canonicalId === "ai-teaching-input"} search={url.search} />;
  }

  return <section className="gallery-library" data-gallery-library="" aria-labelledby="gallery-library-heading">
    <header className="gallery-library-header">
      <div>
        <Breadcrumb aria-label="画廊所在位置">
          <BreadcrumbList className="gap-y-1 text-ui-meta">
            {inCategory && <BreadcrumbItem><BreadcrumbLink href={galleryHref()}>组件总览</BreadcrumbLink></BreadcrumbItem>}
            {parentGroup && <>
              <BreadcrumbSeparator />
              <BreadcrumbItem>
                <BreadcrumbLink href={galleryHref(`?view=library#${parentGroup.anchor}`)}>{parentGroup.label}</BreadcrumbLink>
              </BreadcrumbItem>
            </>}
            <BreadcrumbItem className="basis-full">
              <h1 id="gallery-library-heading" tabIndex={-1}>
                <BreadcrumbPage className="font-[weight:inherit]">{inCategory ? collectionLabel : "组件总览"}</BreadcrumbPage>
              </h1>
            </BreadcrumbItem>
          </BreadcrumbList>
        </Breadcrumb>
        {showFeatured && !featuredGroup && <p className="gallery-library-shortcuts">
          按 <Kbd>1</Kbd> 至 <Kbd>{shortcutSpecimens.length}</Kbd> 打开对应样例，按 <Kbd>{gallerySearchChord}</Kbd> 搜索组件。
        </p>}
      </div>
      <p className="gallery-library-count" role="status">
        {!inCategory && `${collectionLabel} · `}<strong>{showFeatured ? featured.length : entries.length}</strong> 个样例
      </p>
    </header>
    {showFeatured ? <div className="gallery-library-grid" data-library-grid="" data-library-group={featuredGroup?.id}>
      {spotlight.length > 0 && <div className="gallery-library-grid gallery-library-spotlight">
        {spotlight.map(renderFeaturedCard)}
      </div>}
      {grouped ? Array.from(sections, ([title, items]) => (
        <section key={title} data-library-section={title} aria-label={title} className="col-span-full grid min-w-0 gap-3 pb-3">
          <h2 className="flex items-baseline gap-2 text-base font-semibold">
            {title}<span className="text-xs font-normal text-muted-foreground tabular-nums">{items.length}</span>
          </h2>
          <div className="gallery-library-grid" data-library-group={featuredGroup.id}>{items.map(renderFeaturedCard)}</div>
        </section>
      )) : remaining.map(renderFeaturedCard)}
    </div> : <>
      <ToggleGroup size="sm" aria-label="组件类别" className="gallery-library-categories" value={[selection.group.id]}
        onValueChange={([next]) => { if (next) changeCategory(next); }}>
        {galleryLibraryGroups.map(({ id, label }) => (
          <ToggleGroupItem key={id} value={id}
            onClick={selection.anchor && selection.group.id === id && selection.anchor !== selection.group.anchor
              ? () => changeCategory(id) : undefined}>{label}</ToggleGroupItem>
        ))}
      </ToggleGroup>
      <div className="gallery-library-results" id={selection.anchor || undefined} aria-label={`${collectionLabel}样例`}
        role="region" tabIndex={selection.anchor ? -1 : undefined}>
        <LibraryResults entries={entries} search={url.search} />
      </div>
    </>}
  </section>;
}
