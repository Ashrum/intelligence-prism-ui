"use client";

import { useLayoutEffect, useRef, useState, type KeyboardEvent, type ReactNode } from "react";
import { cn } from "../../cn.js";
import { Button } from "../../coss/button.js";
import { Tooltip, TooltipPopup, TooltipTrigger } from "../../coss/tooltip.js";

const scrollKeys = new Set(["ArrowUp", "ArrowDown", "PageUp", "PageDown", "Home", "End", " "]);
export function isOutlineScrollKey(key: string) {
  return scrollKeys.has(key);
}

export type ThreadOutlineItem = {
  /** The stable teacher row ID in the associated MessageScroller. */
  id: string;
  state: "readable" | "redacted" | "unavailable";
  summary?: string;
  /** Optional noninteractive accessory, only shown for readable rows. */
  trailing?: ReactNode;
};

export interface ThreadOutlineProps {
  items: readonly ThreadOutlineItem[];
  onNavigate: (rowId: string) => void;
  label?: string;
}

/** Mount in AgentThread.Viewport's outline slot. The log, its scrollbar and its scroll owner stay intact. */
export function ThreadOutline({ items, onNavigate, label = "按提问定位" }: ThreadOutlineProps) {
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
    if (!viewport || !list) return;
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
  if (items.length < 3) return null;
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
  return <nav ref={rail} data-slot="ai-thread-outline" aria-label={label} hidden={!room}
    className="absolute end-4 top-1/2 flex max-h-2/3 w-8 -translate-y-1/2 flex-col overflow-y-auto overscroll-contain [scrollbar-width:none]"
    onBlur={event => { if (!event.currentTarget.contains(event.relatedTarget)) setFocus(undefined); }}>
    {items.map((item, index) => {
      const readable = item.state === "readable";
      const title = "第 " + (index + 1) + " 轮";
      const text = readable ? item.summary?.trim().slice(0, 128) || title : title + "（内容受限）";
      const current = item.id === active;
      return <Tooltip key={JSON.stringify([item.id, item.state])} disableHoverablePopup>
        <TooltipTrigger delay={120} render={<Button type="button" variant="ghost" size="icon-sm" focusMode="inset"
          aria-label={readable && text !== title ? title + "，" + text : text} aria-current={current ? "location" : undefined}
          tabIndex={tab === item.id ? 0 : -1} className="group/tick h-6 w-8 shrink-0 justify-end rounded-full px-1"
          onFocus={() => setFocus(item.id)} onKeyDown={event => move(event, index)}
          onClick={() => {
            // Hold through MessageScroller's 240 ms smooth movement, even while the row is offscreen.
            settling.current = performance.now() + 300;
            requested.current = item.id;
            setActive(item.id);
            onNavigate(item.id);
          }} />}>
          <span aria-hidden="true" data-slot="ai-thread-tick" className={cn(
            "h-px rounded-full transition-[width,background-color] duration-[var(--ole-motion-duration-fast)] motion-reduce:transition-none",
            current ? "w-4 bg-[color-mix(in_srgb,var(--ole-accent-blue-ui)_70%,var(--ole-border-control))] group-hover/tick:bg-[var(--ole-accent-blue-ui)] group-focus-visible/tick:bg-[var(--ole-accent-blue-ui)]"
              : "w-2.5 bg-input group-hover/tick:w-3.5 group-hover/tick:bg-foreground group-focus-visible/tick:w-3.5 group-focus-visible/tick:bg-foreground",
          )} />
        </TooltipTrigger>
        {room > 0 && <TooltipPopup side="left" sideOffset={6} className="rounded-full" style={{ maxWidth: Math.min(room, 280) }}>
          <span className="flex min-w-0 items-center gap-1"><span className="truncate">{text}</span>{readable && item.trailing}</span>
        </TooltipPopup>}
      </Tooltip>;
    })}
  </nav>;
}
