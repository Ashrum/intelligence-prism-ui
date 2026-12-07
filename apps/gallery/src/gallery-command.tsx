import {
  AutocompleteClear, Button, Command, CommandCollection, CommandDialog, CommandDialogPopup, CommandEmpty, CommandFooter, CommandGroup,
  CommandGroupLabel, CommandInput, CommandItem, CommandList, CommandPanel, DialogClose, DialogDescription, DialogTitle, Kbd,
} from "@ole/ui";
import { AppWindow, AtSign, BadgeCheck, BarChart3, CalendarDays, ChartScatter, ChevronsUpDown, ClipboardList, Command as CommandIcon, Ellipsis, Grid3X3, Group as GroupIcon, LayoutList, ListChecks, ListCollapse, ListFilter, ListOrdered, MessageSquare, Moon, MousePointer2, MousePointerClick, Navigation, PanelsTopLeft, PanelTop, PieChart, Radar, Route, Search, CircleAlert, SquareCheck, Table2, TextCursorInput, TrendingUp, Users, X, type LucideIcon } from "lucide-react";
import { Activity, Bell, Bookmark, CircleDot, Grip, FileImage, FormInput, Inbox, Info, Link2, ListMinus, ListTree, PanelLeft, Palette, Ruler, Scan, ShieldCheck, ShoppingBasket, SlidersHorizontal, Sparkles, TextAlignStart, ToggleRight, Wrench } from "lucide-react";
import { useMemo, useRef, useState, type Ref } from "react";
import { bookmarkSearchAliases, isBookmarkSearch, isStageId, stageStates } from "./b-stage-routes";
import { catalogSpecimenExample } from "./gallery-catalog";
import { directoryShortLabels } from "./gallery-directory-labels";
import { featuredSpecimens, featuredSpecimen } from "./gallery-featured";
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
  controls: GroupIcon, "ai-question-basket": ShoppingBasket, reminders: Bell, toolbar: PanelLeft,
  "ai-teaching-input": MessageSquare, "date-picker": CalendarDays, "exam-stepper": ClipboardList, "classroom-question": ClipboardList,
  "agent-loading": Grip,
  "ai-stage-artifact-shell": ClipboardList,
  "ai-inline-citation": Link2,
  "ai-message-scroller": MessageSquare,
  "ai-message": Sparkles,
  "ai-trace": ListTree,
  "ai-tool": Wrench,
  "ai-confirmation": ShieldCheck,
  "split-review-pane": PanelsTopLeft,
  list: ListChecks,
  split: PanelsTopLeft, grading: ClipboardList,
  "student-scan": Scan, "grading-monitor": Activity, "teaching-image": FileImage,
  command: CommandIcon, card: PanelsTopLeft, button: MousePointerClick, tabs: PanelTop, menu: Ellipsis,
  navigation: Navigation, pagination: ListOrdered, "alert-dialog": CircleAlert,
  input: TextCursorInput, select: ChevronsUpDown, "searchable-picker": ListFilter,
  textarea: TextAlignStart, "radio-group": CircleDot, switch: ToggleRight,
  "inline-alerts": CircleAlert, "chapter-tree": ListTree, sliders: SlidersHorizontal, tooltip: Info,
  "home-overlays": Ellipsis, "scoped-overlays": PanelsTopLeft, "page-states": ListChecks,
  foundations: TextAlignStart, "tags-input": ListFilter, "resizable-panels": PanelLeft,
  field: FormInput, "loading-states": ListMinus, empty: Inbox,
  autocomplete: Search, avatar: Users, accordion: ListCollapse,
  breadcrumbs: Route, "tag-mentions": AtSign, progress: ListChecks,
  "checkbox-group": SquareCheck, group: GroupIcon, "context-menu": MousePointer2,
  table: Table2, "status-labels": BadgeCheck, dialog: AppWindow,
  "prism-colors": Palette, ruler: Ruler, stepper: ListOrdered,
  "chart-kpi-strip": Activity, "chart-trend": TrendingUp, "chart-distribution": BarChart3,
  "chart-mastery": Grid3X3, "chart-radar": Radar,
  "chart-scatter": ChartScatter, "chart-donut": PieChart, "chart-ridgeline": TrendingUp,
  "chart-dumbbell": Activity, "chart-funnel": ListFilter, "chart-combo": TrendingUp, "chart-bullet": ListChecks,
};

