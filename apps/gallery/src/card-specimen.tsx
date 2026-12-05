import {
  Badge, Button, Card, CardAction, CardDescription, CardFooter, CardFrame, CardFrameAction,
  CardFrameDescription, CardFrameFooter, CardFrameHeader, CardFrameTitle, CardHeader, CardPanel, CardTitle,
  Checkbox, Empty, EmptyDescription, EmptyHeader, EmptyMedia, EmptyTitle, Field, FieldLabel,
  Frame, FrameDescription, FrameFooter, FrameHeader, FrameTitle, Input, Pagination,
  PaginationContent, PaginationItem, Table, TableBody, TableCell, TableFooter, TableHead, TableHeader,
  TableRow, Tabs, TabsList, TabsPanel, TabsTab, Textarea, useDataTable, type ColumnDef,
} from "@ole/ui";
import { Archive, ArrowDown, ArrowUp, ArrowUpDown, ExternalLink, Plus } from "lucide-react";
import { useState, useSyncExternalStore, type SubmitEvent } from "react";
import { galleryLocationChange, galleryLocationHref, readGalleryRoute, subscribeToGalleryLocation } from "./gallery-routes";
import { GallerySelect } from "./gallery-select";

const sourcesRoot = "https://coss.com/ui/r";

function ParticleSource({ id }: { id: string }) {
  return <Button size="xs" variant="ghost" className="w-fit self-start text-muted-foreground"
    render={<a href={`${sourcesRoot}/${id}.json`} target="_blank" rel="noreferrer" />}>
    COSS 原例 <code>{id}</code><ExternalLink aria-hidden="true" />
  </Button>;
}

const classes = { "g8-1": "八年级（1）班", "g8-2": "八年级（2）班", "g8-3": "八年级（3）班" };
const periods = { first: "周三第 2 节", second: "周三第 4 节", third: "周五第 3 节" };

function TeachingCard() {
  const [name, setName] = useState("一次函数随堂练习");
  const [classId, setClassId] = useState<keyof typeof classes>("g8-1");
  const [assignment, setAssignment] = useState("");

  function publish(event: SubmitEvent<HTMLFormElement>) {
    event.preventDefault();
    if (name.trim()) setAssignment(`已将「${name.trim()}」加入${classes[classId]}的课堂任务。`);
  }

  return <div className={cardSurface}>
      <form onSubmit={publish}>
        <Card render={<article />} data-coss-particle="p-card-1">
          <CardHeader>
            <CardTitle render={<h3 />}>发布课堂任务</CardTitle>
            <CardDescription>将练习加入指定班级的课堂活动。</CardDescription>
          </CardHeader>
          <CardPanel className="grid gap-4">
            <Field name="assignment"><FieldLabel>任务名称</FieldLabel>
              <Input value={name} required onChange={(event) => setName(event.target.value)} />
            </Field>
            <GallerySelect label="发布班级" showLabel options={classes} value={classId} onValueChange={setClassId} />
          </CardPanel>
          <CardFooter className="justify-end"><Button type="submit">加入课堂任务</Button></CardFooter>
        </Card>
      </form>
      {assignment && <p role="status" className="text-ui-meta text-muted-foreground">{assignment}</p>}
      <ParticleSource id="p-card-1" />
  </div>;
}

function ResourcesCard() {
  const [resources, setResources] = useState<string[]>([]);

  return <div className={cardSurface}>
      <CardFrame render={<section />} data-coss-particle="p-card-11">
        <CardFrameHeader>
          <CardFrameTitle render={<h3 />}>教学资料</CardFrameTitle>
          <CardFrameDescription>收集本次练习要用的示例。</CardFrameDescription>
          <CardFrameAction>
            <Button type="button" size="sm" variant="outline" onClick={() => setResources(["一次函数 · 课堂例题.pdf"])}
              disabled={resources.length > 0}><Plus aria-hidden="true" />加入示例</Button>
          </CardFrameAction>
        </CardFrameHeader>
        <Card><CardPanel>
          {resources.length ? <ul aria-label="已加入的教学资料" className="grid gap-2 text-ui-body">
            {resources.map((resource) => <li key={resource} className="flex flex-wrap items-center justify-between gap-2">
              <span>{resource}</span>
              <Button type="button" size="xs" variant="ghost" onClick={() => setResources([])}>移除示例</Button>
            </li>)}
          </ul> : <Empty className="min-w-0 p-3">
            <EmptyHeader><EmptyMedia variant="icon"><Archive aria-hidden="true" /></EmptyMedia>
              <EmptyTitle>还没有教学资料</EmptyTitle>
              <EmptyDescription>加入示例后，可在课堂任务前核对资料。</EmptyDescription>
            </EmptyHeader>
          </Empty>}
        </CardPanel></Card>
      </CardFrame>
      <ParticleSource id="p-card-11" />
  </div>;
}

