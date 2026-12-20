import { createContext, useCallback, useContext, useLayoutEffect, useMemo, useRef, useSyncExternalStore } from "react";
import { nestedEntry, nestedSearch } from "./gallery-presentation";
import { withoutScanSpecimenHistory } from "./b-stage-routes";
import { findGalleryExamples } from "./gallery-catalog";
import { librarySelectionForAnchor } from "./gallery-library-categories";
import {
  componentDirectorySearchId, entryForCanonicalId, entryForFlowAnchor, galleryAnchor, galleryEntries, galleryHref, galleryLocationChange, goldenSpecimenId,
  galleryRouteGroups, galleryScenarios, hasUnknownGalleryView, hasWithdrawnSpecimen, subscribeToGalleryLocation, type GalleryView,
} from "./gallery-routes";

export { componentDirectorySearchId } from "./gallery-routes";

const scenarioOptions = new Map<string, { labels: Set<string>; hits: Set<string> }>();
for (const { value, label, hits } of galleryScenarios) {
  const option = scenarioOptions.get(value) ?? { labels: new Set(), hits: new Set() };
  option.labels.add(label);
  for (const id of hits) option.hits.add(id);
  scenarioOptions.set(value, option);
}

function matchingQueryIds(query: string, view: GalleryView) {
  const stable = view === "audit" || view === "review";
  const alias = nestedSearch(query);
  if (alias) return new Set([stable ? alias.requestedId : alias.id]);
  if (!query.trim()) return new Set(galleryEntries.filter(entry => stable || !nestedEntry(entry.canonicalId)).map(entry => entry.canonicalId));
  const includeAgentEvidence = view === "library" || view === "overview" || view === "specimen";
  const matchingExamples = new Set(findGalleryExamples(query, includeAgentEvidence).flatMap(({ examples }) => examples));
  const term = query.normalize("NFKC").trim().toLowerCase();
  const matchesAlias = (alias: string | null) => alias?.normalize("NFKC").toLowerCase() === term;
  return new Set(galleryRouteGroups.flatMap(({ aliases, entries, originalEnglishLabel }) => {
    const matchesGroup = matchesAlias(originalEnglishLabel) || aliases.some(matchesAlias);
    return entries.filter(({ example, canonicalId, asset }) => matchesGroup || matchingExamples.has(example) ||
      [canonicalId, ...asset.aliases].some(matchesAlias)).map(({ canonicalId }) =>
      stable ? canonicalId : nestedEntry(canonicalId)?.parent ?? canonicalId);
  }));
}

function hashTarget(url: URL, view: GalleryView) {
  const anchor = galleryAnchor(url.hash);
  if (view === "specimen" && !anchor) return { anchor: undefined, canonicalId: goldenSpecimenId };
  const flow = view === "audit";
  if (anchor === "gallery-main" || (anchor === componentDirectorySearchId && view !== "review")) return { anchor };
  if (view === "library" && anchor) {
    const selection = librarySelectionForAnchor(anchor);
    if (selection.anchor) return { anchor, ids: selection.entries.map(({ canonicalId }) => canonicalId) };
  }
  const groups = galleryRouteGroups;
  const group = groups.find((candidate) => candidate.anchor === anchor);
  if (group) return { anchor, ids: group.entries.map(({ canonicalId }) => canonicalId) };
  const colorHeading = anchor === "prism-colors" && flow;
  const entry = colorHeading ? entryForCanonicalId("foundations")
    : entryForFlowAnchor(view === "specimen" ? nestedEntry(anchor)?.parent ?? anchor : anchor);
  if (!entry || !groups.some(({ entries }) => entries.includes(entry))) return undefined;
  return { anchor: colorHeading ? anchor : entry.flowAnchor, ids: [entry.canonicalId], canonicalId: entry.canonicalId };
}

function setSearchParameter(url: URL, name: string, value: string) {
  const values = url.searchParams.getAll(name);
  if (!value && values.length) url.searchParams.delete(name);
  else if (value && (values.length !== 1 || values[0] !== value)) url.searchParams.set(name, value);
}

function filterSelection(url: URL) {
  const query = url.searchParams.get("query") ?? "";
  const scenario = url.searchParams.get("scenario") ?? "";
  return { query: query.trim() ? query : "", scenario: scenarioOptions.has(scenario) ? scenario : "" };
}

function withHashPriority(url: URL, view: GalleryView) {
  const { query, scenario } = filterSelection(url);
  setSearchParameter(url, "query", query);
  setSearchParameter(url, "scenario", scenario);
  const ids = hashTarget(url, view)?.ids;
  if (!ids) return url;
  const queryIds = matchingQueryIds(query, view);
  const scenarioIds = scenarioOptions.get(scenario)?.hits;
  if (ids.some((id) => queryIds.has(id) && (!scenarioIds || scenarioIds.has(id)))) return url;
  const visibleInQuery = ids.some((id) => queryIds.has(id));
  const visibleInScenario = !scenarioIds || ids.some((id) => scenarioIds.has(id));
  // A group can have hits in both dimensions with no overlap. Preserve the selected scenario.
  if (!visibleInQuery || visibleInScenario) setSearchParameter(url, "query", "");
  if (!visibleInScenario) setSearchParameter(url, "scenario", "");
  return url;
}

