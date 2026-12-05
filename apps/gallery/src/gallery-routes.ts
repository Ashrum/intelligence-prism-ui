import { hasStageOptions, isBookmarkSearch, isStageId, stageOptions, stageParameters } from "./b-stage-routes";
import { agentExperienceExamples, agentExperienceVariantFor, exampleHref, galleryGroups, type GalleryExample } from "./gallery-catalog";
import { galleryLocationChange, readAgentSpecimenState } from "./gallery-agent-presets";
import { featuredSpecimens } from "./gallery-featured";

type LockedAsset = {
  canonicalId: string;
  bareId: string;
  kind: "home" | "fixture" | "component";
  group: string;
  host: "GalleryShell" | "LayoutFixtures" | "PackEFixtures";
  legacyUrl: string;
  aliases: readonly string[];
  scenario: readonly string[];
};

type LockedGroup = {
  id: string;
  order: number;
  label: string;
  anchor: string;
  collection: string | null;
  originalEnglishLabel: string | null;
  aliases: readonly string[];
};

declare const __GALLERY_MANIFEST__: {
  groups: LockedGroup[];
  assets: LockedAsset[];
  compatibility: { target: string; parameter: string }[];
  scenarios: { value: string; label: string; hits: readonly string[] }[];
};

const manifest = __GALLERY_MANIFEST__;
// The original 65 routes stay frozen in the compatibility manifest.
const addedAssets: LockedAsset[] = [
  { id: "command", group: "navigation-and-selection" },
  { id: "card", group: "foundations" },
  { id: "button", group: "foundations" },
  { id: "menu", group: "feedback-and-overlays" },
  { id: "navigation", group: "navigation-and-selection" },
  { id: "alert-dialog", group: "feedback-and-overlays" },
  { id: "input", group: "foundations" },
  { id: "textarea", group: "foundations" },
  { id: "radio-group", group: "navigation-and-selection" },
  { id: "switch", group: "foundations" },
  { id: "select", group: "navigation-and-selection" },
  { id: "autocomplete", group: "navigation-and-selection" },
  { id: "avatar", group: "foundations" },
  { id: "accordion", group: "data-and-layout" },
  { id: "tag-mentions", group: "agent-components" },
  { id: "progress", group: "feedback-and-overlays" },
  { id: "checkbox-group", group: "navigation-and-selection" },
  { id: "group", group: "foundations" },
  { id: "context-menu", group: "feedback-and-overlays" },
  { id: "table", group: "data-and-layout" },
  { id: "prism-colors", group: "foundations" },
  { id: "ruler", group: "data-and-layout" },
  { id: "stepper", group: "navigation-and-selection" },
  { id: "dialog", group: "feedback-and-overlays" },
].map(({ id, group }) => ({
  canonicalId: id, bareId: id, kind: "home", group, legacyUrl: `./#${id}`,
  host: "GalleryShell", aliases: [], scenario: [],
}));
const agentExperienceAssets: LockedAsset[] = agentExperienceExamples.map(({ id }) => ({
  canonicalId: id, bareId: id, kind: "component", group: "agent-components", legacyUrl: `?component=${id}`,
  host: "PackEFixtures", aliases: [], scenario: [],
}));
const activeAssets = [...manifest.assets, ...addedAssets, ...agentExperienceAssets];
const legacyParameters = new Set(["fixture", "component", "query", "scenario",
  ...manifest.compatibility.flatMap(({ parameter }) => parameter.split(","))]);
const base = import.meta.env.BASE_URL;
export { galleryLocationChange };
export const componentDirectorySearchId = "component-directory-search";
export const agentContractPath = "preview/agent-ui-contract";
export const galleryScenarios = manifest.scenarios;

export function subscribeToGalleryLocation(onChange: () => void) {
  window.addEventListener("popstate", onChange);
  window.addEventListener("hashchange", onChange);
  window.addEventListener(galleryLocationChange, onChange);
  return () => {
    window.removeEventListener("popstate", onChange);
    window.removeEventListener("hashchange", onChange);
    window.removeEventListener(galleryLocationChange, onChange);
  };
}

export const galleryLocationHref = () => window.location.href;

export function galleryHref(path = "") {
  return `${base}${path.replace(/^(?:\.\/|\/)/, "")}`;
}

