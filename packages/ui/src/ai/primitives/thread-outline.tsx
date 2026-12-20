"use client";

import { useContext, useId, useLayoutEffect, useRef, useState, type KeyboardEvent, type ReactNode } from "react";
import { TraceVisible } from "./trace-context.js";
import { cn } from "../../cn.js";
import { Button } from "../../coss/button.js";
import { PreviewCard, PreviewCardTrigger } from "../../coss/preview-card.js";
import { OutlinePreview } from "./outline-preview.js";
import { outlineText, tickWidth } from "./outline-text.js";

const scrollKeys = new Set(["ArrowUp", "ArrowDown", "PageUp", "PageDown", "Home", "End", " "]);
export function isOutlineScrollKey(key: string) {
  return scrollKeys.has(key);
}

export type ThreadOutlineItem = {
  /** The stable teacher row ID in the associated MessageScroller. */
  id: string;
  state: "readable" | "redacted" | "unavailable";
  summary?: string;
  /** Minimal, host-authorized text only. Never pass a raw transcript or reasoning. */
  reply?: string;
  /** Optional plain-text heading for a host-authorized reply. */
  replyTitle?: string;
  loading?: boolean;
  bookmarked?: boolean;
  bookmarkPending?: boolean;
  /** Must match the current host epoch when scopeKey is in use. */
  scopeKey?: string;
  /** Optional noninteractive accessory, only shown for readable rows. */
  trailing?: ReactNode;
};

export interface ThreadOutlineProps {
  items: readonly ThreadOutlineItem[];
  onNavigate: (rowId: string) => void;
  label?: string;
  /** Rail position. Ticks grow and the preview opens toward the conversation. Defaults to left. */
  side?: "left" | "right";
  /** Compatibility hint for the card side when side is omitted. Auto uses the default rail. */
  previewSide?: "auto" | "right" | "left";
  scopeKey?: string;
  onBookmarkChange?: (rowId: string, next: boolean) => void;
}

/** Mount in AgentThread.Viewport's outline slot. The log, its scrollbar and its scroll owner stay intact. */
export function ThreadOutline(props: ThreadOutlineProps) {
  return !useContext(TraceVisible) || props.items.length < 3 ? null : <OutlineRail key={props.scopeKey} {...props} />;
}

const slotHeight = 10;

// Paint only the decorative spans. Pointer samples must not re-render every PreviewCard.
function paintWave(nav: HTMLElement, activeIndex: number, focalIndex?: number) {
  // At rest the current turn is marked by tone alone, including after a scroll or click.
  const nearest = Math.round(focalIndex ?? activeIndex);
  nav.toggleAttribute("data-wave", focalIndex !== undefined);
  nav.querySelectorAll<HTMLElement>('[data-slot="ai-thread-tick"]').forEach((tick, index) => {
    tick.style.width = focalIndex === undefined ? "" : tickWidth(index - focalIndex) + "px";
    tick.toggleAttribute("data-lit", index === nearest);
  });
}

