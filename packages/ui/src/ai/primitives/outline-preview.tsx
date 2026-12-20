"use client";

import { useCallback, useLayoutEffect, useState, type RefObject } from "react";
import { clearRanges } from "./selection.js";
import { Button } from "../../coss/button.js";
import { PreviewCardPrimitive } from "../../coss/preview-card.js";
import { Skeleton } from "../../coss/skeleton.js";
import { Bookmark } from "../../icons/Bookmark.js";
import { usePortalProps } from "../../portal-scope.js";
import { cn } from "../../cn.js";
import { outlineText } from "./outline-text.js";
import type { ThreadOutlineItem, ThreadOutlineProps } from "./thread-outline.js";

interface PreviewProps {
  id: string;
  item: ThreadOutlineItem;
  title: string;
  boundary: HTMLElement;
  anchors: ReadonlyMap<string, HTMLButtonElement>;
  dismissed: RefObject<string | undefined>;
  card: RefObject<HTMLDivElement | null>;
  onBookmarkChange: ThreadOutlineProps["onBookmarkChange"];
  dismiss: () => void;
}

/** Only mounted for a readable projection. The trigger owns normal navigation. */
export function OutlinePreview({ id, item, title, boundary, card, anchors, dismissed, onBookmarkChange, dismiss }: PreviewProps) {
  const portal = usePortalProps();
  const reply = item.loading ? "" : outlineText(item.reply, 512);
  const [lines, setLines] = useState<HTMLDivElement | null>(null);
  const [count, setCount] = useState(3);
  const hasReply = !!reply || item.loading;
  // A bookmark can disappear during hydration without unmounting the preview itself.
  const bookmark = useCallback((button: HTMLButtonElement | null) => {
    if (!button) return;
    return () => {
      const doc = button.ownerDocument;
      if (doc.activeElement !== button) return;
      queueMicrotask(() => {
        if (card.current?.isConnected && doc.activeElement === doc.body) anchors.get(item.id)?.focus({ preventScroll: true });
      });
    };
  }, [anchors, card, item.id]);
  useLayoutEffect(() => {
    // Capture the Portal at teardown, not before Base UI has attached it.
    const viewport = boundary.querySelector<HTMLElement>('[data-slot="message-scroller-viewport"]');
    return () => {
      const node = card.current;
      const doc = boundary.ownerDocument;
      if (node) clearRanges(node);
      if (!node?.contains(doc.activeElement)) return;
      queueMicrotask(() => {
        if (doc.activeElement !== doc.body) return;
        dismissed.current = item.id;
        const anchor = anchors.get(item.id);
        (anchor?.isConnected && !anchor.closest("[hidden]") ? anchor : viewport)?.focus({ preventScroll: true });
      });
    };
  }, [anchors, boundary, card, dismissed, item.id]);

  useLayoutEffect(() => {
    const node = lines;
    if (!node) return;
    const measure = () => {
      const box = boundary.getBoundingClientRect();
      const view = window.visualViewport;
      const top = view?.offsetTop ?? 0;
      const height = Math.min(box.bottom, top + (view?.height ?? innerHeight)) - Math.max(top, box.top);
      const unit = parseFloat(getComputedStyle(node).lineHeight) || 20;
      // Header, outer padding, gap and collision padding. Never use a fractional last line.
      setCount(height >= unit * 3 + 84 ? 3 : height >= unit * 2 + 84 ? 2 : 0);
    };
    const observer = new ResizeObserver(measure);
    observer.observe(boundary);
    observer.observe(node);
    window.visualViewport?.addEventListener("resize", measure);
    window.visualViewport?.addEventListener("scroll", measure);
    window.addEventListener("scroll", measure, true);
    measure();
    return () => {
      observer.disconnect();
      window.visualViewport?.removeEventListener("resize", measure);
      window.visualViewport?.removeEventListener("scroll", measure);
      window.removeEventListener("scroll", measure, true);
    };
  }, [boundary, lines]);

  return <PreviewCardPrimitive.Portal {...portal}>
    <PreviewCardPrimitive.Positioner side="right" align="center" sideOffset={8}
      collisionPadding={8} collisionBoundary={boundary}
      collisionAvoidance={{ side: "flip", align: "shift", fallbackAxisSide: "none" }}
      className="z-[var(--ole-z-index-popover)] w-72 max-w-(--available-width) data-anchor-hidden:invisible">
      <PreviewCardPrimitive.Popup id={id} ref={card} role="dialog" aria-label="轮次预览"
        data-slot="ai-thread-preview" aria-busy={item.loading || undefined}
        className="grid w-full min-w-0 gap-1 rounded-(--ole-radius-floating) border border-border bg-popover p-3 text-popover-foreground shadow-menu outline-none"
        onKeyDown={event => {
          if (event.key === "Escape") { event.preventDefault(); dismiss(); }
          if (event.key === "Tab" && event.shiftKey) {
            event.preventDefault();
            anchors.get(item.id)?.focus({ preventScroll: true });
          }
        }}>
        <div className="flex h-7 min-w-0 items-center gap-2">
          {item.loading ? <Skeleton className="h-3 w-2/5" /> :
            <span data-slot="ai-thread-question" className="min-w-0 flex-1 truncate text-sm font-medium">{title}</span>}
          {!item.loading && item.trailing}
          {!item.loading && typeof item.bookmarked === "boolean" && onBookmarkChange &&
            <Button ref={bookmark} type="button" variant="ghost" size="icon-sm" focusMode="inset"
              data-slot="ai-thread-bookmark" aria-label="收藏此轮" aria-pressed={item.bookmarked}
              aria-disabled={item.bookmarkPending || undefined}
              className="size-7 shrink-0 text-muted-foreground aria-pressed:text-primary"
              onClick={event => {
                event.stopPropagation();
                if (!item.bookmarkPending) onBookmarkChange(item.id, !item.bookmarked);
              }}>
              <Bookmark className={cn("size-4", item.bookmarked && "fill-current")} />
            </Button>}
        </div>
        <div ref={setLines} hidden={!hasReply || !count} className="min-w-0 text-sm leading-5 text-muted-foreground"
          style={{ blockSize: count + "lh" }}>
          {item.loading ? <div className="grid h-full content-around">
            <Skeleton className="h-2.5 w-full" /><Skeleton className="h-2.5 w-4/5" />
            <Skeleton className="h-2.5 w-3/5" />
          </div> : count > 0 && <p data-slot="ai-thread-reply" className={cn("m-0 wrap-anywhere", count === 3 ? "line-clamp-3" : "line-clamp-2")}>{reply}</p>}
        </div>
      </PreviewCardPrimitive.Popup>
    </PreviewCardPrimitive.Positioner>
  </PreviewCardPrimitive.Portal>;
}
