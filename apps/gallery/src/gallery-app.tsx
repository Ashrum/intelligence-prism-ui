import { lazy, Suspense, useLayoutEffect, useState, useSyncExternalStore, type ReactNode } from "react";
import { Button, type OleDensity } from "@ole/ui";
import StagePreview from "./b-stage-preview";
import { catalogSpecimenExample } from "./gallery-catalog";
import { EmbeddedDocument, readEmbeddedDisplay, subscribeToEmbeddedDisplay } from "./gallery-embedded";
import { GallerySelect } from "./gallery-select";
import { featuredSpecimen } from "./gallery-featured";
import { GalleryReview } from "./gallery-index";
import { GalleryLibrary } from "./gallery-library";
import { GalleryLoading } from "./gallery-loading";
import { GalleryOverview } from "./gallery-overview";
import { GalleryDocumentationShell } from "./gallery-documentation-shell";
import { GalleryPreview, GallerySurface } from "./gallery-shell";
import { GalleryStream } from "./gallery-stream";
import { SpecimenShell } from "./specimen-shell";
import {
  catalogSpecimenHref, galleryLocationHref, layoutFixtureHref, previewHref, readGalleryRoute, specimenHref, subscribeToGalleryLocation, type GalleryEntry,
} from "./gallery-routes";
import { agentEvidenceSpecimenId, displayPreferences, isAgentReadingStage, isStageId, nestedRequest } from "./b-stage-routes";
const HomeSample = lazy(() => import("./app"));
function renderHomeSample(entry: GalleryEntry, standalone = false) {
  const sample = <HomeSample entry={entry} standalone={standalone} />;
  return standalone ? <Suspense fallback={<GalleryLoading />}>{sample}</Suspense> : sample;
}
const LayoutFixtures = lazy(async () => ({ default: (await import("./layout-fixtures")).LayoutFixtures }));
const PackEFixtures = lazy(async () => ({ default: (await import("./pack-e-fixtures")).PackEFixtures }));
const AgentContractFixture = lazy(async () => ({ default: (await import("./agent-contract/agent-contract-fixture")).AgentContractFixture }));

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
  const display = displayPreferences(url);
  const urlTheme = display.get("theme");
  const urlDensity = display.get("density");
  const [theme, setTheme] = useState(() => embedded || urlTheme === "light" || urlTheme === "dark"
    ? readEmbeddedDisplay(display).theme : initialTheme());
  const [density, setDensity] = useState<OleDensity>(() => embedded || urlDensity === "default" || urlDensity === "compact"
    ? readEmbeddedDisplay(display).density : readPreference(densityKey) === "compact" ? "compact" : "default");

  useLayoutEffect(() => {
    if (urlTheme === "dark" || urlTheme === "light") setTheme(urlTheme);
    if (urlDensity === "compact" || urlDensity === "default") setDensity(urlDensity);
  }, [urlTheme, urlDensity]);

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
    if (route.preview && isAgentReadingStage(entry.canonicalId)) {
      return <GallerySurface theme={theme} density={density}>
        <main id="gallery-main" className="gallery-main" tabIndex={-1} data-slot="gallery-preview">
          <StagePreview id={entry.canonicalId} documentTheme={theme} readingPreview={{
            title: entry.canonicalId === agentEvidenceSpecimenId ? "材料对话" : featuredSpecimen(entry.canonicalId)?.title ?? entry.example.label,
            detailHref: nestedRequest(url) ? specimenHref(entry.canonicalId, url) : catalogSpecimenHref(entry.canonicalId),
          }} />
        </main>
      </GallerySurface>;
    }
    const scene = <StagePreview id={entry.canonicalId} documentTheme={embedded ? undefined : theme} />;
    return embedded
      ? <EmbeddedDocument theme={theme} density={density} entry={entry}>{scene}</EmbeddedDocument>
      : <GalleryPreview theme={theme} density={density} preferences={preferences} title={catalogSpecimenExample(entry.example).label}
          detailHref={specimenHref(entry.canonicalId)}>{scene}</GalleryPreview>;
  }
  if (route.kind === "scoring-form") {
    const routeLink = <Button type="button" size="sm" variant="ghost"
      render={<a href={specimenHref("controls", "?state=examples")} />}>返回控件样例</Button>;
    return <Suspense fallback={<GalleryLoading />}>
      <LayoutFixtures initialFixture="form" theme={theme} density={density}
        themeSelector={<GallerySelect label="主题" options={themes} value={theme} onValueChange={changeTheme} />}
        routeLink={routeLink} />
    </Suspense>;
  }
  if (route.kind === "agent-contract") {
    return <GalleryPreview theme={theme} density={density} preferences={preferences} title="Agent UI 0.7.0 候选">
      <Suspense fallback={<GalleryLoading label="正在加载演示…" />}>
        <AgentContractFixture theme={theme} initialScenario={url.searchParams.get("state") === "completed" ? "completed" : undefined} />
      </Suspense>
    </GalleryPreview>;
  }
  if (route.kind === "fixture" || route.kind === "agent-example") {
    const { entry, preview } = route;
    const themeSelector = !embedded && <GallerySelect label="主题" options={themes} value={theme} onValueChange={changeTheme} />;
    let routeHref = preview ? specimenHref(entry.canonicalId) : previewHref(entry.canonicalId);
    if (route.kind === "fixture" && route.fixtureId === "list") {
      routeHref = preview ? specimenHref("list", "?state=resources") : layoutFixtureHref("list", true);
    }
    const routeLink = !embedded && <Button type="button" size="sm" variant="ghost"
      render={<a href={routeHref} />}>
      {preview ? "返回样例详情" : "独立预览"}
    </Button>;
    const host = route.kind === "fixture" ? <LayoutFixtures initialFixture={route.fixtureId}
      preview={preview} embedded={embedded} theme={theme} density={density} themeSelector={themeSelector} routeLink={routeLink} />
      : <PackEFixtures key={entry.canonicalId} page={{ example: entry.example, fixture: entry.kind === "fixture" }}
        embedded={embedded} theme={theme} density={density} themeSelector={<>{themeSelector}{routeLink}</>} />;
    return <Suspense fallback={<GalleryLoading />}>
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
      content = <SpecimenShell key={route.entry.canonicalId} entry={route.entry} theme={theme} density={density} renderHomeSample={renderHomeSample} />;
      break;
    }
    case "overview":
      content = <GalleryOverview />;
      break;
    case "library":
      content = <GalleryLibrary />;
      break;
    case "audit":
      content = <Suspense fallback={<GalleryLoading />}>
        <GalleryStream theme={theme} density={density} renderSample={renderHomeSample} audit />
      </Suspense>;
      break;
    case "review":
      content = <GalleryReview />;
      break;
  }

  return <GalleryDocumentationShell view={route.view} theme={theme} density={density} onThemeChange={changeTheme}>
    {content}
  </GalleryDocumentationShell>;
}
