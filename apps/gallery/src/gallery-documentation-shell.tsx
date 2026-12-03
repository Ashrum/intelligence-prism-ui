import { Button, Sheet, SheetHeader, SheetPopup, SheetTitle, SheetTrigger } from "@ole/ui";
import { BookOpen, ChevronRight, FlaskConical, LayoutList, Moon, PanelLeftOpen, Sun } from "lucide-react";
import { useCallback, useEffect, useId, useLayoutEffect, useRef, useState, type MouseEvent } from "react";
import { GalleryCommand, GalleryCommandButton } from "./gallery-command";
import { GalleryNavigationContext, galleryLinkHref, linkToGalleryView, useGalleryFilters } from "./gallery-filters";
import { EmptyGalleryResults, GalleryScenarioFilters } from "./gallery-index";
import { gallerySearchRequest, isGallerySearchAvailable } from "./gallery-keyboard";
import {
  componentDirectorySearchId, entryForCanonicalId, galleryHref, galleryLocationChange, galleryRouteGroups, goldenSpecimenId,
  readGalleryRoute, specimenHref, type DocumentationGalleryView, type GalleryEntry,
} from "./gallery-routes";
import {
  GalleryStatus, GallerySurface, Wordmark, isPlainLinkClick, useMediaQuery,
  type GallerySurfaceProps, type GalleryTheme,
} from "./gallery-shell";

const primaryLinks = [
  { view: "library", label: "Library", icon: BookOpen },
  { view: "overview", label: "Overview", icon: LayoutList },
  { view: "specimen", label: "Specimen", icon: FlaskConical },
] as const;

type FocusRequest = { anchor: string; cold?: boolean };

function GallerySidebarCategories({ location, activeGroup, activeSpecimen, onNavigate }: {
  location: URL;
  activeGroup: string | undefined;
  activeSpecimen: string | undefined;
  onNavigate: (event: MouseEvent<HTMLAnchorElement>, target: URL, view: DocumentationGalleryView) => void;
}) {
  const idPrefix = useId();
  const [disclosure, setDisclosure] = useState(() => ({ activeGroup, overrides: new Map<string, boolean>() }));
  if (activeGroup !== disclosure.activeGroup) {
    const overrides = new Map(disclosure.overrides);
    if (activeGroup) overrides.delete(activeGroup);
    setDisclosure({ activeGroup, overrides });
  }

  return <nav className="gallery-sidebar-categories" aria-label="Categories">
    <h2>Categories</h2>
    {galleryRouteGroups.map(({ id, label, entries }) => {
      const expanded = disclosure.overrides.get(id) ?? activeGroup === id;
      const controls = `${idPrefix}-${id}`;
      return <div key={id} data-gallery-category={id}>
        <Button size="sm" variant="ghost" className="gallery-sidebar-link gallery-sidebar-category"
          aria-expanded={expanded} aria-controls={controls} aria-description={`${entries.length} 个样例`}
          onClick={() => {
            const overrides = new Map(disclosure.overrides).set(id, !expanded);
            setDisclosure({ activeGroup, overrides });
          }}>
          <ChevronRight aria-hidden="true" />
          <span className="gallery-sidebar-category-label">{label}</span>
          <span className="gallery-sidebar-category-count" aria-hidden="true" data-gallery-group-count="">{entries.length}</span>
        </Button>
        <ul className="gallery-sidebar-category-items" id={controls} hidden={!expanded}>
          {entries.map(({ canonicalId, example }) => {
            const target = new URL(specimenHref(canonicalId, location.search), location);
            return <li key={canonicalId}>
              <Button size="sm" variant="ghost" className="gallery-sidebar-link gallery-sidebar-specimen"
                aria-current={canonicalId === activeSpecimen ? "location" : undefined} data-gallery-directory-result={canonicalId}
                render={<a href={galleryLinkHref(target)} onClick={(event) => onNavigate(event, target, "specimen")} />}>
                {example.label}
              </Button>
            </li>;
          })}
        </ul>
      </div>;
    })}
  </nav>;
}

