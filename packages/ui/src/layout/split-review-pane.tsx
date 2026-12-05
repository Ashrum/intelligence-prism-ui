"use client";

import { useId, useLayoutEffect, useRef, type ReactElement, type ReactNode } from "react";
import type { GroupImperativeHandle, Layout } from "react-resizable-panels";
import { cn } from "../cn.js";
import { ResizableHandle, ResizablePanel, ResizablePanelGroup, type ResizableHandleProps } from "../resizable-panels.js";

export type SplitReviewPaneMode = "split" | "primary" | "secondary";

export interface SplitReviewPaneProps {
  primary: ReactNode;
  secondary: ReactNode;
  mode: SplitReviewPaneMode;
  secondaryPercentage?: number;
  onSecondaryPercentageChange?: (percentage: number) => void;
  primaryMinSize?: number;
  secondaryMinSize?: number;
  defaultSecondarySize?: number;
  resizeLabel?: string;
  renderResizeHandle?: (props: ResizableHandleProps) => ReactElement;
  className?: string;
}

const resizeKeys = new Set(["ArrowLeft", "ArrowRight", "Home", "End", "Enter"]);

export function SplitReviewPane({
  primary, secondary, mode, secondaryPercentage, onSecondaryPercentageChange,
  primaryMinSize = 360, secondaryMinSize = 480, defaultSecondarySize = 560,
  resizeLabel = "调整审阅分栏", renderResizeHandle, className,
}: SplitReviewPaneProps) {
  const id = useId();
  const primaryId = `${id}-primary`;
  const secondaryId = `${id}-secondary`;
  const group = useRef<GroupImperativeHandle>(null);
  const groupElement = useRef<HTMLDivElement>(null);
  const handleElement = useRef<HTMLDivElement>(null);
  const lastCommitted = useRef<number | undefined>(undefined);
  const split = mode === "split";
  const preferred = Number.isFinite(secondaryPercentage) && secondaryPercentage! > 0 && secondaryPercentage! < 100
    ? secondaryPercentage : undefined;

  useLayoutEffect(() => {
    if (!group.current) return;
    if (!split) {
      group.current.setLayout({ [primaryId]: mode === "primary" ? 100 : 0, [secondaryId]: mode === "secondary" ? 100 : 0 });
      return;
    }
    const available = (groupElement.current?.clientWidth ?? 0) - (handleElement.current?.offsetWidth ?? 0);
    if (available <= 0) return;
    const target = preferred ?? lastCommitted.current ?? defaultSecondarySize / available * 100;
    group.current.setLayout({ [primaryId]: 100 - target, [secondaryId]: target });
  }, [defaultSecondarySize, mode, preferred, primaryId, secondaryId, split]);

  function commit(layout: Layout | undefined) {
    const next = layout?.[secondaryId];
    if (!split || next === undefined || next <= 0 || next >= 100) return;
    if (Math.abs(next - (lastCommitted.current ?? -100)) < 0.01) return;
    lastCommitted.current = next;
    onSecondaryPercentageChange?.(next);
  }

  const handle: ResizableHandleProps = {
    elementRef: handleElement,
    "aria-label": resizeLabel,
    disabled: !split,
    className: cn("shrink-0 aria-[orientation=vertical]:w-(--ole-interaction-resizable-visual-width)", !split && "hidden"),
    onKeyDownCapture: (event) => {
      if (!split || !resizeKeys.has(event.key)) return;
      const before = group.current?.getLayout()[secondaryId];
      requestAnimationFrame(() => {
        const layout = group.current?.getLayout();
        if (layout?.[secondaryId] !== before) commit(layout);
      });
    },
  };

  return (
    <ResizablePanelGroup data-slot="split-review-pane" data-mode={mode} className={cn("h-full w-full", className)}
      orientation="horizontal" disabled={!split} groupRef={group} elementRef={groupElement}
      resizeTargetMinimumSize={{ fine: 24, coarse: 44 }}
      onLayoutChanged={(layout, meta) => { if (meta.isUserInteraction) commit(layout); }}>
      <ResizablePanel id={primaryId} data-slot="split-review-primary" minSize={split ? `${primaryMinSize}px` : "0px"}
        maxSize={mode === "secondary" ? "0%" : "100%"} aria-hidden={mode === "secondary" || undefined}
        inert={mode === "secondary"} className="min-h-0 min-w-0">
        {primary}
      </ResizablePanel>
      {renderResizeHandle ? renderResizeHandle(handle) : <ResizableHandle {...handle} />}
      <ResizablePanel id={secondaryId} data-slot="split-review-secondary" minSize={split ? `${secondaryMinSize}px` : "0px"}
        maxSize={mode === "primary" ? "0%" : "100%"} defaultSize={preferred === undefined ? `${defaultSecondarySize}px` : `${preferred}%`}
        groupResizeBehavior="preserve-pixel-size" aria-hidden={mode === "primary" || undefined}
        inert={mode === "primary"} className="min-h-0 min-w-0">
        {secondary}
      </ResizablePanel>
    </ResizablePanelGroup>
  );
}
