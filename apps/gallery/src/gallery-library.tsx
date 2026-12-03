import { Button, Card, CardDescription, CardTitle, Skeleton, ToggleGroup, ToggleGroupItem } from "@ole/ui";
import { Maximize2 } from "lucide-react";
import { lazy, Suspense, useEffect, useId, useLayoutEffect, useRef, useState, type ComponentType, type ReactNode } from "react";
import type { GalleryDisplay } from "./gallery-embedded";
import { useGalleryNavigation } from "./gallery-filters";
import { EmptyGalleryResults } from "./gallery-index";
import {
  AnswerPreview, ApprovalPreview, AttachmentPreview, ExternalLinkPreview, FieldsPreview, PaperPreview,
  StatusPreview, TeachingInputPreview,
} from "./gallery-library-previews";
import { galleryAnchor, galleryRouteGroups, specimenHref, type GalleryEntry } from "./gallery-routes";
import "./gallery-library.css";

const ColdPreview = lazy(() => import("./gallery-library-secondary-previews"));
const featured = [
  "ai-teaching-input", "ai-external-link", "controls", "ai-generation-approval", "focus",
  "ai-streamed-answer", "ai-original-attachment", "status-labels",
];

type LibraryDisplay = GalleryDisplay & {
  renderHomeSample: (entry: GalleryEntry, standalone?: boolean) => ReactNode;
};
const immediatePreviews: Readonly<Partial<Record<string, ComponentType>>> = {
  "ai-teaching-input": TeachingInputPreview,
  "ai-external-link": ExternalLinkPreview,
  focus: PaperPreview,
  controls: FieldsPreview,
  "ai-generation-approval": ApprovalPreview,
  "ai-streamed-answer": AnswerPreview,
  "ai-original-attachment": AttachmentPreview,
  "status-labels": StatusPreview,
};
const featuredCopy: Readonly<Partial<Record<string, { title?: string; description: string }>>> = {
  "ai-teaching-input": { title: "教学输入与草稿", description: "撰写教学指令，发送前保留可编辑的草稿。" },
  "ai-external-link": { title: "站外链接确认", description: "从 Agent 的消息打开站外资料前，先核对目标。" },
  focus: { title: "PaperStage", description: "在固定浅色纸面上阅读试卷，用标尺定位原文。" },
  controls: { title: "按钮与字段", description: "在同一表单中编辑字段、重置和保存。" },
  "ai-generation-approval": { title: "生成进度与审批", description: "教师可在继续生成前批准或拒绝操作。" },
  "ai-streamed-answer": { title: "长回答与代码", description: "让教学解释和代码片段在消息中保持各自的阅读层次。" },
  "ai-original-attachment": { title: "消息附件与预览", description: "从对话中核对附件名称和原件版本。" },
  "status-labels": { title: "状态标签", description: "用标签区分待核验、已通过和需重试等状态。" },
};
const rankedEntries = galleryRouteGroups.flatMap(({ entries }) => entries);
const featureRank = (id: string) => featured.includes(id) ? featured.indexOf(id) : featured.length;
rankedEntries.sort((a, b) => featureRank(a.canonicalId) - featureRank(b.canonicalId));

type LibraryCategory = { anchor: string; label: string; groupId?: string; ids?: ReadonlySet<string> };
const allCategory: LibraryCategory = { anchor: "", label: "全部" };
const controlsCategory: LibraryCategory = { anchor: "library-basic-controls", label: "基础控件", ids: new Set([
  "controls", "navigation-buttons", "searchable-picker", "sliders", "date-picker", "tags-input", "editable", "file-upload",
]) };
const libraryCategories: LibraryCategory[] = [
  allCategory,
  ...galleryRouteGroups.flatMap(({ anchor, id, label }) => {
    const category = { anchor, label, groupId: id };
    return id === "foundations" ? [category, controlsCategory] : [category];
  }),
];

function useNearStage() {
  const ref = useRef<HTMLDivElement>(null);
  const [visible, setVisible] = useState(false);
  useEffect(() => {
    const target = ref.current;
    if (!target) return;
    if (typeof IntersectionObserver === "undefined") {
      setVisible(true);
      return;
    }
    const observer = new IntersectionObserver(([entry]) => {
      if (entry) setVisible(entry.isIntersecting);
    }, { rootMargin: "200px 0px" });
    observer.observe(target);
    return () => observer.disconnect();
  }, []);
  return { ref, visible };
}

function DeferredLibraryPreview({ entry, ...display }: LibraryDisplay & { entry: GalleryEntry }) {
  const { ref, visible } = useNearStage();
  const [focused, setFocused] = useState(false);
  const placeholder = <Skeleton aria-hidden="true" className="gallery-library-preview-placeholder" />;
  return <div ref={ref} className="gallery-library-deferred"
    onFocus={() => setFocused(true)} onBlur={(event) => {
      if (!event.currentTarget.contains(event.relatedTarget)) setFocused(false);
    }}>
    {visible || focused ? <Suspense fallback={placeholder}><ColdPreview entry={entry} {...display} /></Suspense> : placeholder}
  </div>;
}

