import { featuredGalleryGroups, featuredSpecimen } from "./gallery-featured.ts";
import { nestedEntry, nestedSearch, nestedTarget } from "./gallery-presentation.ts";
import { aiElementExamples } from "./ai-elements-catalog.ts";
import { agentEvidenceSpecimenId, badgeEvidenceParameter, displayPreferences, hasStageOptions, isAgentReadingStage, isBookmarkSearch, isStageId, isStageSpecimen, nestedRequest, readBadgeEvidence, stageOptions, stageParameters, stageStates, teachingInputSpecimenId } from "./b-stage-routes.ts";
import { exampleHref, galleryGroups, type GalleryExample } from "./gallery-catalog.ts";
import { galleryNumbers } from "./gallery-numbering.ts";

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
  ...aiElementExamples.map(({ id }) => ({ id, group: "agent-components" })),
  { id: "command", group: "navigation-and-selection" },
  { id: "card", group: "foundations" },
  { id: "ole-logo", group: "foundations" },
  { id: "button", group: "foundations" },
  { id: "menu", group: "feedback-and-overlays" },
  { id: "alert-dialog", group: "feedback-and-overlays" },
  { id: "input", group: "foundations" },
  { id: "textarea", group: "foundations" },
  { id: "radio-group", group: "navigation-and-selection" },
  { id: "switch", group: "foundations" },
  { id: "tooltip", group: "feedback-and-overlays" },
  { id: "field", group: "foundations" },
  { id: "empty", group: "feedback-and-overlays" },
  { id: "select", group: "navigation-and-selection" },
  { id: "autocomplete", group: "navigation-and-selection" },
  { id: "avatar", group: "foundations" },
  { id: "accordion", group: "data-and-layout" },
  { id: "progress", group: "feedback-and-overlays" },
  { id: "checkbox-group", group: "navigation-and-selection" },
  { id: "group", group: "foundations" },
  { id: "context-menu", group: "feedback-and-overlays" },
  { id: "table", group: "data-and-layout" },
  { id: "prism-colors", group: "foundations" },
  { id: "ruler", group: "data-and-layout" },
  { id: "stepper", group: "navigation-and-selection" },
  { id: "dialog", group: "feedback-and-overlays" },
  { id: "classroom-question", group: "questions-and-work-surface" },
  { id: "student-scan", group: "questions-and-work-surface" },
  { id: "grading-monitor", group: "questions-and-work-surface" },
  { id: "teaching-image", group: "questions-and-work-surface" },
  { id: "chart-kpi-strip", group: "data-and-layout" },
  { id: "chart-trend", group: "data-and-layout" },
  { id: "chart-distribution", group: "data-and-layout" },
  { id: "chart-mastery", group: "data-and-layout" },
  { id: "chart-radar", group: "data-and-layout" },
  { id: "chart-scatter", group: "data-and-layout" },
  { id: "chart-donut", group: "data-and-layout" },
  { id: "chart-ridgeline", group: "data-and-layout" },
  { id: "chart-dumbbell", group: "data-and-layout" },
  { id: "chart-funnel", group: "data-and-layout" },
  { id: "chart-combo", group: "data-and-layout" },
  { id: "chart-bullet", group: "data-and-layout" },
  { id: "chart-treemap", group: "data-and-layout" },
].map(({ id, group }) => ({
  canonicalId: id, bareId: id, kind: "home", group, legacyUrl: `./#${id}`,
  host: "GalleryShell", aliases: [], scenario: [],
}));
const activeAssets = [
  ...manifest.assets.filter(({ canonicalId }) => Object.hasOwn(galleryNumbers, canonicalId)),
  ...addedAssets,
];
const legacyParameters = new Set(["fixture", "component", "query", "scenario",
  ...manifest.compatibility.flatMap(({ parameter }) => parameter.split(","))]);
const base = import.meta.env?.BASE_URL ?? "/";
export const galleryLocationChange = "gallery-location-change";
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
  form: "表单",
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

function createGalleryEntry(asset: LockedAsset): GalleryEntry {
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
}

export const galleryRouteGroups = [...manifest.groups].sort((left, right) => left.order - right.order).map((group) => ({
  ...group,
  entries: activeAssets.filter((asset) => asset.group === group.id).map(createGalleryEntry),
}));

// Keep the two workbench composition demos reachable by their existing links.
const workbenchDemos = manifest.assets
  .filter(({ canonicalId }) => canonicalId === "top-bar" || canonicalId === "workbench-search")
  .map(createGalleryEntry);
