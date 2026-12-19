"use client";

import { ChevronLeft, ChevronRight, Download, Maximize, Minus, Plus, RotateCcw, RotateCw, X } from "lucide-react";
import { useEffect, useRef, useState, type ReactElement, type RefObject } from "react";
import { Button } from "../coss/button.js";
import { Dialog, DialogClose, DialogPopup, DialogTitle, DialogTrigger } from "../coss/dialog.js";
import { Tooltip, TooltipPopup, TooltipTrigger } from "../coss/tooltip.js";

export interface PreviewImage {
  /** A trusted same-origin asset URL or an already authorized local file. */
  src: string | Blob;
  alt: string;
  name?: string;
  /** Hosts may deny downloads, including after a permission change. */
  canDownload?: () => boolean;
}

export interface ImagePreviewProps {
  images: PreviewImage | readonly PreviewImage[];
  initialIndex?: number;
  trigger?: ReactElement;
  open?: boolean;
  onOpenChange?: (open: boolean) => void;
  onOpenChangeComplete?: (open: boolean) => void;
  finalFocus?: RefObject<HTMLElement | null>;
}

const clamp = (n: number, limit: number) => Math.min(limit, Math.max(-limit, n));
const center = { x: 0, y: 0 };
const emptySize = { width: 0, height: 0 };
const toolStyle = "shrink-0 rounded-full";

function Tool({ label, children }: { label: string; children: ReactElement }) {
  return <Tooltip>
    <TooltipTrigger render={children} />
    <TooltipPopup>{label}</TooltipPopup>
  </Tooltip>;
}

function useImageSource(source: PreviewImage["src"]) {
  const [record, setRecord] = useState<{ source: typeof source; url?: string }>();
  useEffect(() => {
    try {
      if (typeof source === "string") {
        const url = new URL(source, document.baseURI);
        if (url.origin !== location.origin || !["http:", "https:", "blob:"].includes(url.protocol)) throw new Error();
        setRecord({ source, url: url.href });
      } else {
        const url = URL.createObjectURL(source);
        setRecord({ source, url });
        return () => URL.revokeObjectURL(url);
      }
    } catch { setRecord({ source }); }
  }, [source]);
  return record?.source === source ? record : undefined;
}