const cardSurface = "mx-auto grid w-full min-w-0 max-w-lg content-start gap-3";

const scheduleLayouts = {
  "p-card-6": { label: "卡框 · 外置标题与操作", frame: "card", header: true, footer: true },
  "p-card-4": { label: "卡框 · 外置操作", frame: "card", header: false, footer: true },
  "p-card-5": { label: "卡框 · 外置标题", frame: "card", header: true, footer: false },
  "p-card-7": { label: "卡框 · 底边齐平", frame: "card", header: true, footer: true, flush: true },
  "p-card-8": { label: "框架 · 外置操作", frame: "frame", header: false, footer: true },
  "p-card-9": { label: "框架 · 外置标题", frame: "frame", header: true, footer: false },
  "p-card-10": { label: "框架 · 外置标题与操作", frame: "frame", header: true, footer: true },
} as const;
type ScheduleLayout = keyof typeof scheduleLayouts;
const scheduleLayoutOptions = Object.fromEntries(Object.entries(scheduleLayouts).map(([id, { label }]) => [id, label])) as Record<ScheduleLayout, string>;

function ScheduleCards({ layout, onLayoutChange }: { layout: ScheduleLayout; onLayoutChange: (layout: ScheduleLayout) => void }) {
  const [name, setName] = useState("八年级数学补测");
  const [period, setPeriod] = useState<keyof typeof periods>("first");
  const [saved, setSaved] = useState("");
  const recipe = scheduleLayouts[layout];
  const Wrapper = recipe.frame === "frame" ? Frame : CardFrame;
  const Header = recipe.frame === "frame" ? FrameHeader : CardFrameHeader;
  const Title = recipe.frame === "frame" ? FrameTitle : CardFrameTitle;
  const Description = recipe.frame === "frame" ? FrameDescription : CardFrameDescription;
  const Footer = recipe.frame === "frame" ? FrameFooter : CardFrameFooter;
  const description = "选择补测时段，供教务人员核对排考草稿。";
  const save = <Button type="submit">保存排考草稿</Button>;

  function saveSchedule(event: SubmitEvent<HTMLFormElement>) {
    event.preventDefault();
    if (name.trim()) setSaved(`已保存「${name.trim()}」，安排在${periods[period]}。`);
  }

  return <div className={cardSurface}>
    <GallerySelect label="排考卡片布局" showLabel options={scheduleLayoutOptions} value={layout} onValueChange={onLayoutChange} />
    <form onSubmit={saveSchedule}>
      <Wrapper data-coss-particle={layout}>
        {recipe.header && <Header><Title><h3>补测排考</h3></Title><Description>{description}</Description></Header>}
        <Card className={"flush" in recipe ? "rounded-b-none!" : undefined}>
          {!recipe.header && <CardHeader><CardTitle render={<h3 />}>补测排考</CardTitle>
            <CardDescription>{description}</CardDescription></CardHeader>}
          <CardPanel className="grid gap-4">
            <Field name="name"><FieldLabel>考试名称</FieldLabel>
              <Input value={name} required onChange={(event) => setName(event.target.value)} />
            </Field>
            <GallerySelect label="考试时段" showLabel options={periods} value={period} onValueChange={setPeriod} />
            {!recipe.footer && <div className="flex justify-end">{save}</div>}
          </CardPanel>
        </Card>
        {recipe.footer && <Footer className="flex justify-end">{save}</Footer>}
      </Wrapper>
    </form>
    {saved && <p role="status" className="text-ui-meta text-muted-foreground">{saved}</p>}
    <ParticleSource id={layout} />
  </div>;
}

