import {
  Badge, Button, Card, CardHeader, CardPanel, Popover, PopoverPopup, PopoverTitle, PopoverTrigger,
  Skeleton, ToggleGroup, ToggleGroupItem,
} from "@ole/ui";
import { AgentMessage, AiMotionMatrix, StageArtifactShell } from "@ole/ui/ai";
import { ClipboardCheck, FileText } from "lucide-react";
import { useId, useState, type ReactNode } from "react";
import coordinateImage from "./fixtures/coordinate-example.png";
import { LoadingQueueDemo } from "./loading-states-demo";

type Resource = { title: string; kind: string; thumbnail?: string; preview: ReactNode };

const resources: Resource[] = [
  {
    title: "一次函数坐标图",
    kind: "图片",
    thumbnail: coordinateImage,
    preview: (
      <img src={coordinateImage} alt="坐标平面上的上升直线经过 A、B、C 三点"
        width={480} height={240} className="h-auto w-full rounded-sm" />
    ),
  },
  {
    title: "一次函数课堂讲义",
    kind: "讲义",
    preview: <p>在直线 y = kx + b 上，k 表示横坐标每增加 1 时函数值的变化量。令 x = 0，可得到直线与纵轴的交点 (0, b)。</p>,
  },
  {
    title: "一次函数课后练习",
    kind: "练习单 · 3 题",
    preview: (
      <ol className="list-decimal space-y-1 ps-5">
        <li>找出 y = 2x − 3 的纵轴截距。</li>
        <li>计算 y = 2x − 3 与 y = x + 1 的交点。</li>
        <li>比较两条直线的斜率，并说明哪条更陡。</li>
      </ol>
    ),
  },
];

const panelClass =
  "@container mx-auto w-full min-w-0 max-w-lg rounded-(--ole-radius-floating) border-border p-4 shadow-(--ole-shadow-tooltip) sm:p-5";
const thumbnailClass = "size-10 rounded-md";
const actionClass = "h-7 w-14";

function ResourcePreview({ resource }: { resource: Resource }) {
  return (
    <Popover>
      <PopoverTrigger aria-label={`预览${resource.title}`}
        render={<Button variant="outline" size="xs" className={actionClass} />}>
        预览
      </PopoverTrigger>
      <PopoverPopup align="end" className="w-72 max-w-(--available-width)">
        <PopoverTitle className="mb-2 text-ui-action">{resource.title}</PopoverTitle>
        <div className="text-ui-body">{resource.preview}</div>
      </PopoverPopup>
    </Popover>
  );
}

function ResourceListDemo() {
  const [loading, setLoading] = useState(false);
  const headingId = useId();
  const listId = useId();

  return (
    <Card render={<section />} aria-labelledby={headingId} data-stage-specimen="" data-visual-scope="component"
      data-skeleton-specimen="resources" className={panelClass}>
      <header className="grid items-center justify-items-start gap-x-3 gap-y-2 border-b border-border pb-3 @min-[14rem]:grid-cols-[minmax(0,1fr)_auto]">
        <div className="min-w-0">
          <h3 id={headingId} className="text-ui-action font-semibold">教学资源</h3>
          <p role="status" aria-atomic="true" className="mt-0.5 flex min-h-4 items-center gap-1.5 text-ui-meta text-muted-foreground">
            {loading && <AiMotionMatrix state="retrieving" size="sm" shape="rounded" />}
            <span>{loading ? "正在读取资源…" : `共 ${resources.length} 项资源`}</span>
          </p>
        </div>
        <Button size="sm" aria-controls={listId} className="w-24" onClick={() => setLoading(!loading)}>
          {loading ? "显示结果" : "演示读取"}
        </Button>
      </header>
      <ul id={listId} role="list" aria-label="教学资源列表" aria-busy={loading} className="divide-y divide-border">
        {resources.map((resource) => (
          <li key={resource.title} aria-hidden={loading || undefined}
            className="grid min-h-14 grid-cols-[auto_minmax(0,1fr)_auto] items-center gap-3 py-2">
            {loading ? (
              <>
                <Skeleton className={thumbnailClass} />
                <div className="grid min-w-0 gap-0.5">
                  <Skeleton className="my-0.5 h-4 w-4/5 max-w-40" />
                  <Skeleton className="my-0.5 h-3 w-2/5 max-w-20" />
                </div>
                <Skeleton className={`rounded-md ${actionClass}`} />
              </>
            ) : (
              <>
                {resource.thumbnail ? (
                  <img src={resource.thumbnail} alt="" className={`bg-muted object-contain ${thumbnailClass}`} />
                ) : (
                  <div className={`grid place-items-center bg-muted text-muted-foreground ${thumbnailClass}`}>
                    <FileText aria-hidden="true" className="size-4" />
                  </div>
                )}
                <div className="grid min-w-0 gap-0.5">
                  <p className="truncate text-ui-body font-medium leading-5">{resource.title}</p>
                  <p className="truncate text-ui-meta leading-4 text-muted-foreground">{resource.kind}</p>
                </div>
                <ResourcePreview resource={resource} />
              </>
            )}
          </li>
        ))}
      </ul>
    </Card>
  );
}

// In these fixed previews the hidden line preserves the final text's wrapping at every width.
function PreviewText({ loading, children, className, inBubble = false }: {
  loading: boolean; children: ReactNode; className?: string; inBubble?: boolean;
}) {
  return <div className={`relative min-w-0 ${className ?? ""}`}>
    <div className={loading ? "invisible" : undefined}>{children}</div>
    {loading && <Skeleton animated={!inBubble}
      className={`absolute inset-x-0 top-1/2 h-[0.65em] -translate-y-1/2 ${inBubble ? "bg-background" : ""}`} />}
  </div>;
}

