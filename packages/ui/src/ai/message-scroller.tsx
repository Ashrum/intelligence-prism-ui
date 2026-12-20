import { nextTurnAnchor, remainingSpacer, turnSpacer } from "./primitives/turn-anchor.js";
import { ArrowDown } from "lucide-react";
import {
  useImperativeHandle, useLayoutEffect, useRef, useState, type KeyboardEvent, type MouseEventHandler, type ReactNode, type Ref,
} from "react";
import { cn } from "../cn.js";
import { Button } from "../coss/button.js";

export interface MessageScrollerRow {
  /** Keep the ID stable for the same logical row when its content is replaced. */
  id: string;
  /** Change when new content arrives for this ID (e.g. a streamed text length). */
  revision?: number | string;
}

export interface MessageScrollerReadingState {
  following: boolean;
  distanceToEnd: number;
  unreadCount: number;
}
type VisibleRow = { rowId: string; offset: number };
export type MessageScrollerPosition = "start" | "end" | VisibleRow;

export interface MessageScrollerHandle {
  scrollToEnd: () => void;
  scrollToRow: (rowId: string, options?: { behavior: "smooth" }) => boolean;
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
  /** Optional ThreadOutline. Stays outside the scrollable log. */
  outline?: ReactNode;
  renderScrollButton?: (props: MessageScrollerEndButtonProps) => ReactNode;
}

export interface MessageScrollerProps<Row extends MessageScrollerRow> extends MessageScrollerSlots {
  conversationKey: string;
  rows: readonly Row[];
  renderRow: (row: Row, index: number) => ReactNode;
  initialPosition?: MessageScrollerPosition;
  /** ID of the newly submitted question. Change once per turn, never per token. */
  turnAnchorId?: string;
  /** Scrollable introduction; fixed controls belong above this viewport. */
  header?: ReactNode;
  busy?: boolean;
  /** Set to `off` when the host announces changes outside the message log. */
  announcement?: "off" | "polite";
  ariaLabel?: string;
  endLabel?: string;
  layout?: "conversation" | "fill";
  thinScrollbar?: boolean;
  /** Count distinct appended/revised message IDs while the reader is away from the end. */
  showUnreadCount?: boolean;
  /** Passive telemetry; updates do not decide whether to follow. */
  onReadingStateChange?: (state: MessageScrollerReadingState) => void;
  className?: string;
  ref?: Ref<MessageScrollerHandle>;
}

const bottomThreshold = 48;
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
      className="min-w-5 rounded-full bg-[var(--ole-accent-blue-subtle-bg)] px-1 text-center text-xs tabular-nums text-[var(--ole-accent-blue-subtle-fg)]">
      {unreadCount > 99 ? "99+" : unreadCount}
    </span>}
  </Button>;
}

