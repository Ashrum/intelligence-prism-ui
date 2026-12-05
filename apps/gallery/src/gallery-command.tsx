import {
  Button, Command, CommandDialog, CommandEmpty, CommandInput, CommandItem, CommandList,
  CommandPanel, DialogClose, DialogDescription, DialogPopup, DialogTitle, Kbd,
} from "@ole/ui";
import { Search, X } from "lucide-react";
import { useMemo, useRef, useState, type Ref } from "react";
import { isStageId } from "./b-stage-routes";
import { directoryShortLabels } from "./gallery-directory-labels";
import { galleryRouteGroups, type GalleryEntry } from "./gallery-routes";
import { specimenProfiles } from "./specimen-profiles";
import "./gallery-command.css";

function normalize(value: string) {
  return value.normalize("NFKC").trim().toLowerCase();
}

const searchIndex = galleryRouteGroups.flatMap(({ id, label, entries, collection, aliases, originalEnglishLabel }) =>
  entries.map((entry) => {
    const { canonicalId, example, asset, flowAnchor } = entry;
    const names = [example.label, canonicalId, asset.bareId, directoryShortLabels[example.id] ?? "", flowAnchor].map(normalize);
    const stageActions = isStageId(canonicalId) ? [example.action, example.states, example.extension ?? ""] : [];
    const keywords = [...names, id, label, collection ?? "", originalEnglishLabel ?? "", ...aliases, ...asset.aliases,
      ...example.exports, ...(example.aiExports ?? []), ...(example.subjectExports ?? []), ...(specimenProfiles[canonicalId]?.components ?? []),
      ...stageActions].map(normalize);
    return { entry, names, keywords };
  }),
);

function searchEntries(value: string) {
  const query = normalize(value);
  if (!query) return searchIndex.map(({ entry }) => entry);
  const terms = query.split(/\s+/);
  const exact: GalleryEntry[] = [];
  const named: GalleryEntry[] = [];
  const related: GalleryEntry[] = [];
  for (const { entry, names, keywords } of searchIndex) {
    if (names.includes(query)) exact.push(entry);
    else if (names.some((name) => name.includes(query))) named.push(entry);
    else if (terms.every((term) => keywords.some((word) => word.includes(term)))) related.push(entry);
  }
  return [...exact, ...named, ...related];
}

export function GalleryCommandButton({ buttonRef, focusReturned, onBlur, onClick }: {
  buttonRef: Ref<HTMLButtonElement>;
  focusReturned: boolean;
  onBlur: () => void;
  onClick: () => void;
}) {
  return <Button ref={buttonRef} size="sm" variant="outline" aria-haspopup="dialog"
    aria-keyshortcuts="/ Control+K Meta+K" className="gallery-command-trigger"
    data-gallery-command-focus-returned={focusReturned ? "" : undefined}
    onBlur={onBlur} onClick={onClick}>
    <Search aria-hidden="true" />
    <span>搜索组件</span>
    <Kbd aria-hidden="true">/</Kbd>
  </Button>;
}

export function GalleryCommand({ open, onOpenChange, onClose, onSelect }: {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  onClose: () => void;
  onSelect: (entry: GalleryEntry) => void;
}) {
  const input = useRef<HTMLInputElement>(null);

  return <CommandDialog open={open} onOpenChange={onOpenChange} onOpenChangeComplete={(next) => { if (!next) onClose(); }}>
    <DialogPopup className="gallery-command-popup" data-gallery-command="" data-visual-scope="chrome"
      bottomStickOnMobile={false} showCloseButton={false} viewportProps={{ className: "gallery-command-viewport" }}
      initialFocus={input} finalFocus={false}>
      <DialogTitle className="sr-only">搜索组件</DialogTitle>
      <DialogDescription className="sr-only">输入样例名称、ID、分类或关联组件。用方向键浏览匹配项，按回车键打开单品。</DialogDescription>
      <DialogClose aria-label="关闭组件搜索" className="gallery-command-close" render={<Button variant="ghost" size="icon-sm" />}>
        <X aria-hidden="true" />
      </DialogClose>
      <GalleryCommandResults input={input} onSelect={(entry) => { onSelect(entry); onOpenChange(false); }} />
    </DialogPopup>
  </CommandDialog>;
}

function GalleryCommandResults({ input, onSelect }: { input: Ref<HTMLInputElement>; onSelect: (entry: GalleryEntry) => void }) {
  const [query, setQuery] = useState("");
  const entries = useMemo(() => searchEntries(query), [query]);
  return <Command items={entries} value={query} onValueChange={setQuery} filter={null} itemToStringValue={(item) => (item as GalleryEntry).example.label}>
    <CommandInput ref={input} aria-label="搜索名称、ID、分类或关联组件" placeholder="搜索名称、ID、分类或关联组件" className="gallery-command-input" />
    <CommandPanel className="gallery-command-results">
      <CommandEmpty className="gallery-command-empty">未找到匹配的样例。</CommandEmpty>
      <div className="gallery-command-list">
        <CommandList>
          {(entry: GalleryEntry) => <CommandItem key={entry.canonicalId} value={entry} onClick={() => onSelect(entry)}
            className="gallery-command-option" data-gallery-command-result={entry.canonicalId}>
            <span>{entry.example.label}</span>
            <span className="gallery-command-option-meta"><code>{entry.canonicalId}</code><span>{entry.group}</span></span>
          </CommandItem>}
        </CommandList>
      </div>
    </CommandPanel>
  </Command>;
}
