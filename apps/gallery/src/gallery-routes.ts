import { exampleHref, galleryGroups } from "./gallery-catalog";

export const previewSampleIds = [
  "top-bar", "workbench-search", "controls", "inline-submission", "data-textures", "loading-states", "foundations",
] as const;

export type PreviewSampleId = (typeof previewSampleIds)[number];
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
const previewSamples = new Set<string>(previewSampleIds);
const previewFixtures = new Set<string>(["form", "focus", "split"] satisfies LayoutFixtureId[]);
const base = import.meta.env.BASE_URL;
export const galleryLocationChange = "gallery-location-change";

export function galleryHref(path = "") {
  return `${base}${path.replace(/^(?:\.\/|\/)/, "")}`;
}

export function galleryReferenceHref(href: string) {
  return /^(?:\.\/|[?#])/.test(href) ? galleryHref(href) : href;
}

const routeEntries = galleryGroups.flatMap(({ label, examples, fixture }) => examples.map((example) => {
  const canonicalId = example.id === "teacher-topbar" ? "top-bar"
    : example.id === "overlays" ? fixture ? "fixture-overlays" : "home-overlays" : example.id;
  const kind = fixture ? "fixture" : example.standalone ? "component" : "sample";
  return { canonicalId, example, kind, group: label, legacyHref: exampleHref(example, fixture) } as const;
}));

type GalleryEntry = (typeof routeEntries)[number];
const entriesByCanonicalId = new Map(routeEntries.map((entry) => [entry.canonicalId, entry]));
const entriesByLegacyHref = new Map(routeEntries.map((entry) => [entry.legacyHref, entry]));
const sampleEntriesByAnchor = new Map(routeEntries.filter(({ kind }) => kind === "sample").map((entry) => [entry.example.id, entry]));

function isLayoutFixture(id: string): id is LayoutFixtureId {
  return Object.hasOwn(layoutFixtureLabels, id);
}

export function entryForSample(anchor: string) {
  return sampleEntriesByAnchor.get(anchor);
}

const previewParameters: Partial<Record<PreviewSampleId, readonly string[]>> = {
  "top-bar": ["teacher-area"],
  "workbench-search": ["teacher-area"],
  controls: ["controls"],
};

export function previewHref(canonicalId: string, currentSearch = window.location.search) {
  const current = new URLSearchParams(currentSearch);
  const params = new URLSearchParams();
  for (const name of previewParameters[canonicalId as PreviewSampleId] ?? []) {
    const value = current.get(name);
    if (value !== null) params.set(name, value);
  }
  return galleryHref(`preview/${canonicalId}${params.size ? `?${params}` : ""}`);
}

export function layoutFixtureHref(fixtureId: LayoutFixtureId, preview: boolean, currentSearch = "", fromPathname?: string) {
  const params = new URLSearchParams(currentSearch);
  if (preview && previewFixtures.has(fixtureId)) {
    params.delete("fixture");
    return galleryHref(`preview/${fixtureId}${params.size ? `?${params}` : ""}`);
  }
  params.set("fixture", fixtureId);
  const query = `?${params}`;
  return fromPathname === base ? query : galleryHref(query);
}

export function galleryAnchor(hash: string) {
  try {
    const anchor = decodeURIComponent(hash.replace(/^#/, ""));
    return anchor === "top-bar" ? "teacher-topbar" : anchor;
  } catch {
    return "";
  }
}

export type GalleryView = "components" | "agent" | "review";

export type GalleryRoute =
  | { kind: "gallery"; view: GalleryView }
  | { kind: "fixture"; fixtureId: LayoutFixtureId; preview: boolean }
  | { kind: "agent-example"; entry: GalleryEntry }
  | { kind: "preview"; sampleId: PreviewSampleId; entry: GalleryEntry }
  | { kind: "missing"; id: string; entry?: GalleryEntry };

export function readGalleryRoute(url: URL): GalleryRoute {
  const path = url.pathname.startsWith(base) ? url.pathname.slice(base.length) : url.pathname;
  const rawId = /^preview\/([^/]+)\/?$/.exec(path)?.[1];
  if (rawId) {
    const canonicalId = rawId === "teacher-topbar" ? "top-bar" : rawId;
    const entry = entriesByCanonicalId.get(canonicalId);
    if (entry?.kind === "fixture" && isLayoutFixture(entry.example.id) && previewFixtures.has(canonicalId)) {
      return { kind: "fixture", fixtureId: entry.example.id, preview: true };
    }
    if (entry && canonicalId === "ai-original-attachment") return { kind: "agent-example", entry };
    if (entry && previewSamples.has(canonicalId)) {
      return { kind: "preview", sampleId: canonicalId as PreviewSampleId, entry };
    }
    return { kind: "missing", id: rawId, entry };
  }
  if (path && path !== "components" && path !== "components/") return { kind: "missing", id: path };

  const fixture = url.searchParams.get("fixture");
  const component = url.searchParams.get("component");
  const entry = entriesByLegacyHref.get(fixture ? `?fixture=${fixture}` : `?component=${component ?? ""}`);
  if (entry?.kind === "fixture" && isLayoutFixture(entry.example.id)) {
    return { kind: "fixture", fixtureId: entry.example.id, preview: false };
  }
  if (entry) return { kind: "agent-example", entry };

  const view = url.searchParams.get("view");
  return { kind: "gallery", view: view === "agent" || view === "review" ? view : "components" };
}
