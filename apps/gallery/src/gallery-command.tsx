import {
  Button, Command, CommandCollection, CommandDialog, CommandEmpty, CommandFooter, CommandGroup,
  CommandGroupLabel, CommandInput, CommandItem, CommandList, DialogClose, DialogDescription, DialogPopup, DialogTitle, Kbd,
} from "@ole/ui";
import { LayoutList, Moon, PanelsTopLeft, Search, X } from "lucide-react";
import { useMemo, useRef, useState, type Ref } from "react";
import { isStageId, stageStates } from "./b-stage-routes";
import { directoryShortLabels } from "./gallery-directory-labels";
import { gallerySearchChord } from "./gallery-keyboard";
import { galleryRouteGroups, galleryScenarios, type GalleryEntry } from "./gallery-routes";
import { specimenProfiles } from "./specimen-profiles";
import "./gallery-command.css";

function normalize(value: string) {
  return value.normalize("NFKC").trim().toLowerCase();
}

type SpecimenResult = {
  entry: GalleryEntry;
  label: string;
  api: string[];
  names: string[];
  keywords: string[];
};

const searchIndex = galleryRouteGroups.flatMap(({ id, label, entries, collection, aliases, originalEnglishLabel }) =>
  entries.map((entry): SpecimenResult => {
    const { canonicalId, example, asset, flowAnchor } = entry;
    const names = [example.label, canonicalId, asset.bareId, directoryShortLabels[example.id] ?? "", flowAnchor].map(normalize);
    const api = [...new Set([...(example.aiExports ?? []), ...example.exports, ...(example.subjectExports ?? [])])];
    const presets = isStageId(canonicalId) ? Object.entries(stageStates[canonicalId]).flat() : [];
    const scenarios = galleryScenarios.filter(({ hits }) => hits.includes(canonicalId)).map(({ label }) => label);
    const keywords = [...names, id, label, collection ?? "", originalEnglishLabel ?? "", ...aliases, ...asset.aliases,
      ...api, ...(specimenProfiles[canonicalId]?.components ?? []), ...presets, ...asset.scenario, ...scenarios,
      example.action, example.states, example.extension ?? ""].map(normalize);
    return { entry, label: example.label, api, names, keywords };
  }),
);

const workbenchCommands = [
  { id: "theme", label: "切换浅色 / 深色主题", description: "外观设置", icon: Moon,
    keywords: ["切换浅色 / 深色主题", "外观设置", "theme", "light", "dark"] },
  { id: "index", label: "打开样例索引", description: `索引 · ${searchIndex.length} 个样例`, icon: LayoutList,
    keywords: ["打开样例索引", "组件索引", "全部组件", "目录", "index", "catalog", "directory"] },
] as const;
type WorkbenchCommand = (typeof workbenchCommands)[number];
type CommandResult = SpecimenResult | WorkbenchCommand;

function matchesTerms(terms: string[], words: readonly string[]) {
  return terms.every((term) => words.some((word) => word.includes(term)));
}

function searchEntries(query: string) {
  if (!query) return searchIndex;
  const terms = query.split(/\s+/);
  const exact: SpecimenResult[] = [];
  const named: SpecimenResult[] = [];
  const related: SpecimenResult[] = [];
  for (const result of searchIndex) {
    if (result.names.includes(query)) exact.push(result);
    else if (result.names.some((name) => name.includes(query))) named.push(result);
    else if (matchesTerms(terms, result.keywords)) related.push(result);
  }
  return [...exact, ...named, ...related];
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
    aria-keyshortcuts="/ Control+K Meta+K" className="gallery-command-trigger"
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
  onSelect: (entry: GalleryEntry) => void;
  onToggleTheme: () => void;
  onOpenIndex: () => void;
}) {
  const input = useRef<HTMLInputElement>(null);
  function select(result: CommandResult) {
    onOpenChange(false);
    if ("entry" in result) onSelect(result.entry);
    else if (result.id === "theme") onToggleTheme();
    else onOpenIndex();
  }

  return <CommandDialog open={open} onOpenChange={onOpenChange} onOpenChangeComplete={(next) => { if (!next) onClose(); }}>
    <DialogPopup className="gallery-command-popup" data-gallery-command="" data-visual-scope="chrome"
      bottomStickOnMobile={false} showCloseButton={false} viewportProps={{ className: "gallery-command-viewport" }}
      backdropProps={{ className: "gallery-command-backdrop" }}
      initialFocus={input} finalFocus={false}>
      <DialogTitle className="sr-only">搜索组件</DialogTitle>
      <DialogDescription className="sr-only">输入中文名、API、样例 ID 或操作。用方向键浏览匹配项，按回车键打开。</DialogDescription>
      <GalleryCommandResults input={input} onSelect={select} />
    </DialogPopup>
  </CommandDialog>;
}

