import {
  AppShell, Button, PageHeader, Popover, PopoverPopup, PopoverTitle, PopoverTrigger,
  Sheet, SheetHeader, SheetPopup, SheetTitle, SheetTrigger, workbenchLayout, type OleDensity,
} from "@ole/ui";
import { ClipboardList, Info, LayoutGrid, PanelLeftOpen, Workflow } from "lucide-react";
import { useEffect, useRef, useState, useSyncExternalStore, type MouseEvent, type ReactNode } from "react";
import { ComponentDirectory, ReferenceLinks, componentDirectorySearchId } from "./gallery-index";
import { releaseReferences } from "./gallery-pack-e-catalog";
import sceneSource from "./layout-fixtures.tsx?scene-source";
import geistLicense from "./typefaces/OFL.txt?url";

const views = {
  components: { href: "./", label: "组件", short: "组件", icon: LayoutGrid, title: "组件 Gallery" },
  agent: { href: "?view=agent", label: "Agent 操作样例", short: "Agent", icon: Workflow, title: "OLE Agent 操作样例" },
  review: { href: "?view=review", label: "验收清单", short: "验收", icon: ClipboardList, title: "验收清单" },
} as const;

export type GalleryView = keyof typeof views;

const directoryHash = `#${componentDirectorySearchId}`;
const directoryRailQuery = `(min-width: ${workbenchLayout.desktopWidth}px)`;
const hasDirectoryRail = () => window.matchMedia(directoryRailQuery).matches;

function subscribeToDirectoryRail(onChange: () => void) {
  const media = window.matchMedia(directoryRailQuery);
  media.addEventListener("change", onChange);
  return () => media.removeEventListener("change", onChange);
}

function isPlainLinkClick(event: MouseEvent) {
  return !event.defaultPrevented && event.button === 0 && !event.metaKey && !event.ctrlKey && !event.shiftKey && !event.altKey;
}