const agentLayouts = { "p-card-2": "交给 Agent 核对", "p-card-3": "复核 Agent 提交" };
type AgentLayout = keyof typeof agentLayouts;

function AgentCards({ layout, onLayoutChange }: { layout: AgentLayout; onLayoutChange: (layout: AgentLayout) => void }) {
  const [resource, setResource] = useState("");
  const [check, setCheck] = useState("");
  const [note, setNote] = useState("请保留教材页码，并核对概念引用。");
  const [reviewed, setReviewed] = useState(false);

  return <div className={cardSurface}>
    <GallerySelect label="Agent 卡片布局" showLabel options={agentLayouts} value={layout} onValueChange={onLayoutChange} />
    {layout === "p-card-2" ? <>
      <form onSubmit={(event) => {
        event.preventDefault();
        if (resource.trim()) setCheck(`「${resource.trim()}」已加入待核对清单。`);
      }}>
        <Card data-coss-particle="p-card-2">
          <CardHeader>
            <CardTitle render={<h3 />}>交给 Agent 核对</CardTitle>
            <CardAction><Button type="button" size="xs" variant="ghost" onClick={() => setResource("七年级科学单元讲义")}>
              使用示例
            </Button></CardAction>
          </CardHeader>
          <CardPanel className="grid gap-4">
            <Field name="resource"><FieldLabel>资料名称</FieldLabel>
              <Input value={resource} required onChange={(event) => setResource(event.target.value)} />
            </Field>
            <Button type="submit" className="justify-self-end">加入待核对</Button>
          </CardPanel>
        </Card>
      </form>
      {check && <p role="status" className="text-ui-meta text-muted-foreground">{check}</p>}
    </> : <>
      <form onSubmit={(event) => { event.preventDefault(); if (note.trim()) setReviewed(true); }}>
        <Card data-coss-particle="p-card-3">
          <CardHeader className="border-b">
            <CardTitle render={<h3 />}>复核 Agent 提交</CardTitle>
            <CardDescription>保存教师给出的复核意见。</CardDescription>
          </CardHeader>
          <CardPanel>
            <Field name="review"><FieldLabel>复核意见</FieldLabel>
              <Textarea value={note} required onChange={(event) => { setNote(event.target.value); setReviewed(false); }} />
            </Field>
          </CardPanel>
          <CardFooter className="justify-end border-t"><Button type="submit" disabled={reviewed}>保存复核</Button></CardFooter>
        </Card>
      </form>
      {reviewed && <p role="status" className="text-ui-meta text-muted-foreground">复核意见已保存。</p>}
    </>}
    <ParticleSource id={layout} />
  </div>;
}

const tableLayouts = { "p-table-7": "普通清单", "p-table-6": "可选清单", "p-table-8": "排序与分页" };
type RecordsLayout = keyof typeof tableLayouts;
const records = [
  { id: "01", name: "八年级数学随堂练习", submitted: 43, state: "待复核" },
  { id: "02", name: "七年级科学探究记录", submitted: 39, state: "已归档" },
  { id: "03", name: "九年级英语阅读测验", submitted: 46, state: "待复核" },
  { id: "04", name: "八年级语文练笔", submitted: 41, state: "已归档" },
  { id: "05", name: "七年级数学课后作业", submitted: 37, state: "待复核" },
  { id: "06", name: "九年级科学实验报告", submitted: 44, state: "已归档" },
];
const columns: ColumnDef<(typeof records)[number]>[] = [
  { accessorKey: "name" }, { accessorKey: "state" }, { accessorKey: "submitted" },
];
const pageSizes = { "2": "每页 2 项", "4": "每页 4 项" };