export function galleryReferenceHref(href: string) {
  const entry = entriesByLegacyHref.get(href);
  if (entry) return specimenHref(entry.canonicalId, "");
  return /^(?:\.\/|[?#])/.test(href) ? galleryHref(href) : href;
}

export const layoutFixtureLabels = {
  list: "清单",
  split: "分屏审阅",
  form: "表单",
  focus: "纸面标尺",
  grading: "AI 批阅",
  overlays: "浮层",
  states: "页面状态",
} as const;

export type LayoutFixtureId = keyof typeof layoutFixtureLabels;

export type GalleryEntry = {
  canonicalId: string;
  flowAnchor: string;
  legacyHref: string;
  kind: "sample" | "fixture" | "component";
  example: GalleryExample;
  group: string;
  asset: LockedAsset;
};

const catalogByLegacyHref = new Map(galleryGroups.flatMap(({ examples, fixture, label }) =>
  examples.map((example) => [exampleHref(example, fixture), { example, label }] as const)));

export const galleryRouteGroups = [...manifest.groups].sort((left, right) => left.order - right.order).map((group) => ({
  ...group,
  entries: activeAssets.filter((asset) => asset.group === group.id).map((asset): GalleryEntry => {
    const catalog = catalogByLegacyHref.get(asset.legacyUrl);
    if (!catalog) throw new Error(`Missing Gallery catalog entry for ${asset.legacyUrl}`);
    return {
      canonicalId: asset.canonicalId,
      flowAnchor: asset.kind === "home" ? asset.bareId : asset.canonicalId,
      legacyHref: asset.legacyUrl,
      kind: asset.kind === "home" ? "sample" : asset.kind,
      example: catalog.example,
      group: catalog.label,
      asset,
    };
  }),
}));

export const galleryEntries = galleryRouteGroups.flatMap(({ entries }) => entries);
const basicControlIds = new Set([
  "textarea", "radio-group", "switch",
  "card", "command", "button", "input", "select", "autocomplete", "accordion", "breadcrumbs", "progress", "group",
  "controls", "navigation-buttons", "searchable-picker", "sliders", "date-picker", "tags-input", "editable", "file-upload",
]);
export const basicControlsCategory = {
  id: "basic-controls", anchor: "library-basic-controls", label: "基础控件",
  entries: galleryEntries.filter(({ canonicalId }) => basicControlIds.has(canonicalId)),
};
// The legacy directory keeps its original groups. The Gallery's current visual
// foundations filter excludes entries catalogued under basic controls.
export const galleryBrowseCategories = galleryRouteGroups.flatMap((group) => group.id === "foundations"
  ? [{ ...group, entries: group.entries.filter((entry) => entry.group !== basicControlsCategory.label) },
    { ...group, ...basicControlsCategory }]
  : [group]);

export const galleryOverviewCategories = [
  { id: "all", label: "全部类别", entries: galleryEntries },
  ...galleryBrowseCategories,
].map(({ id, label, entries }) => ({ id, label, entries, count: entries.length }));
const overviewCategoryParameter = "overview-category";

export function readOverviewCategory(url: URL) {
  const category = url.searchParams.get(overviewCategoryParameter);
  return category && galleryOverviewCategories.some(({ id }) => id === category) ? category : "all";
}

export function overviewCategoryUrl(current: URL, category: string) {
  const target = new URL(current);
  if (category === "all") target.searchParams.delete(overviewCategoryParameter);
  else target.searchParams.set(overviewCategoryParameter, category);
  return target;
}

export const goldenSpecimenId = "ai-teaching-input";
const entriesByCanonicalId = new Map(galleryEntries.map((entry) => [entry.canonicalId, entry]));
const entriesByLegacyHref = new Map(galleryEntries.map((entry) => [entry.legacyHref, entry]));
const entriesByFlowAnchor = new Map(galleryEntries.map((entry) => [entry.flowAnchor, entry]));

for (const { canonicalId } of featuredSpecimens) {
  if (!entriesByCanonicalId.has(canonicalId)) throw new Error(`Missing featured specimen route for ${canonicalId}`);
}

export function hasAgentExperienceVariant(canonicalId: string) {
  return agentExperienceVariantFor(canonicalId) !== undefined;
}

export function isAgentExperienceVariant(canonicalId: string, params: URLSearchParams) {
  return hasAgentExperienceVariant(canonicalId) && params.get("demo") === "agent";
}

export function entryForCanonicalId(canonicalId: string) {
  return entriesByCanonicalId.get(canonicalId);
}

export function entryForFlowAnchor(anchor: string) {
  return entriesByFlowAnchor.get(anchor) ?? entryForCanonicalId(anchor);
}

export function entryForSample(anchor: string) {
  const entry = entryForFlowAnchor(anchor);
  return entry?.kind === "sample" ? entry : undefined;
}

function sampleParameters(canonicalId: string, currentSearch: string) {
  const current = new URLSearchParams(currentSearch);
  const params = new URLSearchParams();
  if (isAgentExperienceVariant(canonicalId, current)) params.set("demo", "agent");
  const agentState = readAgentSpecimenState(canonicalId, current);
  if (agentState) params.set("state", agentState);
  if (canonicalId === "ruler" && current.has("ruler-task")) {
    params.set("ruler-task", current.get("ruler-task")!);
  }
  if (canonicalId === "ruler" && current.get("ruler-nav") === "collapsed") params.set("ruler-nav", "collapsed");
  if (canonicalId === "navigation" && current.has("nav-section")) {
    params.set("nav-section", current.get("nav-section")!);
  }
  if (canonicalId === "breadcrumbs" && current.has("breadcrumb-resource")) {
    params.set("breadcrumb-resource", current.get("breadcrumb-resource")!);
  }
  if (isStageId(canonicalId)) {
    const location = new URL(window.location.href);
    location.search = currentSearch;
    for (const [key, value] of stageParameters(canonicalId, stageOptions(canonicalId, location))) params.set(key, value);
  }
  const parameterTarget = canonicalId === "workbench-search" ? "top-bar" : canonicalId;
  for (const { target, parameter } of manifest.compatibility) {
    if (target !== parameterTarget || params.has(parameter)) continue;
    const value = current.get(parameter);
    if (value !== null) params.set(parameter, value);
  }
  return params;
}

const originalPreviewIds = new Set(["controls", "ai-question-basket", "toolbar", "reminders"]);

export function previewHref(canonicalId: string, currentSearch = window.location.search) {
  const params = sampleParameters(canonicalId, currentSearch);
  if (originalPreviewIds.has(canonicalId) && isStageId(canonicalId) && !params.has("state")) {
    const location = new URL(window.location.href);
    location.search = currentSearch;
    params.set("state", stageOptions(canonicalId, location).state);
  }
  return galleryHref(`preview/${canonicalId}${params.size ? `?${params}` : ""}`);
}

export function specimenHref(canonicalId: string, currentSearch = window.location.search) {
  const current = new URLSearchParams(currentSearch);
  const params = new URLSearchParams({ view: "specimen" });
  const group = current.get("group");
  if (group) params.set("group", group);
  for (const [key, value] of sampleParameters(canonicalId, currentSearch)) params.set(key, value);
  if (canonicalId === "controls" && !current.has("controls") && !current.has("state") && !params.has("state") && isBookmarkSearch(current.get("query") ?? "")) {
    params.set("state", "bookmark-state");
  }
  return galleryHref(`?${params}#${encodeURIComponent(canonicalId)}`);
}

export function agentExperienceHref(canonicalId: string, enabled: boolean, currentSearch = window.location.search) {
  const params = new URLSearchParams(currentSearch);
  if (enabled) params.set("demo", "agent");
  else params.delete("demo");
  return specimenHref(canonicalId, params.toString());
}

export function featuredSpecimenHref(canonicalId: string, currentSearch = window.location.search) {
  return hasAgentExperienceVariant(canonicalId)
    ? agentExperienceHref(canonicalId, true, currentSearch)
    : specimenHref(canonicalId, currentSearch);
}

export const embeddedHostParameter = "gallery-host";

export function embeddedHref(canonicalId: string, theme: string, density: string, host?: "library" | "flow") {
  const params = sampleParameters(canonicalId, window.location.search);
  params.set("theme", theme);
  params.set("density", density);
  if (host) params.set(embeddedHostParameter, host);
  return galleryHref(`embedded/${canonicalId}?${params}`);
}

export function layoutFixtureHref(fixtureId: LayoutFixtureId, preview: boolean, currentSearch = "", fromPathname?: string) {
  const params = new URLSearchParams(currentSearch);
  const entry = entriesByLegacyHref.get(`?fixture=${fixtureId}`);
  if (preview && entry) {
    params.delete("fixture");
    return galleryHref(`preview/${entry.canonicalId}${params.size ? `?${params}` : ""}`);
  }
  params.set("fixture", fixtureId);
  const query = `?${params}`;
  return fromPathname === base ? query : galleryHref(query);
}

function decodeId(value: string) {
  try {
    return decodeURIComponent(value);
  } catch {
    return "";
  }
}

export function galleryAnchor(hash: string) {
  const [path, query] = hash.replace(/^#\/?/, "").split("?");
  const sample = path === "browse" ? new URLSearchParams(query).get("sample") : null;
  const anchor = decodeId(sample && isStageId(sample) ? sample : path ?? "");
  return anchor === "top-bar" ? "teacher-topbar" : anchor;
}

export type LegacyGalleryView = "components" | "agent" | "review";
export type DocumentationGalleryView = "library" | "overview" | "specimen" | "audit";
export type GalleryView = LegacyGalleryView | DocumentationGalleryView;
export type GalleryRoute =
  | { kind: "gallery"; view: Exclude<GalleryView, "specimen"> }
  | { kind: "gallery"; view: "specimen"; entry: GalleryEntry }
  | { kind: "fixture"; fixtureId: LayoutFixtureId; entry: GalleryEntry; preview: boolean; embedded: boolean }
  | { kind: "agent-example"; entry: GalleryEntry; preview: boolean; embedded: boolean }
  | { kind: "agent-contract" }
  | { kind: "stage"; entry: GalleryEntry; embedded: boolean }
  | { kind: "preview"; entry: GalleryEntry }
  | { kind: "missing"; id: string };

function standaloneRoute(entry: GalleryEntry, preview: boolean, embedded: boolean): GalleryRoute {
  if (entry.asset.host === "LayoutFixtures") {
    return { kind: "fixture", fixtureId: entry.example.id as LayoutFixtureId, entry, preview, embedded };
  }
  if (entry.asset.host === "PackEFixtures") return { kind: "agent-example", entry, preview, embedded };
  return { kind: "preview", entry };
}

export function readGalleryRoute(url: URL): GalleryRoute {
  const path = url.pathname.startsWith(base) ? url.pathname.slice(base.length) : url.pathname;
  if (path === agentContractPath || path === agentContractPath + "/") return { kind: "agent-contract" };
  const standalone = /^(preview|embedded)\/([^/]+)\/?$/.exec(path);
  if (standalone) {
    const rawId = standalone[2]!;
    const id = decodeId(rawId);
    const entry = entryForCanonicalId(id === "teacher-topbar" ? "top-bar" : id);
    const embedded = standalone[1] === "embedded";
    const legacyFlow = embedded && url.searchParams.get(embeddedHostParameter) === "flow";
    const originalPreview = !embedded && originalPreviewIds.has(id) && isStageId(id) && !hasStageOptions(id, url);
    if (entry && isStageId(id) && !legacyFlow && !originalPreview) return { kind: "stage", entry, embedded };
    if (entry && (!embedded || entry.kind !== "sample")) return standaloneRoute(entry, !embedded, embedded);
    return { kind: "missing", id: id || rawId };
  }
  if (path && path !== "components" && path !== "components/") return { kind: "missing", id: path };

  const fixture = url.searchParams.get("fixture");
  const component = url.searchParams.get("component");
  const entry = entriesByLegacyHref.get(fixture ? `?fixture=${fixture}` : `?component=${component ?? ""}`);
  if (entry) {
    if (isStageId(entry.canonicalId) && hasStageOptions(entry.canonicalId, url)) {
      return { kind: "stage", entry, embedded: false };
    }
    return standaloneRoute(entry, false, false);
  }

  const view = url.searchParams.get("view");
  if (!view && url.hash === "#browse") return { kind: "gallery", view: "library" };
  if (!view && url.hash === "#index") return { kind: "gallery", view: "overview" };
  const stageId = galleryAnchor(url.hash);
  if (url.hash.startsWith("#browse?") && isStageId(stageId)) return { kind: "gallery", view: "library" };
  const originalFlow = (stageId === "controls" || stageId === "reminders" || stageId === "toolbar") && !hasStageOptions(stageId, url);
  if (isStageId(stageId) && (!view && !path && !originalFlow ||
    view === "components" && hasStageOptions(stageId, url))) {
    return { kind: "gallery", view: "specimen", entry: entryForCanonicalId(stageId)! };
  }
  if (view === "library" || view === "overview" || view === "audit" || view === "components" || view === "agent" || view === "review") {
    return { kind: "gallery", view };
  }
  if (view !== "specimen") {
    const legacyLink = path || url.hash || [...url.searchParams.keys()].some((key) => legacyParameters.has(key));
    return { kind: "gallery", view: legacyLink ? "components" : "library" };
  }

  const rawId = url.hash.slice(1);
  const decoded = decodeId(rawId);
  const id = !rawId || decoded === componentDirectorySearchId ? goldenSpecimenId : decoded;
  const selected = entryForCanonicalId(id) ?? entryForFlowAnchor(galleryAnchor(url.hash));
  return selected ? { kind: "gallery", view: "specimen", entry: selected } : { kind: "missing", id: id || rawId };
}
