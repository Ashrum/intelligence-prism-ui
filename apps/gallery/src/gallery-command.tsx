import {
  Button, Kbd, WorkbenchCommandPalette, WorkbenchSearchDialog,
} from "@ole/ui";
import { AppWindow, BadgeCheck, BarChart3, CalendarDays, ChartScatter, ChevronsUpDown, ClipboardList, Command as CommandIcon, Ellipsis, Grid3X3, Group as GroupIcon, LayoutList, ListChecks, ListCollapse, ListFilter, ListOrdered, MessageSquare, Moon, MousePointer2, MousePointerClick, PanelsTopLeft, PanelTop, PieChart, Radar, Route, Search, CircleAlert, SquareCheck, Table2, TextCursorInput, TrendingUp, Users, type LucideIcon } from "lucide-react";
import { Activity, Bell, Bookmark, CircleDot, Grip, FileImage, FormInput, Inbox, Info, Link2, ListMinus, ListTree, PanelLeft, Palette, Ruler, Scan, ShieldCheck, ShoppingBasket, SlidersHorizontal, Sparkles, TextAlignStart, ToggleRight, Wrench } from "lucide-react";
import { useMemo, useRef, useState, type Ref } from "react";
import { bookmarkSearchAliases, isBookmarkSearch, isStageId, stageStates } from "./b-stage-routes";
import { catalogSpecimenExample } from "./gallery-catalog";
import { directoryShortLabels } from "./gallery-directory-labels";
import { featuredSpecimens, featuredSpecimen } from "./gallery-featured";
import { nestedEntry, nestedSearch } from "./gallery-presentation";
import { gallerySearchChord } from "./gallery-keyboard";
import { galleryRouteGroups, galleryScenarios, type GalleryEntry } from "./gallery-routes";
import { specimenProfiles } from "./specimen-profiles";
import "./gallery-command.css";

function normalize(value: string) {
  return value.normalize("NFKC").trim().toLowerCase();
}

type SearchResult = {
  id: string;
  label: string;
  description: string;
  icon: LucideIcon;
  primary: readonly string[];
  keywords: readonly string[];
};
type SpecimenResult = SearchResult & {
  entry: GalleryEntry;
  state?: string;
  exactNames: readonly string[];
  featuredApis: readonly string[];
};
type WorkbenchCommand = SearchResult & { id: "theme" | "index" };
type CommandResult = SpecimenResult | WorkbenchCommand;

const featuredIcons = {
  "ole-logo": Palette,
  controls: GroupIcon, "ai-question-basket": ShoppingBasket, reminders: Bell, toolbar: PanelLeft,
  "ai-teaching-input": MessageSquare, "date-picker": CalendarDays, "exam-stepper": ClipboardList, "classroom-question": ClipboardList,
  "agent-loading": Grip,
  "ai-inline-citation": Link2,
  "ai-message-scroller": MessageSquare,
  "ai-message": Sparkles,
  "ai-trace": ListTree,
  "ai-tool": Wrench,
  "ai-confirmation": ShieldCheck,
  "ai-queue": Inbox,
  "ai-questionnaire": ClipboardList,
  "ai-artifact": PanelsTopLeft,
  "ai-branch": Route,
  "ai-plan": ListChecks,
  "ai-task": ListTree,
  "ai-model-selector": SlidersHorizontal,
  "ai-thread-outline": ListOrdered,
  "image-preview": FileImage,
  "split-review-pane": PanelsTopLeft,
  list: ListChecks,
  "student-scan": Scan, "grading-monitor": Activity, "teaching-image": FileImage,
  command: CommandIcon, card: PanelsTopLeft, button: MousePointerClick, tabs: PanelTop, menu: Ellipsis,
  pagination: ListOrdered, "alert-dialog": CircleAlert,
  input: TextCursorInput, select: ChevronsUpDown, "searchable-picker": ListFilter,
  textarea: TextAlignStart, "radio-group": CircleDot, switch: ToggleRight,
  "inline-alerts": CircleAlert, "chapter-tree": ListTree, sliders: SlidersHorizontal, tooltip: Info,
  "home-overlays": Ellipsis, "scoped-overlays": PanelsTopLeft, "page-states": ListChecks,
  foundations: TextAlignStart, "tags-input": ListFilter, "resizable-panels": PanelLeft,
  field: FormInput, "loading-states": ListMinus, empty: Inbox,
  autocomplete: Search, avatar: Users, accordion: ListCollapse,
  breadcrumbs: Route, progress: ListChecks,
  "checkbox-group": SquareCheck, group: GroupIcon, "context-menu": MousePointer2,
  table: Table2, "status-labels": BadgeCheck, dialog: AppWindow,
  "prism-colors": Palette, ruler: Ruler, stepper: ListOrdered,
  "chart-kpi-strip": Activity, "chart-trend": TrendingUp, "chart-distribution": BarChart3,
  "chart-mastery": Grid3X3, "chart-radar": Radar,
  "chart-scatter": ChartScatter, "chart-donut": PieChart, "chart-ridgeline": TrendingUp,
  "chart-dumbbell": Activity, "chart-funnel": ListFilter, "chart-combo": TrendingUp, "chart-bullet": ListChecks, "chart-treemap": Grid3X3,
};

