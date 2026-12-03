import { Button, type OleDensity } from "@ole/ui";
import { useId, useLayoutEffect, useRef, useState, type MouseEvent, type ReactNode, type RefObject } from "react";
import { embeddedHref, type GalleryEntry } from "./gallery-routes";
import { ShowcaseFrame } from "./showcase-frame";

export type GalleryDisplay = { theme: "light" | "dark"; density: OleDensity };

const readyMessage = "ole-gallery-embedded-ready";
const displayMessage = "ole-gallery-embedded-display";

export function readEmbeddedDisplay(search: URLSearchParams): GalleryDisplay {
  return {
    theme: search.get("theme") === "dark" ? "dark" : "light",
    density: search.get("density") === "compact" ? "compact" : "default",
  };
}

export function subscribeToEmbeddedDisplay(onChange: (display: GalleryDisplay) => void) {
  function onMessage(event: MessageEvent) {
    if (event.source !== window.parent || event.origin !== window.location.origin || event.data?.type !== displayMessage) return;
    const { theme, density } = event.data;
    if ((theme === "light" || theme === "dark") && (density === "compact" || density === "default")) {
      onChange({ theme, density });
    }
  }
  window.addEventListener("message", onMessage);
  return () => window.removeEventListener("message", onMessage);
}

export function EmbeddedDocument({ entry, theme, density, children }: GalleryDisplay & { entry: GalleryEntry; children: ReactNode }) {
  useLayoutEffect(() => {
    if (window.parent !== window) window.parent.postMessage({ type: readyMessage }, window.location.origin);
  }, []);

  function openCrossReference(event: MouseEvent<HTMLDivElement>) {
    if (!(event.target instanceof Element)) return;
    const link = event.target.closest<HTMLAnchorElement>("a[href]");
    if (!link || link.target || link.hasAttribute("download")) return;
    const destination = new URL(link.href, window.location.href);
    if (destination.origin === window.location.origin && destination.pathname === window.location.pathname &&
      destination.search === window.location.search) return;
    if (destination.protocol !== "https:" && destination.protocol !== "http:") return;
    link.target = "_blank";
    link.relList.add("noopener", "noreferrer");
  }

  return <div className="gallery-embedded-document" data-gallery-embedded={entry.canonicalId} data-ole-context={theme}
    data-ole-density={density} role="region"
    aria-label={entry.example.label} tabIndex={-1} onClickCapture={openCrossReference}>{children}</div>;
}

function ActiveEmbeddedStage({ entry, theme, density, frame, ready, onReady }: GalleryDisplay & {
  entry: GalleryEntry; frame: RefObject<HTMLIFrameElement | null>; ready: boolean; onReady: (ready: boolean) => void;
}) {
  const [src] = useState(() => embeddedHref(entry.canonicalId, theme, density));

  useLayoutEffect(() => {
    const stage = frame.current;
    if (!stage) return;
    function updateDisplay() {
      stage?.contentWindow?.postMessage({ type: displayMessage, theme, density }, window.location.origin);
    }
    function onMessage(event: MessageEvent) {
      if (event.source !== stage?.contentWindow || event.origin !== window.location.origin || event.data?.type !== readyMessage) return;
      onReady(true);
      updateDisplay();
    }
    window.addEventListener("message", onMessage);
    updateDisplay();
    return () => window.removeEventListener("message", onMessage);
  }, [density, frame, onReady, theme]);

  return <iframe ref={frame} className="gallery-embedded-frame" src={src} title={`${entry.example.label} · 演示`}
    data-gallery-embedded-stage={entry.canonicalId} tabIndex={ready ? undefined : -1} />;
}

export function EmbeddedShowcase({ entry, current, theme, density }: GalleryDisplay & { entry: GalleryEntry; current: boolean }) {
  const [active, setActive] = useState(current);
  const [ready, setReady] = useState(false);
  const frame = useRef<HTMLIFrameElement>(null);
  const stageId = useId();

  useLayoutEffect(() => {
    if (current) setActive(true);
  }, [current]);

  function focusStage() {
    const target = frame.current;
    if (!target) return;
    const stage = target.contentDocument?.querySelector<HTMLElement>("[data-gallery-embedded]");
    if (!stage) return;
    target.scrollIntoView({ block: "nearest" });
    stage.focus({ preventScroll: true });
  }

  const controls = <div className="gallery-embedded-actions">
    <Button data-role="sandbox-control" type="button" size="sm" variant="outline" aria-expanded={active} aria-controls={stageId}
      onClick={() => { setActive(!active); setReady(false); }}>{active ? "卸载演示" : "加载演示"}</Button>
    {active && ready && <Button data-role="sandbox-control" type="button" size="sm" variant="secondary" onClick={focusStage}>进入演示</Button>}
    {active && !ready && <p role="status">正在准备演示…</p>}
  </div>;

  return <ShowcaseFrame id={entry.flowAnchor} entry={entry} sandboxControls={controls}>
    <div id={stageId} className="gallery-embedded-stage">
      {active ? <ActiveEmbeddedStage entry={entry} theme={theme} density={density} frame={frame} ready={ready} onReady={setReady} />
        : <p>演示尚未加载。</p>}
    </div>
  </ShowcaseFrame>;
}
