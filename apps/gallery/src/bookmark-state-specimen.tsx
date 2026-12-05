import { Button, Empty, EmptyContent, EmptyDescription, EmptyHeader, EmptyMedia, EmptyTitle, Tabs, TabsList, TabsPanel, TabsTab, Toggle } from "@ole/ui";
import { Bookmark, ChartNoAxesCombined, FileText, ListChecks } from "lucide-react";
import { useId, useLayoutEffect, useRef, useState } from "react";

const resources = [
  {
    id: "graph-slope",
    title: "从图像读出斜率",
    details: "随堂练习 · 6 道题",
    icon: ChartNoAxesCombined,
  },
  {
    id: "taxi-fare",
    title: "用一次函数比较打车费用",
    details: "课堂讲义 · 2 页",
    icon: FileText,
  },
  {
    id: "exit-ticket",
    title: "一次函数课末自测",
    details: "题卡 · 3 道题",
    icon: ListChecks,
  },
] as const;

type Resource = (typeof resources)[number];
type ResourceId = Resource["id"];
type ResourceTab = "all" | "saved";

function ResourceList({ items, label, savedIds, onBookmarkChange, buttons }: {
  items: readonly Resource[];
  label: string;
  savedIds: ReadonlySet<ResourceId>;
  onBookmarkChange: (resource: Resource, pressed: boolean) => void;
  buttons?: Map<ResourceId, HTMLButtonElement>;
}) {
  return (
    <ul aria-label={label} className="divide-y divide-border">
      {items.map((resource) => {
        const { id, title, details, icon: ResourceIcon } = resource;
        const pressed = savedIds.has(id);

        return (
          <li key={id} className="grid grid-cols-[minmax(0,1fr)_auto] items-center gap-x-3 px-3 py-2 sm:px-4">
            <div className="flex min-w-0 items-center gap-3">
              <span className="hidden size-9 shrink-0 place-items-center rounded-md border border-border bg-muted text-muted-foreground sm:grid">
                <ResourceIcon aria-hidden="true" className="size-4" />
              </span>
              <div className="min-w-0">
                <h4 className="text-ui-body font-medium wrap-anywhere">{title}</h4>
                <p className="text-ui-meta text-muted-foreground tabular-nums">{details}</p>
              </div>
            </div>
            <Toggle
              type="button"
              variant="outline"
              size="sm"
              pressed={pressed}
              onPressedChange={(next) => onBookmarkChange(resource, next)}
              aria-label={`收藏「${title}」`}
              className="gap-1.5 px-2 motion-reduce:transition-none"
              ref={buttons ? (button) => {
                if (button) buttons.set(id, button);
                else buttons.delete(id);
              } : undefined}
            >
              <Bookmark aria-hidden="true" fill={pressed ? "currentColor" : "none"}
                className="size-4 transition-[fill] duration-[var(--ole-motion-duration-fast)] motion-reduce:transition-none" />
              <span aria-hidden="true" className="min-w-[3em] text-center">{pressed ? "已收藏" : "收藏"}</span>
            </Toggle>
          </li>
        );
      })}
    </ul>
  );
}

export function BookmarkStateSpecimen() {
  const titleId = useId();
  const [tab, setTab] = useState<ResourceTab>("all");
  const [savedIds, setSavedIds] = useState<ReadonlySet<ResourceId>>(() => new Set(["taxi-fare"]));
  const [announcement, setAnnouncement] = useState("");
  const savedResources = resources.filter(({ id }) => savedIds.has(id));
  const savedButtons = useRef(new Map<ResourceId, HTMLButtonElement>());
  const allResourcesTab = useRef<HTMLButtonElement>(null);
  const browseButton = useRef<HTMLButtonElement>(null);
  const nextFocus = useRef<ResourceId | "browse" | null>(null);

  useLayoutEffect(() => {
    const target = nextFocus.current;
    nextFocus.current = null;
    if (target === "browse") browseButton.current?.focus();
    else if (target) savedButtons.current.get(target)?.focus();
  }, [savedIds]);

  function changeBookmark(resource: Resource, pressed: boolean, source: ResourceTab) {
    if (source === "saved" && !pressed) {
      const button = savedButtons.current.get(resource.id);
      if (button && button.ownerDocument.activeElement === button) {
        const index = savedResources.findIndex(({ id }) => id === resource.id);
        nextFocus.current = (savedResources[index + 1] ?? savedResources[index - 1])?.id ?? "browse";
      }
    }

    setSavedIds((current) => {
      const updated = new Set(current);
      if (pressed) updated.add(resource.id);
      else updated.delete(resource.id);
      return updated;
    });
    setAnnouncement(`${pressed ? "已收藏" : "已取消收藏"}「${resource.title}」`);
  }

  return (
    <section aria-labelledby={titleId} data-stage-specimen="" data-visual-scope="component" data-bookmark-state-specimen=""
      className="mx-auto w-full min-w-0 max-w-2xl rounded-(--ole-radius-floating) border border-border bg-card text-card-foreground">
      <header className="px-3 py-2.5 sm:px-4">
        <h3 id={titleId} className="text-ui-title font-semibold">备课资源</h3>
        <p className="text-ui-meta text-muted-foreground">八年级数学 · 一次函数</p>
      </header>
      <Tabs value={tab} onValueChange={(next) => setTab(next)} className="gap-0">
        <div className="border-y border-border px-3 py-1.5 sm:px-4">
          <TabsList aria-label="备课资源视图" size="sm">
            <TabsTab value="all" ref={allResourcesTab}>全部资源</TabsTab>
            <TabsTab value="saved">
              我的收藏 <span className="w-[1ch] text-center text-ui-meta tabular-nums">{savedResources.length}</span>
            </TabsTab>
          </TabsList>
        </div>
        <TabsPanel value="all" className="min-w-0">
          <ResourceList label="全部资源" items={resources} savedIds={savedIds}
            onBookmarkChange={(resource, pressed) => changeBookmark(resource, pressed, "all")} />
        </TabsPanel>
        <TabsPanel value="saved" className="min-w-0">
          {savedResources.length > 0 ? (
            <ResourceList label="我的收藏" items={savedResources} savedIds={savedIds} buttons={savedButtons.current}
              onBookmarkChange={(resource, pressed) => changeBookmark(resource, pressed, "saved")} />
          ) : (
            <Empty className="gap-3 px-3 py-5 md:py-5">
              <EmptyHeader>
                <EmptyMedia className="mb-2 text-muted-foreground"><Bookmark aria-hidden="true" className="size-5" /></EmptyMedia>
                <EmptyTitle className="text-ui-body">还没有收藏</EmptyTitle>
                <EmptyDescription className="text-ui-meta">收藏常用的讲义和练习，备课时可从这里找到。</EmptyDescription>
              </EmptyHeader>
              <EmptyContent>
                <Button ref={browseButton} size="sm" variant="outline" onClick={() => {
                  setTab("all");
                  allResourcesTab.current?.focus();
                }}>浏览全部资源</Button>
              </EmptyContent>
            </Empty>
          )}
        </TabsPanel>
      </Tabs>
      <p role="status" className="sr-only">{announcement}</p>
    </section>
  );
}
