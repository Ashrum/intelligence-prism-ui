import { Button, Sheet, SheetHeader, SheetPopup, SheetTitle, SheetTrigger } from "@ole/ui";
import { BarChart3, CalendarDays, ClipboardList, Grid2X2, List, ListOrdered, MessageCircle, PanelLeftOpen, Workflow } from "lucide-react";
import { useCallback, useEffect, useLayoutEffect, useRef, useState, type MouseEvent } from "react";
import { readBadgeEvidence } from "./b-stage-routes";
import { GalleryCommand } from "./gallery-command";
import { GalleryDesktopHeader } from "./gallery-desktop-header";
import { featuredGalleryGroups, featuredSpecimens, featuredSpecimen, featuredGroupForUrl } from "./gallery-featured";
import { GalleryNavigationContext, galleryLinkHref, linkToGalleryView, useGalleryFilters } from "./gallery-filters";
import { EmptyGalleryResults, GalleryScenarioFilters } from "./gallery-index";
import { gallerySearchRequest, isGallerySearchAvailable } from "./gallery-keyboard";
import {
  catalogSpecimenHref, componentDirectorySearchId, galleryEntries, galleryHref, galleryLocationChange, galleryOverviewCategories,
  overviewCategoryUrl, readGalleryRoute, readOverviewCategory,
  type DocumentationGalleryView, type GalleryEntry,
} from "./gallery-routes";
import { GalleryStatus, GallerySurface, isPlainLinkClick, useMediaQuery, type GallerySurfaceProps, type GalleryTheme } from "./gallery-shell";
import "./gallery-desktop-layout.css";