function RecordsCard({ layout, onLayoutChange }: { layout: RecordsLayout; onLayoutChange: (layout: RecordsLayout) => void }) {
  const [sort, setSort] = useState<"none" | "ascending" | "descending">("none");
  const [pageSize, setPageSize] = useState<keyof typeof pageSizes>("2");
  const [page, setPage] = useState(0);
  const interactive = layout !== "p-table-7";
  const paged = layout === "p-table-8";
  const data = paged && sort !== "none" ? [...records].sort((a, b) =>
    sort === "ascending" ? a.submitted - b.submitted : b.submitted - a.submitted) : records;
  const table = useDataTable({ data, columns, getRowId: (row) => row.id });
  const allRows = table.getRowModel().rows;
  const size = Number(pageSize);
  const rows = paged ? allRows.slice(page * size, (page + 1) * size) : allRows;
  const pageCount = Math.ceil(allRows.length / size);
  const pageSelection = rows.filter((row) => row.getIsSelected()).length;
  const selection = table.getSelectedRowModel().rows.length;
  const SortIcon = sort === "ascending" ? ArrowUp : sort === "descending" ? ArrowDown : ArrowUpDown;

  return <div className="grid min-w-0 gap-3">
    <GallerySelect label="清单模式" showLabel options={tableLayouts} value={layout} onValueChange={(next) => {
      onLayoutChange(next);
      setPage(0);
    }} />
    <CardFrame data-coss-particle={layout}>
      <Table variant="card" aria-label="课堂作业归档清单">
        <TableHeader><TableRow>
          {interactive && <TableHead scope="col" className="w-10">
            <Checkbox aria-label="选择当前页全部记录" checked={pageSelection === rows.length}
              indeterminate={pageSelection > 0 && pageSelection < rows.length}
              onCheckedChange={(checked) => rows.forEach((row) => row.toggleSelected(checked))} />
          </TableHead>}
          <TableHead scope="col">课堂作业</TableHead>
          <TableHead scope="col">状态</TableHead>
          <TableHead scope="col" aria-sort={paged ? sort : undefined} className="text-end">
            {paged ? <Button size="xs" variant="ghost" onClick={() => {
              setSort(sort === "ascending" ? "descending" : "ascending");
              setPage(0);
            }}>提交人数<SortIcon aria-hidden="true" /></Button> : "提交人数"}
          </TableHead>
        </TableRow></TableHeader>
        <TableBody>{rows.map((row) => <TableRow key={row.id} data-state={interactive && row.getIsSelected() ? "selected" : undefined}>
          {interactive && <TableCell><Checkbox aria-label={`选择${row.original.name}`} checked={row.getIsSelected()}
            onCheckedChange={(checked) => row.toggleSelected(checked)} /></TableCell>}
          <TableCell className="whitespace-normal">{row.original.name}</TableCell>
          <TableCell><Badge variant={row.original.state === "已归档" ? "success" : "secondary"}>{row.original.state}</Badge></TableCell>
          <TableCell className="text-end tabular-nums">{row.original.submitted}</TableCell>
        </TableRow>)}</TableBody>
        {!paged && <TableFooter><TableRow>
          <TableCell colSpan={interactive ? 3 : 2}>{interactive ? <span role="status">已选 {selection} 项</span> : "提交总人数"}</TableCell>
          <TableCell className="text-end tabular-nums">{records.reduce((total, row) => total + row.submitted, 0)}</TableCell>
        </TableRow></TableFooter>}
      </Table>
      {paged && <CardFrameFooter className="flex flex-wrap items-center justify-between gap-2">
        <span role="status" className="text-ui-meta text-muted-foreground">第 {page + 1} / {pageCount} 页 · 已选 {selection} 项</span>
        <div className="flex flex-wrap items-center gap-2">
          <GallerySelect label="每页记录数" size="sm" options={pageSizes} value={pageSize} onValueChange={(value) => {
            setPageSize(value);
            setPage(0);
          }} />
          <Pagination aria-label="课堂作业清单分页" className="mx-0 w-auto"><PaginationContent>
            <PaginationItem><Button variant="outline" size="xs" disabled={page === 0} onClick={() => setPage(page - 1)}>上一页</Button></PaginationItem>
            <PaginationItem><Button variant="outline" size="xs" disabled={page + 1 >= pageCount} onClick={() => setPage(page + 1)}>下一页</Button></PaginationItem>
          </PaginationContent></Pagination>
        </div>
      </CardFrameFooter>}
    </CardFrame>
    <ParticleSource id={layout} />
  </div>;
}