const searchIndex = galleryRouteGroups.flatMap(({ id, label, entries, collection, aliases, originalEnglishLabel }) =>
  entries.map((entry): SpecimenResult => {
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
    onOpenChange(false);
    if ("entry" in result) onSelect(result.entry, result.state);
    else if (result.id === "theme") onToggleTheme();
    else onOpenIndex();
  }

  return <CommandDialog open={open} onOpenChange={onOpenChange} onOpenChangeComplete={(next) => { if (!next) onClose(); }}>
    <CommandDialogPopup className="gallery-command-popup before:hidden" data-gallery-command="" data-visual-scope="chrome"
      initialFocus={input} finalFocus={false}>
      <DialogTitle className="sr-only">搜索组件</DialogTitle>
      <DialogDescription className="sr-only">输入中文名、API、样例 ID 或操作。用方向键浏览匹配项，按回车键打开。</DialogDescription>
      <GalleryCommandResults input={input} onSelect={select} />
    </CommandDialogPopup>
  </CommandDialog>;
}

function GalleryCommandResults({ input, onSelect }: { input: Ref<HTMLInputElement>; onSelect: (result: CommandResult) => void }) {
  const [query, setQuery] = useState("");
  const normalizedQuery = normalize(query);
  const groups = useMemo(() => searchGroups(normalizedQuery), [normalizedQuery]);
  const count = groups.reduce((sum, group) => sum + group.items.length, 0);

  return <Command items={groups} value={query} onValueChange={setQuery} filter={null}
    itemToStringValue={(item) => (item as CommandResult).label}>
    <div className="gallery-command-input-row gallery-command-input-row-with-close">
      <CommandInput ref={input} className="gallery-command-field" aria-label="搜索名称、ID、分类或关联组件" placeholder="搜索样例、API 或命令…"
        spellCheck={false} />
      <div className="gallery-command-input-actions">
        <AutocompleteClear aria-label="清空搜索"
          render={({ className: _className, ...clearProps }) => (
            <Button {...clearProps} tabIndex={0} variant="ghost" size="sm" focusMode="inset">清空</Button>
          )} />
        <DialogClose aria-label="关闭组件搜索" aria-keyshortcuts="Escape" render={<Button variant="ghost" size="icon-sm" />}>
          <X aria-hidden="true" />
        </DialogClose>
      </div>
    </div>
    <CommandPanel className="gallery-command-panel gallery-command-results">
      <CommandEmpty>未找到匹配的样例。试试「Agent」「DatePicker」「失败」或「深色」。</CommandEmpty>
      <CommandList aria-label="匹配结果">
        {({ label, items }: ResultGroup) => <CommandGroup key={label} items={items}>
          <CommandGroupLabel>{label}</CommandGroupLabel>
          <CommandCollection>
            {(result: CommandResult) => {
              const { id, icon: Icon } = result;
              const target = "entry" in result ? result : undefined;
              return <CommandItem key={id} value={result} onClick={() => onSelect(result)} className="gallery-command-option"
                data-gallery-command-result={target && !target.state ? target.entry.canonicalId : undefined}
                data-gallery-command-state={target?.state} data-gallery-command-action={target ? undefined : id}>
                <Icon className="gallery-command-option-icon" aria-hidden="true" />
                <span className="gallery-command-option-text">
                  <span className="gallery-command-option-title">{markMatch(result.label, normalizedQuery)}</span>
                  <span className="gallery-command-option-meta">{markMatch(result.description, normalizedQuery)}</span>
                </span>
                <Kbd className="gallery-command-option-enter gallery-command-key" aria-hidden="true">↵</Kbd>
              </CommandItem>;
            }}
          </CommandCollection>
        </CommandGroup>}
      </CommandList>
    </CommandPanel>
    <CommandFooter className="relative shrink-0">
      <span className="gallery-command-footer-keys" aria-hidden="true">
        <span><Kbd className="gallery-command-key">↑</Kbd> <Kbd className="gallery-command-key">↓</Kbd> 切换</span>
        <span><Kbd className="gallery-command-key">↵</Kbd> 打开</span>
        <span><Kbd className="gallery-command-key">Esc</Kbd> 关闭</span>
      </span>
      <output className="shrink-0" aria-live="polite">{count} 项结果</output>
    </CommandFooter>
  </Command>;
}
