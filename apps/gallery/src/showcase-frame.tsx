import { Button, PortalScope } from "@ole/ui";
import { Copy, ExternalLink, RotateCcw } from "lucide-react";
import { useId, useRef, useState, type KeyboardEventHandler, type ReactNode } from "react";
import { ExampleDetails } from "./gallery-index";
import { entryForSample, previewHref } from "./gallery-routes";
import source from "./layout-fixtures.tsx?scene-source";

interface ShowcaseFrameProps {
  id: string;
  title?: string;
  headingId?: string;
  lang?: string;
  token?: string;
  children: ReactNode;
  sandboxControls?: ReactNode;
  onReset?: () => void;
  onStageKeyDown?: KeyboardEventHandler<HTMLDivElement>;
}

export function ShowcaseFrame({
  id, title, headingId = `${id}-title`, lang = "zh", token = "--ole-surface-layer-1", children, sandboxControls, onReset, onStageKeyDown,
}: ShowcaseFrameProps) {
  const entry = entryForSample(id);
  const canonicalId = entry?.canonicalId ?? id;
  const example = entry?.example;
  const href = previewHref(canonicalId);
  const portalHost = useRef<HTMLDivElement>(null);
  const copyRequest = useRef(0);
  const sandboxHeadingId = useId();
  const [copyStatus, setCopyStatus] = useState<"idle" | "copied" | "manual">("idle");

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
    onReset?.();
  }

  return (
    <section id={id} className="showcase-frame" data-showcase-id={canonicalId} aria-labelledby={headingId} lang={lang} tabIndex={-1}>
      <header className="showcase-header" data-slot="showcase-header">
        <div className="showcase-identity">
          <h2 id={headingId}>{title ?? example?.label ?? id}</h2>
          <div className="showcase-identifiers"><span>{entry?.group}</span><code>{canonicalId}</code><code>{token}</code></div>
          {example && <p>{example.action}</p>}
        </div>
        <div className="showcase-actions">
          <Button variant="outline" size="sm" render={<a href={href} target="_blank" rel="noopener noreferrer" />}><ExternalLink aria-hidden="true" />独立预览</Button>
          <Button type="button" variant="ghost" size="icon-sm" aria-label="复制预览 URL" title="复制预览 URL"
            onClick={() => void copyPreview()}><Copy aria-hidden="true" /></Button>
          <span aria-live="polite" aria-atomic="true" className="sr-only">{copyStatus === "copied" ? "已复制预览 URL" : copyStatus === "manual" ? "可手动复制预览 URL" : ""}</span>
        </div>
        {copyStatus === "manual" && <a className="showcase-copy-fallback" href={href}>{new URL(href, window.location.origin).href}</a>}
      </header>
      <PortalScope container={portalHost}>
        <div className="demo-canvas showcase-stage" data-slot="stage" tabIndex={-1} onKeyDown={onStageKeyDown}>{children}</div>
        {(sandboxControls || onReset) && <section className="showcase-sandbox" data-slot="sandbox-controls" aria-labelledby={sandboxHeadingId}>
          <div className="showcase-sandbox-heading">
            <h3 id={sandboxHeadingId}>演示设置</h3>
            {onReset && <Button data-role="sandbox-control" variant="ghost" size="sm" onClick={reset}>
              <RotateCcw aria-hidden="true" />重置演示
            </Button>}
          </div>
          {sandboxControls}
        </section>}
      </PortalScope>
      <details className="showcase-meta guide-sources" data-slot="meta">
        <summary>选型、版本与证据</summary>
        <dl className="review-details">
          <div><dt>制品</dt><dd><code>@ole/ui@{source.uiVersion}</code>{source.revision && <> · <code>{source.revision}</code></>}</dd></div>
          <div><dt>成熟度</dt><dd>未登记</dd></div>
          <div><dt>验收证据</dt><dd>未验证</dd></div>
          {source.unbound && <div><dt>源码依据</dt><dd>{source.unbound}</dd></div>}
        </dl>
        {example && <ExampleDetails example={example} />}
      </details>
      <div ref={portalHost} data-gallery-stage-portals={canonicalId} />
    </section>
  );
}
