import {
  Button, PortalScope, Popover, PopoverPopup, PopoverTitle, PopoverTrigger,
  Sheet, SheetHeader, SheetPopup, SheetTitle, SheetTrigger, type OleDensity,
} from "@ole/ui";
import { ArrowLeft, ClipboardList, Info, LayoutGrid, PanelLeftClose, PanelLeftOpen, Search, SlidersHorizontal, Workflow } from "lucide-react";
import { useCallback, useEffect, useLayoutEffect, useRef, useState, useSyncExternalStore, type MouseEvent, type ReactNode } from "react";
import { ComponentDirectory, ReferenceLinks, componentDirectorySearchId } from "./gallery-index";
import { hasOpenModal, isSearchShortcut } from "./gallery-keyboard";
import { releaseReferences } from "./gallery-pack-e-catalog";
import { galleryAnchor, galleryHref, galleryLocationChange, galleryReferenceHref, type GalleryView } from "./gallery-routes";
import sceneSource from "./layout-fixtures.tsx?scene-source";
import geistLicense from "./typefaces/OFL.txt?url";

const views = {
  components: { href: "components", label: "组件", short: "组件", icon: LayoutGrid, title: "组件 Gallery" },
  agent: { href: "?view=agent", label: "Agent 操作样例", short: "Agent", icon: Workflow, title: "OLE Agent 操作样例" },
  review: { href: "?view=review", label: "验收清单", short: "验收", icon: ClipboardList, title: "验收清单" },
} as const;

const directoryHash = `#${componentDirectorySearchId}`;
const directoryRailQuery = "(min-width: 1280px)";
const compactToolbarQuery = "(width < 760px)";

function useMediaQuery(query: string) {
  return useSyncExternalStore((onChange) => {
    const media = window.matchMedia(query);
    media.addEventListener("change", onChange);
    return () => media.removeEventListener("change", onChange);
  }, () => window.matchMedia(query).matches);
}

function isPlainLinkClick(event: MouseEvent) {
  return !event.defaultPrevented && event.button === 0 && !event.metaKey && !event.ctrlKey && !event.shiftKey && !event.altKey;
}

function GalleryViewNavigation({ view }: { view: GalleryView }) {
  return <nav className="gallery-view-navigation" aria-label="Gallery 页面">
    {Object.entries(views).map(([key, { href, label, short, icon: Icon }]) => (
      <Button key={key} variant={view === key ? "secondary" : "ghost"} size="xs" aria-label={label} title={label}
        aria-current={view === key ? "page" : undefined} render={<a href={galleryHref(href)} />}>
        <span className="gallery-nav-label">{label}</span>
        <span className="gallery-nav-short" aria-hidden="true">{short}</span>
        <Icon className="gallery-nav-icon" aria-hidden="true" />
      </Button>
    ))}
  </nav>;
}

function Wordmark() {
  return <a href={galleryHref()} className="wordmark" aria-label="OLE UI Gallery">
    <span className="wordmark-mark" aria-hidden="true"><span /><span /><span /></span><span className="wordmark-label">OLE UI</span>
  </a>;
}

function GalleryPreferences({ children }: { children: ReactNode }) {
  const compact = useMediaQuery(compactToolbarQuery);
  if (!compact) return <div className="gallery-preferences">{children}</div>;
  return <Popover>
    <PopoverTrigger aria-label="主题与密度" title="主题与密度" render={<Button size="icon-sm" variant="ghost" />}>
      <SlidersHorizontal aria-hidden="true" />
    </PopoverTrigger>
    <PopoverPopup align="end" className="gallery-preference-popup">
      <div><PopoverTitle>主题与密度</PopoverTitle><div className="gallery-preferences">{children}</div></div>
    </PopoverPopup>
  </Popover>;
}

