"use client";

import { useId, useLayoutEffect, useRef, useState } from "react";
import type { CSSProperties, HTMLAttributes, KeyboardEvent, PointerEvent, ReactNode } from "react";
import { createPortal } from "react-dom";
import { Button } from "../coss/button.js";
import { X } from "../icons/X.js";
import { usePortalProps } from "../portal-scope.js";
import { distance, holdSlop, inside, placeFan, progress, targetAt } from "./gesture.js";
import type { Fan, HoldEdge, Point } from "./gesture.js";

export function GlassSurface(props: HTMLAttributes<HTMLDivElement>) {
  return <div {...props} data-glass-surface="" />;
}

export function VoiceWave() {
  return (
    <svg data-glass-wave="" width="22" height="22" viewBox="0 0 24 24" fill="none"
      stroke="currentColor" strokeWidth="2.8" strokeLinecap="round" aria-hidden="true">
      {[3, 7, 10, 6, 2.5].map((h, i) => <line key={i} x1={2 + i * 5} x2={2 + i * 5} y1={12 - h} y2={12 + h} />)}
    </svg>
  );
}

export interface HoldChoice {
  id: string;
  label: string;
  /** Compact visual caption, up to four ideographs. Accessible name remains label. */
  shortLabel?: string;
  icon: ReactNode;
  disabled?: boolean;
}

export type HoldActionProps = {
  label: string;
  children: ReactNode;
  className?: string;
  "data-action"?: string;
  shape?: "circle" | "bar";
  tone?: "tool" | "resource" | "interaction";
  edge: HoldEdge;
  selected?: boolean;
  disabled?: boolean;
  onPress?: () => void;
} & ({
  /** One to six options with unique ids and short, legible labels. */
  choices: readonly HoldChoice[];
  onPick: (id: string) => void;
  onHold?: never;
  delayMs?: 350;
} | {
  choices?: never;
  onPick?: never;
  onHold: () => void;
  delayMs?: 340 | 350 | 950;
});

function modified(e: Pick<KeyboardEvent, "altKey" | "ctrlKey" | "metaKey">) {
  return e.altKey || e.ctrlKey || e.metaKey;
}

interface Orbit {
  items: readonly HoldChoice[];
  positions: Fan;
  barWidth?: number;
  index: number;
  keyboard: boolean;
}

function available(item: HoldChoice, live: readonly HoldChoice[] | undefined) {
  return !item.disabled && !!live?.some(choice => choice.id === item.id && !choice.disabled);
}

function Meter({ circle, value }: { circle: boolean; value: number }) {
  const mark = circle ? <circle cx="27" cy="27" r="25" transform="rotate(-90 27 27)" pathLength="100" />
    : <path d="M0 2H100" pathLength="100" vectorEffect="non-scaling-stroke" />;
  return (
    <svg data-glass-meter={circle ? "ring" : "line"} role="progressbar" aria-label="长按进度"
      aria-valuenow={Math.floor(value * 100)} viewBox={circle ? "0 0 54 54" : "0 0 100 4"}
      preserveAspectRatio="none" fill="none" strokeLinecap="round" strokeWidth="3">
      <g>{mark}</g>
      <g stroke="currentColor" strokeDasharray="100" strokeDashoffset={(1 - value) * 100}>{mark}</g>
    </svg>
  );
}

const at = (p: {clientX: number; clientY: number}) => ({ x: p.clientX, y: p.clientY });
const center = (el: HTMLElement): Point => {
  const r = el.getBoundingClientRect();
  return { x: r.left + r.width / 2, y: r.top + r.height / 2 };
};

