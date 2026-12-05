import { Button } from "@ole/ui";
import { agentSpecimenPresetMessage, agentSpecimenPresetReady, applyAgentSpecimenState } from "./gallery-agent-presets";
import { useEffect, useEffectEvent, useMemo, useRef, useState, type ReactNode, type RefObject } from "react";

const interactiveControl = "button, input:not([type=hidden]), select, textarea, a[href], summary, [role=button], [role=combobox]";
const availableMessage = "ole-gallery-presets-available";
const requestMessage = "ole-gallery-presets-request";
const toggleMessage = "ole-gallery-presets-toggle";
const closeMessage = "ole-gallery-presets-close";

export function usePresetAvailability(hosts: readonly HTMLElement[], enabled: boolean) {
  const [available, setAvailable] = useState(false);
  useEffect(() => {
    if (!enabled) return;
    function update() {
      setAvailable(hosts.some((host) => host.querySelector(interactiveControl) !== null));
    }
    const observer = new MutationObserver(update);
    hosts.forEach((host) => observer.observe(host, { childList: true, subtree: true }));
    update();
    return () => observer.disconnect();
  }, [enabled, hosts]);
  return enabled && available;
}

export function useEmbeddedPresetHost(frame: RefObject<HTMLIFrameElement | null>, button: RefObject<HTMLButtonElement | null>,
  enabled: boolean, generation: number, agentPresetId?: string) {
  const [snapshot, setSnapshot] = useState<{ generation: number; available: boolean; open: boolean }>();
  const [agentReadyGeneration, setAgentReadyGeneration] = useState<number>();
  useEffect(() => {
    const target = enabled ? frame.current?.contentWindow : null;
    if (!target) return;
    const origin = window.location.origin;
    function onMessage(event: MessageEvent) {
      if (event.source !== target || event.origin !== origin) return;
      const { type, available, open } = event.data ?? {};
      if (type === availableMessage && typeof available === "boolean" && typeof open === "boolean") {
        setSnapshot({ generation, available, open });
      }
      if (type === closeMessage) button.current?.focus();
      if (!agentPresetId || event.data?.id !== agentPresetId) return;
      if (type === agentSpecimenPresetReady) setAgentReadyGeneration(generation);
      if (type === agentSpecimenPresetMessage && typeof event.data.state === "string") {
        applyAgentSpecimenState(agentPresetId, event.data.state);
      }
    }
    window.addEventListener("message", onMessage);
    target.postMessage({ type: requestMessage }, origin);
    return () => window.removeEventListener("message", onMessage);
  }, [agentPresetId, button, enabled, frame, generation]);

  return {
    available: enabled && snapshot?.generation === generation && snapshot.available,
    agentReady: enabled && agentReadyGeneration === generation,
    open: snapshot?.generation === generation && snapshot.open,
    toggle() {
      frame.current?.contentWindow?.postMessage({ type: toggleMessage }, window.location.origin);
    },
  };
}

function RemoteEmbeddedPresets({ children }: { children: ReactNode }) {
  const [host, setHost] = useState<HTMLDivElement | null>(null);
  const [open, setOpen] = useState(false);
  const panel = useRef<HTMLElement>(null);
  const hosts = useMemo(() => host ? [host] : [], [host]);
  const available = usePresetAvailability(hosts, true);
  const report = useEffectEvent(() => {
    window.parent.postMessage({ type: availableMessage, available, open }, window.location.origin);
  });

  useEffect(() => {
    function onMessage(event: MessageEvent) {
      if (event.source !== window.parent || event.origin !== window.location.origin) return;
      if (event.data?.type === requestMessage) report();
      if (event.data?.type === toggleMessage) setOpen((current) => !current);
    }
    window.addEventListener("message", onMessage);
    return () => window.removeEventListener("message", onMessage);
  }, []);
  useEffect(() => { report(); }, [available, open]);
  useEffect(() => {
    if (!open) return;
    // Allow the embedded document's size observer to expand the iframe first.
    let frame = requestAnimationFrame(() => {
      frame = requestAnimationFrame(() => {
        const first = host?.querySelector<HTMLElement>(`:is(${interactiveControl}):not([disabled], [aria-disabled=true])`);
        (first ?? panel.current)?.focus();
      });
    });
    function onKeyDown(event: KeyboardEvent) {
      // Keep the first Escape inside an active public Select or Popover.
      if (event.key !== "Escape" || event.defaultPrevented || !(event.target instanceof Node) ||
        !panel.current?.contains(event.target) ||
        document.querySelector(':is([role="listbox"], [role="dialog"], [role="menu"])[data-open]')) return;
      event.preventDefault();
      close();
    }
    document.addEventListener("keydown", onKeyDown, true);
    return () => {
      cancelAnimationFrame(frame);
      document.removeEventListener("keydown", onKeyDown, true);
    };
  }, [host, open]);

  function close() {
    setOpen(false);
    window.parent.postMessage({ type: closeMessage }, window.location.origin);
  }

  return <section ref={panel} hidden={!open} tabIndex={-1} className="gallery-presets" data-slot="sandbox-controls"
    data-visual-scope="chrome" aria-label="场景预置">
    <div className="gallery-presets-content">
      <div ref={setHost}>{children}</div>
      <Button type="button" size="sm" variant="ghost" onClick={close}>关闭预置</Button>
    </div>
  </section>;
}

export function EmbeddedPresets({ children, reset, external = false }: {
  children: ReactNode; reset?: ReactNode; external?: boolean;
}) {
  if (external) return <RemoteEmbeddedPresets>{children}</RemoteEmbeddedPresets>;
  return <details className="gallery-presets guide-sources" data-slot="sandbox-controls">
    <summary>场景预置</summary>
    <div className="gallery-presets-content">{reset}{children}</div>
  </details>;
}
