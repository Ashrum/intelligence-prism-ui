import { Button, type OleDensity } from "@ole/ui";
import { useId, useLayoutEffect, useRef, useState, type CSSProperties, type MouseEvent, type ReactNode, type RefObject } from "react";
import { gallerySearchRequest, hasOpenModal, isGallerySearchAvailable } from "./gallery-keyboard";
import { GalleryLoading } from "./gallery-loading";
import { embeddedHostParameter, embeddedHref, type GalleryEntry } from "./gallery-routes";
import { ShowcaseFrame } from "./showcase-frame";
import { specimenProfiles } from "./specimen-profiles";
import "./gallery-embedded.css";

export type GalleryDisplay = { theme: "light" | "dark"; density: OleDensity };

const readyMessage = "ole-gallery-embedded-ready";
const displayMessage = "ole-gallery-embedded-display";
const sizeMessage = "ole-gallery-embedded-size";
const specimenParameter = "specimen";
const activePopup = ':is([role="alertdialog"], [role="dialog"], [role="listbox"], [role="menu"], [role="tooltip"]):is([data-open], [data-ending-style])';

type ViewportMode = "content" | "floating" | "viewport";
type EmbeddedSize = { contentHeight: number; viewportMode: ViewportMode };

export function hasEmbeddedSpecimenToolbar() {
  return window.parent !== window && new URLSearchParams(window.location.search).get(specimenParameter) === "1";
}

function embeddedViewportMode(host: HTMLElement): ViewportMode {
  // Full-viewport drawers expose their open state. Anchored popups only need room to place their content.
  if (host.querySelector("[data-gallery-embedded-viewport]")) return "viewport";
  let mode: ViewportMode = "content";
  for (const popup of host.querySelectorAll(activePopup)) {
    if (!popup.getClientRects().length) continue;
    if (popup.matches('[role="alertdialog"], [role="dialog"]:not([data-side])')) return "viewport";
    mode = "floating";
  }
  return mode;
}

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

  useLayoutEffect(() => {
    const documentHost = host.current;
    if (window.parent === window || !documentHost) return;
    const origin = window.location.origin;
    const id = entry.canonicalId;
    let lastSize: EmbeddedSize | undefined;
    let frame: number | undefined;
    const reportSize = () => {
      const contentHeight = Math.ceil(documentHost.getBoundingClientRect().height);
      const viewportMode = embeddedViewportMode(documentHost);
      if (contentHeight <= 0 || (contentHeight === lastSize?.contentHeight && viewportMode === lastSize.viewportMode)) return;
      lastSize = { contentHeight, viewportMode };
      window.parent.postMessage({ type: sizeMessage, id, ...lastSize }, origin);
    };
    function scheduleReport() {
      frame ??= window.requestAnimationFrame(() => {
        frame = undefined;
        reportSize();
      });
    }

    const dimensions = new ResizeObserver(scheduleReport);
    const popups = new MutationObserver(scheduleReport);
    dimensions.observe(documentHost);
    popups.observe(documentHost, {
      subtree: true, childList: true, attributes: true,
      attributeFilter: ["data-gallery-embedded-viewport", "data-open", "data-ending-style", "hidden"],
    });
    window.parent.postMessage({ type: readyMessage, id }, origin);
    reportSize();
    function onKey(event: KeyboardEvent) {
      if (!isGallerySearchAvailable(event)) return;
      event.preventDefault();
      window.parent.postMessage({ type: gallerySearchRequest, id }, origin);
    }
    const supportsGallerySearch = hasEmbeddedSpecimenToolbar();
    if (supportsGallerySearch) document.addEventListener("keydown", onKey);
    return () => {
      if (supportsGallerySearch) document.removeEventListener("keydown", onKey);
      dimensions.disconnect();
      popups.disconnect();
      if (frame !== undefined) window.cancelAnimationFrame(frame);
    };
  }, [entry.canonicalId]);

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

  const specimenEmbed = hasEmbeddedSpecimenToolbar();
  const libraryEmbed = window.parent !== window && !specimenEmbed &&
    new URLSearchParams(window.location.search).get(embeddedHostParameter) === "library";
  return <div ref={host} className="gallery-embedded-document" data-gallery-embedded={entry.canonicalId} data-ole-context={theme}
    data-specimen-embedded={specimenEmbed || undefined} data-gallery-library-preview={libraryEmbed || undefined}
    data-ole-density={density} role="region" data-visual-scope="stage" data-stage-mode={specimenProfiles[entry.canonicalId]?.stageMode ?? "auto"}
    aria-label={entry.example.label} tabIndex={-1} onClickCapture={openCrossReference}>{children}</div>;
}

