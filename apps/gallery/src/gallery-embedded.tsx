import { Button, type OleDensity } from "@ole/ui";
import { useId, useLayoutEffect, useRef, useState, type CSSProperties, type MouseEvent, type ReactNode, type RefObject } from "react";
import { embeddedHref, type GalleryEntry } from "./gallery-routes";
import { ShowcaseFrame, conversationDirectoryExampleId } from "./showcase-frame";
import "./gallery-conversation-pilot.css";

export type GalleryDisplay = { theme: "light" | "dark"; density: OleDensity };

const readyMessage = "ole-gallery-embedded-ready";
const displayMessage = "ole-gallery-embedded-display";
const sizeMessage = "ole-gallery-embedded-size";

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
  const host = useRef<HTMLDivElement>(null);
  const adaptive = entry.example.id === conversationDirectoryExampleId;

  useLayoutEffect(() => {
    if (window.parent === window) return;
    const origin = window.location.origin;
    window.parent.postMessage({ type: readyMessage }, origin);
    const documentHost = host.current;
    if (!adaptive || !documentHost) return;

    let lastHeight = 0;
    let lastDrawerOpen = false;
    function reportSize() {
      if (!documentHost) return;
      const contentHeight = Math.ceil(documentHost.getBoundingClientRect().height);
      const drawerOpen = documentHost.querySelector("[data-conversation-directory-open]") !== null;
      if (contentHeight <= 0 || (contentHeight === lastHeight && drawerOpen === lastDrawerOpen)) return;
      lastHeight = contentHeight;
      lastDrawerOpen = drawerOpen;
      window.parent.postMessage({ type: sizeMessage, contentHeight, drawerOpen }, origin);
    }

    const dimensions = new ResizeObserver(reportSize);
    const drawer = new MutationObserver(reportSize);
    dimensions.observe(documentHost);
    drawer.observe(documentHost, { subtree: true, attributes: true, attributeFilter: ["data-conversation-directory-open"] });
    reportSize();
    return () => {
      dimensions.disconnect();
      drawer.disconnect();
    };
  }, [adaptive]);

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

  return <div ref={host} className="gallery-embedded-document" data-gallery-embedded={entry.canonicalId} data-ole-context={theme}
    data-ole-density={density} role="region"
    aria-label={entry.example.label} tabIndex={-1} onClickCapture={openCrossReference}>{children}</div>;
}

function ActiveEmbeddedStage({ entry, theme, density, frame, ready, onReady }: GalleryDisplay & {
  entry: GalleryEntry; frame: RefObject<HTMLIFrameElement | null>; ready: boolean; onReady: (ready: boolean) => void;
}) {
  const [src] = useState(() => embeddedHref(entry.canonicalId, theme, density));
  const [size, setSize] = useState<{ contentHeight: number; drawerOpen: boolean }>();
  const wasDrawerOpen = useRef(false);
  const adaptive = entry.example.id === conversationDirectoryExampleId;
  const drawerOpen = size?.drawerOpen ?? false;

  useLayoutEffect(() => {
    const stage = frame.current;
    if (!stage) return;
    function updateDisplay() {
      stage?.contentWindow?.postMessage({ type: displayMessage, theme, density }, window.location.origin);
    }
    function onMessage(event: MessageEvent) {
      if (event.source !== stage?.contentWindow || event.origin !== window.location.origin) return;
      const { type, contentHeight, drawerOpen } = event.data ?? {};
      if (type === readyMessage) {
        if (!adaptive) onReady(true);
        updateDisplay();
      }
      if (adaptive && type === sizeMessage && Number.isSafeInteger(contentHeight) && contentHeight > 0 && typeof drawerOpen === "boolean") {
        setSize({ contentHeight, drawerOpen });
        onReady(true);
      }
    }
    window.addEventListener("message", onMessage);
    updateDisplay();
    return () => window.removeEventListener("message", onMessage);
  }, [adaptive, density, frame, onReady, theme]);

  useLayoutEffect(() => {
    if (drawerOpen || wasDrawerOpen.current) frame.current?.scrollIntoView({ block: "nearest", inline: "nearest" });
    wasDrawerOpen.current = drawerOpen;
  }, [drawerOpen, frame]);

  return <iframe ref={frame} className="gallery-embedded-frame" src={src} title={`${entry.example.label} · 演示`}
    data-gallery-embedded-stage={entry.canonicalId} tabIndex={ready ? undefined : -1}
    data-gallery-embedded-drawer-open={drawerOpen ? "" : undefined}
    style={size ? { "--gallery-embedded-content-height": `${size.contentHeight}px` } as CSSProperties : undefined} />;
}

export function EmbeddedShowcase({ entry, current, theme, density }: GalleryDisplay & { entry: GalleryEntry; current: boolean }) {
  const [active, setActive] = useState(current);
  const [ready, setReady] = useState(false);
  const frame = useRef<HTMLIFrameElement>(null);
  const stageId = useId();
  const conversationPilot = entry.example.id === conversationDirectoryExampleId;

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
    <Button data-role="sandbox-control" type="button" size="sm" variant={conversationPilot ? "ghost" : "outline"} aria-expanded={active} aria-controls={stageId}
      onClick={() => { setActive(!active); setReady(false); }}>{active ? "卸载演示" : "加载演示"}</Button>
    {active && ready && <Button data-role="sandbox-control" type="button" size="sm" variant={conversationPilot ? "ghost" : "secondary"} onClick={focusStage}>进入演示</Button>}
    {active && !ready && <p role="status">正在准备演示…</p>}
  </div>;

  return <ShowcaseFrame id={entry.flowAnchor} entry={entry} sandboxControls={controls}>
    <div id={stageId} className="gallery-embedded-stage" hidden={conversationPilot && !active}>
      {active ? <ActiveEmbeddedStage entry={entry} theme={theme} density={density} frame={frame} ready={ready} onReady={setReady} />
        : !conversationPilot && <p>演示尚未加载。</p>}
    </div>
  </ShowcaseFrame>;
}
