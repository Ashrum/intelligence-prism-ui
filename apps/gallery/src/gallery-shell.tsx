import {
  Button, Input, PortalScope, Popover, PopoverPopup, PopoverTitle, PopoverTrigger,
  Sheet, SheetHeader, SheetPopup, SheetTitle, SheetTrigger, type OleDensity,
} from "@ole/ui";
import { ArrowLeft, Check, ClipboardList, Copy, FlaskConical, Info, LayoutGrid, Moon, PanelLeftClose, PanelLeftOpen, Search, SlidersHorizontal, Sun, Workflow } from "lucide-react";
import { useCallback, useEffect, useLayoutEffect, useRef, useState, useSyncExternalStore, type MouseEvent, type ReactNode } from "react";
import { GalleryCommand } from "./gallery-command";
import { ComponentDirectory, EmptyGalleryResults, GalleryScenarioFilters, ReferenceLinks } from "./gallery-index";
import {
  GalleryNavigationContext, componentDirectorySearchId, galleryLinkHref, linkToGalleryView, useGalleryFilters,
} from "./gallery-filters";
import { hasOpenModal, isSearchShortcut } from "./gallery-keyboard";
import { releaseReferences } from "./gallery-pack-e-catalog";
import { entryForCanonicalId, galleryAnchor, galleryHref, galleryLocationChange, galleryReferenceHref, specimenHref, type GalleryEntry, type GalleryView } from "./gallery-routes";
import sceneSource from "./layout-fixtures.tsx?scene-source";
import geistLicense from "./typefaces/OFL.txt?url";

export { useGalleryNavigation } from "./gallery-filters";

const views = {
  components: { label: "组件", short: "组件", icon: LayoutGrid, title: "组件 Gallery" },
  agent: { label: "Agent 操作样例", short: "Agent", icon: Workflow, title: "OLE Agent 操作样例" },
  review: { label: "验收清单", short: "验收", icon: ClipboardList, title: "验收清单" },
  overview: { label: "Overview", short: "Overview", icon: LayoutGrid, title: "Overview" },
  specimen: { label: "Specimen", short: "Specimen", icon: FlaskConical, title: "Specimen" },
  audit: { label: "Audit", short: "Audit", icon: ClipboardList, title: "Audit" },
} as const;

const directoryHash = `#${componentDirectorySearchId}`;
const directoryRailQuery = "(min-width: 1280px)";
const phaseDirectoryRailQuery = "(min-width: 768px)";
const initialDirectoryGroupId = "conversation-and-input";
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

