"use client";

import { createContext, useContext, useLayoutEffect, useRef, type ReactNode, type RefObject } from "react";
import type { SourceAccess } from "./source-selection.js";
import { clearRanges, VersionPortals } from "./selection.js";

export const BarFallback = createContext<SourceAccess["restoreFocus"]>(undefined);
const PopupBoundary = createContext<Set<HTMLElement> | null>(null);

/** Register the real Portal even when an external handle owns the trigger. */
export function SourcePopup({ children, className }: { children: ReactNode; className?: string }) {
  const popups = useContext(PopupBoundary);
  const portals = useContext(VersionPortals);
  const ref = useRef<HTMLDivElement>(null);
  useLayoutEffect(() => {
    const popup = ref.current!.closest<HTMLElement>('[role="dialog"],[data-slot="ai-evidence-popover"],[data-slot="popover-popup"]') ?? ref.current!;
    portals?.add(popup);
    popups?.add(popup);
    return () => {
      clearRanges(popup);
      popups?.delete(popup);
      portals?.delete(popup);
    };
  }, [popups, portals]);
  return <div ref={ref} className={className}>{children}</div>;
}

/** Key this subtree to the authorized source. No exit animation may keep an old Portal alive. */
export function SourceBoundary({ children, restoreFocus, triggerRef }: Pick<SourceAccess, "restoreFocus"> & {
  children: ReactNode;
  triggerRef?: RefObject<HTMLElement | null>;
}) {
  const outer = useContext(BarFallback);
  const root = useRef<HTMLSpanElement>(null);
  const popups = useRef(new Set<HTMLElement>()).current;
  const fallback = useRef({ restoreFocus, outer });
  useLayoutEffect(() => { fallback.current = { restoreFocus, outer }; });
  useLayoutEffect(() => {
    const host = root.current!;
    return () => {
      const doc = host.ownerDocument;
      clearRanges(host);
      popups.forEach(clearRanges);
      if (!host.contains(doc.activeElement) && ![...popups].some(p => p.contains(doc.activeElement))) return;
      const trigger = triggerRef?.current ?? host.querySelector<HTMLElement>('[data-slot="ai-inline-citation"],[data-slot="ai-evidence-trigger"]');
      const bar = host.closest<HTMLElement>('[data-slot="ai-sources-bar"]');
      const message = host.closest<HTMLElement>('[data-slot="ai-message"]');
      const disclosure = host.closest('[data-slot="ai-trace"]')?.querySelector<HTMLElement>('[data-slot="ai-trace-trigger"]');
      const viewport = host.closest<HTMLElement>('[data-slot="message-scroller-viewport"]');
      queueMicrotask(() => {
        if (doc.activeElement !== doc.body && doc.activeElement?.isConnected) return;
        for (const candidate of [trigger, fallback.current.restoreFocus, bar, disclosure, message, viewport, fallback.current.outer]) {
          const target = typeof candidate === "function" ? candidate() : candidate;
          if (!target?.isConnected || target.closest('[inert],[hidden],[aria-hidden="true"],[aria-disabled="true"],:disabled')) continue;
          if (target.tabIndex < 0 && !target.hasAttribute("tabindex")) {
            target.tabIndex = -1;
            target.addEventListener("blur", () => target.removeAttribute("tabindex"), { once: true });
          }
          target.focus({ preventScroll: true });
          if (doc.activeElement === target) break;
        }
      });
    };
  }, [popups, triggerRef]);
  return <PopupBoundary value={popups}><span className="contents" ref={root}>{children}</span></PopupBoundary>;
}