function LibraryCard({ entry, ...display }: LibraryDisplay & { entry: GalleryEntry }) {
  const { canonicalId, example } = entry;
  const titleId = useId();
  const { title = example.label, description = example.action } = featuredCopy[canonicalId] ?? {};
  const Preview = immediatePreviews[canonicalId];

  return <Card render={<article />} aria-labelledby={titleId} className="gallery-library-card"
    data-library-card={canonicalId} data-library-wide={canonicalId === "focus" ? "" : undefined}>
    <div className="gallery-library-stage" data-library-stage="" data-library-stage-reused={Preview ? undefined : ""}
      data-library-preview-ready={Preview ? "" : undefined}>
      {Preview ? <Preview /> : <DeferredLibraryPreview entry={entry} {...display} />}
    </div>
    <div className="gallery-library-caption">
      <div>
        <CardTitle id={titleId} render={<h3 />} className="text-ui-action">{title}</CardTitle>
        <CardDescription className="text-ui-body">{description}</CardDescription>
      </div>
      <Button variant="ghost" size="icon-sm" className="gallery-library-expand"
        render={<a href={specimenHref(canonicalId)} aria-label={`展开样例：${title}`} />}>
        <Maximize2 aria-hidden="true" />
      </Button>
    </div>
  </Card>;
}

function LibraryResults({ entries, ...display }: LibraryDisplay & { entries: GalleryEntry[] }) {
  const initialCount = 8;
  const batchSize = 8;
  const [limit, setLimit] = useState(initialCount);
  const grid = useRef<HTMLDivElement>(null);
  const sentinel = useRef<HTMLDivElement>(null);
  const focusIndex = useRef<number | undefined>(undefined);
  const hasMore = entries.length > limit;

  function showMore() {
    focusIndex.current = limit;
    setLimit((current) => current + batchSize);
  }

  useLayoutEffect(() => {
    if (focusIndex.current === undefined) return;
    grid.current?.children[focusIndex.current]?.querySelector("a")?.focus();
    focusIndex.current = undefined;
  }, [limit]);

  useEffect(() => {
    const target = sentinel.current;
    if (!hasMore || !target || typeof IntersectionObserver === "undefined") return;
    const observer = new IntersectionObserver((events) => {
      if (events.some(({ isIntersecting }) => isIntersecting)) {
        observer.disconnect();
        setLimit((current) => current + batchSize);
      }
    }, { rootMargin: "160px 0px" });
    observer.observe(target);
    return () => observer.disconnect();
  }, [hasMore, limit]);

  if (!entries.length) return <EmptyGalleryResults />;
  return <>
    <div ref={grid} data-library-grid="" className="gallery-library-grid">
      {entries.slice(0, limit).map((entry) => <LibraryCard key={entry.canonicalId} entry={entry} {...display} />)}
    </div>
    {hasMore && <div className="gallery-library-more" ref={sentinel}>
      <Button variant="outline" size="sm" onClick={showMore}>加载更多样例</Button>
    </div>}
  </>;
}

export function GalleryLibrary(display: LibraryDisplay) {
  const { url, matchedCanonicalIds, navigate, query, scenario } = useGalleryNavigation();
  const anchor = galleryAnchor(url.hash);
  const category = libraryCategories.find((candidate) => candidate.anchor === anchor) ?? allCategory;
  const entries = rankedEntries.filter(({ canonicalId, asset }) => matchedCanonicalIds.has(canonicalId) &&
    (!category.groupId || asset.group === category.groupId) && (!category.ids || category.ids.has(canonicalId)));
  const value = category.anchor || "all";
  const filter = useRef<HTMLDivElement>(null);

  useLayoutEffect(() => {
    const scroller = filter.current;
    const active = scroller?.querySelector("[data-pressed]");
    if (!scroller || !active) return;
    const { left, right } = active.getBoundingClientRect();
    const viewport = scroller.getBoundingClientRect();
    if (left < viewport.left) scroller.scrollLeft += left - viewport.left;
    else if (right > viewport.right) scroller.scrollLeft += right - viewport.right;
  }, [value]);

  function changeCategory(nextAnchor: string) {
    const next = new URL(url);
    next.hash = nextAnchor === "all" ? "" : nextAnchor;
    if (next.hash) next.searchParams.set("view", "library");
    navigate(next, "library", "control");
  }

  return <section className="gallery-library" data-gallery-library="" aria-labelledby="gallery-library-heading">
    <h1 id="gallery-library-heading" className="sr-only">组件库</h1>
    <div ref={filter} className="gallery-library-filter">
      <ToggleGroup size="sm" aria-label="组件类别" className="gallery-library-categories" value={[value]}
        onValueChange={([next]) => { if (next) changeCategory(next); }}>
        {libraryCategories.map(({ anchor, label }) => (
          <ToggleGroupItem key={anchor} value={anchor || "all"}>{label}</ToggleGroupItem>
        ))}
      </ToggleGroup>
    </div>
    <div className="gallery-library-results">
      <h2 id={category.anchor || undefined} tabIndex={-1} className="sr-only">{category.label}样例</h2>
      {(query || scenario) && <p className="directory-count" role="status">{entries.length} 个样例</p>}
      <LibraryResults key={`${value}:${query}:${scenario}`} entries={entries} {...display} />
    </div>
  </section>;
}
