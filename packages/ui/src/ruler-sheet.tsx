"use client";

import { useEffect, useRef, useState, type ComponentProps, type RefObject } from "react";
import { cn } from "./cn.js";

export interface RulerSheetReading {
  x: number;
  y: number;
  width: number;
  height: number;
}

export interface RulerSheetProps extends Omit<ComponentProps<"div">, "ref"> {
  /** The host designates a specimen. Its full bounding rectangle is measured from the canvas origin. */
  specimenRef?: RefObject<HTMLElement | null>;
  showReadout?: boolean;
  formatReadout?: (reading: RulerSheetReading) => string;
}

interface SheetGeometry {
  width: number;
  height: number;
  reading?: RulerSheetReading;
}

function sameGeometry(left: SheetGeometry, right: SheetGeometry) {
  return left.width === right.width && left.height === right.height
    && left.reading?.x === right.reading?.x && left.reading?.y === right.reading?.y
    && left.reading?.width === right.reading?.width && left.reading?.height === right.reading?.height;
}

function Axis({ length, offset, extent, axis }: {
  length: number; offset?: number; extent?: number; axis: "top" | "left";
}) {
  const horizontal = axis === "top";
  const labels = Array.from({ length: Math.max(0, Math.floor((length - 20) / 100) + 1) }, (_, index) => index * 100);
  return (
    <div className={`ole-ruler-sheet-${axis}`} data-slot={`ruler-sheet-${axis}`} aria-hidden="true">
      {offset !== undefined && (
        <i className="ole-ruler-sheet-projection" data-slot="ruler-sheet-projection"
          style={horizontal ? { left: offset, width: extent } : { top: offset, height: extent }} />
      )}
      {labels.map((tick) => <span className="ole-ruler-sheet-label" key={tick}
        style={horizontal ? { left: tick + 2 } : { top: tick + 2 }}>{tick}</span>)}
    </div>
  );
}

const defaultReading = ({ x, y, width, height }: RulerSheetReading) =>
  `X ${x} · Y ${y} · ${width} × ${height} px`;

export function RulerSheet({
  children, className, specimenRef, showReadout = true, formatReadout = defaultReading, ...props
}: RulerSheetProps) {
  const canvas = useRef<HTMLDivElement>(null);
  const [geometry, setGeometry] = useState<SheetGeometry>({ width: 0, height: 0 });

  useEffect(() => {
    const surface = canvas.current;
    const view = surface?.ownerDocument.defaultView;
    if (!surface || !view) return;
    let frame: number | undefined;
    let observed: HTMLElement | null = null;
    const resize = new ResizeObserver(schedule);
    const changes = new MutationObserver(schedule);
    function measure() {
      frame = undefined;
      const sample = specimenRef?.current ?? null;
      if (sample !== observed) {
        if (observed) resize.unobserve(observed);
        if (sample) resize.observe(sample);
        observed = sample;
      }
      const rect = surface!.getBoundingClientRect();
      const bounds = sample?.getBoundingClientRect();
      const round = Math.round;
      const next = {
        width: round(rect.width), height: round(rect.height),
        reading: bounds && {
          x: round(bounds.left - rect.left), y: round(bounds.top - rect.top),
          width: round(bounds.width), height: round(bounds.height),
        },
      };
      setGeometry((previous) => sameGeometry(previous, next) ? previous : next);
    }
    function schedule() {
      if (frame === undefined) frame = view!.requestAnimationFrame(measure);
    }
    resize.observe(surface);
    changes.observe(surface, { childList: true, subtree: true, attributes: true });
    view.addEventListener("scroll", schedule, { capture: true, passive: true });
    schedule();
    return () => {
      resize.disconnect();
      changes.disconnect();
      view.removeEventListener("scroll", schedule, true);
      if (frame !== undefined) view.cancelAnimationFrame(frame);
    };
  }, [specimenRef]);

  const { reading } = geometry;
  return (
    <div {...props} className={cn("ole-ruler-sheet", className)} data-slot="ruler-sheet">
      <div className="ole-ruler-sheet-corner" aria-hidden="true">px</div>
      <Axis axis="top" length={geometry.width} offset={reading?.x} extent={reading?.width} />
      <Axis axis="left" length={geometry.height} offset={reading?.y} extent={reading?.height} />
      <div className="ole-ruler-sheet-canvas" data-slot="ruler-sheet-canvas" ref={canvas}>
        {children}
        {showReadout && reading && <output className="ole-ruler-sheet-readout" aria-live="off">{formatReadout(reading)}</output>}
      </div>
    </div>
  );
}