export function GalleryDocumentationShell({ view, theme, density, onThemeChange, children }: GallerySurfaceProps & {
  view: DocumentationGalleryView;
  onThemeChange: (theme: GalleryTheme) => void;
}) {
  const desktop = useMediaQuery("(min-width: 768px)");
  const navigation = useGalleryFilters(view);
  const [directoryOpen, setDirectoryOpen] = useState(false);
  const [commandOpen, setCommandOpen] = useState(false);
  const [searchFocusReturned, setSearchFocusReturned] = useState(false);
  const [focusRequest, setFocusRequest] = useState<FocusRequest | null>(null);
  const [restoration, setRestoration] = useState(0);
  const main = useRef<HTMLElement>(null);
  const search = useRef<HTMLButtonElement>(null);
  const directoryTrigger = useRef<HTMLButtonElement>(null);
  const previousSpecimen = useRef(goldenSpecimenId);
  const commandAfterDrawer = useRef(false);
  const navigatingFromDrawer = useRef(false);
  const suppressDrawerReturn = useRef(false);
  const focusAfterDrawer = useRef<FocusRequest | null>(null);
  const retainedFocusHash = useRef<string | null>(null);
  const commandResultHref = useRef<string | null>(null);
  const presentedRoute = useRef<string | null>(null);

  const openCommand = useCallback(() => {
    if (commandOpen) return;
    setSearchFocusReturned(false);
    if (directoryOpen && !desktop) {
      commandAfterDrawer.current = true;
      suppressDrawerReturn.current = true;
      setDirectoryOpen(false);
    } else {
      setCommandOpen(true);
    }
  }, [commandOpen, desktop, directoryOpen]);

  function returnToSearch() {
    setSearchFocusReturned(true);
    if (desktop) search.current?.focus({ preventScroll: true, focusVisible: true });
    else changeDirectoryOpen(true);
  }

  function changeDirectoryOpen(open: boolean) {
    if (open) suppressDrawerReturn.current = false;
    setDirectoryOpen(open);
  }

  function directoryTransitionComplete(open: boolean) {
    if (open) return;
    if (commandAfterDrawer.current) {
      commandAfterDrawer.current = false;
      setCommandOpen(true);
    }
    navigatingFromDrawer.current = false;
    if (focusAfterDrawer.current) {
      setFocusRequest(focusAfterDrawer.current);
      focusAfterDrawer.current = null;
    }
  }

  useLayoutEffect(() => {
    if (view === "specimen" && navigation.activeCanonicalId) previousSpecimen.current = navigation.activeCanonicalId;
  }, [navigation.activeCanonicalId, view]);

  useEffect(() => {
    if (desktop) setDirectoryOpen(false);
  }, [desktop]);

  useEffect(() => {
    function onSearchKey(event: KeyboardEvent) {
      if (commandOpen || !isGallerySearchAvailable(event)) return;
      event.preventDefault();
      openCommand();
    }
    // Bubble so the active specimen can claim its own shortcut first.
    document.addEventListener("keydown", onSearchKey);
    window.addEventListener(gallerySearchRequest, openCommand);
    return () => {
      document.removeEventListener("keydown", onSearchKey);
      window.removeEventListener(gallerySearchRequest, openCommand);
    };
  }, [commandOpen, openCommand]);

  useLayoutEffect(() => {
    function noteFocusOwner(event: Event) {
      if (!(event instanceof CustomEvent)) return;
      const { focusOwner } = event.detail ?? {};
      if (focusOwner === "stage" || focusOwner === "control") retainedFocusHash.current = window.location.hash;
    }
    function clearRetainedFocus() { retainedFocusHash.current = null; }
    function restore() {
      clearRetainedFocus();
      setRestoration((value) => value + 1);
    }
    window.addEventListener(galleryLocationChange, noteFocusOwner, true);
    window.addEventListener("hashchange", clearRetainedFocus, true);
    window.addEventListener("popstate", restore);
    return () => {
      window.removeEventListener(galleryLocationChange, noteFocusOwner, true);
      window.removeEventListener("hashchange", clearRetainedFocus, true);
      window.removeEventListener("popstate", restore);
    };
  }, []);

  const requestFocus = useCallback((request: FocusRequest) => {
    if (navigatingFromDrawer.current) focusAfterDrawer.current = request;
    else setFocusRequest(request);
  }, []);

  useLayoutEffect(() => {
    const { anchor, url } = navigation;
    const retainFocus = retainedFocusHash.current === url.hash;
    const commandOwnsFocus = commandResultHref.current === url.href;
    retainedFocusHash.current = null;
    commandResultHref.current = null;
    const key = `${view}|${url.hash}|${restoration}`;
    const previous = presentedRoute.current;
    if (key === previous) return;
    presentedRoute.current = key;
    if (retainFocus || commandOwnsFocus) return;
    if (anchor === componentDirectorySearchId) openCommand();
    else if (anchor || previous) requestFocus({ anchor: anchor ?? "gallery-main", cold: !previous });
  }, [navigation.anchor, navigation.url, openCommand, requestFocus, restoration, view]);

  useEffect(() => {
    if (!focusRequest) return;
    const { anchor, cold } = focusRequest;
    const frame = requestAnimationFrame(() => {
      const target = view === "specimen" && anchor !== "gallery-main"
        ? main.current?.querySelector<HTMLElement>("[data-specimen-id]")
        : document.getElementById(anchor);
      if (!target || !main.current?.contains(target)) return;
      const reducedMotion = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
      target.focus({ preventScroll: true, focusVisible: cold ? false : undefined });
      target.scrollIntoView({ behavior: cold || reducedMotion ? "instant" : "smooth" });
    });
    return () => cancelAnimationFrame(frame);
  }, [focusRequest, view]);

  function navigate(target: URL, nextView: DocumentationGalleryView) {
    if (directoryOpen && !desktop) {
      navigatingFromDrawer.current = true;
      suppressDrawerReturn.current = true;
      setDirectoryOpen(false);
    }
    if (nextView === view && target.hash === window.location.hash) {
      requestFocus({ anchor: navigation.anchor ?? "gallery-main" });
    }
    navigation.navigate(target, nextView);
  }

  function followLink(event: MouseEvent<HTMLAnchorElement>, target: URL, nextView: DocumentationGalleryView) {
    if (!isPlainLinkClick(event)) return;
    event.preventDefault();
    navigate(target, nextView);
  }

  function navigateInCanvas(event: MouseEvent<HTMLElement>) {
    if (!isPlainLinkClick(event) || !(event.target instanceof Element)) return;
    const link = event.target.closest<HTMLAnchorElement>("a[href]");
    if (!link || link.target || link.hasAttribute("download")) return;
    const target = new URL(link.href);
    if (target.origin !== navigation.url.origin || target.pathname !== galleryHref()) return;
    const localAnchor = link.getAttribute("href")?.startsWith("#");
    if (localAnchor && target.hash === "#gallery-main") {
      event.preventDefault();
      requestFocus({ anchor: "gallery-main" });
      return;
    }
    if (localAnchor && target.hash === `#${componentDirectorySearchId}`) {
      event.preventDefault();
      openCommand();
      return;
    }
    if (localAnchor && view === "audit") {
      event.preventDefault();
      navigate(target, view);
      return;
    }
    if (localAnchor) return;
    const route = readGalleryRoute(target);
    if (route.kind === "gallery" &&
      (route.view === "library" || route.view === "overview" || route.view === "specimen" || route.view === "audit")) {
      event.preventDefault();
      navigate(target, route.view);
    }
  }

  function selectCommandResult(entry: GalleryEntry) {
    const target = new URL(specimenHref(entry.canonicalId, navigation.url.search), navigation.url);
    commandResultHref.current = target.href !== window.location.href ? target.href : null;
    setFocusRequest(null);
    navigation.navigate(target, "specimen");
    window.scrollTo({ top: 0, behavior: "instant" });
  }

  const library = linkToGalleryView(navigation.url, "library");
  const specimen = navigation.activeCanonicalId && view === "specimen" ? navigation.activeCanonicalId : previousSpecimen.current;
  const activeSpecimen = view === "specimen" ? specimen : undefined;
  const activeGroup = (navigation.activeCanonicalId ? entryForCanonicalId(navigation.activeCanonicalId)?.asset.group : undefined) ??
    galleryRouteGroups.find(({ anchor }) => navigation.anchor === anchor)?.id;
  const ThemeIcon = theme === "light" ? Moon : Sun;
  const nextTheme = theme === "light" ? "dark" : "light";

  const sidebar = <div className="gallery-sidebar" data-gallery-sidebar="" data-visual-scope="chrome">
    <div className="gallery-sidebar-search">
      <GalleryCommandButton buttonRef={search} focusReturned={searchFocusReturned}
        onBlur={() => setSearchFocusReturned(false)} onClick={openCommand} />
    </div>
    <div className="gallery-sidebar-scroll">
      <nav className="gallery-sidebar-primary" aria-label="Gallery">
        {primaryLinks.map(({ view: linkView, label, icon: Icon }) => {
          const target = linkView === "specimen" ? new URL(specimenHref(specimen, navigation.url.search), navigation.url)
            : linkView === "library" ? library : new URL(galleryHref("?view=overview"), navigation.url);
          return <Button key={linkView} size="sm" variant="ghost" className="gallery-sidebar-link"
            aria-current={view === linkView ? "page" : undefined}
            render={<a href={galleryLinkHref(target)} onClick={(event) => followLink(event, target, linkView)} />}>
            <Icon aria-hidden="true" /><span>{label}</span>
          </Button>;
        })}
      </nav>
      <GallerySidebarCategories location={navigation.url} activeGroup={activeGroup} activeSpecimen={activeSpecimen} onNavigate={followLink} />
    </div>
    <GalleryStatus />
  </div>;

  return <GalleryNavigationContext.Provider value={navigation}>
    <GallerySurface theme={theme} density={density} onSkipToContent={navigateInCanvas} documentation>
      <Sheet open={directoryOpen && !desktop} onOpenChange={changeDirectoryOpen} onOpenChangeComplete={directoryTransitionComplete}>
        <header className="gallery-topbar gallery-document-topbar" data-slot="gallery-topbar" data-visual-scope="chrome">
          <div className="gallery-brand">
            {!desktop && <SheetTrigger ref={directoryTrigger} aria-label="组件目录" title="组件目录"
              render={<Button size="icon-sm" variant="ghost" />}><PanelLeftOpen aria-hidden="true" /></SheetTrigger>}
            <Wordmark onClick={(event) => followLink(event, library, "library")} />
          </div>
          <Button size="icon-sm" variant="outline" className="min-h-8 min-w-8 rounded-full text-muted-foreground before:rounded-full"
            aria-label="切换主题" aria-pressed={theme === "dark"}
            title={nextTheme === "dark" ? "切换至深色主题" : "切换至浅色主题"}
            onClick={() => onThemeChange(nextTheme)}><ThemeIcon aria-hidden="true" /></Button>
        </header>
        <div className="gallery-content gallery-document-content" data-directory={desktop ? "expanded" : undefined}>
          {desktop && <aside className="gallery-document-rail" aria-label="组件目录">{sidebar}</aside>}
          <main ref={main} id="gallery-main" className="gallery-main" data-gallery-view={view} tabIndex={-1} onClick={navigateInCanvas}>
            <div className="gallery-canvas">
              {view === "audit" && <>
                <h1 className="gallery-page-title">Audit</h1>
                <GalleryScenarioFilters announceCount onClear={() => main.current?.focus({ preventScroll: true })} />
                {!navigation.matchedCanonicalIds.size && <EmptyGalleryResults />}
              </>}
              {children}
            </div>
          </main>
        </div>
        {!desktop && <SheetPopup side="left" className="gallery-document-drawer" initialFocus={search}
          finalFocus={() => suppressDrawerReturn.current ? false : directoryTrigger.current || true}
          data-visual-scope="chrome" closeProps={{ "aria-label": "关闭组件目录" }}>
          <SheetHeader><SheetTitle>组件目录</SheetTitle></SheetHeader>
          {sidebar}
        </SheetPopup>}
      </Sheet>
      <GalleryCommand open={commandOpen} onOpenChange={setCommandOpen} onClose={returnToSearch} onSelect={selectCommandResult} />
    </GallerySurface>
  </GalleryNavigationContext.Provider>;
}