function ActiveEmbeddedStage({ entry, theme, density, frame, ready, onReady, externalPresets }: GalleryDisplay & {
  entry: GalleryEntry; frame: RefObject<HTMLIFrameElement | null>; ready: boolean; onReady: (ready: boolean) => void; externalPresets?: boolean;
}) {
  const [src] = useState(() => {
    const href = embeddedHref(entry.canonicalId, theme, density, "flow");
    return externalPresets ? `${href}&${specimenParameter}=1` : href;
  });
  const [size, setSize] = useState<EmbeddedSize>();
  const wasViewportOpen = useRef(false);
  const viewportOpen = size?.viewportMode === "viewport";

  useLayoutEffect(() => {
    const stage = frame.current;
    if (!stage) return;
    function updateDisplay() {
      stage?.contentWindow?.postMessage({ type: displayMessage, theme, density }, window.location.origin);
    }
    function onMessage(event: MessageEvent) {
      if (event.source !== stage?.contentWindow || event.origin !== window.location.origin) return;
      const { type, id, contentHeight, viewportMode } = event.data ?? {};
      if (id !== entry.canonicalId) return;
      if (type === readyMessage) updateDisplay();
      if (type === gallerySearchRequest && externalPresets && document.activeElement === stage && !hasOpenModal()) {
        window.dispatchEvent(new Event(gallerySearchRequest));
      }
      if (type === sizeMessage && Number.isSafeInteger(contentHeight) && contentHeight > 0
        && (viewportMode === "content" || viewportMode === "floating" || viewportMode === "viewport")) {
        setSize({ contentHeight, viewportMode });
        onReady(true);
      }
    }
    window.addEventListener("message", onMessage);
    updateDisplay();
    return () => window.removeEventListener("message", onMessage);
  }, [density, entry.canonicalId, externalPresets, frame, onReady, theme]);

  useLayoutEffect(() => {
    if (viewportOpen || wasViewportOpen.current) frame.current?.scrollIntoView({ block: "nearest", inline: "nearest" });
    wasViewportOpen.current = viewportOpen;
  }, [frame, viewportOpen]);

  return <iframe ref={frame} className="gallery-embedded-frame" src={src} title={`${entry.example.label} · 演示`}
    data-gallery-embedded-stage={entry.canonicalId} tabIndex={ready ? undefined : -1}
    data-gallery-embedded-viewport-mode={size?.viewportMode === "content" ? undefined : size?.viewportMode}
    style={size ? { "--gallery-embedded-content-height": `${size.contentHeight}px` } as CSSProperties : undefined} />;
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
    <Button data-role="sandbox-control" type="button" size="sm" variant="ghost" aria-expanded={active} aria-controls={stageId}
      onClick={() => { setActive(!active); setReady(false); }}>{active ? "卸载演示" : "加载演示"}</Button>
    {active && ready && <Button data-role="sandbox-control" type="button" size="sm" variant="ghost" onClick={focusStage}>进入演示</Button>}
  </div>;

  return <ShowcaseFrame id={entry.flowAnchor} entry={entry} embeddedControls={controls}>
    <div id={stageId} className="gallery-embedded-stage" hidden={!active}>
      {active && !ready && <GalleryLoading label="正在准备演示…" />}
      {active && <ActiveEmbeddedStage entry={entry} theme={theme} density={density} frame={frame} ready={ready} onReady={setReady} />}
    </div>
  </ShowcaseFrame>;
}

export function EmbeddedSpecimenStage({ entry, theme, density, frame }: GalleryDisplay & {
  entry: GalleryEntry; frame: RefObject<HTMLIFrameElement | null>;
}) {
  const [ready, setReady] = useState(false);
  return <div className="gallery-embedded-stage">
    {!ready && <GalleryLoading label="正在准备演示…" />}
    <ActiveEmbeddedStage entry={entry} theme={theme} density={density} frame={frame} ready={ready} onReady={setReady}
      externalPresets />
  </div>;
}