// First visible row and offset follow the Workbench TeacherHistoryWindow's
// capture/restore behavior. This viewport owns following, reading and resize corrections.
function MessageViewport<Row extends MessageScrollerRow>({
  rows, renderRow, turnAnchorId, initialPosition = "end", header, busy, announcement, ariaLabel = "对话消息",
  endLabel = "回到最新消息", className, ref, empty, outline, renderScrollButton, layout = "fill",
  thinScrollbar = false, showUnreadCount = false, onReadingStateChange,
}: MessageScrollerProps<Row>) {
  const viewport = useRef<HTMLDivElement>(null);
  const list = useRef<HTMLDivElement>(null);
  const content = useRef<HTMLDivElement>(null);
  const elements = useRef(new Map<string, HTMLDivElement>());
  const initial = useRef(initialPosition);
  const spacer = useRef<HTMLDivElement>(null);
  const turn = useRef<string>(undefined);
  const requested = useRef<string>(undefined);
  const inset = 16;

  function releaseTurn() {
    turn.current = undefined;
    if (spacer.current) spacer.current.style.height = "0px";
  }

  // A selection or gesture stops anchoring immediately. Remove only the unused part
  // below the viewport, otherwise the browser pulls the selected text out from under the pointer.
  function trimSpacer() {
    const el = viewport.current;
    const pad = spacer.current;
    if (!el || !pad?.offsetHeight || turn.current) return 0;
    const height = remainingSpacer(pad.offsetHeight, el.getBoundingClientRect().bottom, pad.getBoundingClientRect().top);
    if (height !== pad.offsetHeight) pad.style.height = height + "px";
    return height;
  }

  function alignTurn() {
    const el = viewport.current;
    const row = turn.current && elements.current.get(turn.current);
    if (!el || !row || !list.current || !spacer.current) {
      releaseTurn();
      return false;
    }
    const tail = list.current.getBoundingClientRect().bottom - row.getBoundingClientRect().top;
    spacer.current.style.height = turnSpacer(el.clientHeight, tail, inset) + "px";
    restore({ rowId: turn.current!, offset: inset });
    rememberReadingPosition();
    return true;
  }
  const initialized = useRef(false);
  const following = useRef(initialPosition === "end");
  const [showEnd, setShowEnd] = useState(false);
  const [unreadCount, setUnreadCount] = useState(0);
  const previousRows = useRef(rows);
  const unseen = useRef(new Set<string>());
  const streamTail = useRef<{ id: string; text: string } | undefined>(undefined);
  const report = useRef(onReadingStateChange);
  const lastReport = useRef<MessageScrollerReadingState | undefined>(undefined);
  const anchor = useRef<(VisibleRow & { scrollTop: number }) | undefined>(undefined);
  const lastTop = useRef(0);
  const lastMax = useRef(0);
  const touch = useRef<number>(undefined);
  const motion = useRef<number>(undefined);
  const readerMoving = useRef(false);

  function distance(element: HTMLDivElement) {
    return Math.max(0, element.scrollHeight - element.clientHeight - Math.max(0, element.scrollTop));
  }

  function publish() {
    const el = viewport.current;
    if (!el) return;
    const d = distance(el);
    setShowEnd(motion.current !== undefined || (!following.current && d > bottomThreshold));
    const count = unseen.current.size;
    setUnreadCount(count);
    const next = { following: following.current, distanceToEnd: Math.round(d), unreadCount: count };
    const prev = lastReport.current;
    if (prev?.following !== next.following || prev.distanceToEnd !== next.distanceToEnd || prev.unreadCount !== count) {
      lastReport.current = next;
      report.current?.(next);
    }
  }

  function stopMotion() {
    if (motion.current !== undefined) cancelAnimationFrame(motion.current);
    motion.current = undefined;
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

  function end(smooth = false) {
    const el = viewport.current;
    if (!el) return;
    stopMotion();
    releaseTurn();
    following.current = true;
    anchor.current = undefined;
    readerMoving.current = false;
    unseen.current.clear();
    if (!smooth || window.matchMedia("(prefers-reduced-motion: reduce)").matches || distance(el) <= 1) {
      move(el.scrollHeight);
      publish();
      return;
    }
    // Target the live end, not the height before the next token. A user gesture cancels immediately.
    const start = performance.now(), from = el.scrollTop;
    function tick(now: number) {
      if (!el) return;
      const t = Math.min(1, (now - start) / 220);
      move(from + (el.scrollHeight - el.clientHeight - from) * (1 - (1 - t) ** 3));
      motion.current = t < 1 ? requestAnimationFrame(tick) : undefined;
      publish();
    }
    motion.current = requestAnimationFrame(tick);
    publish();
  }

  const flash = useRef<{ node: HTMLElement; timer: number } | undefined>(undefined);
  function clearFlash() {
    if (!flash.current) return;
    clearTimeout(flash.current.timer);
    flash.current.node.removeAttribute("data-outline-target");
    flash.current = undefined;
  }

  function scrollToRow(rowId: string, options?: { behavior: "smooth" }) {
    const el = viewport.current;
    const row = elements.current.get(rowId);
    if (!el || !row) return false;
    stopMotion();
    clearFlash();
    releaseTurn();
    const finish = () => {
      following.current = distance(el) <= bottomThreshold;
      if (following.current) unseen.current.clear();
      rememberReadingPosition();
      publish();
    };
    if (!options) {
      restore({ rowId, offset: 0 });
      finish();
      return true;
    }
    const target = () => el.scrollTop + row.getBoundingClientRect().top - el.getBoundingClientRect().top - 16;
    const from = el.scrollTop, start = performance.now();
    const reduced = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
    following.current = false;
    readerMoving.current = false;
    const tick = (now: number) => {
      if (elements.current.get(rowId) !== row) { stopMotion(); finish(); return; }
      const t = reduced ? 1 : Math.min(1, Math.max(0, (now - start) / 240));
      move(from + (target() - from) * (1 - (1 - t) ** 3));
      if (t < 1) { motion.current = requestAnimationFrame(tick); return; }
      motion.current = undefined;
      finish();
      row.setAttribute("data-outline-target", "");
      flash.current = { node: row, timer: window.setTimeout(clearFlash, 1200) };
    };
    tick(start);
    return true;
  }

  function reconcile() {
    const el = viewport.current;
    if (!el?.clientHeight) return;
    if (turn.current && alignTurn()) {
      initialized.current = true;
      following.current = false;
    } else if (!initialized.current && list.current?.childElementCount) {
      initialized.current = true;
      if (initial.current === "end") end();
      else {
        if (typeof initial.current === "string" || !restore(initial.current)) move(0);
        following.current = distance(el) <= bottomThreshold;
        rememberReadingPosition();
      }
    } else if (motion.current === undefined) {
      // A native wheel/touch move can precede its scroll event and coincide with prepend/growth.
      if (following.current && readerMoving.current && el.scrollTop < lastTop.current &&
          lastMax.current - el.scrollTop > bottomThreshold) following.current = false;
      if (following.current) move(el.scrollHeight);
      else {
        const previous = anchor.current;
        if (previous) {
          const readerDelta = el.scrollTop - previous.scrollTop;
          restore({ rowId: previous.rowId, offset: previous.offset - readerDelta });
        }
        rememberReadingPosition();
      }
    }
    trimSpacer();
    lastMax.current = el.scrollHeight - el.clientHeight;
    publish();
  }

  useImperativeHandle(ref, () => ({
    scrollToEnd: () => end(),
    scrollToRow,
    getPosition: () => following.current ? "end" : capture() ?? "start",
  }));

  useLayoutEffect(() => { report.current = onReadingStateChange; }, [onReadingStateChange]);
  useLayoutEffect(() => {
    const target = nextTurnAnchor(requested.current, turnAnchorId, initialized.current, initial.current !== "end");
    if (target && elements.current.has(target)) {
      stopMotion();
      clearFlash();
      turn.current = target;
      requested.current = target;
      unseen.current.clear();
      readerMoving.current = false;
    } else if (!turnAnchorId || (!initialized.current && initial.current !== "end")) {
      requested.current = turnAnchorId;
      releaseTurn();
    }
    reconcile();
    const prev = previousRows.current;
    previousRows.current = rows;
    if (!showUnreadCount || following.current || turn.current) unseen.current.clear();
    else if (prev !== rows && prev.length) {
      const tail = rows.findIndex(row => row.id === prev.at(-1)!.id);
      const known = new Map(prev.map(row => [row.id, row.revision]));
      for (const [i, row] of rows.entries()) {
        // A prepend is history, not unread. Count a changed stream just once per stable message.
        if (known.has(row.id) ? row.revision !== undefined && known.get(row.id) !== row.revision : tail >= 0 && i > tail) {
          unseen.current.add(row.id);
        }
      }
    }
    // Existing busy + rows consumers can stream text without supplying revision. Compare only
    // the rendered tail, never the full log; rerenders, font/viewport resize and prepends are not arrivals.
    const last = rows.at(-1);
    const oldStream = streamTail.current;
    if (!turn.current && showUnreadCount && last && last.revision === undefined && (busy || oldStream?.id === last.id)) {
      const text = elements.current.get(last.id)?.textContent ?? "";
      if (!following.current && oldStream?.id === last.id && text.length > oldStream.text.length) unseen.current.add(last.id);
      streamTail.current = busy ? { id: last.id, text } : undefined;
    } else streamTail.current = undefined;
    publish();
  }, [rows, busy, showUnreadCount, turnAnchorId]);

  useLayoutEffect(() => {
    const element = viewport.current;
    const body = content.current;
    if (!element || !body) return;
    const observer = new ResizeObserver(reconcile);
    observer.observe(element);
    observer.observe(body);
    if (list.current) observer.observe(list.current);
    const owner = element.ownerDocument;
    const onSelectionChange = () => {
      const selection = owner.getSelection();
      if (selection && !selection.isCollapsed && element.contains(selection.anchorNode)) {
        stopMotion();
        turn.current = undefined;
        following.current = false;
        rememberReadingPosition();
        publish();
      }
    };
    owner.addEventListener("selectionchange", onSelectionChange);
    return () => {
      stopMotion();
      clearFlash();
      observer.disconnect();
      owner.removeEventListener("selectionchange", onSelectionChange);
    };
  }, []);

  function readerIntent() {
    stopMotion();
    turn.current = undefined;
    readerMoving.current = true;
    rememberReadingPosition();
  }

  function onScroll() {
    const el = viewport.current;
    if (!el) return;
    const delta = el.scrollTop - lastTop.current;
    lastTop.current = el.scrollTop;
    if (motion.current === undefined && Math.abs(delta) > 0.5) {
      turn.current = undefined;
      following.current = trimSpacer() === 0 && distance(el) <= bottomThreshold;
      if (following.current) unseen.current.clear();
    }
    if (!following.current) rememberReadingPosition();
    publish();
  }

  function onKeyDown(event: KeyboardEvent<HTMLDivElement>) {
    if (event.defaultPrevented || event.nativeEvent.isComposing || !(event.target instanceof Element) ||
      event.target.closest("input,textarea,select,button,a,[contenteditable=true]")) return;
    if (event.target === event.currentTarget && (event.key === "PageUp" || event.key === "PageDown")) {
      const up = event.key === "PageUp";
      event.preventDefault();
      readerIntent();
      // Queue no native paging animation that could outlast an explicit End jump.
      const element = event.currentTarget;
      const page = Math.max(element.clientHeight * 0.875, element.clientHeight - 40);
      element.scrollBy({ top: up ? -page : page, behavior: "instant" });
      return;
    }
    if (upwardKeys.has(event.key) || downwardKeys.has(event.key) || event.key === " ") readerIntent();
    else if (event.key === "End" && event.target === event.currentTarget) {
      event.preventDefault();
      end();
    }
  }

  const endButtonProps: MessageScrollerEndButtonProps = {
    label: endLabel,
    unreadCount: showUnreadCount ? unreadCount : undefined,
    onClick: (event) => {
      if (event.currentTarget === event.currentTarget.ownerDocument.activeElement) viewport.current?.focus({ preventScroll: true });
      end(true);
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
          layout === "conversation" && "[mask-image:linear-gradient(to_bottom,transparent,currentColor_var(--ole-spacing-12))]",
          thinScrollbar && "[scrollbar-width:thin]")}
        onScroll={onScroll}
        onKeyDown={onKeyDown}
        onWheel={(event) => {
          if (Math.abs(event.deltaY) > Math.abs(event.deltaX)) readerIntent();
        }}
        onTouchStart={(event) => { touch.current = event.touches[0]?.clientY; }}
        onTouchMove={(event) => {
          const next = event.touches[0]?.clientY;
          if (next !== undefined && touch.current !== undefined && Math.abs(next - touch.current) > 2) {
            readerIntent();
          }
          touch.current = next;
        }}
        onPointerDown={(event) => {
          if (event.target === event.currentTarget) readerIntent();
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
              <div key={row.id} data-slot="message-scroller-item" data-message-id={row.id} className="group/anchor min-w-0"
                ref={(element) => {
                  if (element) elements.current.set(row.id, element);
                  else elements.current.delete(row.id);
                }}>
                {renderRow(row, index)}
              </div>
            ))}
          </div>
          {turnAnchorId && <div ref={spacer} aria-hidden="true" />}
          {!rows.length && empty}
        </div>
      </div>
      {outline}
      {showEnd && <div className="pointer-events-none absolute inset-x-0 bottom-2 flex justify-center px-2 [&>*]:pointer-events-auto">
        {renderScrollButton ? renderScrollButton(endButtonProps) : <MessageScrollerEndButton {...endButtonProps} />}
      </div>}
    </div>
  );
}