function ConversationPreview({ loading }: { loading: boolean }) {
  return <Card className="gap-5 rounded-xl border-border p-4 sm:p-5">
    <AgentMessage align="end" userBubbleTone={loading ? "neutral" : "magenta"} aria-label="教师">
      <PreviewText loading={loading} inBubble>帮我复习一次函数。</PreviewText>
    </AgentMessage>
    <AgentMessage aria-label="助手">
      <PreviewText loading={loading} className="w-fit">可以先比较两条直线的斜率。</PreviewText>
      <PreviewText loading={loading} className="w-fit">斜率越大，直线上升越快。</PreviewText>
    </AgentMessage>
  </Card>;
}

function ArtifactPreview({ loading }: { loading: boolean }) {
  return <StageArtifactShell ariaLabel="备课清单" status={loading ? "unsynced" : "synced"}
    statusLabel={loading ? "读取中" : "已同步"}
    header={<StageArtifactShell.Header icon={loading ? <Skeleton className="size-4" /> : <ClipboardCheck className="size-4" />}>
      <PreviewText loading={loading} className="text-sm font-semibold leading-snug"><h3>一次函数备课清单</h3></PreviewText>
      <PreviewText loading={loading} className="w-fit text-xs text-muted-foreground">共 2 项</PreviewText>
    </StageArtifactShell.Header>}
    footer={<StageArtifactShell.Footer>
      <PreviewText loading={loading} className="text-ui-meta text-muted-foreground">讲评课 · 版本 1</PreviewText>
    </StageArtifactShell.Footer>}>
    <StageArtifactShell.Body>
      <ol className="grid list-decimal gap-2.5 ps-5 text-ui-body">
        {["回顾斜率与截距", "比较两条直线的变化趋势"].map((item) =>
          <li key={item} className={`rounded-xl bg-muted/35 px-3 py-2 ${loading ? "marker:text-transparent" : ""}`}>
            <PreviewText loading={loading} className="w-fit">{item}</PreviewText>
          </li>)}
      </ol>
    </StageArtifactShell.Body>
  </StageArtifactShell>;
}

const questionOptions = ["−3", "−2", "2", "3"];

function QuestionPreview({ loading }: { loading: boolean }) {
  return <Card render={<article />} aria-label="课堂题卡" className="rounded-xl border-border">
    <CardHeader className="gap-3 px-4 pt-4 sm:px-5">
      <div className="flex items-center gap-3 text-ui-meta text-muted-foreground">
        <Badge variant="secondary" className="rounded-full">
          <span className={loading ? "invisible" : undefined}>单选题</span>
        </Badge>
        <PreviewText loading={loading}>3 分</PreviewText>
      </div>
      <PreviewText loading={loading} className="w-fit text-ui-action font-semibold">
        <h3>直线 y = 2x − 3 的纵截距是多少？</h3>
      </PreviewText>
    </CardHeader>
    <CardPanel className="px-4 pb-4 sm:px-5">
      <ul role="list" aria-label="选项" className="grid grid-cols-2 gap-2 text-ui-body tabular-nums">
        {questionOptions.map((option, index) => <li key={option} className="flex items-center gap-3 rounded-md bg-muted/35 px-2.5 py-2">
          {loading ? <Skeleton className="size-6" /> :
            <span className="grid size-6 place-items-center rounded-md bg-muted font-mono text-ui-meta">{"ABCD"[index]}</span>}
          <PreviewText loading={loading}>{option}</PreviewText>
        </li>)}
      </ul>
    </CardPanel>
  </Card>;
}

const alignmentPreviews = {
  conversation: { title: "Agent 对话", Preview: ConversationPreview },
  artifact: { title: "制品卡片", Preview: ArtifactPreview },
  question: { title: "课堂题卡", Preview: QuestionPreview },
};
type AlignmentState = keyof typeof alignmentPreviews;

function AlignmentDemo({ state }: { state: AlignmentState }) {
  const [loading, setLoading] = useState(true);
  const id = useId();
  const { title, Preview } = alignmentPreviews[state];
  return <section aria-label={title} data-stage-specimen="" data-visual-scope="component" data-skeleton-specimen={state}
    className="mx-auto grid w-full min-w-0 max-w-lg gap-4">
    <ToggleGroup variant="segmented" size="sm" aria-label={`${title}显示状态`}
      value={[loading ? "loading" : "ready"]} onValueChange={([value]) => { if (value) setLoading(value === "loading"); }}>
      <ToggleGroupItem value="loading" aria-controls={id}>加载占位</ToggleGroupItem>
      <ToggleGroupItem value="ready" aria-controls={id}>加载完成</ToggleGroupItem>
    </ToggleGroup>
    <div id={id} aria-busy={loading}>
      <div aria-hidden={loading || undefined}><Preview loading={loading} /></div>
    </div>
  </section>;
}

export default function SkeletonSpecimen({ state }: { state: string }) {
  if (state === "conversation" || state === "artifact" || state === "question") return <AlignmentDemo key={state} state={state} />;
  if (state !== "queue") return <ResourceListDemo />;
  return (
    <Card render={<section />} aria-label="批阅队列" data-stage-specimen="" data-visual-scope="component"
      data-skeleton-specimen="queue" className={panelClass}>
      <LoadingQueueDemo />
    </Card>
  );
}