const searchIndex = galleryRouteGroups.flatMap(({ id, label, entries, collection, aliases, originalEnglishLabel }) =>
  entries.filter(entry => !nestedEntry(entry.canonicalId)).map((entry): SpecimenResult => {
    const { canonicalId, example, asset, flowAnchor } = entry;
    const specimen = catalogSpecimenExample(example);
    const featured = featuredSpecimen(canonicalId);
    const title = featured?.title ?? specimen.label;
    const api = [...new Set([...(specimen.aiExports ?? []), ...specimen.exports, ...(specimen.subjectExports ?? [])])];
    const exactNames = [title, example.label, canonicalId, canonicalId.replaceAll("-", " ")].map(normalize);
    const featuredApi = featured?.api.split(/\s[·+]\s/) ?? [];
    const primary = [...exactNames, ...[asset.bareId, directoryShortLabels[example.id] ?? "", flowAnchor,
      ...api, ...featuredApi].map(normalize)];
    const scenarios = galleryScenarios.filter(({ hits }) => hits.includes(canonicalId)).map(({ label }) => label);
    const keywords = [id, featured?.label ?? "", label, collection ?? "", originalEnglishLabel ?? "",
      ...aliases, ...asset.aliases, ...(specimenProfiles[canonicalId]?.components ?? []), ...asset.scenario, ...scenarios,
      specimen.action, specimen.states, specimen.extension ?? "", featured?.description ?? ""].map(normalize);
    const apiLabel = featured?.api ?? (api.slice(0, 2).join(" / ") || canonicalId);
    return { id: canonicalId, entry, label: title, description: `${featured?.label ?? entry.group} · ${apiLabel}`,
      icon: featured ? featuredIcons[featured.canonicalId] : PanelsTopLeft, primary, keywords,
      exactNames, featuredApis: canonicalId === "controls" ? [] : featuredApi.slice(1).map(normalize) };
  }),
);

const featuredEntries = featuredSpecimens.flatMap(({ canonicalId }) => searchIndex.filter(({ id }) => id === canonicalId));
const statePresets = featuredEntries.flatMap((sample): SpecimenResult[] => {
  if (!isStageId(sample.id)) return [];
  return Object.entries(stageStates[sample.id]).map(([state, stateLabel]) => {
    const label = `${sample.label} · ${stateLabel}`;
    const aliases = sample.id === "controls" && state === "bookmark-state" ? bookmarkSearchAliases : [];
    return { ...sample, id: `${sample.id}:${state}`, state, label, icon: aliases.length ? Bookmark : sample.icon, description: `直达状态 (${state})`,
      primary: [label, stateLabel, state, ...aliases].map(normalize), keywords: sample.primary };
  });
});

const workbenchCommands = [
  { id: "theme", label: "切换浅色 / 深色主题", description: "外观设置", icon: Moon,
    primary: ["切换浅色 / 深色主题", "深色", "浅色", "外观设置", "theme", "light", "dark"], keywords: ["主题", "切换"] },
  { id: "index", label: "打开样例索引", description: `索引 · ${searchIndex.length} 个样例`, icon: LayoutList,
    primary: ["打开样例索引", "样例索引", "组件索引", "全部组件", "index", "catalog"], keywords: ["目录", "directory"] },
] as const satisfies readonly WorkbenchCommand[];

type ResultGroup = { label: string; items: readonly CommandResult[] };

function searchRank(result: CommandResult, query: string, terms: string[]) {
  if ("entry" in result && !result.state) {
    if (result.exactNames.includes(query)) return 0;
    if (result.featuredApis.includes(query)) return 1;
  }
  if (result.primary.includes(query)) return 2;
  if (result.primary.some((name) => name.includes(query))) return 3;
  const words = [...result.primary, ...result.keywords];
  return terms.every((term) => words.some((word) => word.includes(term))) ? 4 : -1;
}

