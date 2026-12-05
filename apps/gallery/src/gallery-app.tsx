import { lazy, Suspense, useLayoutEffect, useState, useSyncExternalStore, type ReactNode } from "react";
import { Button, type OleDensity } from "@ole/ui";
import { EmbeddedDocument, readEmbeddedDisplay, subscribeToEmbeddedDisplay } from "./gallery-embedded";
import { GallerySelect } from "./gallery-select";
import { GalleryReview } from "./gallery-index";
import { GalleryLibrary } from "./gallery-library";
import { GalleryOverview } from "./gallery-overview";
import { GalleryThemeButton } from "./gallery-desktop-header";
import { GalleryDocumentationShell } from "./gallery-documentation-shell";
import { GalleryPreview, LegacyGalleryShell } from "./gallery-shell";
import { GalleryStream } from "./gallery-stream";
import {
  galleryLocationChange, galleryLocationHref, isAgentExperienceVariant, previewHref, readGalleryRoute, specimenHref, subscribeToGalleryLocation, type GalleryEntry,
} from "./gallery-routes";
import { isStageId } from "./b-stage-routes";
const StagePreview = lazy(() => import("./b-stage-preview"));
const SpecimenShell = lazy(async () => ({ default: (await import("./specimen-shell")).SpecimenShell }));
const HomeSample = lazy(() => import("./app"));
function renderHomeSample(entry: GalleryEntry, standalone = false) {
  return <Suspense fallback={<p role="status">正在加载样例…</p>}><HomeSample entry={entry} standalone={standalone} /></Suspense>;
}
const LayoutFixtures = lazy(async () => ({ default: (await import("./layout-fixtures")).LayoutFixtures }));
const PackEFixtures = lazy(async () => ({ default: (await import("./pack-e-fixtures")).PackEFixtures }));
const AgentContractFixture = lazy(async () => ({ default: (await import("./agent-contract/agent-contract-fixture")).AgentContractFixture }));
const AgentProjectWorkspace = lazy(async () => ({ default: (await import("./agent-project-workspace")).AgentProjectWorkspace }));

const themes = {
  light: "Light",
  dark: "Dark",
};
type Theme = keyof typeof themes;

const themeKey = "ole-gallery-theme";
const densityKey = "ole-gallery-density";
function readPreference(key: string) {
  try {
    return localStorage.getItem(key);
  } catch {
    return null;
  }
}

function savePreference(key: string, value: string) {
  try {
    localStorage.setItem(key, value);
  } catch {
    // The preference still applies to this page when storage is unavailable.
  }
}

function initialTheme(): Theme {
  const saved = readPreference(themeKey);
  if (saved === "light" || saved === "dark") return saved;
  if (saved === "blueprint" || saved === "blueprint-night" || saved === "paper") {
    const theme = saved === "blueprint-night" ? "dark" : "light";
    savePreference(themeKey, theme);
    return theme;
  }
  return window.matchMedia("(prefers-color-scheme: dark)").matches ? "dark" : "light";
}