function workbenchDemoFor(id: string) {
  return workbenchDemos.find(({ canonicalId, flowAnchor }) => id === canonicalId || id === flowAnchor);
}

export const galleryEntries = galleryRouteGroups.flatMap(({ entries }) => entries);
export const primaryEntries = galleryEntries.filter(entry => !nestedEntry(entry.canonicalId));
const basicControlIds = new Set([
  "textarea", "radio-group", "switch", "field",
  "card", "command", "button", "input", "select", "autocomplete", "accordion", "breadcrumbs", "progress", "group",
  "controls", "searchable-picker", "sliders", "date-picker", "tags-input",
]);
export const basicControlsCategory = {
  id: "basic-controls", anchor: "library-basic-controls", label: "基础控件",
  entries: galleryEntries.filter(({ canonicalId }) => basicControlIds.has(canonicalId)),
};
// The legacy directory keeps its original groups. The Gallery's current visual
// foundations filter excludes entries catalogued under basic controls.
export const galleryBrowseCategories = galleryRouteGroups.map(group => ({
  ...group, entries: group.entries.filter(entry => !nestedEntry(entry.canonicalId)),
})).flatMap((group) => group.id === "foundations"
  ? [{ ...group, entries: group.entries.filter((entry) => entry.group !== basicControlsCategory.label) },
    { ...group, ...basicControlsCategory }]
  : [group]);