function searchGroups(query: string): ResultGroup[] {
  const alias = nestedSearch(query);
  if (alias) {
    const parent = searchIndex.find(sample => sample.id === alias.id)!;
    return [{ label: "状态预设", items: [{ ...parent, state: alias.state,
      label: `${parent.label} · ${alias.title}`, description: `#${alias.number} · ${alias.requestedId}` }] }];
  }
  const examples = isBookmarkSearch(query) ? searchIndex.filter(({ id }) => id !== "controls") : searchIndex;
  const groups = [
    { label: "样例", items: query ? examples : featuredEntries },
    { label: "状态预设", items: query ? statePresets : statePresets.filter(({ state }) => state === "attachment-error") },
    { label: "工作台命令", items: workbenchCommands },
  ];
  if (!query) return groups;
  const terms = query.split(/\s+/);
  return groups.map(({ label, items }) => {
    const matches = items.map((item) => ({ item, rank: searchRank(item, query, terms) }))
      .filter(({ rank }) => rank >= 0).sort((a, b) => a.rank - b.rank);
    return { label, items: matches.map(({ item }) => item), rank: matches[0]?.rank ?? Infinity };
  }).filter(({ items }) => items.length).sort((a, b) => a.rank - b.rank);
}

function markMatch(text: string, query: string) {
  if (!query) return text;
  const start = text.toLowerCase().indexOf(query);
  if (start === -1) return text;
  const end = start + query.length;
  return <>{text.slice(0, start)}<mark>{text.slice(start, end)}</mark>{text.slice(end)}</>;
}

export function GalleryCommandButton({ buttonRef, focusReturned, onBlur, onClick }: {
  buttonRef: Ref<HTMLButtonElement>;
  focusReturned: boolean;
  onBlur: () => void;
  onClick: () => void;
}) {
  return <Button ref={buttonRef} size="sm" variant="outline" aria-haspopup="dialog" aria-label="搜索组件、API 或场景"
    aria-keyshortcuts="/ Control+K Meta+K"
    className="gallery-command-trigger bg-secondary text-muted-foreground hover:border-border hover:bg-card active:bg-accent"
    data-gallery-command-focus-returned={focusReturned ? "" : undefined}
    onBlur={onBlur} onClick={onClick}>
    <Search aria-hidden="true" />
    <span className="gallery-command-trigger-label">搜索组件、API 或场景</span>
    <Kbd className="gallery-command-key" aria-hidden="true">{gallerySearchChord}</Kbd>
  </Button>;
}

export function GalleryCommand({ open, onOpenChange, onClose, onSelect, onToggleTheme, onOpenIndex }: {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  onClose: () => void;
  onSelect: (entry: GalleryEntry, state?: string) => void;
  onToggleTheme: () => void;
  onOpenIndex: () => void;
}) {
  const input = useRef<HTMLInputElement>(null);
  function select(result: CommandResult) {
    if ("entry" in result) onSelect(result.entry, result.state);
    else if (result.id === "theme") onToggleTheme();
    else onOpenIndex();
  }

  return <WorkbenchSearchDialog open={open} onOpenChange={onOpenChange} onOpenChangeComplete={(next) => { if (!next) onClose(); }}
    title="搜索组件" description="输入中文名、API、样例 ID 或操作。用方向键浏览匹配项，按回车键打开。"
    popupProps={{
      className: "gallery-command-popup before:hidden", initialFocus: input, finalFocus: false,
      "data-gallery-command": "", "data-visual-scope": "chrome",
    }}
    content={<GalleryCommandResults input={input} onSelect={select} />} />;
}

function GalleryCommandResults({ input, onSelect }: { input: Ref<HTMLInputElement>; onSelect: (result: CommandResult) => void }) {
  const [query, setQuery] = useState("");
  const normalizedQuery = normalize(query);
  const groups = useMemo(() => searchGroups(normalizedQuery), [normalizedQuery]);
  return <WorkbenchCommandPalette inputRef={input} inputLabel="搜索名称、ID、分类或关联组件"
    placeholder="搜索样例、API 或命令…" query={query} onQueryChange={setQuery} filter={false}
    clearButtonLabel="清空搜索" closeButtonLabel="关闭组件搜索"
    emptyText="未找到匹配的样例。试试「Agent」「DatePicker」「失败」或「深色」。"
    renderMatch={(value) => markMatch(value, normalizedQuery)}
    groups={groups.map(({ label, items }) => ({
      label,
      items: items.map((result) => {
        const { id, label: title, description, icon: Icon } = result;
        const target = "entry" in result ? result : undefined;
        return {
          id, label: title, description, icon: <Icon />, onSelect: () => onSelect(result),
          itemProps: {
            "data-gallery-command-result": target && !target.state ? target.entry.canonicalId : undefined,
            "data-gallery-command-state": target?.state,
            "data-gallery-command-action": target ? undefined : id,
          },
        };
      }),
    }))} />;
}