export function App() {
  const href = useSyncExternalStore(subscribeToGalleryLocation, galleryLocationHref);
  const url = new URL(href);
  const route = readGalleryRoute(url);
  const embedded = (route.kind === "fixture" || route.kind === "agent-example" || route.kind === "stage") && route.embedded;
  const routeTheme = route.kind === "agent-contract" ? url.searchParams.get("theme") : null;
  const [theme, setTheme] = useState(() => {
    if (embedded) return readEmbeddedDisplay(url.searchParams).theme;
    return routeTheme === "light" || routeTheme === "dark" ? routeTheme : initialTheme();
  });
  const [density, setDensity] = useState<OleDensity>(() => embedded ? readEmbeddedDisplay(url.searchParams).density
    : readPreference(densityKey) === "compact" ? "compact" : "default");

  useLayoutEffect(() => {
    if (embedded) return subscribeToEmbeddedDisplay((display) => {
      setTheme(display.theme);
      setDensity(display.density);
    });
  }, [embedded]);

  useLayoutEffect(() => {
    const { dataset } = document.documentElement;
    const previous = { oleContext: dataset.oleContext, prismTheme: dataset.prismTheme, oleDensity: dataset.oleDensity };
    const next = { oleContext: theme, prismTheme: theme, oleDensity: density };
    Object.assign(dataset, next);
    return () => {
      for (const key of Object.keys(previous) as Array<keyof typeof previous>) {
        const value = previous[key];
        if (value === undefined) delete dataset[key];
        else dataset[key] = value;
      }
    };
  }, [theme, density]);
  function changeTheme(next: Theme) {
    setTheme(next);
    savePreference(themeKey, next);
    if (routeTheme !== null && routeTheme !== next) {
      const nextUrl = new URL(url);
      nextUrl.searchParams.set("theme", next);
      window.history.replaceState(window.history.state, "", nextUrl);
      window.dispatchEvent(new Event(galleryLocationChange));
    }
  }
  function changeDensity(next: OleDensity) {
    setDensity(next);
    savePreference(densityKey, next);
  }

  const preferences = (
    <>
      <GallerySelect label="Theme" size="sm" options={themes} value={theme} onValueChange={changeTheme} />
      <GallerySelect label="Density" size="sm" options={{ default: "Default", compact: "Compact" }} value={density} onValueChange={changeDensity} />
    </>
  );
  if (route.kind === "stage") {
    const { entry } = route;
    if (!isStageId(entry.canonicalId)) throw new Error("Unknown specimen");
    const scene = <Suspense fallback={<p role="status">正在加载样例…</p>}>
      <StagePreview id={entry.canonicalId} documentTheme={embedded ? undefined : theme} />
    </Suspense>;
    return embedded
      ? <EmbeddedDocument theme={theme} density={density} entry={entry}>{scene}</EmbeddedDocument>
      : <GalleryPreview theme={theme} density={density} preferences={preferences} title={entry.example.label}
          detailHref={specimenHref(entry.canonicalId)}>{scene}</GalleryPreview>;
  }
  if (route.kind === "agent-contract") {
    const checking = url.searchParams.get("mode") === "check";
    const alternate = new URL(url);
    if (checking) alternate.searchParams.delete("mode");
    else alternate.searchParams.set("mode", "check");
    const modeHref = alternate.pathname + alternate.search + alternate.hash;
    if (!checking) {
      return <Suspense fallback={<p role="status">正在加载对话…</p>}>
        <AgentProjectWorkspace theme={theme} density={density} checkHref={modeHref}
          themeSelector={<GalleryThemeButton theme={theme} onThemeChange={changeTheme} />} />
      </Suspense>;
    }
    return <GalleryPreview theme={theme} density={density} title="契约检查" preferences={<>
      {preferences}
      <Button size="sm" variant="ghost" render={<a href={modeHref} />}>返回对话工作区</Button>
    </>}>
      <Suspense fallback={<p role="status">正在加载检查…</p>}>
        <AgentContractFixture theme={theme} initialScenario={url.searchParams.get("state") === "completed" ? "completed" : undefined} />
      </Suspense>
    </GalleryPreview>;
  }
  if (route.kind === "fixture" || route.kind === "agent-example") {
    const { entry, preview } = route;
    const agentExperience = isAgentExperienceVariant(entry.canonicalId, url.searchParams);
    const themeSelector = !embedded && <GallerySelect label="主题" options={themes} value={theme} onValueChange={changeTheme} />;
    const routeLink = !embedded && <Button type="button" size="sm" variant="ghost"
      render={<a href={preview ? specimenHref(entry.canonicalId) : previewHref(entry.canonicalId)} />}>
      {preview ? "返回样例详情" : "独立预览"}
    </Button>;
    const host = route.kind === "fixture" ? <LayoutFixtures initialFixture={route.fixtureId}
      preview={preview} embedded={embedded} theme={theme} density={density} themeSelector={themeSelector} routeLink={routeLink} />
      : <PackEFixtures key={`${entry.canonicalId}:${agentExperience}`} agentExperience={agentExperience}
        page={{ example: entry.example, fixture: entry.kind === "fixture" }}
        embedded={embedded} theme={theme} density={density} themeSelector={<>{themeSelector}{routeLink}</>} />;
    return <Suspense fallback={<p role="status">正在加载演示…</p>}>
      {embedded ? <EmbeddedDocument entry={entry} theme={theme} density={density}>{host}</EmbeddedDocument> : host}
    </Suspense>;
  }

  if (route.kind === "missing") {
    return <GalleryPreview theme={theme} density={density} preferences={preferences} title="找不到预览"
      missingId={route.id}>{null}</GalleryPreview>;
  }
  if (route.kind === "preview") {
    const { entry } = route;
    return <GalleryPreview key={entry.canonicalId} theme={theme} density={density} preferences={preferences}
      title={`${entry.example.label} · 独立预览`} detailHref={specimenHref(entry.canonicalId)}
      focusStage={entry.canonicalId === "top-bar" || entry.canonicalId === "workbench-search"}>
      {renderHomeSample(entry, true)}
    </GalleryPreview>;
  }

  let content: ReactNode;
  switch (route.view) {
    case "specimen": {
      content = <Suspense fallback={<p role="status">正在加载样例…</p>}><SpecimenShell key={route.entry.canonicalId} entry={route.entry} theme={theme} density={density} renderHomeSample={renderHomeSample} /></Suspense>;
      break;
    }
    case "overview":
      content = <GalleryOverview />;
      break;
    case "library":
      content = <GalleryLibrary />;
      break;
    case "components":
    case "audit":
      content = <GalleryStream theme={theme} density={density} renderSample={renderHomeSample} audit={route.view === "audit"} />;
      break;
    default:
      content = <GalleryReview teacherOnly={route.view === "agent"} />;
  }

  if (route.view === "components" || route.view === "agent" || route.view === "review") {
    return <LegacyGalleryShell view={route.view} theme={theme} density={density} preferences={preferences}>
      {content}
    </LegacyGalleryShell>;
  }
  return <GalleryDocumentationShell view={route.view} theme={theme} density={density} onThemeChange={changeTheme}>
    {content}
  </GalleryDocumentationShell>;
}
