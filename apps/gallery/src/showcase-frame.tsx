import { Button, PortalScope } from "@ole/ui";
import { Copy, ExternalLink, RotateCcw } from "lucide-react";
import { createContext, useContext, useEffect, useId, useLayoutEffect, useRef, useState, type KeyboardEventHandler, type ReactNode } from "react";
import { ExampleDetails } from "./gallery-index";
import { entryForSample, legacyHrefForEntry, previewHref, type GalleryEntry } from "./gallery-routes";
import { GallerySandbox } from "./gallery-sandbox";
import source from "./layout-fixtures.tsx?scene-source";

export const ShowcaseStreamStatus = createContext<"in-stream" | "current" | null>(null);
export const conversationDirectoryExampleId = "ai-conversation-directory";

const visibleCallbacks = new WeakMap<Element, () => void>();
let viewportObserver: IntersectionObserver | undefined;

function observeShowcase(section: HTMLElement, onActivate?: () => void) {
  viewportObserver ??= new IntersectionObserver((entries) => {
    for (const { target, isIntersecting } of entries) {
      target.toggleAttribute("data-showcase-near", isIntersecting);
      if (isIntersecting) visibleCallbacks.get(target)?.();
    }
  });
  if (onActivate) visibleCallbacks.set(section, onActivate);
  viewportObserver.observe(section);
  return () => {
    viewportObserver?.unobserve(section);
    visibleCallbacks.delete(section);
  };
}

interface ShowcaseFrameProps {
  id: string;
  entry?: GalleryEntry;
  title?: string;
  headingId?: string;
  lang?: string;
  token?: string;
  children: ReactNode;
  sandboxControls?: ReactNode;
  onReset?: () => void;
  resettable?: boolean;
  onActivate?: () => void;
  onStageKeyDown?: KeyboardEventHandler<HTMLDivElement>;
}

