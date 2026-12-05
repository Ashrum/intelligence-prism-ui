import { Button, Kbd, ToggleGroup, ToggleGroupItem } from "@ole/ui";
import { CalendarDays, ListOrdered, MessageSquare, Paperclip, Send, type LucideIcon } from "lucide-react";
import { lazy, Suspense, type ComponentType } from "react";
import { isStageId } from "./b-stage-routes";
import { featuredGalleryGroups, featuredGroupForUrl } from "./gallery-featured";
import { useGalleryNavigation } from "./gallery-filters";
import { EmptyGalleryResults } from "./gallery-index";
import { gallerySearchChord } from "./gallery-keyboard";
import { galleryLibraryGroups, librarySelectionForAnchor } from "./gallery-library-categories";
import { galleryAnchor, galleryHref, specimenHref, type GalleryEntry } from "./gallery-routes";
import "./gallery-library.css";

const StagePreview = lazy(() => import("./b-stage-preview"));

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

type FeaturedId = (typeof featuredGalleryGroups)[number]["canonicalId"];

type FeaturedCardDefinition = {
  title: string;
  description: string;
  api: string;
  Icon: LucideIcon;
  Miniature: ComponentType;
};

const featuredCards = {
  "ai-teaching-input": {
    title: "Agent 输入与草稿",
    description: "通用对话叠加教学、教研与教务上下文，支持附件重试、斜杠指令与中断流式响应。",
    api: "@ole/ui/ai · AgentComposer",
    Icon: MessageSquare,
    Miniature: ComposerMiniature,
  },
  "date-picker": {
    title: "日期选择器",
    description: "在浮层日历中选择单日或日期范围，支持键盘导航和快捷预设。",
    api: "@ole/ui · DatePicker",
    Icon: CalendarDays,
    Miniature: DateMiniature,
  },
  "exam-stepper": {
    title: "考试创建向导",
    description: "分三步填写考试信息、选择考试范围并确认创建，支持返回修改和保存草稿。",
    api: "@ole/ui · Stepper + FormWizard",
    Icon: ListOrdered,
    Miniature: ExamMiniature,
  },
} satisfies Record<FeaturedId, FeaturedCardDefinition>;

const featuredEntries = featuredGalleryGroups.map(({ id, canonicalId }, index) => ({
  id, canonicalId, card: featuredCards[canonicalId], shortcut: index + 1,
}));

function FeaturedCard({ canonicalId, card, shortcut, spotlight, search }: {
  canonicalId: FeaturedId;
  card: FeaturedCardDefinition;
  shortcut: number;
  spotlight: boolean;
  search: string;
}) {
  const { title, description, api, Icon, Miniature } = card;
  const titleId = `library-title-${canonicalId}`;
  const descriptionId = `library-description-${canonicalId}`;
  return <a href={specimenHref(canonicalId, search)} className="gallery-library-card"
    data-library-card={canonicalId} data-library-featured={spotlight || undefined}
    aria-labelledby={titleId} aria-describedby={descriptionId} aria-keyshortcuts={String(shortcut)}>
    <div className="gallery-library-card-header">
      <span className="gallery-library-card-icon"><Icon size={18} aria-hidden="true" /></span>
      <div className="gallery-library-card-caption">
        <h2 id={titleId}>{title}</h2>
        <p id={descriptionId}>{description}</p>
      </div>
      <Kbd aria-hidden="true">{shortcut}</Kbd>
    </div>
    <div className="gallery-library-stage" data-library-stage="" data-library-preview-ready="" aria-hidden="true">
      <Miniature />
    </div>
    <code className="gallery-library-api">{api}</code>
  </a>;
}

function LibraryResults({ entries, search }: { entries: readonly GalleryEntry[]; search: string }) {
  if (entries.length === 0) return <EmptyGalleryResults />;
  return <ul className="gallery-library-links">
    {entries.map(({ canonicalId, example }) => (
      <li key={canonicalId}>
        <a href={specimenHref(canonicalId, search)}>
          <span>{example.label}</span>
          <span>{example.action}</span>
        </a>
      </li>
    ))}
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

  const browse = url.hash.startsWith("#browse?") && new URLSearchParams(url.hash.split("?")[1]).get("sample");
  if (browse && isStageId(browse)) return <section className="gallery-library" aria-label="嵌入预览">
    <Button size="sm" variant="ghost" className="justify-self-start" render={<a href={galleryHref("?view=library")} />}>返回组件库</Button>
    <Suspense fallback={<p role="status">正在加载样例…</p>}><StagePreview id={browse} standaloneLink /></Suspense>
  </section>;

  const showFeatured = !selection.anchor && !query && !scenario;
  const featured = featuredGroup ? featuredEntries.filter(({ id }) => id === featuredGroup.id) : featuredEntries;
  const entries = selection.entries.filter(({ canonicalId }) => matchedCanonicalIds.has(canonicalId) &&
    (!featuredGroup || canonicalId === featuredGroup.canonicalId));
  const collectionLabel = featuredGroup?.label ?? selection.label;

  return <section className="gallery-library" data-gallery-library="" aria-labelledby="gallery-library-heading">
    <header className="gallery-library-header">
      <div>
        <h1 id="gallery-library-heading">组件画廊</h1>
        {showFeatured && !featuredGroup && <p className="gallery-library-shortcuts">
          按 <Kbd>1</Kbd> <Kbd>2</Kbd> <Kbd>3</Kbd> 打开精选样例，按 <Kbd>{gallerySearchChord}</Kbd> 搜索组件。
        </p>}
      </div>
      <p className="gallery-library-count" role="status">
        {collectionLabel} · <strong>{showFeatured ? featured.length : entries.length}</strong> 个样例
      </p>
    </header>
    {showFeatured ? <div className="gallery-library-grid" data-library-grid="">
      {featured.map(({ canonicalId, card, shortcut }) => <FeaturedCard key={canonicalId} canonicalId={canonicalId}
        card={card} shortcut={shortcut} spotlight={!featuredGroup && canonicalId === "ai-teaching-input"} search={url.search} />)}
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
