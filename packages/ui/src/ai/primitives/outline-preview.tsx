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
  side: "left" | "right";
  width: number;
  anchors: ReadonlyMap<string, HTMLButtonElement>;
  dismissed: RefObject<string | undefined>;
  card: RefObject<HTMLDivElement | null>;
  onBookmarkChange: ThreadOutlineProps["onBookmarkChange"];
}

/** Only mounted for a readable projection. The trigger owns normal navigation. */
export function OutlinePreview({ id, item, title, boundary, side, width, card, anchors, dismissed, onBookmarkChange }: PreviewProps) {
  const portal = usePortalProps();
  const reply = item.loading ? "" : outlineText(item.reply, 512);
  const [count, setCount] = useState(3);
  const heading = reply && count === 3 ? outlineText(item.replyTitle) : "";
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

  // Base UI already tracks the viewport, clipping boundary and collision padding.
  // Follow the space it actually grants the positioner, including during scroll.
  const measure = useCallback((node: HTMLDivElement | null) => {
    if (!node) return;
    const update = () => {
      const rem = parseFloat(getComputedStyle(node.ownerDocument.documentElement).fontSize);
      // Remove the 1px borders, h-7 header, p-3 and gap-1. Reserve the same
      // 3lh + 0.5rem or 2lh for loading and hydrated text (1lh = 1.375rem).
      const available = node.style.getPropertyValue("--available-height");
      // Base UI seeds 100vh before measuring. Treating that as 100px shifts
      // the bridge while the pointer is already moving to the bookmark.
      if (!available.endsWith("px")) return;
      const room = (parseFloat(available) - 2) / rem - 3.5;
      setCount(room >= 3 * 1.375 + 0.5 ? 3 : room >= 2 * 1.375 ? 2 : 0);
    };
    const observer = new MutationObserver(update);
    observer.observe(node, { attributes: true, attributeFilter: ["style"] });
    update();
    return () => observer.disconnect();
  }, []);

  return <PreviewCardPrimitive.Portal {...portal}>
    <PreviewCardPrimitive.Positioner ref={measure} side={side} sideOffset={4}
      collisionPadding={8} collisionBoundary={boundary}
      collisionAvoidance={{ side: "none", align: "shift" }}
      style={{ width }} className="z-[var(--ole-z-index-popover)] max-w-(--available-width) data-anchor-hidden:invisible">
      <PreviewCardPrimitive.Popup id={id} ref={card} role="dialog" aria-label="轮次预览"
        data-slot="ai-thread-preview" aria-busy={item.loading || undefined}
        className="grid w-full min-w-0 gap-1 rounded-[14px] border border-border bg-popover p-3 text-popover-foreground outline-none">
        <div className="flex h-7 min-w-0 items-center gap-2">
          {item.loading ? <Skeleton className="h-3 w-2/5" /> :
            <span data-slot="ai-thread-question" className="min-w-0 flex-1 truncate text-sm text-muted-foreground">{title}</span>}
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
        <div hidden={!hasReply || !count} className="min-w-0 text-sm leading-[1.375rem] text-muted-foreground"
          style={{ blockSize: count === 3 ? "calc(3lh + 0.5rem)" : "2lh" }}>
          {item.loading ? <div className="grid h-full content-around">
            <Skeleton className="h-2.5 w-full" /><Skeleton className="h-2.5 w-4/5" />
            <Skeleton className="h-2.5 w-3/5" />
          </div> : count > 0 && <>
            {heading && <div data-slot="ai-thread-reply-title" className="mb-1.5 truncate text-lg leading-6 font-bold text-foreground">{heading}</div>}
            <p data-slot="ai-thread-reply" className={cn("m-0 wrap-anywhere", count === 3 && !heading ? "line-clamp-3" : "line-clamp-2")}>{reply}</p>
          </>}
        </div>
      </PreviewCardPrimitive.Popup>
    </PreviewCardPrimitive.Positioner>
  </PreviewCardPrimitive.Portal>;
}