export const galleryOverviewCategories = [
  { id: "all", label: "全部类别", entries: primaryEntries },
  ...featuredGalleryGroups.map(group => ({ ...group,
    entries: primaryEntries.filter(entry => featuredSpecimen(entry.canonicalId)?.id === group.id),
  })),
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

export const goldenSpecimenId = teachingInputSpecimenId;
const entriesByCanonicalId = new Map(galleryEntries.map((entry) => [entry.canonicalId, entry]));
const entriesByLegacyHref = new Map(galleryEntries.map((entry) => [entry.legacyHref, entry]));
const entriesByFlowAnchor = new Map(galleryEntries.map((entry) => [entry.flowAnchor, entry]));

export function entryForCanonicalId(canonicalId: string) {
  return entriesByCanonicalId.get(canonicalId);
}

export function entryForFlowAnchor(anchor: string) {
  return entriesByFlowAnchor.get(anchor) ?? entryForCanonicalId(anchor);
}

export function entryForSample(anchor: string) {
  const entry = entryForFlowAnchor(anchor) ?? workbenchDemoFor(anchor);
  return entry?.kind === "sample" ? entry : undefined;
}

// A URL describes the current scene. A search string describes a new target
// and must never inherit the open page's path or fragment.
function linkSource(source: URL | string) {
  if (typeof source !== "string") return source;
  const target = new URL("/", window.location.href);
  target.search = source;
  return target;
}

export function targetSearch(url: URL) {
  const params = displayPreferences(url);
  if (nestedRequest(url)) params.delete("state");
  return params.toString();
}

function sampleParameters(canonicalId: string, location: URL) {
  const current = location.searchParams;
  const params = new URLSearchParams();
  if (canonicalId === "ruler" && current.has("ruler-task")) {
    params.set("ruler-task", current.get("ruler-task")!);
  }
  if (canonicalId === "ruler" && current.get("ruler-nav") === "collapsed") params.set("ruler-nav", "collapsed");
  if (canonicalId === "breadcrumbs" && current.has("breadcrumb-resource")) {
    params.set("breadcrumb-resource", current.get("breadcrumb-resource")!);
  }
  if (isStageSpecimen(canonicalId)) {
    for (const [key, value] of stageParameters(canonicalId, stageOptions(canonicalId, location))) params.set(key, value);
    if (canonicalId === "status-labels") {
      const evidence = readBadgeEvidence(location);
      if (evidence) params.set(badgeEvidenceParameter, evidence);
    }
  }
  const parameterTarget = canonicalId === "workbench-search" ? "top-bar" : canonicalId;
  for (const { target, parameter } of manifest.compatibility) {
    if (target !== parameterTarget || params.has(parameter)) continue;
    const value = current.get(parameter);
    if (value !== null) params.set(parameter, value);
  }
  return params;
}

const originalFlowIds = new Set(["controls", "toolbar", "reminders", "inline-alerts", "chapter-tree", "sliders",
  "home-overlays", "scoped-overlays", "loading-states", "agent-loading", "page-states", "resizable-panels", "foundations", "tags-input", "list"]);
const originalPreviewIds = new Set([...originalFlowIds, "ai-question-basket"]);

function isTeachingLayout(id: string): id is "list" {
  return id === "list";
}

export function previewHref(canonicalId: string, source: URL | string = new URL(window.location.href)) {
  const location = linkSource(source);
  const params = sampleParameters(canonicalId, location);
  copyPreferences(displayPreferences(location), params);
  const alias = nestedTarget(canonicalId, params.get("state"));
  if (alias) {
    canonicalId = alias.id;
    params.set("state", alias.state);
  }
  if (canonicalId === agentEvidenceSpecimenId) params.set("demo", "agent");
  if (originalPreviewIds.has(canonicalId) && isStageId(canonicalId) && !params.has("state")) {
    params.set("state", stageOptions(canonicalId, location).state);
  }
  return galleryHref(`preview/${canonicalId}${params.size ? `?${params}` : ""}`);
}

function copyPreferences(current: URLSearchParams, params: URLSearchParams) {
  const theme = current.get("theme");
  const density = current.get("density");
  if (theme === "dark" || theme === "light") params.set("theme", theme);
  if (density === "compact" || density === "default") params.set("density", density);
  const query = current.get("query")?.trim();
  if (query) params.set("query", query);
  const scenario = current.get("scenario");
  if (scenario && galleryScenarios.some(item => item.value === scenario)) params.set("scenario", scenario);
}

export function categoryHref(group: string, current: URL) {
  const params = new URLSearchParams({ view: "library", group });
  copyPreferences(displayPreferences(current), params);
  return galleryHref("?" + params);
}

export function specimenHref(canonicalId: string, source: URL | string = new URL(window.location.href)) {
  const location = linkSource(source);
  const current = displayPreferences(location);
  const params = new URLSearchParams({ view: "specimen" });
  const group = current.get("group");
  if (group && featuredGalleryGroups.some(item => item.id === group)) params.set("group", featuredSpecimen(canonicalId)?.id ?? group);
  copyPreferences(current, params);
  if (canonicalId === agentEvidenceSpecimenId && current.get("demo") === "agent") params.set("demo", "agent");
  for (const [key, value] of sampleParameters(canonicalId, location)) params.set(key, value);
  if (canonicalId === "controls" && !current.has("controls") && !current.has("state") && !params.has("state") && isBookmarkSearch(current.get("query") ?? "")) {
    params.set("state", "bookmark-state");
  }
  const alias = nestedTarget(canonicalId, params.get("state"));
  if (alias) params.set("state", alias.state);
  return galleryHref(`?${params}#${encodeURIComponent(alias?.id ?? canonicalId)}`);
}

export function catalogSpecimenHref(canonicalId: string, currentSearch = window.location.search) {
  const search = new URLSearchParams(currentSearch);
  const result = nestedSearch(search.get("query") ?? "");
  if (result?.id === canonicalId && !search.has("state")) search.set("state", result.state);
  if (canonicalId !== agentEvidenceSpecimenId) return specimenHref(canonicalId, search.toString());
  const params = new URLSearchParams(currentSearch);
  params.set("group", "agent");
  params.set("demo", "agent");
  return specimenHref(canonicalId, params.toString());
}

export function shareSpecimenUrl(id: string, url: URL) {
  const alias = nestedRequest(url);
  if (alias?.id !== id) return url.href;
  return new URL(specimenHref(id, url), url).href;
}

export const embeddedHostParameter = "gallery-host";

export function embeddedHref(canonicalId: string, theme: string, density: string, host?: "library" | "flow") {
  const params = sampleParameters(canonicalId, new URL(window.location.href));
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
  const currentSample = sample === "ai-composer" ? teachingInputSpecimenId : sample === "focus" ? "ruler" : sample;
  const anchor = decodeId(currentSample && currentSample !== agentEvidenceSpecimenId && isStageId(currentSample) ? currentSample : path ?? "");
  return anchor === "top-bar" ? "teacher-topbar" : anchor === "ai-composer" ? teachingInputSpecimenId : anchor;
}

const documentationViews = ["library", "overview", "specimen", "audit", "review"] as const;
export type DocumentationGalleryView = typeof documentationViews[number];
const withdrawnSpecimens = new Set(["navigation", "tag-mentions", "ai-stage-artifact-shell", "grading", "split"]);

export function hasWithdrawnSpecimen(url: URL) {
  const path = url.pathname.startsWith(base) ? url.pathname.slice(base.length) : url.pathname;
  const direct = /^(?:preview|embedded)\/([^/]+)\/?$/.exec(path);
  if (direct) return withdrawnSpecimens.has(decodeId(direct[1]!));
  if (path && path !== "components" && path !== "components/") return false;
  const [anchor, query] = url.hash.replace(/^#\/?/, "").split("?");
  const sample = anchor === "browse" ? new URLSearchParams(query).get("sample") : decodeId(anchor ?? "");
  return [url.searchParams.get("fixture"), url.searchParams.get("component"), sample]
    .some(id => id != null && withdrawnSpecimens.has(id));
}

export function hasUnknownGalleryView(url: URL) {
  const view = url.searchParams.get("view");
  return view !== null && view !== "components" && !documentationViews.some((name) => name === view);
}
export type GalleryView = DocumentationGalleryView;
export type GalleryRoute =
  | { kind: "gallery"; view: Exclude<GalleryView, "specimen"> }
  | { kind: "gallery"; view: "specimen"; entry: GalleryEntry }
  | { kind: "fixture"; fixtureId: LayoutFixtureId; entry: GalleryEntry; preview: boolean; embedded: boolean }
  | { kind: "agent-example"; entry: GalleryEntry; preview: boolean; embedded: boolean }
  | { kind: "agent-contract" }
  | { kind: "scoring-form" }
  | { kind: "stage"; entry: GalleryEntry; preview: boolean; embedded: boolean }
  | { kind: "preview"; entry: GalleryEntry }
  | { kind: "missing"; id: string };

function standaloneRoute(entry: GalleryEntry, preview: boolean, embedded: boolean): GalleryRoute {
  if (entry.asset.host === "LayoutFixtures") {
    return { kind: "fixture", fixtureId: entry.example.id as LayoutFixtureId, entry, preview, embedded };
  }
  if (entry.asset.host === "PackEFixtures") return { kind: "agent-example", entry, preview, embedded };
  return { kind: "preview", entry };
}

export function readGalleryRoute(url: URL) {
  const route = readRequestedRoute(url);
  if (route.kind !== "stage" && !(route.kind === "gallery" && route.view === "specimen")) return route;
  const alias = nestedRequest(url);
  if (!alias || route.entry.canonicalId !== alias.requestedId) return route;
  return { ...route, entry: entryForCanonicalId(alias.id)!, requestedEntry: route.entry, targetState: alias.state };
}

function readRequestedRoute(url: URL): GalleryRoute {
  if (hasWithdrawnSpecimen(url)) return { kind: "gallery", view: "library" };
  const path = url.pathname.startsWith(base) ? url.pathname.slice(base.length) : url.pathname;
  if (path === agentContractPath || path === agentContractPath + "/") return { kind: "agent-contract" };
  const standalone = /^(preview|embedded)\/([^/]+)\/?$/.exec(path);
  if (standalone) {
    const rawId = standalone[2]!;
    const decoded = decodeId(rawId);
    const id = decoded === "inline-submission" ? "button" : decoded;
    const entry = entryForCanonicalId(id) ?? workbenchDemoFor(id);
    const embedded = standalone[1] === "embedded";
    // Historical layout previews and their embedded hosts share a canonical ID
    // with the teaching scene. The new standalone preview has an explicit preset.
    if (entry && isTeachingLayout(id) &&
      (embedded || !Object.hasOwn(stageStates[id], url.searchParams.get("state") ?? ""))) {
      return standaloneRoute(entry, !embedded, embedded);
    }
    const embeddedHost = url.searchParams.get(embeddedHostParameter);
    const legacyFlow = embedded && embeddedHost === "flow";
    const originalPreview = !embedded && originalPreviewIds.has(id) && isStageId(id) && !hasStageOptions(id, url);
    // Preserve the bare citation preview and legacy iframe hosts as Pack E entry points.
    // Specimen links to the reading preview include demo=agent.
    if (entry && id === agentEvidenceSpecimenId) {
      const legacyEmbed = legacyFlow || (embedded && embeddedHost === "library");
      return !legacyEmbed && url.searchParams.get("demo") === "agent" ? { kind: "stage", entry, preview: !embedded, embedded } : standaloneRoute(entry, !embedded, embedded);
    }
    if (entry && isStageId(id) && (!legacyFlow || nestedEntry(id)) && !originalPreview) return { kind: "stage", entry, preview: !embedded, embedded };
    if (entry && (!embedded || entry.kind !== "sample")) return standaloneRoute(entry, !embedded, embedded);
    return { kind: "missing", id: id || rawId };
  }
  if (path && path !== "components" && path !== "components/") return { kind: "missing", id: path };

  if (!path && hasUnknownGalleryView(url)) return { kind: "gallery", view: "library" };

  const fixture = url.searchParams.get("fixture");
  const component = url.searchParams.get("component");
  // The controls specimen still links to the scoring-rules workflow. Keep its
  // working host until that workflow is migrated to a current specimen.
  if (fixture === "form") return { kind: "scoring-form" };
  if (fixture === "states") {
    const current = entryForCanonicalId("page-states");
    if (current) return { kind: "stage", entry: current, preview: false, embedded: false };
  }
  if (!fixture && component === "ai-question-basket") {
    return standaloneRoute(entryForCanonicalId(component)!, false, false);
  }
  const entry = entriesByLegacyHref.get(fixture ? `?fixture=${fixture}` : `?component=${component ?? ""}`);
  if (entry) {
    if (!fixture && component && isStageId(component) && isAgentReadingStage(component)) {
      return standaloneRoute(entry, false, false);
    }
    if (entry.canonicalId !== agentEvidenceSpecimenId && !isTeachingLayout(entry.canonicalId) &&
      isStageId(entry.canonicalId) && hasStageOptions(entry.canonicalId, url)) {
      return { kind: "stage", entry, preview: false, embedded: false };
    }
    return standaloneRoute(entry, false, false);
  }

  if (fixture || component) return { kind: "missing", id: fixture ?? component ?? "" };

  if (url.hash.split("?")[0] === "#inline-submission") {
    const current = entryForCanonicalId("button");
    if (current) return { kind: "stage", entry: current, preview: false, embedded: false };
  }

  const retiredBrowse = url.hash.startsWith("#browse?") && new URLSearchParams(url.hash.split("?")[1]).get("sample");
  if (retiredBrowse === "fixture-overlays" || retiredBrowse === "data-textures" || retiredBrowse === "virtual-list" || retiredBrowse === "indicators") return { kind: "missing", id: retiredBrowse };

  const view = url.searchParams.get("view");
  if (!view && url.hash === "#browse") return { kind: "gallery", view: "library" };
  if (!view && url.hash === "#index") return { kind: "gallery", view: "overview" };
  const stageId = galleryAnchor(url.hash);
  // Retired samples do not fall through to an unrelated audit stream.
  if (stageId === "fixture-overlays" || stageId === "indicators" || stageId === "virtual-list" || stageId === "reui-data-table" || stageId === "filter-list-bulk" || stageId === "data" || stageId === "data-textures" || stageId === "navigation-buttons" || stageId === "editable" || stageId === "file-upload" || stageId === "paper-sortable" || stageId === "grading-timeline") return { kind: "missing", id: stageId };
  const workbenchDemo = workbenchDemoFor(stageId);
  if (workbenchDemo && (!view || view === "components")) return standaloneRoute(workbenchDemo, true, false);
  if (url.hash.startsWith("#browse?") && isStageSpecimen(stageId)) return { kind: "gallery", view: "library" };
  const originalFlow = isStageId(stageId) && originalFlowIds.has(stageId) && !hasStageOptions(stageId, url);
  if (stageId !== agentEvidenceSpecimenId && isStageId(stageId) && (!view && !path && !originalFlow ||
    view === "components" && (hasStageOptions(stageId, url) || nestedEntry(stageId)))) {
    const stageEntry = entryForCanonicalId(stageId);
    return stageEntry ? { kind: "gallery", view: "specimen", entry: stageEntry } : { kind: "missing", id: stageId };
  }
  // Old component-stream links keep their anchors and filters, but use the current audit view.
  if (view === "components") return { kind: "gallery", view: "audit" };
  if (view === "library" || view === "overview" || view === "audit" || view === "review") {
    return { kind: "gallery", view };
  }
  if (view !== "specimen") {
    const legacyLink = path || url.hash || [...url.searchParams.keys()].some((key) => legacyParameters.has(key));
    return { kind: "gallery", view: legacyLink ? "audit" : "library" };
  }

  const rawId = url.hash.slice(1);
  const decoded = decodeId(rawId);
  const id = !rawId || decoded === componentDirectorySearchId ? goldenSpecimenId : decoded === "ai-composer" ? teachingInputSpecimenId : decoded;
  const selected = entryForCanonicalId(id) ?? entryForFlowAnchor(stageId) ?? workbenchDemo;
  return selected ? { kind: "gallery", view: "specimen", entry: selected } : { kind: "missing", id: id || rawId };
}
