"use client";

import { useLayoutEffect, useRef, type ReactNode } from "react";

/** Mask the text viewport, not its rail. A reader owns their position until they scroll to the end. */
export function TraceScrollport({ streaming, children }: { streaming: boolean; children: ReactNode }) {
  const viewport = useRef<HTMLDivElement>(null);
  const body = useRef<HTMLDivElement>(null);
  useLayoutEffect(() => {
    const el = viewport.current;
    const content = body.current;
    if (!el || !content) return;
    const motion = window.matchMedia("(prefers-reduced-motion: reduce)");
    const remaining = () => Math.max(0, el.scrollHeight - el.clientHeight - el.scrollTop);
    let attached = true;
    let last = el.scrollTop;
    let touchY = 0;
    let target = -1;
    const paint = () => {
      const top = el.scrollTop > 1, bottom = remaining() > 1;
      el.dataset.fade = top ? bottom ? "both" : "top" : bottom ? "bottom" : "none";
    };
    const detach = () => {
      if (!attached) return;
      attached = false;
      target = -1;
      // Cancel an outstanding native smooth scroll without moving the reader.
      el.scrollTo({ top: el.scrollTop, behavior: "instant" });
    };
    const scroll = () => {
      const now = el.scrollTop;
      if (now < last - 0.5) detach(); // includes dragging the native scrollbar
      else if (remaining() <= 1) attached = true;
      last = now;
      paint();
    };
    const resize = (initial = false) => {
      paint();
      if (!streaming || !attached) return;
      const end = Math.max(0, el.scrollHeight - el.clientHeight);
      if (target === end) return;
      target = end;
      if (remaining() > 1) el.scrollTo({ top: end, behavior: initial || motion.matches ? "instant" : "smooth" });
      last = el.scrollTop;
      paint();
    };
    const wheel = (e: WheelEvent) => { if (e.deltaY < 0 && el.scrollTop > 0) detach(); };
    const touchStart = (e: TouchEvent) => { touchY = e.touches[0]?.clientY ?? 0; };
    const touchMove = (e: TouchEvent) => {
      const y = e.touches[0]?.clientY ?? touchY;
      if (y > touchY && el.scrollTop > 0) detach();
      touchY = y;
    };
    const key = (e: KeyboardEvent) => {
      if (e.defaultPrevented || e.target !== el || e.ctrlKey || e.metaKey || e.altKey) return;
      if (e.key === "Home" || e.key === "End") {
        // macOS may otherwise scroll the surrounding page instead of this nested reading region.
        e.preventDefault();
        attached = e.key === "End";
        target = attached ? Math.max(0, el.scrollHeight - el.clientHeight) : -1;
        el.scrollTo({ top: attached ? target : 0, behavior: "instant" });
        last = el.scrollTop;
        paint();
      } else if (["ArrowUp", "PageUp"].includes(e.key) || (e.key === " " && e.shiftKey)) detach();
    };
    const focus = (e: FocusEvent) => { if (e.target !== el && remaining() > 1) detach(); };
    resize(true);
    const observer = new ResizeObserver(() => resize());
    observer.observe(content);
    observer.observe(el);
    el.addEventListener("scroll", scroll, { passive: true });
    el.addEventListener("wheel", wheel, { passive: true });
    el.addEventListener("touchstart", touchStart, { passive: true });
    el.addEventListener("touchmove", touchMove, { passive: true });
    el.addEventListener("keydown", key);
    el.addEventListener("focusin", focus);
    return () => {
      observer.disconnect();
      el.removeEventListener("scroll", scroll);
      el.removeEventListener("wheel", wheel);
      el.removeEventListener("touchstart", touchStart);
      el.removeEventListener("touchmove", touchMove);
      el.removeEventListener("keydown", key);
      el.removeEventListener("focusin", focus);
    };
  }, [streaming]);

  return <div ref={viewport} data-slot="ai-trace-scrollport" role="region" aria-label="轨迹详情" tabIndex={0}
    className="max-h-[17.5rem] overflow-y-auto overscroll-y-contain focus-visible:outline-none
      data-[fade=top]:[mask-image:linear-gradient(to_bottom,transparent,currentColor_var(--ole-spacing-16))]
      data-[fade=bottom]:[mask-image:linear-gradient(to_top,transparent,currentColor_var(--ole-spacing-16))]
      data-[fade=both]:[mask-image:linear-gradient(to_bottom,transparent,currentColor_var(--ole-spacing-16),currentColor_calc(100%_-_var(--ole-spacing-16)),transparent)]">
    <div ref={body} className="min-w-0 py-2">{children}</div>
  </div>;
}