function GalleryViewNavigation({ view, location, navigate, phaseOne }: {
  view: GalleryView;
  location: URL;
  navigate: (url: URL, view: GalleryView) => void;
  phaseOne: boolean;
}) {
  return <nav className="gallery-view-navigation" aria-label="Gallery 页面" data-visual-scope={phaseOne ? "chrome" : undefined}>
    {(phaseOne ? ["overview", "specimen"] as const : ["components", "agent", "review"] as const).map((key) => {
      const { label, short, icon: Icon } = views[key];
      const href = linkToGalleryView(location, key, key === "specimen" && view === key ? location.hash : "");
      return <Button key={key} variant={view === key ? "secondary" : "ghost"} size="xs" aria-label={label} title={label}
        aria-current={view === key ? "page" : undefined} render={<a href={galleryLinkHref(href)} onClick={(event) => {
          if (!isPlainLinkClick(event)) return;
          event.preventDefault();
          navigate(href, key);
        }} />}>
        <span className="gallery-nav-label">{label}</span>
        <span className="gallery-nav-short" aria-hidden="true">{short}</span>
        <Icon className="gallery-nav-icon" aria-hidden="true" />
      </Button>;
    })}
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

function GalleryStatus() {
  const { revision, baseRevision, uiVersion } = sceneSource;
  const sha = revision ?? baseRevision;
  const [copyStatus, setCopyStatus] = useState<"idle" | "copied" | "manual">("idle");

  async function copyRevision() {
    if (!sha) return;
    try {
      await navigator.clipboard.writeText(sha);
      setCopyStatus("copied");
    } catch {
      setCopyStatus("manual");
    }
  }

  return <footer className="gallery-status" data-gallery-status="" data-visual-scope="chrome" data-gallery-revision={sha ?? undefined}
    data-gallery-revision-kind={revision ? "source" : sha ? "worktree-base" : undefined}>
    <code className="gallery-version" title={revision ? "组件仓源码" : sha ? "工作树基准提交" : "提交不可用"}>
      {uiVersion}{sha && <> · {sha.slice(0, 8)}</>}
    </code>
    {sha && <Button variant="ghost" size="icon-xs" aria-label="复制完整提交 SHA" title="复制完整提交 SHA"
      onClick={() => void copyRevision()}>{copyStatus === "copied" ? <Check aria-hidden="true" /> : <Copy aria-hidden="true" />}</Button>}
    <span role="status">{copyStatus === "copied" ? "已复制" : copyStatus === "manual" ? "请选择并复制" : ""}</span>
    {copyStatus === "manual" && sha && <Input aria-label="完整提交 SHA" size="sm" readOnly value={sha}
      className="max-w-96" onFocus={(event) => event.currentTarget.select()} />}
  </footer>;
}

type GalleryTheme = "light" | "dark";
type GallerySurfaceProps = { theme: GalleryTheme; density: OleDensity; children: ReactNode };

function GallerySurface({ theme, density, children, onSkipToContent, phaseOne }: GallerySurfaceProps & {
  onSkipToContent?: (event: MouseEvent<HTMLAnchorElement>) => void;
  phaseOne?: boolean;
}) {
  const portals = useRef<HTMLDivElement>(null);
  return <div className="gallery gallery-shell" data-gallery-phase-one={phaseOne ? "" : undefined} data-visual-scope={phaseOne ? "chrome" : undefined}
    data-prism-theme={theme} data-ole-context={theme} data-ole-density={density}>
    <PortalScope container={portals} oleContext={theme} oleDensity={density}>
      <a className="skip-link" href="#gallery-main" onClick={onSkipToContent}>跳转到内容</a>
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

export function GalleryShell({ view, theme, density, preferences, onThemeChange, children }: GallerySurfaceProps & {
  view: GalleryView;
  preferences: ReactNode;
  onThemeChange: (theme: GalleryTheme) => void;
}) {
  const components = view === "components";
  const flow = components || view === "audit";
  const phaseOne = view === "overview" || view === "specimen" || view === "audit";
  const showDirectory = components || phaseOne;
  const inlineDirectory = useMediaQuery(phaseOne ? phaseDirectoryRailQuery : directoryRailQuery);
  const navigation = useGalleryFilters(view);
  const activeDirectoryGroupId = navigation.activeCanonicalId && entryForCanonicalId(navigation.activeCanonicalId)?.asset.group;
  const [directoryOpen, setDirectoryOpen] = useState(false);
  const [commandOpen, setCommandOpen] = useState(false);
  const [railExpanded, setRailExpanded] = useState(true);
  const [directoryGroups, setDirectoryGroups] = useState(() => ({
    anchor: navigation.anchor,
    defaultGroupId: activeDirectoryGroupId ?? initialDirectoryGroupId,
    overrides: new Map<string, boolean>(),
  }));
  const [restoration, setRestoration] = useState(0);
  const [focusRequest, setFocusRequest] = useState<{ anchor: string; cold?: boolean } | null>(null);
  const main = useRef<HTMLElement>(null);
  const search = useRef<HTMLInputElement>(null);
  const directoryTrigger = useRef<HTMLButtonElement>(null);
  const drawerDirectory = useRef<HTMLDivElement>(null);
  const railDirectory = useRef<HTMLElement>(null);
  const searchOrigin = useRef<HTMLElement | null>(null);
  const pendingSearchFocus = useRef(false);
  const pendingAnchor = useRef<typeof focusRequest>(null);
  const presentedHash = useRef<{ key: string; anchor: string | undefined } | null>(null);
  const stageFocusHash = useRef<string | null>(null);
  const commandFocusHref = useRef<string | null>(null);

  if (showDirectory && directoryGroups.anchor !== navigation.anchor) {
    // Opening search or filtering out the current sample can replace its hash before filters are cleared.
    const searching = navigation.anchor === componentDirectorySearchId || navigation.query || navigation.scenario;
    const defaultGroupId = activeDirectoryGroupId ?? (searching || phaseOne ? directoryGroups.defaultGroupId : initialDirectoryGroupId);
    const overrides = new Map(directoryGroups.overrides);
    if (activeDirectoryGroupId && overrides.get(activeDirectoryGroupId) === false) overrides.delete(activeDirectoryGroupId);
    setDirectoryGroups({ anchor: navigation.anchor, defaultGroupId, overrides });
  }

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

  const showSearch = useCallback((rememberOrigin: boolean) => {
    const current = document.activeElement;
    if (rememberOrigin && current instanceof HTMLElement && current !== document.body && current !== search.current) searchOrigin.current = current;
    if (inlineDirectory) focusInlineSearch();
    else setDirectoryOpen(true);
  }, [focusInlineSearch, inlineDirectory]);

  const presentAnchor = useCallback((anchor: string, cold = false) => {
    if (anchor === componentDirectorySearchId) {
      pendingAnchor.current = null;
      setFocusRequest(null);
      if (phaseOne) setCommandOpen(true);
      else showSearch(false);
    } else if (directoryOpen && !inlineDirectory) {
      pendingAnchor.current = { anchor, cold };
      setDirectoryOpen(false);
    } else {
      setFocusRequest({ anchor, cold });
    }
  }, [directoryOpen, inlineDirectory, phaseOne, showSearch]);

  useEffect(() => {
    if (inlineDirectory) setDirectoryOpen(false);
  }, [inlineDirectory]);

  useLayoutEffect(() => {
    function noteFocusOwner(event: Event) {
      if (event instanceof CustomEvent && event.detail?.focusOwner === "stage") stageFocusHash.current = window.location.hash;
    }
    function clearFocusOwner() { stageFocusHash.current = null; }
    function restore() {
      clearFocusOwner();
      setRestoration((previous) => previous + 1);
    }
    // Record focus ownership before the location subscribers schedule a render.
    window.addEventListener(galleryLocationChange, noteFocusOwner, true);
    window.addEventListener("hashchange", clearFocusOwner, true);
    window.addEventListener("popstate", restore);
    return () => {
      window.removeEventListener(galleryLocationChange, noteFocusOwner, true);
      window.removeEventListener("hashchange", clearFocusOwner, true);
      window.removeEventListener("popstate", restore);
    };
  }, []);

  useLayoutEffect(() => {
    const { anchor, url } = navigation;
    const stageOwnsFocus = stageFocusHash.current === url.hash;
    const commandOwnsFocus = commandFocusHref.current === url.href;
    stageFocusHash.current = null;
    commandFocusHref.current = null;
    const key = `${view}|${url.hash}|${restoration}`;
    const previous = presentedHash.current;
    if (previous?.key === key) return;
    presentedHash.current = { key, anchor };
    if (anchor && !stageOwnsFocus && !commandOwnsFocus) presentAnchor(anchor, !previous);
    else if (phaseOne && previous && !anchor) presentAnchor("gallery-main");
    else {
      pendingAnchor.current = null;
      setFocusRequest(null);
      if (!anchor && previous?.anchor === componentDirectorySearchId) setDirectoryOpen(false);
    }
  }, [navigation.anchor, navigation.url.href, phaseOne, presentAnchor, restoration, view]);

  useEffect(() => {
    if (!focusRequest) return;
    const { anchor, cold } = focusRequest;
    let active = true;
    let observer: MutationObserver | undefined;
    function focusTarget() {
      const target = view === "specimen" && anchor !== "gallery-main" ? main.current?.querySelector("h1") : document.getElementById(anchor);
      if (!(target instanceof HTMLElement) || !main.current?.contains(target)) return false;
      // The historic color link targets a heading inside the Foundations Stage.
      if (anchor === "prism-colors" || view === "specimen") target.tabIndex = -1;
      target.focus({ preventScroll: true, focusVisible: cold ? false : undefined });
      const reducedMotion = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
      target.scrollIntoView({ behavior: cold || reducedMotion ? "instant" : "smooth" });
      if (cold && document.fonts.status === "loading") void document.fonts.ready.then(() => {
        if (active && document.activeElement === target) target.scrollIntoView({ behavior: "instant" });
      });
      return true;
    }
    const frame = requestAnimationFrame(() => {
      if (focusTarget() || !main.current) return;
      observer = new MutationObserver(() => { if (focusTarget()) observer?.disconnect(); });
      observer.observe(main.current, { childList: true, subtree: true });
    });
    return () => {
      active = false;
      cancelAnimationFrame(frame);
      observer?.disconnect();
    };
  }, [focusRequest, view]);

  const openSearch = useCallback(() => {
    const current = new URL(window.location.href);
    if (components) {
      showSearch(true);
      current.hash = directoryHash;
      navigation.navigate(current);
    } else navigation.navigate(linkToGalleryView(current, "components", directoryHash), "components");
  }, [components, navigation.navigate, showSearch]);

  useEffect(() => {
    if (phaseOne) return;
    function onKey(event: KeyboardEvent) {
      if (event.defaultPrevented || hasOpenModal()) return;
      const target = event.target instanceof Element ? event.target : null;
      if (inlineDirectory && event.key === "Escape" && document.activeElement === search.current && searchOrigin.current?.isConnected) {
        event.preventDefault();
        searchOrigin.current.focus();
        searchOrigin.current = null;
      } else if (isSearchShortcut(event) && !target?.closest('[data-slot="stage"], [data-gallery-stage-portals]')) {
        event.preventDefault();
        openSearch();
      }
    }
    document.addEventListener("keydown", onKey);
    return () => document.removeEventListener("keydown", onKey);
  }, [inlineDirectory, openSearch, phaseOne]);

  function selectCommandResult(entry: GalleryEntry) {
    const target = new URL(specimenHref(entry.canonicalId, navigation.url.search), navigation.url);
    // Command closes back to TopBar. Ordinary links and history still focus the destination.
    commandFocusHref.current = target.href !== window.location.href ? target.href : null;
    pendingAnchor.current = null;
    setFocusRequest(null);
    navigation.navigate(target, "specimen");
  }

  function openDirectoryResult(event: MouseEvent<HTMLAnchorElement>) {
    if (!isPlainLinkClick(event)) return;
    const target = new URL(event.currentTarget.href);
    event.preventDefault();
    const sameAnchor = target.hash === window.location.hash;
    navigation.navigate(target, flow ? view : "specimen");
    if (sameAnchor) presentAnchor(galleryAnchor(target.hash));
  }

  function navigateInCanvas(event: MouseEvent<HTMLElement>) {
    if (!isPlainLinkClick(event) || !(event.target instanceof Element)) return;
    const link = event.target.closest<HTMLAnchorElement>("a[href]");
    const href = link?.getAttribute("href");
    if (!link || !href || link.target || link.hasAttribute("download")) return;
    const target = new URL(link.href);
    let current = new URL(window.location.href);
    let nextView = view;
    if (!target.hash || target.origin !== current.origin) return;
    if (phaseOne && (target.hash === "#gallery-main" || target.hash === directoryHash)) {
      event.preventDefault();
      if (target.hash === directoryHash) setCommandOpen(true);
      else presentAnchor("gallery-main");
      return;
    }
    if (phaseOne && !flow) {
      if (target.pathname !== galleryHref() || target.searchParams.get("view") !== "specimen") return;
      event.preventDefault();
      navigation.navigate(target, "specimen");
      return;
    }
    if (!href.startsWith("#")) {
      const galleryPath = [galleryHref(), galleryHref("components"), galleryHref("components/")].includes(target.pathname);
      if (!galleryPath || target.searchParams.has("fixture") ||
        target.searchParams.has("component") || target.searchParams.has("view")) return;
      if (!flow) {
        nextView = "components";
        current = linkToGalleryView(current, nextView);
      }
      for (const [key, value] of target.searchParams) current.searchParams.set(key, value);
    }
    event.preventDefault();
    const sameAnchor = target.hash === current.hash;
    current.hash = target.hash;
    if (target.hash === directoryHash) searchOrigin.current = null;
    navigation.navigate(current, nextView);
    if (sameAnchor && navigation.anchor) presentAnchor(navigation.anchor);
  }

  function finishDirectoryClose(open: boolean) {
    if (open) return;
    searchOrigin.current = null;
    const request = pendingAnchor.current;
    if (!request) return;
    pendingAnchor.current = null;
    setFocusRequest(request);
  }

  function toggleDirectoryGroup(id: string) {
    setDirectoryGroups((previous) => {
      const overrides = new Map(previous.overrides);
      const defaultOpen = previous.defaultGroupId === id;
      const open = overrides.get(id) ?? defaultOpen;
      if (open === defaultOpen) overrides.set(id, !open);
      else overrides.delete(id);
      return { ...previous, overrides };
    });
  }

  const railVisible = inlineDirectory && (phaseOne || railExpanded);
  const nextTheme = theme === "light" ? "dark" : "light";
  const ThemeIcon = theme === "light" ? Moon : Sun;
  function focusDirectory() {
    const directory = inlineDirectory ? railDirectory.current : drawerDirectory.current;
    return directory?.querySelector<HTMLElement>('[aria-current="location"], .directory-group-toggle[aria-expanded="true"]') ?? true;
  }

  const directory = <ComponentDirectory searchRef={phaseOne ? undefined : attachSearch} shortLabels={inlineDirectory} selectSpecimen={!flow}
    isGroupExpanded={(id) => directoryGroups.overrides.get(id) ?? (directoryGroups.defaultGroupId === id)}
    onToggleGroup={toggleDirectoryGroup}
    onNavigate={openDirectoryResult} onClear={() => {
      const target = phaseOne ? focusDirectory() : search.current;
      if (target instanceof HTMLElement) target.focus({ preventScroll: true });
    }} />;

  return (
    <GalleryNavigationContext.Provider value={navigation}>
    <GallerySurface theme={theme} density={density} phaseOne={phaseOne} onSkipToContent={navigateInCanvas}>
      <Sheet open={directoryOpen && !inlineDirectory} onOpenChange={setDirectoryOpen} onOpenChangeComplete={finishDirectoryClose}>
        <header className="gallery-topbar" data-slot="gallery-topbar" data-visual-scope={phaseOne ? "chrome" : undefined}>
          <div className="gallery-brand">
            {components && inlineDirectory && (
              <Button size="icon-sm" variant="ghost" aria-controls="gallery-directory-rail" aria-expanded={railExpanded}
                aria-label={railExpanded ? "折叠组件目录" : "展开组件目录"} title={railExpanded ? "折叠组件目录" : "展开组件目录"}
                onClick={() => setRailExpanded((before) => !before)}>
                {railExpanded ? <PanelLeftClose aria-hidden="true" /> : <PanelLeftOpen aria-hidden="true" />}
              </Button>
            )}
            {showDirectory && !inlineDirectory && (
              <SheetTrigger ref={directoryTrigger} aria-label="组件目录" title="组件目录" render={<Button size="icon-sm" variant="ghost" />}>
                <PanelLeftOpen aria-hidden="true" />
              </SheetTrigger>
            )}
            <Wordmark />
          </div>
          <GalleryViewNavigation view={view} location={navigation.url} navigate={navigation.navigate} phaseOne={phaseOne} />
          <div className="gallery-topbar-actions">
            {phaseOne ? <GalleryCommand open={commandOpen} onOpenChange={setCommandOpen} onSelect={selectCommandResult} /> :
            <Button size="icon-sm" variant="ghost" aria-label="搜索组件" title="搜索组件" aria-keyshortcuts="Control+K Meta+K"
              render={showDirectory ? undefined : <a href={galleryLinkHref(linkToGalleryView(navigation.url, "components", directoryHash))} />}
              onClick={(event) => {
                if (!isPlainLinkClick(event)) return;
                event.preventDefault();
                openSearch();
              }}><Search aria-hidden="true" /></Button>}
            {phaseOne ? <Button variant="ghost" size="icon-sm" aria-label="切换主题" aria-pressed={theme === "dark"}
              title={nextTheme === "dark" ? "切换至深色主题" : "切换至浅色主题"}
              onClick={() => onThemeChange(nextTheme)}><ThemeIcon aria-hidden="true" /></Button>
              : <><GalleryPreferences>{preferences}</GalleryPreferences><GalleryProvenance /></>}
          </div>
        </header>
        <div className="gallery-content" data-directory={showDirectory && railVisible ? "expanded" : undefined}>
          {showDirectory && <nav ref={railDirectory} id="gallery-directory-rail" className="gallery-directory-rail" aria-label="组件目录"
            data-visual-scope={phaseOne ? "chrome" : undefined}
            hidden={!railVisible}>{railVisible && directory}</nav>}
          <main ref={main} id="gallery-main" className="gallery-main" data-gallery-view={view} tabIndex={-1} onClick={navigateInCanvas}>
            <div className="gallery-canvas">
              {view !== "specimen" && <h1 className="gallery-page-title">{views[view].title}</h1>}
              {flow && <GalleryScenarioFilters announceCount={!railVisible}
                onClear={() => (search.current ?? main.current)?.focus({ preventScroll: true })} />}
              {flow && !navigation.matchedCanonicalIds.size && <EmptyGalleryResults />}
              {children}
            </div>
          </main>
        </div>
        {showDirectory && !inlineDirectory && (
          <SheetPopup side="left" className="max-w-[20rem]" initialFocus={phaseOne ? focusDirectory : search} data-visual-scope={phaseOne ? "chrome" : undefined}
            finalFocus={() => {
              if (pendingAnchor.current) return false;
              return directoryTrigger.current || true;
            }}
            closeProps={{ "aria-label": "关闭组件目录" }}>
            <SheetHeader><SheetTitle>组件目录</SheetTitle></SheetHeader>
            <div ref={drawerDirectory} className="gallery-directory-drawer">{directory}</div>
          </SheetPopup>
        )}
      </Sheet>
      {phaseOne && <GalleryStatus />}
    </GallerySurface>
    </GalleryNavigationContext.Provider>
  );
}