function GalleryProvenance() {
  const { uiVersion, revision, baseRevision, unbound } = sceneSource;
  const sha = revision ?? baseRevision;
  return (
    <Popover>
      <PopoverTrigger aria-label="版本与依据" title="版本与依据" render={<Button size="xs" variant="ghost" />}>
        <code className="gallery-version">
          {uiVersion}{sha && <span className="gallery-short-revision" data-gallery-revision={revision ?? undefined}
            data-gallery-base-revision={revision ? undefined : sha} title={sha}> · {sha.slice(0, 8)}</span>}
        </code>
        <Info aria-hidden="true" />
        <span className="gallery-provenance-label">版本与依据</span>
      </PopoverTrigger>
      <PopoverPopup align="end" className="w-80 max-w-(--available-width)">
        <div className="gallery-provenance">
          <PopoverTitle>版本与依据</PopoverTitle>
          <dl>
            <div><dt>Gallery 构建解析</dt><dd><code>@ole/ui@{uiVersion}</code></dd></div>
            {sha && <div><dt>{revision ? "组件仓源码" : "工作树基准提交"}</dt><dd><code>{sha}</code></dd></div>}
          </dl>
          {unbound && <p className="text-ui-meta text-muted-foreground">{unbound}</p>}
          <ReferenceLinks label="全局视觉参考" references={[
            { label: "COSS", href: "https://coss.com/ui/docs" },
            { label: "shadcn/ui", href: "https://ui.shadcn.com/docs/components" },
            { label: "Geist 视觉与状态", href: "https://vercel.com/geist/" },
            { label: "Geist 字体许可", href: geistLicense },
          ]} />
          <div className="grid gap-(--ole-spacing-4)">
            <h3 className="text-ui-meta font-semibold">发布与业务准入依据</h3>
            <ReferenceLinks label="发布与业务准入依据" references={releaseReferences} />
          </div>
        </div>
      </PopoverPopup>
    </Popover>
  );
}

type GallerySurfaceProps = { theme: "light" | "dark"; density: OleDensity; children: ReactNode };

function GallerySurface({ theme, density, children }: GallerySurfaceProps) {
  const portals = useRef<HTMLDivElement>(null);
  return <div className="gallery gallery-shell" data-prism-theme={theme} data-ole-context={theme} data-ole-density={density}>
    <PortalScope container={portals} oleContext={theme} oleDensity={density}>
      <a className="skip-link" href="#gallery-main">跳转到内容</a>
      {children}
    </PortalScope>
    <div ref={portals} data-gallery-portals="" />
  </div>;
}

export function GalleryPreview({ theme, density, preferences, title, legacyHref, missingId, focusStage, children }: GallerySurfaceProps & {
  preferences: ReactNode;
  title: string;
  legacyHref?: string;
  missingId?: string;
  focusStage?: boolean;
}) {
  const heading = useRef<HTMLHeadingElement>(null);
  const main = useRef<HTMLElement>(null);
  useLayoutEffect(() => {
    if (missingId) heading.current?.focus();
    else if (focusStage) main.current?.querySelector<HTMLElement>('[data-slot="stage"]')?.focus({ preventScroll: true });
  }, [focusStage, missingId]);
  return <GallerySurface theme={theme} density={density}>
    <header className="gallery-topbar" data-slot="gallery-topbar">
      <Wordmark />
      <div className="gallery-topbar-actions"><GalleryPreferences>{preferences}</GalleryPreferences><GalleryProvenance /></div>
    </header>
    <main ref={main} id="gallery-main" className="gallery-main" tabIndex={-1}
      data-slot={missingId ? "gallery-preview-error" : "gallery-preview"}>
      <div className="gallery-canvas">
        <div className="gallery-preview-heading">
          <Button variant="ghost" size="sm" render={<a href={galleryHref("components")} />}><ArrowLeft aria-hidden="true" />返回组件 Gallery</Button>
          <h1 ref={heading} className="gallery-page-title" tabIndex={missingId ? -1 : undefined}>{title}</h1>
          {missingId && <p>预览 ID <code>{missingId}</code> 暂无独立页面。</p>}
          {legacyHref && <Button variant="outline" size="sm" render={<a href={galleryReferenceHref(legacyHref)} />}>在原入口打开样例</Button>}
        </div>
        {children}
      </div>
    </main>
  </GallerySurface>;
}