export function HoldAction(props: HoldActionProps) {
  const { label, children, disabled, edge, shape = "circle", tone = "tool", delayMs = 350 } = props;
  const circle = shape === "circle";
  const [meter, setMeter] = useState<number | null>(null);
  const [menu, setMenu] = useState<Orbit | null>(null);
  const popup = useRef<HTMLDivElement>(null);
  const id = useId();
  const trigger = useRef<HTMLButtonElement>(null);
  const portal = usePortalProps();
  const current = useRef(props);
  const active = useRef<{ close: (focus?: boolean) => void } | null>(null);

  useLayoutEffect(() => { current.current = props; });
  useLayoutEffect(() => () => active.current?.close(), [disabled, edge, shape, delayMs]);
  useLayoutEffect(() => {
    if (!menu?.keyboard) return;
    popup.current?.querySelectorAll<HTMLElement>('[role="menuitem"]')[menu.index]?.focus({ preventScroll: true });
  }, [menu]);

  // Only siblings on this control rail recede. Restore on cancel and unmount too.
  const expanded = !!menu;
  useLayoutEffect(() => {
    const button = trigger.current;
    const rail = button?.closest("[data-glass-rail]");
    if (!expanded || !rail) return;
    const peers = Array.from(rail.querySelectorAll<HTMLElement>("[data-glass-action]:not([inert])"))
      .filter(peer => peer !== button);
    for (const peer of peers) peer.inert = true;
    return () => { for (const peer of peers) peer.inert = false; };
  }, [expanded]);

  function choose(orbit: Orbit, index: number) {
    const item = orbit.items[index];
    active.current?.close(true);
    // A late change can revoke an action, but never redirect a gesture to a new id.
    const live = current.current;
    if (!live.disabled && live.onPick && item && available(item, live.choices)) {
      live.onPick(item.id);
    }
  }

  function start(event?: PointerEvent<HTMLButtonElement>, last = false, keyboardHold?: string) {
    const triggerElement = trigger.current;
    if (disabled || !triggerElement || active.current || (event && (event.button !== 0 || !event.isPrimary))) return;
    const el = triggerElement;
    const doc = el.ownerDocument, win = doc.defaultView!;
    const pointer = event?.pointerId;
    const down = event && at(event);
    const origin = center(el);
    const choices = props.choices?.map(item => ({ ...item }));
    if (choices && (choices.length < 1 || choices.length > 6 || new Set(choices.map(c => c.id)).size !== choices.length)) {
      throw new RangeError("HoldAction requires 1–6 choices with unique ids");
    }
    const controller = new AbortController();
    const listen = { signal: controller.signal, capture: true };
    const began = win.performance.now();
    let frame = 0, timeout = 0;
    let orbit: Orbit | undefined;
    function close(focus = false) {
      if (controller.signal.aborted) return;
      controller.abort();
      win.clearTimeout(timeout);
      win.cancelAnimationFrame(frame);
      if (pointer !== undefined && el.hasPointerCapture(pointer)) el.releasePointerCapture(pointer);
      active.current = null;
      setMeter(null);
      setMenu(null);
      if (focus && el.isConnected) el.focus({ preventScroll: true });
    }
    const cancel = () => close();
    active.current = { close };
    // Capturing descendant blur would close the menu when keyboard focus enters it.
    win.addEventListener("blur", cancel, { signal: controller.signal });
    win.addEventListener("resize", cancel, listen);
    doc.addEventListener("visibilitychange", cancel, listen);
    doc.addEventListener("keydown", e => {
      if (e.isComposing || modified(e)) return;
      // Escape may be consumed in capture before the trigger gets the key.
      delete el.dataset.glassPointerFocus;
      if (e.key === "Escape") {
        e.preventDefault();
        e.stopPropagation();
        close(true);
      } else if (e.key === "Tab") close(!!orbit?.keyboard);
    }, listen);
    doc.addEventListener("pointerdown", e => {
      if (orbit?.keyboard && popup.current?.contains(e.target as Node)) return;
      cancel();
    }, listen);

    function reveal() {
      if (controller.signal.aborted || orbit) return;
      win.clearTimeout(timeout);
      win.cancelAnimationFrame(frame);
      setMeter(null);
      if (!choices?.length) {
        close(true);
        if (!current.current.disabled) current.current.onHold?.();
        return;
      }
      const positions = placeFan(origin, edge, choices.length, win.innerWidth, win.innerHeight);
      // Keep the portal cue within the original island slot, even at a screen edge.
      const barWidth = circle ? undefined : el.getBoundingClientRect().width;
      orbit = { items: choices, positions, barWidth, index: event ? -1 : last ? choices.length - 1 : 0, keyboard: !event };
      setMenu(orbit);
    }

    if (keyboardHold) {
      doc.addEventListener("keyup", e => {
        if (e.key !== keyboardHold) return;
        if (modified(e)) return cancel();
        e.preventDefault();
        if (elapsed() >= delayMs) reveal();
        else {
          close(true);
          if (!current.current.disabled) current.current.onPress?.();
        }
      }, listen);
    } else {
      if (!event) return reveal();
      event.preventDefault();
      // Cancelled pointerdown requires explicit focus for capture/blur. The
      // browser can inherit :focus-visible from page load or the last Tab.
      el.dataset.glassPointerFocus = "";
      el.focus({ preventScroll: true });
      if (doc.activeElement !== el && !el.matches(":focus")) {
        delete el.dataset.glassPointerFocus;
        return cancel();
      }
      try { el.setPointerCapture(event.pointerId); } catch { return cancel(); }
    }
    el.addEventListener("blur", cancel, listen);
    const elapsed = () => win.performance.now() - began;
    const tick = () => {
      if (controller.signal.aborted || orbit) return;
      const value = progress(elapsed(), delayMs);
      if (value >= 1) return reveal();
      setMeter(value);
      frame = win.requestAnimationFrame(tick);
    };
    function update(e: globalThis.PointerEvent) {
      // Capture also forwards pointer positions beyond the visible viewport.
      if (!inside(at(e), win.innerWidth, win.innerHeight)) return cancel();
      // Delayed delivery must never convert an early drag into a hold.
      if (!orbit && distance(at(e), down!) > holdSlop) return cancel();
      if (!orbit && elapsed() >= delayMs) reveal();
      if (!orbit) return;
      const index = targetAt(orbit.positions, at(e), down);
      if (index !== orbit.index) {
        orbit = { ...orbit, index };
        setMenu(orbit);
      }
    }
    el.addEventListener("lostpointercapture", cancel, listen);
    el.addEventListener("pointercancel", cancel, listen);
    el.addEventListener("pointermove", e => { if (pointer === e.pointerId) update(e); }, listen);
    el.addEventListener("pointerup", e => {
      if (pointer !== e.pointerId) return;
      update(e);
      if (controller.signal.aborted) return;
      if (orbit) return choose(orbit, orbit.index);
      close(true);
      if (!current.current.disabled) current.current.onPress?.();
    }, listen);
    // A deadline wake-up covers skipped frames. Both paths use the same monotonic clock.
    function wake() {
      const remaining = delayMs - elapsed();
      if (remaining <= 0) reveal();
      else timeout = win.setTimeout(wake, Math.ceil(remaining));
    }
    wake();
    tick();
  }

  function navigate(e: KeyboardEvent) {
    if (e.nativeEvent.isComposing || modified(e)) return;
    const step = e.key === "ArrowRight" || e.key === "ArrowDown" ? 1
      : e.key === "ArrowLeft" || e.key === "ArrowUp" ? -1 : 0;
    if (!menu) {
      if ((e.key === "Enter" || e.key === " ") && (props.onHold || e.repeat || active.current)) {
        e.preventDefault();
        if (!e.repeat) start(undefined, false, e.key);
      } else if (step && props.choices?.length) {
        e.preventDefault();
        start(undefined, step < 0);
      }
      return;
    }
    if (!menu.keyboard) return;
    const n = menu.items.length;
    if (!step && e.key !== "Home" && e.key !== "End") return;
    e.preventDefault();
    const index = e.key === "Home" ? 0 : e.key === "End" ? n - 1 : (menu.index + n + step) % n;
    setMenu({ ...menu, index });
  }

  const host = portal?.container;
  const container = host && "current" in host ? host.current : host;
  const { origin, choices: points, radius, sweep } = menu?.positions ?? {};
  // Preserve the original positions, but mirror revocations in all three visual cues.
  const items = menu?.items.map(item => available(item, props.choices) ? item : { ...item, disabled: true });
  const aimed = menu && items?.[menu.index];
  const selected = aimed?.disabled ? undefined : aimed;
  const end = selected && menu ? points?.[menu.index] : undefined;
  const first = points?.[0], last = points?.at(-1);
  return (
    <>
      <Button ref={trigger} variant="ghost" size="icon" className={props.className}
        aria-label={label} disabled={disabled} aria-pressed={props.selected}
        aria-haspopup={props.choices ? "menu" : undefined}
        aria-keyshortcuts={props.choices ? "ArrowDown ArrowUp" : undefined}
        aria-expanded={props.choices ? !!menu : undefined} aria-controls={menu ? id : undefined}
        data-action={props["data-action"]} data-glass-action={shape} data-tone={tone} data-holding={meter !== null || undefined}
        onPointerDown={e => start(e)} onContextMenu={e => e.preventDefault()}
        onBlur={e => { delete e.currentTarget.dataset.glassPointerFocus; }}
        onKeyDown={e => {
          if (modified(e)) return;
          delete e.currentTarget.dataset.glassPointerFocus;
          navigate(e);
        }}
        onKeyUp={e => {
          if (!modified(e) && props.onHold && (e.key === "Enter" || e.key === " ")) e.preventDefault();
        }}
        onClick={e => {
          // Pointer clicks were handled on release, including the cancel paths.
          if (e.detail === 0 && modified(e)) return;
          if (!active.current && e.detail === 0) props.onPress?.();
          else e.preventDefault();
        }}>
        <span data-glass-lens="">
          {circle && <svg data-glass-glint="" viewBox="0 0 50 50" aria-hidden="true">
            <path d="M5 16 A22 22 0 0 1 33 4.5" /><path d="M45 34 A22 22 0 0 1 21 46.6" />
          </svg>}
          {children}
        </span>
        {meter !== null && <Meter circle={circle} value={meter} />}
      </Button>
      {menu && items && origin && points && first && last && createPortal(
        <div ref={popup} role="menu" id={id} aria-label={label} data-glass-fan={shape} data-tone={tone}
          data-keyboard={menu.keyboard || undefined} onKeyDown={navigate}
          data-ole-context={portal?.["data-ole-context"]} data-ole-density={portal?.["data-ole-density"]}
          data-glass-solid={trigger.current?.closest("[data-glass-solid]") ? "" : undefined}
          data-glass-still={trigger.current?.closest("[data-glass-still]") ? "" : undefined}
          data-ole-canvas={trigger.current?.closest<HTMLElement>("[data-ole-canvas]")?.dataset.oleCanvas}
          onBlur={e => { if (menu.keyboard && !e.currentTarget.contains(e.relatedTarget)) active.current?.close(); }}>
          <svg aria-hidden="true" width="100%" height="100%" fill="none">
            {!!radius && points.length > 1 && <path d={["M",first.x,first.y,"A",radius,radius,0,0,sweep,last.x,last.y].join(" ")} />}
            {end && <line x1={origin.x} y1={origin.y} x2={end.x} y2={end.y} />}
          </svg>
          {items.map((item, index) => {
            const p = points[index]!;
            return (
              <Button key={item.id} variant="ghost" size="icon" role="menuitem"
                tabIndex={menu.keyboard && index === menu.index ? 0 : -1}
                aria-label={item.label} data-current={index === menu.index && !item.disabled || undefined} aria-disabled={item.disabled}
                style={{left: p.x, top: p.y, "--start-x": origin.x-p.x+"px", "--start-y": origin.y-p.y+"px"} as CSSProperties}
                onClick={e => { if (menu.keyboard && !item.disabled && (e.detail !== 0 || !modified(e))) choose(menu, index); }}>
                {item.icon}<span>{item.shortLabel ?? item.label}</span>
              </Button>
            );
          })}
          <span aria-hidden="true" data-glass-hub="" data-aim={!!selected || undefined}
            style={{left: origin.x, top: origin.y, width: menu.barWidth}}>
            {selected?.icon ?? <X />}<span>{selected?.shortLabel ?? selected?.label ?? "取消"}</span>
          </span>
        </div>,
        container ?? trigger.current!.ownerDocument.body)}
    </>
  );
}