function withFilterPriority(url: URL, view: GalleryView) {
  if (view === "specimen") {
    if (url.searchParams.has("query") || url.searchParams.has("scenario")) url.searchParams.set("view", view);
    return url;
  }
  const ids = hashTarget(url, view)?.ids;
  if (!ids) return url;
  const { query, scenario } = filterSelection(url);
  const queryIds = matchingQueryIds(query, view);
  const scenarioIds = scenarioOptions.get(scenario)?.hits;
  if (!ids.some((id) => queryIds.has(id) && (!scenarioIds || scenarioIds.has(id)))) url.hash = "";
  return url;
}

const locationHref = () => window.location.href;

function writeLocation(url: URL, replace = false, focusOwner?: "control") {
  if (url.href === locationHref()) return false;
  const historyState = withoutScanSpecimenHistory(window.history.state);
  if (replace) window.history.replaceState(historyState, "", url);
  else window.history.pushState(historyState, "", url);
  window.dispatchEvent(focusOwner
    ? new CustomEvent(galleryLocationChange, { detail: { focusOwner } })
    : new Event(galleryLocationChange));
  return true;
}

export function linkToGalleryView(current: URL, view: GalleryView, hash = "") {
  if (view === "library") {
    const next = new URL(galleryHref(), current);
    if (hash) {
      next.searchParams.set("view", view);
      next.hash = hash;
    }
    return next;
  }
  const next = new URL(current);
  next.pathname = galleryHref();
  setSearchParameter(next, "view", view);
  next.hash = hash || (view === "specimen" ? goldenSpecimenId : "");
  return next;
}

export function galleryLinkHref(url: URL) {
  return `${url.pathname}${url.search}${url.hash}`;
}

export function useGalleryFilters(view: GalleryView) {
  const href = useSyncExternalStore(subscribeToGalleryLocation, locationHref);
  const url = useMemo(() => {
    const next = new URL(href);
    if (view === "library" && (hasUnknownGalleryView(next) || hasWithdrawnSpecimen(next))) return linkToGalleryView(next, "library");
    return view === "specimen" ? next : withHashPriority(next, view);
  }, [href, view]);
  const { query, scenario } = filterSelection(url);
  const anchor = hashTarget(url, view);
  const editInHistory = useRef(false);
  const finishQuery = useCallback(() => { editInHistory.current = false; }, []);

  useLayoutEffect(() => {
    if (href === locationHref()) writeLocation(url, true);
  }, [href, url]);
  useLayoutEffect(() => {
    window.addEventListener("popstate", finishQuery);
    window.addEventListener("hashchange", finishQuery);
    return () => {
      window.removeEventListener("popstate", finishQuery);
      window.removeEventListener("hashchange", finishQuery);
    };
  }, [finishQuery]);

  function changeQuery(value: string) {
    const next = new URL(locationHref());
    setSearchParameter(next, "query", value.trim() ? value : "");
    if (writeLocation(withFilterPriority(next, view), editInHistory.current)) editInHistory.current = true;
  }

  function changeScenario(value: string) {
    finishQuery();
    const next = new URL(locationHref());
    setSearchParameter(next, "scenario", scenarioOptions.has(value) ? value : "");
    writeLocation(withFilterPriority(next, view));
  }

  function clearFilters() {
    finishQuery();
    const next = new URL(locationHref());
    setSearchParameter(next, "query", "");
    setSearchParameter(next, "scenario", "");
    writeLocation(next);
  }

  const navigate = useCallback((next: URL, nextView = view, focusOwner?: "control") => {
    finishQuery();
    writeLocation(withHashPriority(next, nextView), false, focusOwner);
  }, [finishQuery, view]);

  const matches = useMemo(() => {
    const queryIds = matchingQueryIds(query, view);
    const groups = galleryRouteGroups;
    const visibleIds = new Set(groups.flatMap(({ entries }) => entries.map(({ canonicalId }) => canonicalId)
      .filter((id) => queryIds.has(id))));
    const scenarioIds = scenarioOptions.get(scenario)?.hits;
    const matchedCanonicalIds = scenarioIds ? new Set([...visibleIds].filter((id) => scenarioIds.has(id))) : visibleIds;
    return {
      groups: groups.map((group) => ({ ...group, total: group.entries.length,
        entries: group.entries.filter(({ canonicalId }) => matchedCanonicalIds.has(canonicalId)) })),
      scenarios: [...scenarioOptions].map(([value, { labels, hits }]) => ({
        value, labels: [...labels], count: [...hits].filter((id) => visibleIds.has(id)).length,
      })),
      queryCount: visibleIds.size,
      matchedCanonicalIds,
    };
  }, [query, scenario, view]);

  return { url, query, scenario, anchor: anchor?.anchor, activeCanonicalId: anchor?.canonicalId,
    ...matches, changeQuery, finishQuery, changeScenario, clearFilters, navigate };
}

type GalleryNavigation = ReturnType<typeof useGalleryFilters>;
export const GalleryNavigationContext = createContext<GalleryNavigation | null>(null);

export function useGalleryNavigation() {
  const navigation = useContext(GalleryNavigationContext);
  if (!navigation) throw new Error("Gallery navigation requires GalleryShell");
  return navigation;
}