function GalleryViewNavigation({ view }: { view: GalleryView }) {
  return <nav className="gallery-view-navigation" aria-label="Gallery 页面">
    {Object.entries(views).map(([key, { href, label, short, icon: Icon }]) => (
      <Button key={key} variant={view === key ? "secondary" : "ghost"} size="xs" aria-label={label} title={label}
        aria-current={view === key ? "page" : undefined} render={<a href={href} />}>
        <span className="gallery-nav-label">{label}</span>
        <span className="gallery-nav-short" aria-hidden="true">{short}</span>
        <Icon className="gallery-nav-icon" aria-hidden="true" />
      </Button>
    ))}
  </nav>;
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

export function GalleryShell({ view, theme, density, themeSelector, children }: {
  view: GalleryView;
  theme: "light" | "dark";
  density: OleDensity;
  themeSelector: ReactNode;
  children: ReactNode;
}) {
  const components = view === "components";
  const inlineDirectory = useSyncExternalStore(subscribeToDirectoryRail, hasDirectoryRail);
  const [directoryQuery, setDirectoryQuery] = useState("");
  const [directoryOpen, setDirectoryOpen] = useState(false);
  const search = useRef<HTMLInputElement>(null);
  const directoryTrigger = useRef<HTMLButtonElement>(null);
  const pendingAnchor = useRef<string | null>(null);

  useEffect(() => {
    if (inlineDirectory) setDirectoryOpen(false);
    if (!components) return;
    let active = true;
    let frame = 0;
    const followHash = () => {
      if (window.location.hash === directoryHash) {
        if (inlineDirectory) search.current?.focus();
        else setDirectoryOpen(true);
      } else if (window.location.hash) {
        document.getElementById(window.location.hash.slice(1))?.scrollIntoView();
      }
    };
    followHash();
    const initialHash = window.location.hash;
    if (initialHash && initialHash !== directoryHash) {
      // Font loading can shift tall demos above a deep link before the first paint settles.
      void document.fonts.ready.then(() => {
        if (!active) return;
        frame = requestAnimationFrame(() => {
          if (window.location.hash === initialHash) followHash();
        });
      });
    }
    window.addEventListener("hashchange", followHash);
    return () => {
      active = false;
      cancelAnimationFrame(frame);
      window.removeEventListener("hashchange", followHash);
    };
  }, [components, inlineDirectory]);

  function returnToDirectory(event: MouseEvent<HTMLDivElement>) {
    if (!(event.target instanceof Element) || !event.target.closest(`a[href="${directoryHash}"]`) || !isPlainLinkClick(event)) return;
    event.preventDefault();
    if (window.location.hash !== directoryHash) window.history.pushState(null, "", directoryHash);
    if (inlineDirectory || directoryOpen) search.current?.focus();
    else setDirectoryOpen(true);
  }

  function openDirectoryResult(event: MouseEvent<HTMLAnchorElement>) {
    if (!isPlainLinkClick(event)) return;
    const target = new URL(event.currentTarget.href);
    if (target.pathname === window.location.pathname && target.search === window.location.search && target.hash) {
      event.preventDefault();
      pendingAnchor.current = target.hash;
      if (window.location.hash !== target.hash) window.history.pushState(null, "", target.hash);
    }
    setDirectoryOpen(false);
  }

  function finishDirectoryClose(open: boolean) {
    if (open || !pendingAnchor.current) return;
    // Wait for the Sheet to release its modal focus boundary.
    requestAnimationFrame(() => {
      if (!pendingAnchor.current) return;
      const section = document.getElementById(pendingAnchor.current.slice(1));
      pendingAnchor.current = null;
      section?.focus({ preventScroll: true });
      section?.scrollIntoView();
    });
  }

  const directory = <ComponentDirectory query={directoryQuery} onQueryChange={setDirectoryQuery} searchRef={search} shortLabels={inlineDirectory}
    onNavigate={inlineDirectory ? undefined : openDirectoryResult} />;

  return (
    <div className="gallery gallery-shell" data-prism-theme={theme} data-ole-context={theme} data-ole-density={density}>
      <a className="skip-link" href="#gallery-main">跳转到内容</a>
      <Sheet open={directoryOpen && !inlineDirectory} onOpenChange={setDirectoryOpen} onOpenChangeComplete={finishDirectoryClose}>
        <AppShell mode="standard" surface="layer0" oleContext={theme} oleDensity={density} l2Label="组件目录"
          l2={components ? <div className="gallery-directory-rail">{inlineDirectory && directory}</div> : undefined}
          navigationEntry={components && !inlineDirectory ? (
            <SheetTrigger ref={directoryTrigger} aria-label="组件目录" title="组件目录" render={<Button size="icon-sm" variant="ghost" />}>
              <PanelLeftOpen aria-hidden="true" />
            </SheetTrigger>
          ) : undefined}
          topBar={{
            navigation: <a href="./" className="wordmark" aria-label="OLE UI Gallery">
              <span className="wordmark-mark" aria-hidden="true"><span /><span /><span /></span><span>OLE UI</span>
            </a>,
            context: <GalleryViewNavigation view={view} />,
            actions: <div className="gallery-topbar-actions">{themeSelector}<GalleryProvenance /></div>,
          }}
          overlays={components && !inlineDirectory && (
            <SheetPopup side="left" className="max-w-[20rem]" initialFocus={search}
              finalFocus={() => pendingAnchor.current ? false : directoryTrigger.current ?? true}
              closeProps={{ "aria-label": "关闭组件目录" }}>
              <SheetHeader><SheetTitle>组件目录</SheetTitle></SheetHeader>
              <div className="gallery-directory-drawer">{directory}</div>
            </SheetPopup>
          )}>
          <div className="gallery-canvas" id="gallery-main" tabIndex={-1} onClick={components ? returnToDirectory : undefined}>
            <div className="gallery-page-heading"><PageHeader title={views[view].title} surface="transparent" /></div>
            {children}
          </div>
        </AppShell>
      </Sheet>
    </div>
  );
}