function OutlineRail({ items, onNavigate, label = "按提问定位", scopeKey, previewSide,
  side = previewSide === "left" ? "right" : "left", onBookmarkChange }: ThreadOutlineProps) {
  const onLeft = side === "left";
  const previewId = useId();
  const card = useRef<HTMLDivElement>(null);
  const [anchors] = useState(() => new Map<string, HTMLButtonElement>());
  const [peak, setPeak] = useState<string>();
  const [keyboard, setKeyboard] = useState<string>();
  const dismissed = useRef<string>(undefined);
  const rail = useRef<HTMLElement>(null);
  const lastPoint = useRef<{ x: number; y: number; id: string }>(undefined);
  const settling = useRef(0);
  const requested = useRef<string | undefined>(undefined);
  const [room, setRoom] = useState(0);
  const [boundary, setBoundary] = useState<HTMLElement | null>(null);
  const [active, setActive] = useState<string>();
  const [focus, setFocus] = useState<string>();
  const ids = JSON.stringify(items.map(item => item.id));
  useLayoutEffect(() => {
    const nav = rail.current!;
    lastPoint.current = undefined;
    const host = nav.parentElement;
    const viewport = host?.querySelector<HTMLElement>(':scope > [data-slot="message-scroller-viewport"]');
    const list = viewport?.querySelector<HTMLElement>('[data-slot="message-scroller-content"]');
    if (!host || !viewport || !list) return;
    setBoundary(host);
    const elements = new Map(Array.from(list.children, node => [(node as HTMLElement).dataset.messageId, node]));
    const rows: string[] = JSON.parse(ids);
    const measure = () => {
      const rect = viewport.getBoundingClientRect();
      const column = list.getBoundingClientRect();
      const gap = Math.floor(onLeft ? column.left - rect.left : rect.left + viewport.clientWidth - column.right);
      // Leave the scrollbar and a 40px pointer target outside the message column.
      setRoom(gap >= 124 && viewport.clientHeight >= 160 ? gap : 0);
    };
    const read = () => {
      // At the scroll limit several short turns can share the same final offset.
      // Prefer the chosen row while it is still in view. A manual scroll takes ownership back.
      const bounds = viewport.getBoundingClientRect();
      const target = requested.current && elements.get(requested.current);
      if (target) {
        const rect = target.getBoundingClientRect();
        if (rect.bottom > bounds.top && rect.top < bounds.bottom || performance.now() < settling.current) return;
        requested.current = undefined;
      }
      const at = bounds.top + 30;
      let lo = 0, hi = rows.length;
      while (lo < hi) {
        const mid = (lo + hi) >>> 1;
        if ((elements.get(rows[mid])?.getBoundingClientRect().top ?? Infinity) <= at) lo = mid + 1;
        else hi = mid;
      }
      const end = viewport.scrollTop > 0 && viewport.scrollTop + viewport.clientHeight >= viewport.scrollHeight - 1;
      setActive(rows[end ? rows.length - 1 : Math.max(0, lo - 1)]);
    };
    let frame = 0;
    const sample = () => { if (!frame) frame = requestAnimationFrame(() => { frame = 0; read(); }); };
    const release = () => {
      requested.current = undefined;
      sample();
    };
    const keydown = (event: globalThis.KeyboardEvent) => {
      if (!event.defaultPrevented && isOutlineScrollKey(event.key)) release();
    };
    const controller = new AbortController();
    const { signal } = controller;
    viewport.addEventListener("keydown", keydown, { signal });
    for (const event of ["wheel", "touchstart", "pointerdown"]) viewport.addEventListener(event, release, { passive: true, signal });
    const observer = new ResizeObserver(() => { measure(); sample(); });
    observer.observe(viewport);
    observer.observe(list);
    viewport.addEventListener("scroll", sample, { passive: true, signal });
    measure();
    read();
    return () => {
      requested.current = undefined;
      controller.abort();
      cancelAnimationFrame(frame);
      observer.disconnect();
      if (nav.matches(":focus-within")) queueMicrotask(() => {
        const doc = nav.ownerDocument;
        if (doc.activeElement === doc.body) viewport.focus({ preventScroll: true });
      });
    };
  }, [ids, onLeft]);

  const clamp = (index: number) => Math.max(0, Math.min(items.length - 1, index));
  const indexOf = (id?: string) => items.findIndex(item => item.id === id);
  const allowed = (item: ThreadOutlineItem) => item.state === "readable" &&
    (scopeKey === undefined || scopeKey === item.scopeKey);
  const previewable = (id?: string) => items.find(item => item.id === id && allowed(item))?.id;
  const present = room > 0 && !!previewable(peak);
  const activeIndex = clamp(indexOf(active));
  useLayoutEffect(() => {
    const nav = rail.current!;
    if (room && !focus) nav.scrollTop = (activeIndex + 0.5) * slotHeight - nav.clientHeight / 2;
  }, [activeIndex, room, focus]);
  const targetIndex = indexOf(present ? peak : keyboard);
  const focalIndex = targetIndex >= 0 ? targetIndex : undefined;
  useLayoutEffect(() => {
    // A pointer sample already painted the fractional position, even for a
    // redacted row. Never snap back to its integer index on a React render.
    if (room && !lastPoint.current) paintWave(rail.current!, activeIndex, focalIndex);
  }, [activeIndex, focalIndex, ids, room]);

  function dismiss() {
    dismissed.current = peak;
    // Dismissing a hovered row must not steal or erase a different keyboard focus.
    lastPoint.current = undefined;
    if (peak && card.current?.matches(":focus-within")) anchors.get(peak)?.focus({ preventScroll: true });
    setPeak(undefined);
  }
  useLayoutEffect(() => {
    if (!present && peak) {
      lastPoint.current = undefined;
      setPeak(undefined);
    }
  }, [present, peak]);
  const tab = indexOf(focus) >= 0 ? focus : items[activeIndex]?.id;
  function move(event: KeyboardEvent, index: number) {
    const next = event.key === "ArrowDown" ? index + 1 : event.key === "ArrowUp" ? index - 1 :
      event.key === "Home" ? 0 : event.key === "End" ? items.length - 1 : undefined;
    if (next === undefined) return;
    dismissed.current = undefined;
    event.preventDefault();
    const nav = rail.current!;
    const to = clamp(next);
    anchors.get(items[to]!.id)?.focus({ preventScroll: true });
    // Nearest visible slot, without scrolling the conversation or the page.
    const top = to * slotHeight;
    nav.scrollTop = Math.max(top + slotHeight - nav.clientHeight, Math.min(nav.scrollTop, top));
  }
  return <nav ref={rail} data-slot="ai-thread-outline" data-side={side} dir="ltr" aria-label={label} hidden={!room}
    className={cn("group/outline absolute top-1/2 flex max-h-[calc(100%-24px)] w-[40px] -translate-y-1/2 flex-col overflow-y-auto overscroll-contain [scrollbar-width:none]",
      "[--outline-rest:color-mix(in_srgb,var(--ole-text-primary)_15%,var(--ole-border-subtle))]",
      "[--outline-current:color-mix(in_srgb,var(--ole-text-primary)_62.5%,var(--ole-border-subtle))]",
      onLeft ? "left-4" : "right-4")}
    onPointerMove={event => {
      const nav = event.currentTarget;
      // Portal events bubble through the React tree, not through the physical rail.
      if (event.pointerType === "touch" || !nav.contains(event.target as Node) ||
        card.current?.matches(":focus-within")) return;
      const { clientX: x, clientY: y } = event;
      const focal = clamp((y - nav.getBoundingClientRect().top + nav.scrollTop) / slotHeight - 0.5);
      const item = items[Math.round(focal)]!;
      const previous = lastPoint.current;
      // Keep sampling the raw coordinates even while the bridge holds the original ID.
      lastPoint.current = { x, y, id: item.id };
      if (previous && previous.id !== item.id && card.current) {
        // At 10px pitch the path to the card can cross an adjacent button before
        // Base UI's safe polygon starts. Keep the original row on that diagonal.
        const dx = (x - previous.x) * (onLeft ? 1 : -1);
        if (dx > 0 && Math.abs(y - previous.y) <= dx * 1.5) {
          const box = card.current.getBoundingClientRect();
          if (y >= box.top && y <= box.bottom) {
            lastPoint.current.id = previous.id;
            return;
          }
        }
      }
      paintWave(nav, activeIndex, focal);
      if (previous?.id === item.id) return;
      dismissed.current = undefined;
      setPeak(allowed(item) ? item.id : undefined);
    }}
    onPointerLeave={event => {
      lastPoint.current = undefined;
      paintWave(event.currentTarget, activeIndex, focalIndex);
    }}
    onKeyDown={event => {
      // Portal key events reach the rail. Keep both directions of the Tab order together.
      if (!peak || event.defaultPrevented) return;
      if (event.key === "Escape") { event.preventDefault(); dismiss(); return; }
      if (event.key !== "Tab") return;
      const inCard = card.current?.matches(":focus-within");
      const target = event.shiftKey ? inCard && anchors.get(peak)
        : !inCard && card.current?.querySelector<HTMLButtonElement>('[data-slot="ai-thread-bookmark"]');
      if (target) {
        event.preventDefault();
        target.focus({ preventScroll: true });
        return;
      }
      // Hover-open PreviewCards have no focus manager. Resume native Tab at this edge of the
      // rail so it leaves in document order even when the bookmark is portaled to body.
      const nav = event.currentTarget;
      ((event.shiftKey ? nav.firstElementChild : nav.lastElementChild) as HTMLElement).focus({ preventScroll: true });
      setKeyboard(undefined);
      setPeak(undefined);
    }}
    onBlur={event => {
      // Wait until focus has crossed the Portal boundary before deciding to dismiss.
      const nav = event.currentTarget;
      queueMicrotask(() => {
        if (!nav.isConnected || nav.matches(":focus-within") || card.current?.matches(":focus-within")) return;
        dismissed.current = undefined;
        setFocus(undefined);
        setKeyboard(undefined);
        if (!nav.matches(":hover") && !card.current?.matches(":hover")) setPeak(undefined);
      });
    }}>
    <span className="sr-only" tabIndex={-1} />
    {items.map((item, index) => {
      const readable = allowed(item);
      const title = "第 " + (index + 1) + " 轮";
      const text = !readable ? title + "（内容受限）" : item.loading ? title : outlineText(item.summary) || title;
      const current = item.id === active;
      const preview = present && item.id === peak;
      return <PreviewCard key={item.id} open={preview} onOpenChange={(open, details) => {
        if (details.reason === "trigger-press") return;
        if (details.reason === "escape-key") { dismiss(); return; }
        // Only physical pointer motion or visible keyboard focus opens a preview.
        // Base UI owns delayed close across the bridge, even after a row change.
        if (!open && preview && !card.current?.matches(":focus-within")) {
          setPeak(id => id === item.id ? previewable(keyboard) : id);
        }
      }}>
        <PreviewCardTrigger delay={0} closeDelay={80}
          aria-haspopup={readable ? "dialog" : undefined} aria-expanded={readable ? preview : undefined}
          aria-controls={preview ? previewId : undefined}
          render={<Button type="button" variant="ghost" size="icon-sm" focusMode="inset"
            ref={node => { if (node) anchors.set(item.id, node); else anchors.delete(item.id); }} />}
          aria-label={readable && text !== title ? title + "，" + text : text} aria-current={current ? "location" : undefined}
          tabIndex={tab === item.id ? 0 : -1} style={{ height: slotHeight }}
          // The icon button's coarse-pointer hit extension would cover adjacent 10px slots.
          className={cn("min-h-0 w-full min-w-0 shrink-0 rounded-full border-0 p-0 hover:bg-transparent data-pressed:bg-transparent pointer-coarse:after:hidden",
            onLeft ? "justify-start" : "justify-end")}
          onFocus={event => {
            setFocus(item.id);
            if (!event.currentTarget.matches(":focus-visible")) {
              setKeyboard(undefined);
              if (!readable) setPeak(undefined);
              return;
            }
            lastPoint.current = undefined;
            setKeyboard(item.id);
            setPeak(readable && dismissed.current !== item.id ? item.id : undefined);
          }}
          onKeyDown={event => move(event, index)}
          onClick={() => {
            // Hold through MessageScroller's 240 ms smooth movement, even while the row is offscreen.
            settling.current = performance.now() + 300;
            requested.current = item.id;
            setActive(item.id);
            onNavigate(item.id);
          }}>
          <span aria-hidden="true" data-slot="ai-thread-tick"
            className="h-[2px] w-[6px] shrink-0 bg-(--outline-rest) data-[lit]:bg-(--outline-current) group-data-[wave]/outline:rounded-full group-data-[wave]/outline:data-[lit]:h-[2.5px] group-data-[wave]/outline:data-[lit]:bg-(--ole-text-primary) transition-[width] duration-[var(--ole-motion-duration-fast)] ease-out motion-reduce:transition-none" />
        </PreviewCardTrigger>
        {preview && boundary && <OutlinePreview id={previewId} item={item} title={text} boundary={boundary} card={card} anchors={anchors} dismissed={dismissed}
          side={onLeft ? "right" : "left"} width={Math.min(288, Math.max(208, room - 72))}
          onBookmarkChange={onBookmarkChange} />}
      </PreviewCard>;
    })}
    <span className="sr-only" tabIndex={-1} />
  </nav>;
}
