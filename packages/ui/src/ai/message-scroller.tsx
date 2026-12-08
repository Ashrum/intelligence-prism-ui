import { ArrowDown } from "lucide-react";
import {
  useImperativeHandle, useLayoutEffect, useRef, useState, type KeyboardEvent, type MouseEventHandler, type ReactNode, type Ref,
} from "react";
import { cn } from "../cn.js";
import { Button } from "../coss/button.js";

export interface MessageScrollerRow {
  /** Keep the ID stable for the same logical row when its content is replaced. */
  id: string;
}
type VisibleRow = { rowId: string; offset: number };
export type MessageScrollerPosition = "start" | "end" | VisibleRow;

export interface MessageScrollerHandle {
  scrollToEnd: () => void;
  scrollToRow: (rowId: string) => boolean;
  getPosition: () => MessageScrollerPosition;
}

export interface MessageScrollerEndButtonProps {
  label: string;
  onClick: MouseEventHandler<HTMLButtonElement>;
  unreadCount?: number;
  className?: string;
}

export interface MessageScrollerSlots {
  empty?: ReactNode;
  renderScrollButton?: (props: MessageScrollerEndButtonProps) => ReactNode;
}

export interface MessageScrollerProps<Row extends MessageScrollerRow> extends MessageScrollerSlots {
  conversationKey: string;
  rows: readonly Row[];
  renderRow: (row: Row, index: number) => ReactNode;
  initialPosition?: MessageScrollerPosition;
  header?: ReactNode;
  busy?: boolean;
  /** Set to `off` when the host announces changes outside the message log. */
  announcement?: "off" | "polite";
  ariaLabel?: string;
  endLabel?: string;
  layout?: "conversation" | "fill";
  thinScrollbar?: boolean;
  /** Enables counting newly appended rows while the reader is away from the end. */
  showUnreadCount?: boolean;
  className?: string;
  ref?: Ref<MessageScrollerHandle>;
}

const bottomThreshold = 8;
const upwardKeys = new Set(["ArrowUp", "PageUp", "Home"]);
const downwardKeys = new Set(["ArrowDown", "PageDown"]);

export function MessageScroller<Row extends MessageScrollerRow>(props: MessageScrollerProps<Row>) {
  return <MessageScrollerWithSlots {...props} />;
}

export function MessageScrollerWithSlots<Row extends MessageScrollerRow>(props: MessageScrollerProps<Row>) {
  return <MessageViewport key={props.conversationKey} {...props} />;
}

export function MessageScrollerEndButton({ label, onClick, unreadCount = 0, className }: MessageScrollerEndButtonProps) {
  return <Button type="button" variant="outline" size="sm"
    className={cn("rounded-full before:rounded-full border-border bg-popover text-popover-foreground shadow-sm", className)}
    aria-label={unreadCount > 0 ? `${label}，${unreadCount} 条新消息` : undefined}
    onClick={onClick}>
    <ArrowDown aria-hidden="true" /> {label}
    {unreadCount > 0 && <span aria-hidden="true" data-slot="message-scroller-unread-count"
      className="min-w-5 rounded-full bg-muted px-1 text-center text-xs tabular-nums text-foreground">
      {unreadCount > 99 ? "99+" : unreadCount}
    </span>}
  </Button>;
}

