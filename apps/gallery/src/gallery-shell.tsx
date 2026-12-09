import {
  Button, Input, PortalScope, Popover, PopoverPopup, PopoverTitle, PopoverTrigger, type OleDensity,
} from "@ole/ui";
import { ArrowLeft, Check, Copy, Info, SlidersHorizontal } from "lucide-react";
import { useLayoutEffect, useRef, useState, useSyncExternalStore, type MouseEvent, type ReactNode } from "react";
import { ReferenceLinks } from "./gallery-index";
import { releaseReferences } from "./gallery-pack-e-catalog";
import { galleryHref } from "./gallery-routes";
import sceneSource from "./layout-fixtures.tsx?scene-source";
import geistLicense from "./typefaces/OFL.txt?url";

const compactToolbarQuery = "(width < 760px)";

export function useMediaQuery(query: string) {
  return useSyncExternalStore((onChange) => {
    const media = window.matchMedia(query);
    media.addEventListener("change", onChange);
    return () => media.removeEventListener("change", onChange);
  }, () => window.matchMedia(query).matches);
}

export function isPlainLinkClick(event: MouseEvent) {
  return !event.defaultPrevented && event.button === 0 && !event.metaKey && !event.ctrlKey && !event.shiftKey && !event.altKey;
}

export function Wordmark({ onClick }: { onClick?: (event: MouseEvent<HTMLAnchorElement>) => void }) {
  return <a href={galleryHref()} className="wordmark" aria-label="OLE UI 画廊" onClick={onClick}>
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
            <div><dt>画廊构建版本</dt><dd><code>@ole/ui@{uiVersion}</code></dd></div>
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

export function GalleryStatus() {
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

  return <footer className="gallery-sidebar-version" data-gallery-status="" data-visual-scope="chrome" data-gallery-revision={sha ?? undefined}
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

export type GalleryTheme = "light" | "dark";
export type GallerySurfaceProps = { theme: GalleryTheme; density: OleDensity; children: ReactNode };

export function GallerySurface({ theme, density, children, onSkipToContent, documentation }: GallerySurfaceProps & {
  onSkipToContent?: (event: MouseEvent<HTMLAnchorElement>) => void;
  documentation?: boolean;
}) {
  const portals = useRef<HTMLDivElement>(null);
  const { revision, baseRevision, uiVersion, packageProvenance } = sceneSource;
  const sha = revision ?? baseRevision;
  return <div className={documentation ? "gallery gallery-shell bg-background" : "gallery gallery-shell"}
    data-gallery-document={documentation ? "" : undefined} data-gallery-phase-one={documentation ? "" : undefined}
    data-visual-scope={documentation ? "chrome" : undefined} data-gallery-ui-version={uiVersion}
    data-gallery-revision={sha ?? undefined} data-gallery-revision-kind={revision ? "source" : sha ? "worktree-base" : undefined}
    data-gallery-package-provenance={JSON.stringify(packageProvenance)}
    data-prism-theme={theme} data-ole-context={theme} data-ole-density={density}>
    <PortalScope container={portals} oleContext={theme} oleDensity={density}>
      <a className="skip-link" href="#gallery-main" onClick={onSkipToContent}>跳转到内容</a>
      {children}
    </PortalScope>
    <div ref={portals} data-gallery-portals="" />
  </div>;
}

export function GalleryPreview({ theme, density, preferences, title, detailHref, missingId, focusStage, children }: GallerySurfaceProps & {
  preferences: ReactNode;
  title: string;
  detailHref?: string;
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
          <Button variant="ghost" size="sm" render={<a href={galleryHref("?view=library")} />}><ArrowLeft aria-hidden="true" />返回组件画廊</Button>
          <h1 ref={heading} className="gallery-page-title" tabIndex={missingId ? -1 : undefined}>{title}</h1>
          {missingId && <p>预览 ID <code>{missingId}</code> 暂无独立页面。</p>}
          {detailHref && <Button variant="outline" size="sm" render={<a href={detailHref} />}>返回样例详情</Button>}
        </div>
        {children}
      </div>
    </main>
  </GallerySurface>;
}
