import { CodeId, NumericText, Skeleton, ToggleGroup, ToggleGroupItem } from "@ole/ui";
import { useId, useState } from "react";

const tray = "min-w-0 rounded-xl bg-(--ole-surface-layer-0) p-4 sm:p-5";
const muted = "text-xs leading-5 text-(--ole-text-secondary)";
const resources = [
  ["01", "一次函数的课堂笔记", "讲义", 8],
  ["02", "坐标与图像", "练习", 4],
  ["03", "整理与回顾", "摘要", 2],
] as const;

function Shapes({ animated }: { animated: boolean }) {
  return <div className={tray} data-shape-example={animated ? "shimmer" : "static"}>
    <h4 className="mb-1 text-sm font-medium">{animated ? "默认扫光" : "静态降级"}</h4>
    <p className={muted}>{animated ? "随系统动态偏好显示" : "停用动效，保留形态"}</p>
    <div aria-hidden="true" className="mt-5 grid min-w-0 gap-4">
      <div className="flex items-center gap-3"><Skeleton animated={animated} className="size-9 shrink-0 rounded-full" />
        <div className="grid min-w-0 flex-1 gap-2"><Skeleton animated={animated} className="h-3 w-4/5" /><Skeleton animated={animated} className="h-2 w-1/2" /></div>
      </div>
      <Skeleton animated={animated} className="h-16 w-full rounded-lg" />
      <div className="grid gap-2"><Skeleton animated={animated} className="h-2.5 w-11/12" /><Skeleton animated={animated} className="h-2.5 w-3/5" /></div>
    </div>
  </div>;
}

function ListDemo() {
  const [loading, setLoading] = useState(true);
  const id = useId();
  return <>
    <span className="sr-only" role="status">{loading ? "正在加载资料列表" : ""}</span>
    <div className={tray} data-list-paper="">
      <ul id={id} aria-label="资料列表" aria-busy={loading}>
        {resources.map(([number, title, kind, pages]) => <li key={number} aria-hidden={loading || undefined}
          className="grid min-h-16 grid-cols-[auto_minmax(0,1fr)_auto] items-center gap-3">
          <div className="grid size-9 place-items-center">
            {loading ? <Skeleton className="size-9 rounded-lg" /> : <span className="grid size-9 place-items-center rounded-lg bg-(--ole-surface-layer-2) text-xs font-medium"><CodeId variant="plain">{number}</CodeId></span>}
          </div>
          <div className="grid min-w-0 content-center gap-0.5">
            <div data-row-title="" className="flex h-5 min-w-0 items-center">{loading ? <Skeleton className="h-3 w-4/5 max-w-36" /> : <span className="truncate text-sm font-medium">{title}</span>}</div>
            <div className="flex h-4 items-center">{loading ? <Skeleton className="h-2 w-12" /> : <span className={muted}>{kind}</span>}</div>
          </div>
          <div className="flex w-9 justify-end">{loading ? <Skeleton className="h-2.5 w-8" /> : <NumericText className={muted} unit="页">{pages}</NumericText>}</div>
        </li>)}
      </ul>
    </div>
    <footer role="group" aria-label="演示控制" className="flex flex-wrap items-center justify-between gap-2 text-(--ole-text-secondary)">
      <span className="text-xs">演示状态</span>
      <ToggleGroup variant="segmented" size="sm" aria-label="列表显示状态" value={[loading ? "loading" : "ready"]}
        onValueChange={([value]) => { if (value) setLoading(value === "loading"); }}>
        <ToggleGroupItem value="loading" aria-controls={id}>加载占位</ToggleGroupItem>
        <ToggleGroupItem value="ready" aria-controls={id}>加载完成</ToggleGroupItem>
      </ToggleGroup>
    </footer>
  </>;
}

export default function SkeletonSpecimen({ state }: { state: string }) {
  const list = state === "queue";
  return <section data-stage-specimen="" data-visual-scope="component" data-skeleton-specimen={list ? "queue" : "shapes"}
    aria-label={list ? "列表占位与切换" : "基础形态与动效"}
    className="mx-auto grid w-full min-w-0 max-w-xl gap-4 rounded-xl bg-(--ole-surface-layer-1) p-4 text-(--ole-text-primary) sm:p-6">
    <header><h3 className="text-base font-medium">{list ? "资料列表" : "基础形态与动效"}</h3>
      <p className={muted}>{list ? "三条资料，占位与内容共用同一行布局。" : "文本行、标题行、头像与内容块共用一个骨架原语。"}</p>
    </header>
    {list ? <ListDemo /> : <div className="@container"><div className="grid gap-3 @sm:grid-cols-2">
      <Shapes animated /><Shapes animated={false} />
    </div></div>}
  </section>;
}
