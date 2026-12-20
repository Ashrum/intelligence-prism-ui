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
  scopeKey?: string;
  onBookmarkChange?: (rowId: string, next: boolean) => void;
}

/** Mount in AgentThread.Viewport's outline slot. The log, its scrollbar and its scroll owner stay intact. */
export function ThreadOutline(props: ThreadOutlineProps) {
  return !useContext(TraceVisible) || props.items.length < 3 ? null : <OutlineRail key={props.scopeKey} {...props} />;
}

function OutlineRail({ items, onNavigate, label = "按提问定位", scopeKey, onBookmarkChange }: ThreadOutlineProps) {
  const previewId = useId();
  const card = useRef<HTMLDivElement>(null);
  const [anchors] = useState(() => new Map<string, HTMLButtonElement>());
  const [boundary, setBoundary] = useState<HTMLElement | null>(null);
  const before = useRef<HTMLSpanElement>(null);
  const after = useRef<HTMLSpanElement>(null);
  const [peak, setPeak] = useState<string>();
  const [keyboard, setKeyboard] = useState<string>();
  const dismissed = useRef<string>(undefined);
  const pointer = useRef<string>(undefined);
  const rail = useRef<HTMLElement>(null);
  const settling = useRef(0);
  const requested = useRef<string | undefined>(undefined);
  const [room, setRoom] = useState(0);
  const [active, setActive] = useState<string>();
  const [focus, setFocus] = useState<string>();
  const ids = JSON.stringify(items.map(item => item.id));
  useLayoutEffect(() => {
    const host = rail.current?.parentElement;
    const viewport = host?.querySelector<HTMLElement>(':scope > [data-slot="message-scroller-viewport"]');
    const list = viewport?.querySelector<HTMLElement>('[data-slot="message-scroller-content"]');
    if (!host || !viewport || !list) return;
    setBoundary(host);
    const elements = new Map(Array.from(list.children, node => [(node as HTMLElement).dataset.messageId, node]));
    const rows = (JSON.parse(ids) as string[]).map(id => ({ id, node: elements.get(id) }));
    const measure = () => {
      const rect = viewport.getBoundingClientRect();
      const gap = Math.floor(rect.left + viewport.clientWidth - list.getBoundingClientRect().right);
      // Reserve the actual scrollbar gutter, the 32px target, the gap and capsule.
      setRoom(gap >= 124 && viewport.clientHeight >= 160 ? gap - 56 : 0);
    };
    const read = () => {
      // At the scroll limit several short turns can share the same final offset.
      // Prefer the chosen row while it is still in view. A manual scroll takes ownership back.
      const bounds = viewport.getBoundingClientRect();
      const target = requested.current && elements.get(requested.current);
      if (target) {
        const rect = target.getBoundingClientRect();
        if (rect.bottom > bounds.top && rect.top < bounds.bottom || performance.now() < settling.current) {
          setActive(requested.current);
          return;
        }
        requested.current = undefined;
      }
      const at = bounds.top + 30;
      let lo = 0, hi = rows.length;
      while (lo < hi) {
        const mid = (lo + hi) >>> 1;
        if ((rows[mid]?.node?.getBoundingClientRect().top ?? Infinity) <= at) lo = mid + 1;
        else hi = mid;
      }
      const end = viewport.scrollTop > 0 && viewport.scrollTop + viewport.clientHeight >= viewport.scrollHeight - 1;
      setActive(rows[end ? rows.length - 1 : Math.max(0, lo - 1)]?.id);
    };
    let frame = 0;
    const sample = () => { if (!frame) frame = requestAnimationFrame(() => { frame = 0; read(); }); };
    const release = () => {
      if (requested.current) {
        requested.current = undefined;
        sample();
      }
    };
    const keydown = (event: globalThis.KeyboardEvent) => {
      if (!event.defaultPrevented && isOutlineScrollKey(event.key)) release();
    };
    viewport.addEventListener("keydown", keydown);
    const manual = ["wheel", "touchstart", "pointerdown"] as const;
    for (const event of manual) viewport.addEventListener(event, release, { passive: true });
    const observer = new ResizeObserver(() => { measure(); sample(); });
    observer.observe(viewport);
    observer.observe(list);
    viewport.addEventListener("scroll", sample, { passive: true });
    measure();
    read();
    return () => {
      requested.current = undefined;
      viewport.removeEventListener("keydown", keydown);
      for (const event of manual) viewport.removeEventListener(event, release);
      cancelAnimationFrame(frame);
      viewport.removeEventListener("scroll", sample);
      observer.disconnect();
    };
  }, [ids]);

  useLayoutEffect(() => {
    const nav = rail.current;
    const current = nav?.querySelector<HTMLElement>('[aria-current="location"]');
    if (!nav || !current || !room || focus) return;
    nav.scrollTop = current.offsetTop - (nav.clientHeight - current.offsetHeight) / 2;
  }, [active, room, focus]);
  const peakIndex = items.findIndex(item => item.id === peak);
  const selected = items[peakIndex];
  const allowed = (item: ThreadOutlineItem) => item.state === "readable" &&
    (scopeKey === undefined || scopeKey === item.scopeKey);
  const present = selected && allowed(selected) && room > 0;
  function dismiss() {
    dismissed.current = peak;
    const activeElement = rail.current?.ownerDocument.activeElement;
    if (peak && activeElement && card.current?.contains(activeElement)) {
      anchors.get(peak)?.focus({ preventScroll: true });
    }
    setKeyboard(undefined);
    setPeak(undefined);
  }
  useLayoutEffect(() => {
    if (!present && peak) {
      pointer.current = undefined;
      setKeyboard(undefined);
      setPeak(undefined);
    }
  }, [present, peak]);
  useLayoutEffect(() => {
    const nav = rail.current!;
    const viewport = nav.parentElement?.querySelector<HTMLElement>('[data-slot="message-scroller-viewport"]');
    return () => {
      const doc = nav.ownerDocument;
      if (nav.contains(doc.activeElement)) queueMicrotask(() => {
        if (doc.activeElement === doc.body) viewport?.focus({ preventScroll: true });
      });
    };
  }, []);

  const tab = items.some(item => item.id === focus) ? focus : active ?? items[0]?.id;
  function move(event: KeyboardEvent, index: number) {
    const next = event.key === "ArrowDown" ? index + 1 : event.key === "ArrowUp" ? index - 1 :
      event.key === "Home" ? 0 : event.key === "End" ? items.length - 1 : undefined;
    if (next === undefined) return;
    event.preventDefault();
    const nav = rail.current;
    const target = nav?.querySelectorAll("button")[Math.max(0, Math.min(items.length - 1, next))];
    if (!nav || !target) return;
    target.focus({ preventScroll: true });
    if (target.offsetTop < nav.scrollTop) nav.scrollTop = target.offsetTop;
    else if (target.offsetTop + target.offsetHeight > nav.scrollTop + nav.clientHeight)
      nav.scrollTop = target.offsetTop + target.offsetHeight - nav.clientHeight;
  }
  // Reserve the card lane before hover where there is enough gutter. Narrow hosts flip left.
  return <nav ref={rail} data-slot="ai-thread-outline" aria-label={label} hidden={!room}
    className="absolute top-1/2 flex max-h-2/3 w-8 -translate-y-1/2 flex-col overflow-y-auto overscroll-contain [scrollbar-width:none]"
    style={{ insetInlineEnd: room >= 312 ? 320 : 16 }}
    onKeyDown={event => {
      if (event.key !== "Tab" || event.defaultPrevented || !peak) return;
      // Hover-open PreviewCards have no focus manager. Resume native Tab at this edge of the
      // rail so it leaves in document order even when the bookmark is portaled to body.
      (event.shiftKey ? before : after).current?.focus({ preventScroll: true });
      setKeyboard(undefined);
      setPeak(undefined);
    }}
    onBlur={event => {
      // Wait until focus has crossed the Portal boundary before deciding to dismiss.
      const nav = event.currentTarget;
      queueMicrotask(() => {
        const to = nav.ownerDocument.activeElement;
        if (!nav.isConnected || nav.contains(to) || card.current?.contains(to)) return;
        setFocus(undefined);
        setKeyboard(undefined);
        if (!nav.matches(":hover") && !card.current?.matches(":hover")) setPeak(undefined);
      });
    }}>
    <span ref={before} className="sr-only" tabIndex={-1} />
    {items.map((item, index) => {
      const readable = allowed(item);
      const title = "第 " + (index + 1) + " 轮";
      const text = !readable ? title + "（内容受限）" : item.loading ? title : outlineText(item.summary) || title;
      const current = item.id === active;
      const preview = !!present && index === peakIndex;
      return <PreviewCard key={item.id} open={preview} onOpenChange={(open, details) => {
        if (details.reason === "trigger-press") return;
        if (details.reason === "escape-key") { dismiss(); return; }
        const inCard = card.current?.contains(rail.current?.ownerDocument.activeElement ?? null);
        if (open && details.reason === "trigger-hover" && readable && pointer.current === item.id && dismissed.current !== item.id && !inCard) {
          setPeak(item.id);
        } else if (!open && preview && keyboard !== item.id && !inCard) {
          setPeak(id => id === item.id ? items.find(row => row.id === keyboard && allowed(row))?.id : id);
        }
      }}>
        <PreviewCardTrigger delay={0} closeDelay={80}
          aria-haspopup={readable ? "dialog" : undefined} aria-expanded={readable ? preview : undefined}
          aria-controls={preview ? previewId : undefined}
          render={<Button type="button" variant="ghost" size="icon-sm" focusMode="inset"
            ref={node => { if (node) anchors.set(item.id, node); else anchors.delete(item.id); }} />}
          aria-label={readable && text !== title ? title + "，" + text : text} aria-current={current ? "location" : undefined}
          tabIndex={tab === item.id ? 0 : -1} className="group/tick h-6 min-h-6 w-8 min-w-8 shrink-0 justify-end rounded-full px-1"
          onPointerLeave={() => { pointer.current = undefined; }}
          onPointerMove={event => {
            // A new tree beneath a stationary pointer also receives pointerenter.
            if (!readable || event.pointerType === "touch" || pointer.current === item.id) return;
            pointer.current = item.id;
            dismissed.current = undefined;
            if (!card.current?.contains(event.currentTarget.ownerDocument.activeElement)) setPeak(item.id);
          }}
          onFocus={event => {
            setFocus(item.id);
            if (!readable) {
              setKeyboard(undefined);
              setPeak(undefined);
              return;
            }
            if (dismissed.current === item.id || !event.currentTarget.matches(":focus-visible")) return;
            setKeyboard(item.id);
            setPeak(item.id);
          }}
          onKeyDown={event => {
            if (event.key === "Escape" && preview) { event.preventDefault(); dismiss(); return; }
            if (preview && event.key === "Tab" && !event.shiftKey) {
              const button = card.current?.querySelector<HTMLButtonElement>('[data-slot="ai-thread-bookmark"]');
              if (button) { event.preventDefault(); button.focus({ preventScroll: true }); return; }
            }
            if (["Shift", "Alt", "Control", "Meta"].includes(event.key)) return;
            if (["ArrowUp", "ArrowDown", "Home", "End"].includes(event.key)) dismissed.current = undefined;
            move(event, index);
          }}
          onClick={() => {
            // Hold through MessageScroller's 240 ms smooth movement, even while the row is offscreen.
            settling.current = performance.now() + 300;
            requested.current = item.id;
            setActive(item.id);
            onNavigate(item.id);
          }}>
          <span aria-hidden="true" data-slot="ai-thread-tick"
            style={{ width: peakIndex < 0 ? current ? 16 : 10 : tickWidth(index - peakIndex) }}
            className={cn("h-px shrink-0 rounded-full transition-[width,background-color] duration-[var(--ole-motion-duration-fast)] motion-reduce:transition-none",
              preview ? "bg-[var(--ole-accent-blue-ui)]" : current
                ? "bg-[color-mix(in_srgb,var(--ole-accent-blue-ui)_70%,var(--ole-border-control))]" : "bg-input group-focus-visible/tick:bg-foreground")} />
        </PreviewCardTrigger>
        {preview && boundary && <OutlinePreview id={previewId} item={item} title={text} boundary={boundary} card={card} anchors={anchors} dismissed={dismissed}
          onBookmarkChange={onBookmarkChange} dismiss={dismiss} />}
      </PreviewCard>;
    })}
    <span ref={after} className="sr-only" tabIndex={-1} />
  </nav>;
}
