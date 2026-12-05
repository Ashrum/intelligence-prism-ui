import {
  Button, Card, CardAction, CardDescription, CardFooter, CardFrame, CardFrameAction,
  CardFrameDescription, CardFrameFooter, CardFrameHeader, CardFrameTitle, CardHeader, CardPanel, CardTitle,
  Empty, EmptyDescription, EmptyHeader, EmptyMedia, EmptyTitle, Field, FieldLabel,
  Frame, FrameDescription, FrameFooter, FrameHeader, FrameTitle, Input, Tabs, TabsList, TabsPanel, TabsTab, Textarea,
} from "@ole/ui";
import { Archive, ExternalLink, Minus, Plus } from "lucide-react";
import { useState, useSyncExternalStore, type SubmitEvent } from "react";
import { stageOptions, stageOptionsUrl } from "./b-stage-routes";
import { ClassworkRecordsTable } from "./classwork-records-table";
import { cardSceneDefaults, cardSceneForVariant, cardSceneLabels, isCardScene, type CardVariant } from "./card-variants";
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
const cardSurface = "mx-auto grid w-full min-w-0 max-w-lg content-start gap-3";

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
      <Card render={<article />} data-coss-particle="p-card-1" data-stage-specimen="">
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
  const [included, setIncluded] = useState(false);
  const ActionIcon = included ? Minus : Plus;

  return <div className={cardSurface}>
    <CardFrame render={<section />} data-coss-particle="p-card-11" data-stage-specimen="">
      <CardFrameHeader>
        <CardFrameTitle render={<h3 />}>教学资料</CardFrameTitle>
        <CardFrameDescription>收集本次练习要用的示例。</CardFrameDescription>
        <CardFrameAction>
          <Button type="button" size="sm" variant="outline" onClick={() => setIncluded((current) => !current)}>
            <ActionIcon aria-hidden="true" />{included ? "移除示例" : "加入示例"}
          </Button>
        </CardFrameAction>
      </CardFrameHeader>
      <Card><CardPanel>
        {included ? <ul aria-label="已加入的教学资料" className="text-ui-body">
          <li>一次函数 · 课堂例题.pdf</li>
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
      <Wrapper data-coss-particle={layout} data-stage-specimen="">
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
        {recipe.footer && <Footer className="relative flex justify-end">{save}</Footer>}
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
        <Card data-coss-particle="p-card-2" data-stage-specimen="">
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
        <Card data-coss-particle="p-card-3" data-stage-specimen="">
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

function isScheduleLayout(value: string): value is ScheduleLayout {
  return Object.hasOwn(scheduleLayouts, value);
}

function isAgentLayout(value: string): value is AgentLayout {
  return Object.hasOwn(agentLayouts, value);
}

function CardVariantContent({ variant, onVariantChange }: { variant: CardVariant; onVariantChange: (next: CardVariant) => void }) {
  if (variant === "p-card-1") return <TeachingCard />;
  if (variant === "p-card-11") return <ResourcesCard />;
  if (isScheduleLayout(variant)) return <ScheduleCards layout={variant} onLayoutChange={onVariantChange} />;
  if (isAgentLayout(variant)) return <AgentCards layout={variant} onLayoutChange={onVariantChange} />;
  return <div className="grid min-w-0 gap-3">
    <ClassworkRecordsTable layout={variant} onLayoutChange={onVariantChange} />
    <ParticleSource id={variant} />
  </div>;
}

export function CardSpecimen({ state }: { state?: string } = {}) {
  const href = useSyncExternalStore(subscribeToGalleryLocation, galleryLocationHref);
  const url = new URL(href);
  const route = readGalleryRoute(url);
  const ownRoute = (route.kind === "stage" || route.kind === "preview" || route.kind === "gallery" && route.view === "specimen") &&
    route.entry.canonicalId === "card";
  const controlledScene = isCardScene(state) ? state : undefined;
  const [localVariant, setLocalVariant] = useState<CardVariant>(cardSceneDefaults.teaching);
  const urlOptions = ownRoute ? stageOptions("card", url) : undefined;
  const urlScene = isCardScene(urlOptions?.state) ? urlOptions.state : undefined;
  const requested = ownRoute ? urlOptions?.variant : localVariant;
  const scene = controlledScene ?? urlScene ?? cardSceneForVariant(localVariant);
  const variant = requested && cardSceneForVariant(requested) === scene ? requested : cardSceneDefaults[scene];

  function changeVariant(next: CardVariant) {
    if (!ownRoute) {
      setLocalVariant(next);
      return;
    }
    const current = new URL(window.location.href);
    const nextUrl = stageOptionsUrl(current, "card", { ...stageOptions("card", current), state: cardSceneForVariant(next), variant: next });
    if (nextUrl.href === current.href) return;
    window.history.replaceState(window.history.state, "", nextUrl);
    window.dispatchEvent(new CustomEvent(galleryLocationChange, { detail: { focusOwner: "control" } }));
  }

  const content = <CardVariantContent variant={variant} onVariantChange={changeVariant} />;
  if (controlledScene) return <div className="mx-auto w-full min-w-0 max-w-4xl" data-card-specimen="">{content}</div>;

  return <Tabs value={scene} className="mx-auto w-full min-w-0 max-w-4xl gap-4" data-card-specimen=""
    onValueChange={(next) => { if (isCardScene(next)) changeVariant(cardSceneDefaults[next]); }}>
    <TabsList variant="underline" size="sm" aria-label="卡片场景" className="max-w-full flex-wrap justify-start">
      {Object.entries(cardSceneLabels).map(([id, label]) => <TabsTab key={id} value={id}>{label}</TabsTab>)}
    </TabsList>
    {Object.keys(cardSceneLabels).map((id) => <TabsPanel key={id} value={id} className="min-w-0">
      {scene === id && content}
    </TabsPanel>)}
  </Tabs>;
}
