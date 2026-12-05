import { galleryEntries, galleryRouteGroups, type GalleryEntry } from "./gallery-routes";

export const galleryLibraryGroups = [
  { id: "all", label: "全部", anchor: "" },
  { id: "agent-workbench", label: "Agent 与工作台", anchor: "library-agent-workbench" },
  { id: "foundations-visual", label: "基础与视觉", anchor: "library-foundations-visual" },
] as const;

type LibraryGroup = (typeof galleryLibraryGroups)[number];
type FineLibraryCategory = {
  id: string;
  anchor: string;
  label: string;
  entries: readonly GalleryEntry[];
  libraryGroup: Exclude<LibraryGroup["id"], "all">;
};

const basicControlIds = new Set([
  "card", "command", "button", "input", "select", "autocomplete", "accordion",
  "breadcrumbs", "progress",
  "controls", "navigation-buttons", "searchable-picker", "sliders", "date-picker", "tags-input", "editable", "file-upload",
]);
const basicControls: FineLibraryCategory = {
  id: "basic-controls",
  anchor: "library-basic-controls",
  label: "基础控件",
  entries: galleryEntries.filter(({ canonicalId }) => basicControlIds.has(canonicalId)),
  libraryGroup: "foundations-visual",
};

export const galleryLibraryFineCategories: readonly FineLibraryCategory[] = galleryRouteGroups.flatMap((group) => {
  const { id, anchor, label, collection, entries } = group;
  const libraryGroup = collection === "教师动作" || id === "agent-components" || id === "workbench-fixtures"
    ? "agent-workbench" : "foundations-visual";
  const category: FineLibraryCategory = { id, anchor, label, entries, libraryGroup };
  return id === "foundations" ? [category, basicControls] : [category];
});

const libraryGroupByManifestId = new Map(galleryLibraryFineCategories.map(({ id, libraryGroup }) => [id, libraryGroup]));
const libraryGroupEntries: Record<LibraryGroup["id"], readonly GalleryEntry[]> = {
  all: galleryEntries,
  "agent-workbench": galleryEntries.filter(({ asset }) => libraryGroupByManifestId.get(asset.group) === "agent-workbench"),
  "foundations-visual": galleryEntries.filter(({ asset }) => libraryGroupByManifestId.get(asset.group) === "foundations-visual"),
};

export function libraryFineCategoryForAnchor(anchor: string) {
  return galleryLibraryFineCategories.find((category) => category.anchor === anchor);
}

export function librarySelectionForAnchor(anchor: string) {
  const fineCategory = libraryFineCategoryForAnchor(anchor);
  const group = galleryLibraryGroups.find((item) => fineCategory ? item.id === fineCategory.libraryGroup : item.anchor === anchor)
    ?? galleryLibraryGroups[0];
  return {
    group,
    anchor: fineCategory?.anchor ?? group.anchor,
    label: fineCategory?.label ?? group.label,
    entries: fineCategory?.entries ?? libraryGroupEntries[group.id],
  };
}