export function GalleryShell({ view, theme, density, preferences, children }: GallerySurfaceProps & {
  view: GalleryView;
  preferences: ReactNode;
}) {
  const components = view === "components";
  const inlineDirectory = useMediaQuery(directoryRailQuery);
  const [directoryQuery, setDirectoryQuery] = useState(() => new URLSearchParams(window.location.search).get("query") ?? "");
  const [directoryOpen, setDirectoryOpen] = useState(false);
  const [railExpanded, setRailExpanded] = useState(true);
  const [currentAnchor, setCurrentAnchor] = useState(() => galleryAnchor(window.location.hash));
  const search = useRef<HTMLInputElement>(null);
  const directoryTrigger = useRef<HTMLButtonElement>(null);
  const searchOrigin = useRef<HTMLElement | null>(null);
  const pendingSearchFocus = useRef(false);
  const pendingAnchor = useRef<string | null>(null);
  const focusInlineSearch = useCallback(() => {
    if (search.current) search.current.focus();
    else pendingSearchFocus.current = true;
    setRailExpanded(true);
  }, []);
  const attachSearch = useCallback((node: HTMLInputElement | null) => {
    search.current = node;
    if (node && inlineDirectory && pendingSearchFocus.current) {
      pendingSearchFocus.current = false;
      node.focus();
    }
  }, [inlineDirectory]);

  useEffect(() => {
    if (inlineDirectory) setDirectoryOpen(false);
    let active = true;
    let frame = 0;
    function followHash() {
      const anchor = galleryAnchor(window.location.hash);
      setCurrentAnchor(anchor);
      if (components && anchor === componentDirectorySearchId) {
        if (inlineDirectory) focusInlineSearch();
        else setDirectoryOpen(true);
      } else if (anchor) document.getElementById(anchor)?.scrollIntoView();
    }
    followHash();
    const updateCurrentAnchor = () => setCurrentAnchor(galleryAnchor(window.location.hash));
    const initialHash = window.location.hash;
    if (initialHash && initialHash !== directoryHash) {
      // Wait for local fonts before restoring the position of a cold deep link.
      void document.fonts.ready.then(() => {
        if (!active) return;
        frame = requestAnimationFrame(() => {
          if (window.location.hash === initialHash) followHash();
        });
      });
    }
    window.addEventListener("hashchange", followHash);
    window.addEventListener("popstate", followHash);
    window.addEventListener(galleryLocationChange, updateCurrentAnchor);
    return () => {
      active = false;
      cancelAnimationFrame(frame);
      window.removeEventListener("hashchange", followHash);
      window.removeEventListener("popstate", followHash);
      window.removeEventListener(galleryLocationChange, updateCurrentAnchor);
    };
  }, [components, focusInlineSearch, inlineDirectory]);

  const showSearch = useCallback((rememberOrigin: boolean) => {
    const current = document.activeElement;
    if (rememberOrigin && current instanceof HTMLElement && current !== document.body && current !== search.current) searchOrigin.current = current;
    if (inlineDirectory) focusInlineSearch();
    else setDirectoryOpen(true);
  }, [focusInlineSearch, inlineDirectory]);

  useEffect(() => {
    function onKey(event: KeyboardEvent) {
      if (event.defaultPrevented || hasOpenModal()) return;
      const target = event.target instanceof Element ? event.target : null;
      if (inlineDirectory && event.key === "Escape" && document.activeElement === search.current && searchOrigin.current) {
        event.preventDefault();
        searchOrigin.current.focus();
        searchOrigin.current = null;
      } else if (isSearchShortcut(event) && !target?.closest('[data-slot="stage"], [data-gallery-stage-portals]')) {
        event.preventDefault();
        if (!components) window.location.assign(galleryHref(`components${directoryHash}`));
        else showSearch(true);
      }
    }
    document.addEventListener("keydown", onKey);
    return () => document.removeEventListener("keydown", onKey);
  }, [components, inlineDirectory, showSearch]);

  function returnToDirectory(event: MouseEvent<HTMLElement>) {
    if (!(event.target instanceof Element) || !event.target.closest(`a[href="${directoryHash}"]`) || !isPlainLinkClick(event)) return;
    event.preventDefault();
    if (window.location.hash !== directoryHash) window.history.pushState(null, "", directoryHash);
    searchOrigin.current = null;
    showSearch(false);
  }

  function openDirectoryResult(event: MouseEvent<HTMLAnchorElement>) {
    if (!isPlainLinkClick(event)) return;
    const target = new URL(event.currentTarget.href);
    if (target.pathname !== window.location.pathname || target.search !== window.location.search || !target.hash) {
      setDirectoryOpen(false);
      return;
    }
    const anchor = galleryAnchor(target.hash);
    if (!document.getElementById(anchor)) return;
    event.preventDefault();
    setCurrentAnchor(anchor);
    if (window.location.hash !== target.hash) window.history.pushState(null, "", target.hash);
    if (inlineDirectory) focusAnchor(anchor);
    else {
      pendingAnchor.current = anchor;
      setDirectoryOpen(false);
    }
  }

  function focusAnchor(anchor: string) {
    const section = document.getElementById(anchor);
    section?.focus({ preventScroll: true });
    const reducedMotion = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
    section?.scrollIntoView({ behavior: reducedMotion ? "instant" : "smooth" });
  }

  function finishDirectoryClose(open: boolean) {
    if (open) return;
    searchOrigin.current = null;
    const anchor = pendingAnchor.current;
    if (!anchor) return;
    pendingAnchor.current = null;
    // Wait for the Sheet to release its modal focus boundary.
    requestAnimationFrame(() => focusAnchor(anchor));
  }

  const directory = <ComponentDirectory query={directoryQuery} onQueryChange={setDirectoryQuery} searchRef={attachSearch}
    shortLabels={inlineDirectory} currentAnchor={currentAnchor} onNavigate={openDirectoryResult} />;

  return (
    <GallerySurface theme={theme} density={density}>
      <Sheet open={directoryOpen && !inlineDirectory} onOpenChange={setDirectoryOpen} onOpenChangeComplete={finishDirectoryClose}>
        <header className="gallery-topbar" data-slot="gallery-topbar">
          <div className="gallery-brand">
            {components && (inlineDirectory ? (
              <Button size="icon-sm" variant="ghost" aria-controls="gallery-directory-rail" aria-expanded={railExpanded}
                aria-label={railExpanded ? "折叠组件目录" : "展开组件目录"} title={railExpanded ? "折叠组件目录" : "展开组件目录"}
                onClick={() => setRailExpanded((before) => !before)}>
                {railExpanded ? <PanelLeftClose aria-hidden="true" /> : <PanelLeftOpen aria-hidden="true" />}
              </Button>
            ) : (
              <SheetTrigger ref={directoryTrigger} aria-label="组件目录" title="组件目录" render={<Button size="icon-sm" variant="ghost" />}>
                <PanelLeftOpen aria-hidden="true" />
              </SheetTrigger>
            ))}
            <Wordmark />
          </div>
          <GalleryViewNavigation view={view} />
          <div className="gallery-topbar-actions">
            <Button size="icon-sm" variant="ghost" aria-label="搜索组件" title="搜索组件" aria-keyshortcuts="Control+K Meta+K"
              render={components ? undefined : <a href={galleryHref(`components${directoryHash}`)} />}
              onClick={components ? () => showSearch(true) : undefined}><Search aria-hidden="true" /></Button>
            <GalleryPreferences>{preferences}</GalleryPreferences>
            <GalleryProvenance />
          </div>
        </header>
        <div className="gallery-content" data-directory={components && inlineDirectory && railExpanded ? "expanded" : undefined}>
          {components && <nav id="gallery-directory-rail" className="gallery-directory-rail" aria-label="组件目录"
            hidden={!inlineDirectory || !railExpanded}>{inlineDirectory && railExpanded && directory}</nav>}
          <main id="gallery-main" className="gallery-main" tabIndex={-1} onClick={components ? returnToDirectory : undefined}>
            <div className="gallery-canvas">
              <h1 className="gallery-page-title">{views[view].title}</h1>
              {children}
            </div>
          </main>
        </div>
        {components && !inlineDirectory && (
          <SheetPopup side="left" className="max-w-[20rem]" initialFocus={search}
            finalFocus={() => pendingAnchor.current ? false : searchOrigin.current ?? directoryTrigger.current ?? true}
            closeProps={{ "aria-label": "关闭组件目录" }}>
            <SheetHeader><SheetTitle>组件目录</SheetTitle></SheetHeader>
            <div className="gallery-directory-drawer">{directory}</div>
          </SheetPopup>
        )}
      </Sheet>
    </GallerySurface>
  );
}