function ImageCanvas({ image, page, count, change, close, closeButton }: {
  image: PreviewImage; page: number; count: number; change: (page: number) => void;
  close: () => void; closeButton: RefObject<HTMLButtonElement | null>;
}) {
  const resource = useImageSource(image.src);
  const url = resource?.url;
  const [failed, setFailed] = useState<string>();
  const [loaded, setLoaded] = useState<{ url: string; width: number; height: number }>();
  const dimensions = loaded && loaded.url === url ? loaded : emptySize;
  const [size, setSize] = useState(emptySize);
  const viewport = useRef<HTMLDivElement>(null);
  const [rotation, setRotation] = useState(0);
  const [manual, setManual] = useState<number>();
  const [pan, setPan] = useState(center);
  useEffect(() => {
    setManual(undefined);
    setRotation(0);
    setPan(center);
    setFailed(undefined);
  }, [image.src]);
  const drag = useRef<{ id: number; x: number; y: number } | null>(null);
  const sideways = rotation % 180 !== 0;
  const w = sideways ? dimensions.height : dimensions.width;
  const h = sideways ? dimensions.width : dimensions.height;
  const ready = !!(w && h && size.width && size.height);
  const fit = ready ? Math.min(size.width / w, size.height / h, 2) : 1;
  const scale = manual ?? fit;
  const dx = Math.max(0, (w * scale - size.width) / 2);
  const dy = Math.max(0, (h * scale - size.height) / 2);
  const x = clamp(pan.x, dx);
  const y = clamp(pan.y, dy);
  const min = Math.min(fit, 0.1);
  const zoom = (factor: number) => {
    setManual(value => Math.max(min, Math.min(8, (value ?? fit) * factor)));
    setPan(center);
  };

  useEffect(() => {
    const node = viewport.current!;
    const measure = () => setSize({ width: node.clientWidth, height: node.clientHeight });
    measure();
    const observer = new ResizeObserver(measure);
    observer.observe(node);
    return () => observer.disconnect();
  }, []);
  useEffect(() => {
    const node = viewport.current!;
    function wheel(event: WheelEvent) {
      if (!ready || event.ctrlKey || !event.deltaY) return;
      event.preventDefault();
      zoom(event.deltaY < 0 ? 1.2 : 1 / 1.2);
    }
    node.addEventListener("wheel", wheel, { passive: false });
    return () => node.removeEventListener("wheel", wheel);
  }, [ready, fit, min]);

  const tool = (label: string, icon: ReactElement, action: () => void, disabled = !ready) =>
    <Tool label={label}><Button type="button" aria-label={label} className={toolStyle} size="icon-sm"
      variant="ghost" disabled={disabled} onClick={action}>{icon}</Button></Tool>;
  function rotate(amount: number) {
    setRotation(r => r + amount);
    setPan(center);
  }
  const caption = image.name || image.alt;
  return <>
    <div className="absolute inset-x-4 top-4 z-10 flex min-w-0 items-center justify-between gap-2 pointer-events-none">
      <DialogTitle className="min-w-0 truncate rounded-full bg-popover px-3 py-1.5 text-sm font-medium text-popover-foreground">{caption}</DialogTitle>
      <div className="pointer-events-auto flex shrink-0 items-center gap-1 rounded-full bg-popover p-1 text-popover-foreground shadow-overlay">
        {url && (image.canDownload?.() ?? true) && <Tool label="下载原图">
          <Button variant="ghost" size="icon-sm" className={toolStyle} aria-label="下载原图"
            render={<a href={url} download={image.name ?? ""} onClick={event => {
              if (image.canDownload && !image.canDownload()) event.preventDefault();
            }} />}><Download /></Button>
        </Tool>}
        <DialogClose ref={closeButton} aria-label="关闭预览" render={<Button className={toolStyle} size="icon-sm" variant="ghost" />}>
          <X aria-hidden="true" />
        </DialogClose>
      </div>
    </div>
    <div ref={viewport} data-slot="image-preview-canvas" className={count > 1
      ? "absolute inset-x-4 inset-y-28 grid place-items-center overflow-hidden overscroll-contain sm:inset-y-16"
      : "absolute inset-x-4 inset-y-16 grid place-items-center overflow-hidden overscroll-contain"}
      onClick={event => { if (event.target === event.currentTarget) close(); }}>
      {url && failed !== url && <img key={url} src={url} alt={image.alt} draggable={false}
        className="absolute max-h-none max-w-none touch-none select-none"
        style={{ width: ready ? dimensions.width : 0, height: ready ? dimensions.height : 0,
          cursor: dx || dy ? "grab" : "default", transform: "translate(" + x + "px," + y + "px) rotate(" + rotation + "deg) scale(" + scale + ")" }}
        onLoad={({ currentTarget }) => setLoaded({ url, width: currentTarget.naturalWidth, height: currentTarget.naturalHeight })}
        onError={() => setFailed(url)}
        onPointerDown={event => {
          if (!event.isPrimary || event.button !== 0 || !(dx || dy)) return;
          event.currentTarget.setPointerCapture(event.pointerId);
          drag.current = { id: event.pointerId, x: event.clientX - x, y: event.clientY - y };
        }}
        onPointerMove={event => {
          const start = drag.current;
          if (start?.id === event.pointerId) setPan({ x: clamp(event.clientX - start.x, dx), y: clamp(event.clientY - start.y, dy) });
        }}
        onLostPointerCapture={() => { drag.current = null; }} />}
      {resource && (!url || failed === url) && <p role="alert" className="rounded-lg bg-popover px-4 py-2 text-popover-foreground">图片暂时无法预览</p>}
    </div>
    {count > 1 && <div className="pointer-events-none absolute inset-x-4 bottom-16 flex justify-center gap-4 sm:top-1/2 sm:bottom-auto sm:-translate-y-1/2 sm:justify-between">
      {([-1, 1] as const).map(dir => <Button key={dir} type="button" variant="secondary" size="icon"
        className="pointer-events-auto rounded-full shadow-overlay" aria-label={dir < 0 ? "上一张" : "下一张"}
        onClick={() => change(page + dir)}>{dir < 0 ? <ChevronLeft /> : <ChevronRight />}</Button>)}
    </div>}
    <div role="group" aria-label="图片工具" className="absolute bottom-3 left-1/2 flex max-w-full -translate-x-1/2 items-center gap-1 rounded-full bg-popover p-1 text-popover-foreground shadow-overlay">
      {count > 1 && <span aria-live="polite" className="px-2 text-xs whitespace-nowrap tabular-nums">{page + 1} / {count}</span>}
      {tool("缩小", <Minus />, () => zoom(0.8), !ready || scale <= min)}
      <output aria-label="缩放比例" className="min-w-10 text-center text-xs tabular-nums">{ready ? Math.round(scale * 100) + "%" : "…"}</output>
      {tool("放大", <Plus />, () => zoom(1.25), !ready || scale >= 8)}
      {tool("原始比例", <span className="text-xs">1:1</span>, () => { setManual(1); setPan(center); })}
      {tool("适应窗口", <Maximize />, () => { setManual(undefined); setPan(center); })}
      {tool("向左旋转", <RotateCcw />, () => rotate(-90))}
      {tool("向右旋转", <RotateCw />, () => rotate(90))}
    </div>
  </>;
}

/** Display-only viewer. Grading annotations and paper coordinates belong to PaperStage. */
export function ImagePreview({ images, initialIndex = 0, trigger, open, onOpenChange, onOpenChangeComplete, finalFocus }: ImagePreviewProps) {
  const list: readonly PreviewImage[] = Array.isArray(images) ? images : [images];
  const [visible, setVisible] = useState(false);
  const [index, setIndex] = useState(initialIndex);
  const closeButton = useRef<HTMLButtonElement>(null);
  const active = open ?? visible;
  const page = list[index] ? index : 0;
  const image = list[page];
  useEffect(() => { if (!active) setIndex(initialIndex); }, [active, initialIndex]);
  if (!image) return null;
  function change(next: boolean) {
    if (open === undefined) setVisible(next);
    onOpenChange?.(next);
  }
  const move = (next: number) => setIndex((next + list.length) % list.length);
  return <Dialog open={active} onOpenChange={change} onOpenChangeComplete={onOpenChangeComplete}>
    {trigger && <DialogTrigger render={trigger} />}
    <DialogPopup showCloseButton={false} bottomStickOnMobile={false} initialFocus={closeButton} finalFocus={finalFocus}
      viewportProps={{ className: "grid-rows-[1fr] p-0 bg-scrim backdrop-blur-sm" }}
      className="row-start-1 h-full w-full max-w-none rounded-none border-0 bg-scrim shadow-none motion-reduce:transition-none"
      data-image-preview="" aria-describedby={undefined}
      onClick={event => { if (event.target === event.currentTarget) change(false); }}
      onKeyDown={event => {
        if (list.length < 2 || !["ArrowLeft", "ArrowRight"].includes(event.key)) return;
        event.preventDefault();
        move(page + (event.key === "ArrowLeft" ? -1 : 1));
      }}>
      {active && <ImageCanvas image={image} page={page} count={list.length}
        change={move} close={() => change(false)} closeButton={closeButton} />}
    </DialogPopup>
  </Dialog>;
}
