import { Button, Popover, PopoverPopup, PopoverTitle, PopoverTrigger, Skeleton } from "@ole/ui";
import { FileText } from "lucide-react";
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
  "mx-auto w-full min-w-0 max-w-lg rounded-(--ole-radius-floating) border border-border bg-card p-4 text-card-foreground sm:p-5";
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
    <section aria-labelledby={headingId} data-stage-specimen="" data-visual-scope="component" data-skeleton-specimen="resources"
      className={panelClass}>
      <header className="flex flex-wrap items-center justify-between gap-x-3 gap-y-2 border-b border-border pb-3">
        <div className="min-w-0">
          <h3 id={headingId} className="text-ui-action font-semibold">教学资源</h3>
          <p role="status" aria-atomic="true" className="text-ui-meta text-muted-foreground">
            {loading ? "正在读取资源…" : `共 ${resources.length} 项资源`}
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
    </section>
  );
}

export default function SkeletonSpecimen({ state }: { state: string }) {
  if (state !== "queue") return <ResourceListDemo />;
  return (
    <section aria-label="批阅队列" data-stage-specimen="" data-visual-scope="component" data-skeleton-specimen="queue"
      className={panelClass}>
      <LoadingQueueDemo />
    </section>
  );
}

export function SkeletonMiniature() {
  return (
    <div className="grid w-full max-w-56 gap-2.5 rounded-md border border-border bg-card p-3" aria-hidden="true">
      {resources.map(({ title }) => (
        <div key={title} className="grid grid-cols-[auto_minmax(0,1fr)_auto] items-center gap-2">
          <Skeleton animated={false} className="size-6 rounded-md" />
          <div className="grid gap-1.5">
            <Skeleton animated={false} className="h-2 w-4/5" />
            <Skeleton animated={false} className="h-1.5 w-1/2" />
          </div>
          <Skeleton animated={false} className="h-4 w-8" />
        </div>
      ))}
    </div>
  );
}