const sceneDefaults = {
  teaching: "p-card-1", resources: "p-card-11", schedule: "p-card-6", agent: "p-card-2", records: "p-table-7",
} as const;
type CardScene = keyof typeof sceneDefaults;
type CardVariant = typeof sceneDefaults["teaching" | "resources"] | ScheduleLayout | AgentLayout | RecordsLayout;

function isScheduleLayout(value: string): value is ScheduleLayout {
  return Object.hasOwn(scheduleLayouts, value);
}

function isAgentLayout(value: string): value is AgentLayout {
  return Object.hasOwn(agentLayouts, value);
}

function isRecordsLayout(value: string): value is RecordsLayout {
  return Object.hasOwn(tableLayouts, value);
}

function cardVariant(value: string | null): CardVariant {
  if (value === null) return sceneDefaults.teaching;
  if (value === "p-card-1" || value === "p-card-11" || isScheduleLayout(value) || isAgentLayout(value) || isRecordsLayout(value)) return value;
  return sceneDefaults.teaching;
}

function cardScene(variant: CardVariant): CardScene {
  if (variant === "p-card-1") return "teaching";
  if (variant === "p-card-11") return "resources";
  if (isScheduleLayout(variant)) return "schedule";
  return isAgentLayout(variant) ? "agent" : "records";
}

export function CardSpecimen() {
  const href = useSyncExternalStore(subscribeToGalleryLocation, galleryLocationHref);
  const url = new URL(href);
  const route = readGalleryRoute(url);
  const ownRoute = (route.kind === "preview" || route.kind === "gallery" && route.view === "specimen") && route.entry.canonicalId === "card";
  const [localVariant, setLocalVariant] = useState<CardVariant>(sceneDefaults.teaching);
  const variant = ownRoute ? cardVariant(url.searchParams.get("variant")) : localVariant;

  function changeVariant(next: CardVariant) {
    if (!ownRoute) {
      setLocalVariant(next);
      return;
    }
    const current = new URL(window.location.href);
    if (current.searchParams.get("variant") === next) return;
    current.searchParams.set("variant", next);
    window.history.replaceState(window.history.state, "", current);
    window.dispatchEvent(new CustomEvent(galleryLocationChange, { detail: { focusOwner: "control" } }));
  }

  return <Tabs value={cardScene(variant)} className="mx-auto w-full min-w-0 max-w-4xl gap-4" data-card-specimen=""
    onValueChange={(next) => { if (typeof next === "string" && Object.hasOwn(sceneDefaults, next)) changeVariant(sceneDefaults[next as CardScene]); }}>
    <TabsList variant="underline" size="sm" aria-label="卡片场景" className="max-w-full flex-wrap justify-start">
      <TabsTab value="teaching">教学</TabsTab>
      <TabsTab value="resources">教学资料</TabsTab>
      <TabsTab value="schedule">学务排考</TabsTab>
      <TabsTab value="agent">Agent</TabsTab>
      <TabsTab value="records">作业清单</TabsTab>
    </TabsList>
    <TabsPanel value="teaching" className="min-w-0"><TeachingCard /></TabsPanel>
    <TabsPanel value="resources" className="min-w-0"><ResourcesCard /></TabsPanel>
    <TabsPanel value="schedule" className="min-w-0">
      <ScheduleCards layout={isScheduleLayout(variant) ? variant : sceneDefaults.schedule} onLayoutChange={changeVariant} />
    </TabsPanel>
    <TabsPanel value="agent" className="min-w-0">
      <AgentCards layout={isAgentLayout(variant) ? variant : sceneDefaults.agent} onLayoutChange={changeVariant} />
    </TabsPanel>
    <TabsPanel value="records" className="min-w-0">
      <RecordsCard layout={isRecordsLayout(variant) ? variant : sceneDefaults.records} onLayoutChange={changeVariant} />
    </TabsPanel>
  </Tabs>;
}