const categoryIcons = { agent: MessageCircle, component: CalendarDays, education: ListOrdered, analytics: BarChart3 };
type GalleryReturnLink = { page: string; href: string; scrollY: number };
type FocusRequest = { anchor: string; cold?: boolean; returnLink?: GalleryReturnLink };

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
  const overviewCategory = view === "overview" ? readOverviewCategory(navigation.url) : undefined;
  const activeSpecimenId = navigation.activeCanonicalId ?? "";
  const currentFeaturedGroup = view === "specimen"
    ? featuredSpecimen(activeSpecimenId) : featuredGroupForUrl(navigation.url);
  const currentSidebarCategory = overviewCategory ?? currentFeaturedGroup?.id;
  const main = useRef<HTMLElement>(null);
  const search = useRef<HTMLButtonElement>(null);
  const sidebarScroll = useRef<HTMLDivElement>(null);
  const directoryTrigger = useRef<HTMLButtonElement>(null);
  const commandAfterDrawer = useRef(false);
  const navigatingFromDrawer = useRef(false);
  const suppressDrawerReturn = useRef(false);
  const focusAfterDrawer = useRef<FocusRequest | null>(null);
  const retainedFocusHash = useRef<string | null>(null);
  const commandResultHref = useRef<string | null>(null);
  const presentedRoute = useRef<string | null>(null);
  const returnLink = useRef<GalleryReturnLink | undefined>(undefined);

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
    search.current?.focus({ preventScroll: true, focusVisible: true });
  }

  function changeDirectoryOpen(open: boolean) {
    if (open) suppressDrawerReturn.current = false;
    setDirectoryOpen(open);
  }

  const revealCurrentSidebarLink = useCallback(() => {
    const pane = sidebarScroll.current;
    const current = pane?.querySelector('[aria-current="location"]');
    if (!pane || !current) return;
    const visible = pane.getBoundingClientRect();
    const target = current.getBoundingClientRect();
    const inset = parseFloat(getComputedStyle(pane).scrollPaddingBlockStart) || 0;
    if (target.top < visible.top + inset) pane.scrollTop += target.top - visible.top - inset;
    else if (target.bottom > visible.bottom - inset) pane.scrollTop += target.bottom - visible.bottom + inset;
  }, []);

  function directoryTransitionComplete(open: boolean) {
    if (open) {
      revealCurrentSidebarLink();
      return;
    }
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

  useLayoutEffect(revealCurrentSidebarLink, [currentSidebarCategory, desktop, revealCurrentSidebarLink]);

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
    function restore(event: PopStateEvent) {
      clearRetainedFocus();
      const saved = event.state?.galleryReturnLink;
      returnLink.current = saved?.page === window.location.href ? saved : undefined;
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
    const { activeCanonicalId, anchor, url } = navigation;
    const retainFocus = retainedFocusHash.current === url.hash;
    const commandOwnsFocus = commandResultHref.current === url.href;
    const badgeEvidenceOwnsFocus = view === "specimen" && activeCanonicalId === "status-labels" && readBadgeEvidence(url);
    retainedFocusHash.current = null;
    commandResultHref.current = null;
    const key = `${view}|${url.searchParams.get("group") ?? ""}|${url.hash}|${restoration}`;
    const previous = presentedRoute.current;
    if (key === previous) return;
    presentedRoute.current = key;
    if ((view === "library" || view === "overview") && returnLink.current) {
      requestFocus({ anchor: "gallery-main", returnLink: returnLink.current });
      returnLink.current = undefined;
      return;
    }
    if (retainFocus || commandOwnsFocus || badgeEvidenceOwnsFocus) {
      setFocusRequest(null);
      focusAfterDrawer.current = null;
      return;
    }
    if (anchor === componentDirectorySearchId) openCommand();
    else if (anchor || previous) requestFocus({ anchor: anchor ?? "gallery-main", cold: !previous });
  }, [navigation.activeCanonicalId, navigation.anchor, navigation.url, openCommand, requestFocus, restoration, view]);

  useEffect(() => {
    if (!focusRequest) return;
    const { anchor, cold } = focusRequest;
    const root = main.current;
    if (!root) return;
    let observer: MutationObserver | undefined;
    const focusTarget = () => {
      const saved = focusRequest.returnLink;
      if (saved) {
        const link = Array.from(root.querySelectorAll<HTMLAnchorElement>("a[href]")).find((item) => item.href === saved.href);
        if (link) {
          link.focus({ preventScroll: true });
          window.scrollTo({ top: saved.scrollY, behavior: "instant" });
          link.scrollIntoView({ block: "nearest", inline: "nearest", behavior: "instant" });
          return true;
        }
      }
      // Let the specimen finish restoring the evidence link after browser history traversal.
      const focused = document.activeElement;
      if (view === "specimen" && anchor === "status-labels" && (root.querySelector("[data-badge-restoring-focus]") ||
        root.contains(focused) && focused?.matches("[data-badge-evidence-link]"))) return true;
      const target = view === "specimen" && anchor !== "gallery-main"
        ? root.querySelector<HTMLElement>("[data-engineering-stage] #specimen-title") ?? root.querySelector<HTMLElement>("[data-specimen-id]")
        : document.getElementById(anchor);
      if (!target || !root.contains(target)) return false;
      observer?.disconnect();
      const reducedMotion = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
      target.focus({ preventScroll: true, focusVisible: cold ? false : undefined });
      const heading = target.matches("#specimen-title");
      target.scrollIntoView({ behavior: cold || reducedMotion ? "instant" : "smooth", block: heading ? "nearest" : "start" });
      return true;
    };
    const frame = requestAnimationFrame(() => {
      // The audit stream, like a specimen, may mount its anchor after Suspense resolves.
      if (focusTarget() || (view !== "specimen" && view !== "audit")) return;
      observer = new MutationObserver(focusTarget);
      observer.observe(root, { childList: true, subtree: true });
    });
    const cancel = () => {
      cancelAnimationFrame(frame);
      observer?.disconnect();
    };
    window.addEventListener("pointerdown", cancel, true);
    window.addEventListener("keydown", cancel, true);
    return () => {
      cancel();
      window.removeEventListener("pointerdown", cancel, true);
      window.removeEventListener("keydown", cancel, true);
    };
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
      (route.view === "library" || route.view === "overview" || route.view === "specimen" || route.view === "audit" || route.view === "agent" || route.view === "review")) {
      event.preventDefault();
      if ((view === "library" || view === "overview") && route.view === "specimen") {
        const galleryReturnLink: GalleryReturnLink = { page: window.location.href, href: link.href, scrollY: window.scrollY };
        window.history.replaceState({ ...window.history.state, galleryReturnLink }, "");
      }
      navigate(target, route.view);
    }
  }

  function selectCommandResult(entry: GalleryEntry, state?: string) {
    const target = new URL(catalogSpecimenHref(entry.canonicalId, navigation.url.search), navigation.url);
    if (state) target.searchParams.set("state", state);
    commandResultHref.current = target.href !== window.location.href ? target.href : null;
    setFocusRequest(null);
    navigation.navigate(target, "specimen");
    window.scrollTo({ top: 0, behavior: "instant" });
  }

  const library = linkToGalleryView(navigation.url, "library");
  const indexUrl = new URL(galleryHref("?view=overview"), navigation.url);
  const topLinks = [
    { label: "组件画廊", view: "library", count: featuredSpecimens.length, target: library, icon: Grid2X2 },
    { label: "样例索引", view: "overview", count: galleryEntries.length, target: indexUrl, icon: List },
    { label: "Agent 操作样例", view: "agent", count: undefined, target: new URL(galleryHref("?view=agent"), navigation.url), icon: Workflow },
    { label: "验收清单", view: "review", count: undefined, target: new URL(galleryHref("?view=review"), navigation.url), icon: ClipboardList },
  ] as const;
  const sidebar = <div className="gallery-sidebar gal-rail" data-gallery-sidebar="" data-visual-scope="chrome">
    <div ref={sidebarScroll} className="gal-rail-scroll">
      <nav className="gal-rail-nav" aria-label="主导航">
        {topLinks.map(({ label, view: targetView, count, target, icon: Icon }) => {
          const current = view === targetView && (view === "overview" || !currentFeaturedGroup);
          return <Button key={targetView} variant={current ? "secondary" : "ghost"} focusMode="inset" className="gal-rail-link"
            aria-current={current ? "page" : undefined}
            render={<a href={galleryLinkHref(target)} onClick={(event) => followLink(event, target, targetView)} />}>
            <Icon aria-hidden="true" /><span>{label}</span>{count !== undefined && <span className="gal-rail-count">{count}</span>}
          </Button>;
        })}
      </nav>
      {view === "overview" ? <nav className="gal-rail-nav" aria-label="样例分类">
        <h2>样例分类</h2>
        {galleryOverviewCategories.map(({ id, label, count }) => {
          const target = overviewCategoryUrl(navigation.url, id);
          const current = overviewCategory === id;
          return <Button key={id} variant={current ? "secondary" : "ghost"} focusMode="inset" className="gal-rail-link"
            aria-current={current ? "location" : undefined}
            render={<a href={galleryLinkHref(target)} onClick={(event) => followLink(event, target, "overview")} />}>
            <span>{label}</span>{count !== undefined && <span className="gal-rail-count">{count}</span>}
          </Button>;
        })}
      </nav> : <nav className="gal-rail-nav" aria-label="精选分类">
        <h2>精选分类</h2>
        {featuredGalleryGroups.map((group) => {
          const Icon = categoryIcons[group.id];
          const target = new URL(galleryHref("?view=library"), navigation.url);
          target.searchParams.set("group", group.id);
          const current = currentFeaturedGroup?.id === group.id;
          return <Button key={group.id} variant={current ? "secondary" : "ghost"} focusMode="inset" className="gal-rail-link"
            aria-current={current ? "location" : undefined}
            render={<a href={galleryLinkHref(target)} onClick={(event) => followLink(event, target, "library")} />}>
            <Icon aria-hidden="true" /><span>{group.label}</span><span className="gal-rail-count">{group.count}</span>
          </Button>;
        })}
      </nav>}
    </div>
    <div className="gal-rail-build"><span className="gal-rail-build-label">组件构建版本</span><GalleryStatus /></div>
  </div>;

  return <GalleryNavigationContext.Provider value={navigation}>
    <GallerySurface theme={theme} density={density} onSkipToContent={navigateInCanvas} documentation>
      <Sheet open={directoryOpen && !desktop} onOpenChange={changeDirectoryOpen} onOpenChangeComplete={directoryTransitionComplete}>
        <GalleryDesktopHeader theme={theme} onThemeChange={onThemeChange} homeHref={galleryLinkHref(library)}
          onHomeClick={(event) => followLink(event, library, "library")}
          menuTrigger={!desktop && <SheetTrigger ref={directoryTrigger} aria-label="组件目录"
            render={<Button size="icon-sm" variant="ghost" />}><PanelLeftOpen aria-hidden="true" /></SheetTrigger>}
          searchRef={search} searchFocusReturned={searchFocusReturned}
          onSearchBlur={() => setSearchFocusReturned(false)} onOpenSearch={openCommand}
          onQuickSelect={view === "library" ? selectCommandResult : undefined} />
        <div className="gallery-content gallery-document-content" data-directory={desktop ? "expanded" : undefined}>
          {desktop && <aside className="gallery-document-rail" aria-label="组件目录">{sidebar}</aside>}
          <main ref={main} id="gallery-main" className="gallery-main" data-gallery-view={view} tabIndex={-1} onClick={navigateInCanvas}>
            <div className="gallery-canvas">
              {(view === "agent" || view === "review") && <h1 className="gallery-page-title">{view === "agent" ? "Agent 操作样例" : "验收清单"}</h1>}
              {view === "audit" && <>
                <h1 className="gallery-page-title">验收</h1>
                <GalleryScenarioFilters announceCount onClear={() => main.current?.focus({ preventScroll: true })} />
                {!navigation.matchedCanonicalIds.size && <EmptyGalleryResults />}
              </>}
              {children}
            </div>
          </main>
        </div>
        {!desktop && <SheetPopup side="left" className="gallery-document-drawer" initialFocus={true}
          finalFocus={() => suppressDrawerReturn.current ? false : directoryTrigger.current || true}
          data-visual-scope="chrome" closeProps={{ "aria-label": "关闭组件目录" }}>
          <SheetHeader><SheetTitle>组件目录</SheetTitle></SheetHeader>
          {sidebar}
        </SheetPopup>}
      </Sheet>
      <GalleryCommand open={commandOpen} onOpenChange={setCommandOpen} onClose={returnToSearch} onSelect={selectCommandResult}
        onToggleTheme={() => onThemeChange(theme === "light" ? "dark" : "light")} onOpenIndex={() => navigate(indexUrl, "overview")} />
    </GallerySurface>
  </GalleryNavigationContext.Provider>;
}
