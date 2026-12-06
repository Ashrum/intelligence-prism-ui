import { Button, Group, GroupSeparator, GroupText, Toggle } from "@ole/ui";
import { Maximize, Minus, MoveHorizontal, Plus } from "lucide-react";
import { Fragment, useLayoutEffect, useRef, useState } from "react";

type PreviewZoomMode = "manual" | "width" | "page";
const initialZoom = 100;
const zoomStep = 25;

export function usePreviewZoom({ width, height = width, initialMode = "manual", min = 75, max = 200 }: {
  width: number;
  height?: number;
  initialMode?: PreviewZoomMode;
  min?: number;
  max?: number;
}) {
  const viewportRef = useRef<HTMLDivElement>(null);
  const [viewport, setViewport] = useState({ width, height });
  const [manualZoom, setManualZoom] = useState(initialZoom);
  const [mode, setMode] = useState<PreviewZoomMode>(initialMode);
  const widthScale = viewport.width / width;
  const scale = mode === "width" ? widthScale : mode === "page" ? Math.min(widthScale, viewport.height / height) : manualZoom / 100;
  const percent = Math.round(scale * 100);
  const stops = Array.from({ length: Math.floor((max - min) / zoomStep) + 1 }, (_, index) => min + index * zoomStep);
  const smaller = stops.filter((stop) => stop < percent).at(-1);
  const larger = stops.find((stop) => stop > percent);

  useLayoutEffect(() => {
    const frame = viewportRef.current;
    if (!frame) return;

    function measure(width: number, height: number) {
      if (width <= 0 || height <= 0) return;
      setViewport((current) => current.width === width && current.height === height ? current : { width, height });
    }

    measure(frame.clientWidth, frame.clientHeight);
    const observer = new ResizeObserver(([entry]) => {
      if (entry) measure(entry.contentRect.width, entry.contentRect.height);
    });
    observer.observe(frame);
    return () => observer.disconnect();
  }, []);

  function setZoom(value: number) {
    setManualZoom(Math.max(min, Math.min(max, value)));
    setMode("manual");
  }

  return {
    viewportRef, viewportHeight: viewport.height, mode, setMode, scale, percent, setZoom, min, max, step: zoomStep,
    zoomOut: smaller === undefined ? undefined : () => setZoom(smaller),
    zoomIn: larger === undefined ? undefined : () => setZoom(larger),
  };
}

export type PreviewZoom = ReturnType<typeof usePreviewZoom>;

const compactButtonClassName = "border-0 hover:bg-muted not-aria-disabled:active:bg-accent aria-disabled:not-data-loading:hover:bg-muted";

export function PreviewZoomControls({ zoom, controls, label, orientation = "horizontal", fit }: {
  zoom: PreviewZoom;
  controls: string;
  label: string;
  orientation?: "horizontal" | "vertical";
  fit?: "width" | "page" | "both";
}) {
  const vertical = orientation === "vertical";
  const disableAtLimit = vertical || !fit;
  const fitModes: readonly ("width" | "page")[] = fit === "both" ? ["width", "page"] : fit ? [fit] : [];
  const stepButtonClassName = vertical ? "border-border aria-disabled:not-data-loading:border-border" : compactButtonClassName;
  const zoomIn = (
    <Button aria-label="放大" aria-controls={controls} aria-disabled={!zoom.zoomIn} disabled={disableAtLimit && !zoom.zoomIn}
      data-group-zoom-action="in" size={vertical ? "icon" : "icon-sm"} variant={vertical ? "outline" : "ghost"}
      focusMode="inset" className={stepButtonClassName} onClick={zoom.zoomIn}>
      <Plus aria-hidden="true" className={vertical ? "opacity-100" : undefined} />
    </Button>
  );
  const zoomOut = (
    <Button aria-label="缩小" aria-controls={controls} aria-disabled={!zoom.zoomOut} disabled={disableAtLimit && !zoom.zoomOut}
      data-group-zoom-action="out" size={vertical ? "icon" : "icon-sm"} variant={vertical ? "outline" : "ghost"}
      focusMode="inset" className={stepButtonClassName} onClick={zoom.zoomOut}>
      <Minus aria-hidden="true" className={vertical ? "opacity-100" : undefined} />
    </Button>
  );
  const groupClassName = vertical
    ? "mt-3 w-[calc(var(--ole-control-height-md)+var(--ole-spacing-20))] self-start sm:mt-4"
    : "overflow-hidden rounded-md border border-border bg-card contrast-more:border-input forced-colors:border-[CanvasText] forced-colors:*:focus-visible:outline-2 forced-colors:*:focus-visible:-outline-offset-2 forced-colors:*:focus-visible:outline-[Highlight]";

  return (
    <Group aria-label={label} orientation={orientation} className={groupClassName} data-preview-zoom-controls="">
      {vertical ? zoomIn : zoomOut}
      {vertical ? (
        <>
          <GroupSeparator orientation="horizontal" className="bg-border" />
          <GroupText aria-hidden="true" className="min-h-(--ole-control-height-md) justify-center border-border bg-background px-1.5 text-ui-body text-foreground tabular-nums sm:text-ui-body">
            {zoom.percent}%
          </GroupText>
          <GroupSeparator orientation="horizontal" className="bg-border" />
        </>
      ) : (
        <Button aria-label={`当前 ${zoom.percent}%，重置为 100%`} aria-controls={controls}
          data-group-zoom-action="reset" size="sm" variant="ghost" focusMode="inset" className={`${compactButtonClassName} min-w-14 tabular-nums`}
          onClick={() => zoom.setZoom(initialZoom)}>
          {zoom.percent}%
        </Button>
      )}
      {vertical ? zoomOut : zoomIn}
      {fitModes.map((mode) => (
        <Fragment key={mode}>
          <GroupSeparator className="my-1 bg-border" />
          <Toggle aria-controls={controls} pressed={zoom.mode === mode}
            data-group-zoom-action={fit === "both" && mode === "page" ? "fit-page" : "fit"}
            onPressedChange={(pressed) => zoom.setMode(pressed ? mode : "manual")} size="sm" variant="default"
            className="gap-1.5 border-0 px-2.5 focus-visible:ring-inset focus-visible:ring-offset-0 forced-colors:aria-pressed:underline">
            {mode === "width" ? <MoveHorizontal aria-hidden="true" /> : <Maximize aria-hidden="true" />}
            {mode === "width" ? "适宽" : fit === "both" ? "整页" : "完整图"}
          </Toggle>
        </Fragment>
      ))}
    </Group>
  );
}