export function ShowcaseFrame({
  id, entry = entryForSample(id), title, headingId = `${id}-title`, lang = "zh", token = "--ole-surface-layer-1",
  children, sandboxControls, onReset, resettable = false, onActivate, onStageKeyDown,
}: ShowcaseFrameProps) {
  const canonicalId = entry?.canonicalId ?? id;
  const example = entry?.example;
  const href = previewHref(canonicalId);
  const streamStatus = useContext(ShowcaseStreamStatus);
  const section = useRef<HTMLElement>(null);
  const stage = useRef<HTMLDivElement>(null);
  const portalHost = useRef<HTMLDivElement>(null);
  const controlsHost = useRef<HTMLDivElement>(null);
  const copyRequest = useRef(0);
  const sandboxHeadingId = useId();
  const [generation, setGeneration] = useState(0);
  const [copyStatus, setCopyStatus] = useState<"idle" | "copied" | "manual">("idle");
  const inStream = streamStatus !== null;
  const current = streamStatus === "current";
  const conversationPilot = inStream && example?.id === conversationDirectoryExampleId;
  const showReset = onReset || resettable;
  const Heading = inStream ? "h3" : "h2";

  useLayoutEffect(() => {
    if (generation) stage.current?.focus({ preventScroll: true });
  }, [generation]);

  useLayoutEffect(() => {
    if (!inStream || typeof IntersectionObserver === "undefined") {
      onActivate?.();
      return;
    }
    if (section.current) return observeShowcase(section.current, onActivate);
  }, [inStream, onActivate]);

  useLayoutEffect(() => {
    if (current) onActivate?.();
  }, [current, onActivate]);

  useEffect(() => () => { copyRequest.current++; }, []);

  async function copyPreview() {
    const request = ++copyRequest.current;
    try {
      await navigator.clipboard.writeText(new URL(href, window.location.origin).href);
      if (request === copyRequest.current) setCopyStatus("copied");
    } catch {
      if (request === copyRequest.current) setCopyStatus("manual");
    }
  }

  function reset() {
    copyRequest.current++;
    setCopyStatus("idle");
    if (onReset) onReset();
    else setGeneration((previous) => previous + 1);
  }

  const identifiers = <div className="showcase-identifiers"><span>{entry?.group}</span><code>{canonicalId}</code><code>{token}</code></div>;

  return (
    <section ref={section} id={id} className="showcase-frame" data-showcase-id={canonicalId}
      data-showcase-in-stream={inStream ? "" : undefined} data-showcase-current={current ? "" : undefined}
      data-showcase-conversation-pilot={conversationPilot ? "" : undefined}
      aria-labelledby={headingId} lang={lang} tabIndex={-1} onFocusCapture={onActivate}>
      <header className="showcase-header" data-slot="showcase-header">
        <div className="showcase-identity">
          <Heading id={headingId}>{title ?? example?.label ?? id}</Heading>
          {!conversationPilot && identifiers}
          {!conversationPilot && example && <p>{example.action}</p>}
        </div>
        <div className="showcase-actions">
          <Button variant={conversationPilot ? "ghost" : "outline"} size="sm" render={<a href={href} target="_blank" rel="noopener noreferrer" />}><ExternalLink aria-hidden="true" />独立预览</Button>
          <Button type="button" variant="ghost" size="icon-sm" aria-label="复制预览 URL" title="复制预览 URL"
            onClick={() => void copyPreview()}><Copy aria-hidden="true" /></Button>
          <span aria-live="polite" aria-atomic="true" className="sr-only">{copyStatus === "copied" ? "已复制预览 URL" : copyStatus === "manual" ? "可手动复制预览 URL" : ""}</span>
          {conversationPilot && sandboxControls && <div role="group" aria-label="演示控制" data-slot="sandbox-controls">{sandboxControls}</div>}
        </div>
        {copyStatus === "manual" && <a className="showcase-copy-fallback" href={href}>{new URL(href, window.location.origin).href}</a>}
      </header>
      <PortalScope container={portalHost}>
        <GallerySandbox key={generation} storage="memory" controlsHost={controlsHost}>
          <div ref={stage} className={conversationPilot ? "showcase-stage" : "demo-canvas showcase-stage"}
            data-slot="stage" tabIndex={-1} onKeyDown={onStageKeyDown}>{children}</div>
        </GallerySandbox>
        {!conversationPilot && (sandboxControls || showReset) && <section className="showcase-sandbox" data-slot="sandbox-controls" aria-labelledby={sandboxHeadingId}>
          <div className="showcase-sandbox-heading">
            <h3 id={sandboxHeadingId}>演示设置</h3>
            {showReset && <Button data-role="sandbox-control" variant="ghost" size="sm" onClick={reset}>
              <RotateCcw aria-hidden="true" />重置演示
            </Button>}
          </div>
          {sandboxControls}
          <div className="showcase-control-host" ref={controlsHost} />
        </section>}
      </PortalScope>
      <details className="showcase-meta guide-sources" data-slot="meta">
        <summary>{conversationPilot ? "公开 API 与来源" : "选型、版本与证据"}</summary>
        {conversationPilot && <div className="conversation-showcase-provenance">{identifiers}<p>{example.action}</p></div>}
        <dl className="review-details">
          <div><dt>制品</dt><dd><code>@ole/ui@{source.uiVersion}</code>{source.revision && <> · <code>{source.revision}</code></>}</dd></div>
          <div><dt>成熟度</dt><dd>未登记</dd></div>
          <div><dt>验收证据</dt><dd>未验证</dd></div>
          {entry && <div><dt>原入口</dt><dd><a href={legacyHrefForEntry(entry)}>打开原样例</a></dd></div>}
          {source.unbound && <div><dt>源码依据</dt><dd>{source.unbound}</dd></div>}
        </dl>
        {example && <ExampleDetails example={example} fixture={entry?.kind === "fixture"} />}
      </details>
      <div ref={portalHost} data-gallery-stage-portals={canonicalId} />
    </section>
  );
}