function GalleryCommandResults({ input, onSelect }: { input: Ref<HTMLInputElement>; onSelect: (result: CommandResult) => void }) {
  const [query, setQuery] = useState("");
  const normalizedQuery = normalize(query);
  const entries = useMemo(() => searchEntries(normalizedQuery), [normalizedQuery]);
  const commands = workbenchCommands.filter(({ keywords }) => matchesTerms(normalizedQuery.split(/\s+/), keywords));
  const groups = [
    { label: "样例", items: entries },
    { label: "工作台命令", items: commands },
  ].filter(({ items }) => items.length);
  const count = entries.length + commands.length;

  return <Command items={groups} value={query} onValueChange={setQuery} filter={null}
    itemToStringValue={(item) => (item as CommandResult).label}>
    <div className="gallery-command-input-row">
      <CommandInput ref={input} aria-label="搜索名称、ID、分类或关联组件"
        placeholder="输入中文名、API、样例 ID 或任务词（如“失败”“标尺”）…"
        showClear={!!query} clearProps={{ "aria-label": "清空搜索" }} className="gallery-command-input" />
      <DialogClose aria-label="关闭组件搜索" render={<Button variant="ghost" size="icon-sm" />}>
        <X aria-hidden="true" />
      </DialogClose>
    </div>
    <div className="gallery-command-results">
      <CommandEmpty className="gallery-command-empty">未找到匹配的样例。试试「Agent」「DatePicker」「失败」或「深色」。</CommandEmpty>
      <CommandList className="gallery-command-list" aria-label="匹配结果">
        {({ label, items }: (typeof groups)[number]) => <CommandGroup key={label} items={items}>
          <CommandGroupLabel className="gallery-command-group-label">{label}</CommandGroupLabel>
          <CommandCollection>
            {(result: CommandResult) => {
              const specimen = "entry" in result;
              const id = specimen ? result.entry.canonicalId : result.id;
              const Icon = specimen ? PanelsTopLeft : result.icon;
              return <CommandItem key={id} value={result} onClick={() => onSelect(result)} className="gallery-command-option"
                data-gallery-command-result={specimen ? id : undefined} data-gallery-command-action={specimen ? undefined : id}>
                <Icon className="gallery-command-option-icon" aria-hidden="true" />
                <span className="gallery-command-option-text">
                  <span className="gallery-command-option-title">{markMatch(result.label, normalizedQuery)}</span>
                  <span className="gallery-command-option-meta">
                    {specimen ? <>{result.entry.group} · <code>{markMatch(result.api.slice(0, 2).join(" / ") || id, normalizedQuery)}</code></>
                      : result.description}
                  </span>
                </span>
                <Kbd className="gallery-command-option-enter gallery-command-key" aria-hidden="true">↵</Kbd>
              </CommandItem>;
            }}
          </CommandCollection>
        </CommandGroup>}
      </CommandList>
    </div>
    <CommandFooter className="gallery-command-footer">
      <span className="gallery-command-footer-keys" aria-hidden="true">
        <span><Kbd className="gallery-command-key">↑</Kbd> <Kbd className="gallery-command-key">↓</Kbd> 切换</span>
        <span><Kbd className="gallery-command-key">↵</Kbd> 打开</span>
        <span><Kbd className="gallery-command-key">Esc</Kbd> 关闭</span>
      </span>
      <output aria-live="polite">{count} 项结果</output>
    </CommandFooter>
  </Command>;
}
