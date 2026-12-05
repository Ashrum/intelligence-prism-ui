import { Button, Card, CardDescription, CardTitle, ToggleGroup, ToggleGroupItem } from "@ole/ui";
import { Maximize2 } from "lucide-react";
import { lazy, Suspense, useEffect, useId, useLayoutEffect, useRef, useState } from "react";
import { isStageId } from "./b-stage-routes";
import { useGalleryNavigation } from "./gallery-filters";
import { EmptyGalleryResults } from "./gallery-index";
import { galleryLibraryGroups, librarySelectionForAnchor } from "./gallery-library-categories";
import { agentContractPath, galleryAnchor, galleryHref, specimenHref, type GalleryEntry } from "./gallery-routes";
import "./gallery-library.css";
const StagePreview = lazy(() => import("./b-stage-preview"));

const featured = [
  "ai-teaching-input", "date-picker", "exam-stepper", "ai-external-link", "controls", "ai-generation-approval", "focus",
  "ai-streamed-answer", "ai-original-attachment", "status-labels",
];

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
const featureRank = (id: string) => featured.includes(id) ? featured.indexOf(id) : featured.length;

function StaticSample({ entry }: { entry: GalleryEntry }) {
  const id = entry.canonicalId;
  if (id === "ai-teaching-input") return <div className="library-mini" aria-hidden="true">
    <span className="text-ui-meta text-muted-foreground">教学备课</span>
    <p>为一次函数复习课设计两道读图题。</p>
    <span className="library-mini-tag">课堂练习.pdf</span>
  </div>;
  if (id === "date-picker") return <div className="library-mini" aria-hidden="true">
    <strong>十二月</strong><div className="library-mini-week">{["一","二","三","四","五","六","日", "1","2","3","4","5","6","7"].map((v) => <span key={v}>{v}</span>)}</div>
  </div>;
  if (id === "exam-stepper") return <div className="library-mini" aria-hidden="true">
    <strong>创建考试</strong><div className="library-mini-steps"><span>基本信息</span><span>班级范围</span><span>确认</span></div>
  </div>;
  return <div className="library-mini" aria-hidden="true">
    <span className="text-ui-meta text-muted-foreground">{entry.group}</span>
    <div className="library-mini-api">{[...entry.example.exports, ...(entry.example.aiExports ?? [])].slice(0,3)
      .map((name) => <code key={name}>{name}</code>)}</div>
  </div>;
}

function LibraryCard({ entry }: { entry: GalleryEntry }) {
  const { canonicalId, example } = entry;
  const titleId = useId();
  const { title = example.label, description = example.action } = featuredCopy[canonicalId] ?? {};


  return <Card render={<article />} aria-labelledby={titleId} className="gallery-library-card"
    data-library-card={canonicalId} data-library-wide={canonicalId === "focus" ? "" : undefined}>
    <div className="gallery-library-stage" data-library-stage="" data-library-preview-ready="">
      <StaticSample entry={entry} />
    </div>
    <div className="gallery-library-caption">
      <div>
        <CardTitle id={titleId} render={<h3 />} className="text-ui-action">{title}</CardTitle>
        <CardDescription className="text-ui-body">{description}</CardDescription>
        {isStageId(canonicalId) && <a className="text-ui-meta underline" href={galleryHref("#browse?sample=" + canonicalId)}>嵌入预览</a>}
      </div>
      <Button variant="ghost" size="icon-sm" className="gallery-library-expand"
        render={<a href={specimenHref(canonicalId)} aria-label={`展开样例：${title}`} />}>
        <Maximize2 aria-hidden="true" />
      </Button>
    </div>
  </Card>;
}

function LibraryResults({ entries }: { entries: GalleryEntry[] }) {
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
      {entries.slice(0, limit).map((entry) => <LibraryCard key={entry.canonicalId} entry={entry} />)}
    </div>
    {hasMore && <div className="gallery-library-more" ref={sentinel}>
      <Button variant="outline" size="sm" onClick={showMore}>加载更多样例</Button>
    </div>}
  </>;
}

export function GalleryLibrary() {
  const { url, matchedCanonicalIds, navigate, query, scenario } = useGalleryNavigation();
  const selection = librarySelectionForAnchor(galleryAnchor(url.hash));
  const entries = selection.entries.filter(({ canonicalId }) => matchedCanonicalIds.has(canonicalId))
    .sort((left, right) => featureRank(left.canonicalId) - featureRank(right.canonicalId));
  const heading = useId();

  function changeCategory(groupId: string) {
    const group = galleryLibraryGroups.find(({ id }) => id === groupId);
    if (!group) return;
    const next = new URL(url);
    next.hash = group.anchor;
    if (next.hash) next.searchParams.set("view", "library");
    navigate(next, "library", "control");
  }

  const browse = url.hash.startsWith("#browse?") && new URLSearchParams(url.hash.split("?")[1]).get("sample");
  if (browse && isStageId(browse)) return <section className="gallery-library" aria-label="嵌入预览">
    <Button size="sm" variant="ghost" className="justify-self-start" render={<a href={galleryHref("?view=library")} />}>返回组件库</Button>
    <Suspense fallback={<p role="status">正在加载样例…</p>}><StagePreview id={browse} standaloneLink /></Suspense>
  </section>;

  return <section className="gallery-library" data-gallery-library="" aria-labelledby="gallery-library-heading">
    <h1 id="gallery-library-heading" className="sr-only">组件库</h1>
    <ToggleGroup size="sm" aria-label="组件类别" className="gallery-library-categories" value={[selection.group.id]}
      onValueChange={([next]) => { if (next) changeCategory(next); }}>
      {galleryLibraryGroups.map(({ id, label }) => (
        <ToggleGroupItem key={id} value={id}
          onClick={selection.anchor && selection.group.id === id && selection.anchor !== selection.group.anchor
            ? () => changeCategory(id) : undefined}>{label}</ToggleGroupItem>
      ))}
    </ToggleGroup>
    <div className="gallery-library-results" id={selection.anchor || undefined} aria-labelledby={heading}
      role="region" tabIndex={selection.anchor ? -1 : undefined}>
      <h2 id={heading} className="sr-only">{selection.label}样例</h2>
      {selection.group.id !== "foundations-visual" && !query && !scenario &&
        <Button variant="outline" size="sm" className="justify-self-start" render={<a href={galleryHref(agentContractPath)} />}>
          Agent UI 0.7.0 候选
        </Button>}
      {(query || scenario) && <p className="directory-count" role="status">{entries.length} 个样例</p>}
      <LibraryResults key={`${selection.anchor}:${query}:${scenario}`} entries={entries} />
    </div>
  </section>;
}