// First visible row and offset follow the Workbench TeacherHistoryWindow's
// capture/restore behavior. This viewport owns following, reading and resize corrections.
function MessageViewport<Row extends MessageScrollerRow>({
  rows, renderRow, initialPosition = "end", header, busy, announcement, ariaLabel = "对话消息",
  endLabel = "回到最新消息", className, ref, empty, renderScrollButton, layout = "fill",
  thinScrollbar = false, showUnreadCount = false,
}: MessageScrollerProps<Row>) {
  const viewport = useRef<HTMLDivElement>(null);
  const list = useRef<HTMLDivElement>(null);
  const content = useRef<HTMLDivElement>(null);
  const elements = useRef(new Map<string, HTMLDivElement>());
  const initial = useRef(initialPosition);
  const initialized = useRef(false);
  const following = useRef(initialPosition === "end");
  const [showEnd, setShowEnd] = useState(false);
  const [unreadCount, setUnreadCount] = useState(0);
  const previousTail = useRef<string>(undefined);
  const anchor = useRef<(VisibleRow & { scrollTop: number }) | undefined>(undefined);
  const direction = useRef<"away" | "toward">(undefined);
  const lastTop = useRef(0);
  const touch = useRef<number>(undefined);

  function distance(element: HTMLDivElement) {
    return element.scrollHeight - element.clientHeight - element.scrollTop;
  }

  function capture(): VisibleRow | undefined {
    const element = viewport.current;
    const children = list.current?.children;
    if (!element || !children?.length) return undefined;
    const bounds = element.getBoundingClientRect();
    let start = 0;
    let end = children.length;
    while (start < end) {
      const middle = (start + end) >>> 1;
      if (children[middle]!.getBoundingClientRect().bottom <= bounds.top) start = middle + 1;
      else end = middle;
    }
    const row = children[start] as HTMLElement | undefined;
    const rect = row?.getBoundingClientRect();
    return rect && rect.top < bounds.bottom && row?.dataset.messageId
      ? { rowId: row.dataset.messageId, offset: rect.top - bounds.top }
      : undefined;
  }

  function rememberReadingPosition() {
    const row = capture();
    anchor.current = row && viewport.current ? { ...row, scrollTop: viewport.current.scrollTop } : undefined;
  }

  function move(top: number) {
    const element = viewport.current;
    if (!element) return;
    if (Math.abs(element.scrollTop - top) > 0.5) element.scrollTop = top;
    lastTop.current = element.scrollTop;
  }

  function restore(position: VisibleRow) {
    const element = viewport.current;
    const row = elements.current.get(position.rowId);
    if (!element || !row) return false;
    move(element.scrollTop + row.getBoundingClientRect().top - element.getBoundingClientRect().top - position.offset);
    return true;
  }

  function scrollToEnd() {
    following.current = true;
    direction.current = undefined;
    anchor.current = undefined;
    const element = viewport.current;
    if (element) {
      element.scrollTo({ top: element.scrollHeight, behavior: "instant" });
      lastTop.current = element.scrollTop;
    }
    setShowEnd(false);
    setUnreadCount(0);
  }

  function scrollToRow(rowId: string) {
    if (!restore({ rowId, offset: 0 })) return false;
    following.current = false;
    direction.current = undefined;
    rememberReadingPosition();
    setShowEnd(distance(viewport.current!) > bottomThreshold);
    return true;
  }

  function reconcile() {
    const element = viewport.current;
    if (!element?.clientHeight || !list.current?.childElementCount) return;
    if (!initialized.current) {
      initialized.current = true;
      if (initial.current === "end") scrollToEnd();
      else {
        if (typeof initial.current === "string") move(0);
        else if (!restore(initial.current)) move(0);
        rememberReadingPosition();
        setShowEnd(distance(element) > bottomThreshold);
      }
      return;
    }
    if (following.current) {
      move(element.scrollHeight);
    } else {
      const previous = anchor.current;
      if (previous) {
        // A wheel, touch or keyboard scroll may have moved before its scroll event.
        // Compensate only for layout changes and keep the reader's movement.
        const readerDelta = element.scrollTop - previous.scrollTop;
        restore({ rowId: previous.rowId, offset: previous.offset - readerDelta });
      }
      rememberReadingPosition();
      setShowEnd(distance(element) > bottomThreshold);
    }
  }

  useImperativeHandle(ref, () => ({
    scrollToEnd,
    scrollToRow,
    getPosition: () => following.current ? "end" : capture() ?? "start",
  }));

  useLayoutEffect(reconcile);
  useLayoutEffect(() => {
    const tail = previousTail.current;
    previousTail.current = rows.at(-1)?.id;
    if (!showUnreadCount || following.current || !rows.length) {
      setUnreadCount(0);
      return;
    }
    if (tail === undefined || tail === previousTail.current) return;
    const index = rows.findIndex((row) => row.id === tail);
    // History before the old tail and growth of an existing row are already read.
    if (index >= 0 && index < rows.length - 1) setUnreadCount((count) => count + rows.length - index - 1);
  }, [rows, showUnreadCount]);
  useLayoutEffect(() => {
    const element = viewport.current;
    const body = content.current;
    if (!element || !body) return;
    const observer = new ResizeObserver(reconcile);
    observer.observe(element);
    observer.observe(body);
    const owner = element.ownerDocument;
    const onSelectionChange = () => {
      const selection = owner.getSelection();
      if (selection && !selection.isCollapsed && element.contains(selection.anchorNode)) {
        following.current = false;
        rememberReadingPosition();
        setShowEnd(distance(element) > bottomThreshold);
      }
    };
    owner.addEventListener("selectionchange", onSelectionChange);
    return () => {
      observer.disconnect();
      owner.removeEventListener("selectionchange", onSelectionChange);
    };
  }, []);

  function readerIntent(next: "away" | "toward") {
    direction.current = next;
    if (next === "away") {
      following.current = false;
      rememberReadingPosition();
    }
  }

  function onScroll() {
    const element = viewport.current;
    if (!element) return;
    const top = element.scrollTop;
    const delta = top - lastTop.current;
    lastTop.current = top;
    const distanceToEnd = distance(element);
    // A layout change may clamp scrollTop and emit scroll before ResizeObserver.
    // At the new end the reader has not moved away unless they asked to.
    const clampedToEnd = delta < -0.5 && distanceToEnd <= 0.5 && direction.current !== "away";
    if (delta < -0.5 && !clampedToEnd) following.current = false;
    if (delta > 0.5 && direction.current !== "away" && distanceToEnd <= bottomThreshold) {
      following.current = true;
      setUnreadCount(0);
    }
    if (!following.current) rememberReadingPosition();
    setShowEnd(!following.current && distanceToEnd > bottomThreshold);
  }

  function onKeyDown(event: KeyboardEvent<HTMLDivElement>) {
    if (event.defaultPrevented || event.nativeEvent.isComposing || !(event.target instanceof Element) ||
      event.target.closest("input,textarea,select,button,a,[contenteditable=true]")) return;
    if (event.target === event.currentTarget && (event.key === "PageUp" || event.key === "PageDown")) {
      const up = event.key === "PageUp";
      event.preventDefault();
      readerIntent(up ? "away" : "toward");
      // Queue no native paging animation that could outlast an explicit End jump.
      const element = event.currentTarget;
      const page = Math.max(element.clientHeight * 0.875, element.clientHeight - 40);
      element.scrollBy({ top: up ? -page : page, behavior: "instant" });
      return;
    }
    if (upwardKeys.has(event.key) || (event.key === " " && event.shiftKey)) readerIntent("away");
    else if (downwardKeys.has(event.key) || event.key === " ") readerIntent("toward");
    else if (event.key === "End" && event.target === event.currentTarget) {
      event.preventDefault();
      scrollToEnd();
    }
  }

  const endButtonProps: MessageScrollerEndButtonProps = {
    label: endLabel,
    unreadCount: showUnreadCount ? unreadCount : undefined,
    onClick: (event) => {
      if (event.currentTarget === event.currentTarget.ownerDocument.activeElement) viewport.current?.focus({ preventScroll: true });
      scrollToEnd();
    },
  };

  return (
    <div data-slot="message-scroller" className={cn("relative flex size-full min-h-0 min-w-0 flex-col overflow-hidden", className)}>
      <div
        ref={viewport}
        data-slot="message-scroller-viewport"
        role="region"
        aria-label={ariaLabel}
        tabIndex={0}
        className={cn("size-full min-h-0 min-w-0 overflow-x-hidden overflow-y-auto overscroll-y-contain [overflow-anchor:none] [scrollbar-gutter:stable] focus-visible:outline-2 focus-visible:-outline-offset-2 focus-visible:outline-ring",
          thinScrollbar && "[scrollbar-width:thin]")}
        onScroll={onScroll}
        onKeyDown={onKeyDown}
        onWheel={(event) => {
          if (Math.abs(event.deltaY) > Math.abs(event.deltaX)) readerIntent(event.deltaY < 0 ? "away" : "toward");
        }}
        onTouchStart={(event) => { touch.current = event.touches[0]?.clientY; }}
        onTouchMove={(event) => {
          const next = event.touches[0]?.clientY;
          if (next !== undefined && touch.current !== undefined && Math.abs(next - touch.current) > 2) {
            readerIntent(next > touch.current ? "away" : "toward");
          }
          touch.current = next;
        }}
        onPointerDown={(event) => {
          if (event.target === event.currentTarget) direction.current = undefined;
        }}
      >
        <div ref={content} className={cn("min-h-full min-w-0", layout === "conversation" && "mx-auto w-full max-w-[48rem]")}>
          {header}
          <div ref={list} role="log" aria-relevant="additions" aria-busy={busy} aria-live={announcement}
            data-slot="message-scroller-content" className={cn(
              "grid min-w-0",
              layout === "conversation"
                ? "gap-3 px-3 pt-5 pb-16 [&>[data-slot=message-scroller-item]:not(:first-child):has([data-slot=ai-message][data-align=end])]:mt-4"
                : "gap-3 p-2 pb-12",
            )}>
            {rows.map((row, index) => (
              <div key={row.id} data-slot="message-scroller-item" data-message-id={row.id} className="min-w-0"
                ref={(element) => {
                  if (element) elements.current.set(row.id, element);
                  else elements.current.delete(row.id);
                }}>
                {renderRow(row, index)}
              </div>
            ))}
          </div>
          {!rows.length && empty}
        </div>
      </div>
      {showEnd && <div className="pointer-events-none absolute inset-x-0 bottom-2 flex justify-center px-2 [&>*]:pointer-events-auto">
        {renderScrollButton ? renderScrollButton(endButtonProps) : <MessageScrollerEndButton {...endButtonProps} />}
      </div>}
    </div>
  );
}
