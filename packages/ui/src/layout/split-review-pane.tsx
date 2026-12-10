"use client";

import { useCallback, useId, useLayoutEffect, useRef, useState, type ReactNode } from "react";
import type { GroupImperativeHandle, Layout } from "react-resizable-panels";
import { cn } from "../cn.js";
import { Button } from "../coss/button.js";
import { ResizableHandle, ResizablePanel, ResizablePanelGroup } from "../resizable-panels.js";

export type SplitReviewMode = "primary-only" | "split" | "secondary-only";
/** Existing primary/secondary spellings remain valid for older consumers. */
export type SplitReviewPaneMode = SplitReviewMode | "primary" | "secondary";
type SingleMode = Exclude<SplitReviewMode, "split">;

export interface SplitReviewControls {
  mode: SplitReviewMode;
  effectiveMode: SplitReviewMode;
  /** Live share of available panel width occupied by the primary pane, in percent. */
  ratio: number;
  setMode: (mode: SplitReviewMode) => void;
  resetRatio: () => void;
}
export interface SplitReviewPaneProps {
  primary: ReactNode;
  secondary: ReactNode;
  mode?: SplitReviewPaneMode;
  defaultMode?: SplitReviewMode;
  onModeChange?: (mode: SplitReviewMode) => void;
  onEffectiveModeChange?: (mode: SplitReviewMode) => void;
  /** Primary share in percent (default 50); minimum sizes below are CSS pixels. */
  defaultRatio?: number;
  onRatioChange?: (primaryPercentage: number) => void;
  minPrimarySize?: number;
  minSecondarySize?: number;
  narrowMode?: SingleMode;
  toolbar?: (controls: SplitReviewControls) => ReactNode;
  /** Legacy secondary-share preference and committed-change notification. */
  secondaryPercentage?: number;
  onSecondaryPercentageChange?: (percentage: number) => void;
  primaryMinSize?: number;
  secondaryMinSize?: number;
  defaultSecondarySize?: number;
  resizeLabel?: string;
  className?: string;
}
const canonical = (mode: SplitReviewPaneMode): SplitReviewMode =>
  mode === "primary" ? "primary-only" : mode === "secondary" ? "secondary-only" : mode;
const asPercent = (value: number | undefined, fallback: number) =>
  value != null && Number.isFinite(value) ? Math.max(0, Math.min(100, value)) : fallback;
const minimum = (value: number, fallback: number) => Number.isFinite(value) ? Math.max(0, value) : fallback;

export function SplitReviewPane({
  primary, secondary, mode: controlled, defaultMode = "split", onModeChange, onEffectiveModeChange,
  defaultRatio = 50, onRatioChange, minPrimarySize, minSecondarySize, narrowMode = "primary-only", toolbar,
  secondaryPercentage, onSecondaryPercentageChange, primaryMinSize = 360, secondaryMinSize = 480,
  defaultSecondarySize, resizeLabel = "调整分栏宽度", className,
}: SplitReviewPaneProps) {
  const id = useId(), primaryId = id + "-primary", secondaryId = id + "-secondary";
  const host = useRef<HTMLDivElement>(null), group = useRef<GroupImperativeHandle>(null);
  const [localMode, setLocalMode] = useState<SplitReviewMode>(defaultMode);
  const [narrow, setNarrow] = useState(false);
  const [compactChoice, setCompactChoice] = useState<SingleMode | null>(null);
  const fallback = asPercent(defaultRatio, 50);
  const [ratio, setRatio] = useState(fallback);
  const liveRatio = useRef(fallback), preference = useRef<number | undefined>(undefined);
  const lastCommit = useRef<number | undefined>(undefined);
  const minA = minimum(minPrimarySize ?? primaryMinSize, 360), minB = minimum(minSecondarySize ?? secondaryMinSize, 480);
  const mode = canonical(controlled ?? localMode);
  const effectiveMode = mode === "split" && narrow ? (toolbar ? narrowMode : compactChoice ?? narrowMode) : mode;
  const split = effectiveMode === "split";
  const primaryVisible = effectiveMode !== "secondary-only", secondaryVisible = effectiveMode !== "primary-only";
  useLayoutEffect(() => {
    const node = host.current;
    if (!node) return;
    // Container rather than viewport: an embedded workspace can be narrow even on a desktop.
    const measure = () => { if (node.clientWidth > 0) setNarrow(node.clientWidth < minA + minB + 1); };
    measure();
    const observer = new ResizeObserver(measure);
    observer.observe(node);
    return () => observer.disconnect();
  }, [minA, minB]);
  useLayoutEffect(() => { onEffectiveModeChange?.(effectiveMode); }, [effectiveMode, onEffectiveModeChange]);

  const apply = useCallback((percent: number) => {
    const available = (host.current?.clientWidth ?? 0) - 1;
    if (!group.current || available < minA + minB || available <= 0) return;
    const target = Math.min(100 - minB * 100 / available, Math.max(minA * 100 / available, percent));
    group.current.setLayout({ [primaryId]: target, [secondaryId]: 100 - target });
  }, [minA, minB, primaryId, secondaryId]);
  useLayoutEffect(() => {
    if (!split) {
      group.current?.setLayout({ [primaryId]: primaryVisible ? 100 : 0, [secondaryId]: secondaryVisible ? 100 : 0 });
      return;
    }
    const w = (host.current?.clientWidth ?? 0) - 1;
    const initial = defaultSecondarySize != null && w > 0 ? 100 - 100 * defaultSecondarySize / w : fallback;
    apply(secondaryPercentage != null ? 100 - asPercent(secondaryPercentage, 100 - fallback) : preference.current ?? initial);
  }, [apply, defaultSecondarySize, fallback, primaryId, primaryVisible, secondaryId, secondaryPercentage, secondaryVisible, split]);

  function setMode(next: SplitReviewMode) {
    if (next === mode) return;
    if (controlled === undefined) setLocalMode(next);
    onModeChange?.(next);
  }
  function report(layout: Layout | undefined, committed: boolean) {
    const value = layout?.[primaryId];
    if (!split || value == null || !Number.isFinite(value) || value <= 0 || value >= 100) return;
    if (Math.abs(value - liveRatio.current) > 0.001) {
      liveRatio.current = value; setRatio(value); onRatioChange?.(value);
    }
    if (committed) {
      preference.current = value;
      if (lastCommit.current == null || Math.abs(lastCommit.current - value) > 0.001) {
        lastCommit.current = value; onSecondaryPercentageChange?.(100 - value);
      }
    }
  }
  function resetRatio() {
    preference.current = fallback;
    if (split) { apply(fallback); report(group.current?.getLayout(), true); }
    else { liveRatio.current = fallback; setRatio(fallback); onRatioChange?.(fallback); onSecondaryPercentageChange?.(100 - fallback); }
  }

  return <div ref={host} className={cn("flex h-full min-h-0 w-full min-w-0 flex-col", className)}>
    {toolbar ? toolbar({ mode, effectiveMode, ratio, setMode, resetRatio })
      : narrow && mode === "split" &&
      <div role="group" aria-label="分栏视图" className="flex flex-wrap gap-1">
        {(["primary-only", "secondary-only"] as const).map((value, index) =>
          <Button key={value} size="xs" variant="ghost" aria-pressed={effectiveMode === value}
            onClick={() => setCompactChoice(value)}>{index === 0 ? "主栏" : "副栏"}</Button>)}
      </div>}
    <ResizablePanelGroup data-slot="split-review-pane" data-mode={effectiveMode.replace("-only", "")}
      data-effective-mode={effectiveMode} className="min-h-0 w-full flex-1" orientation="horizontal"
      disabled={!split} groupRef={group} resizeTargetMinimumSize={{ fine: 24, coarse: 44 }}
      onLayoutChange={layout => report(layout, false)}
      onLayoutChanged={(layout, meta) => { if (meta.isUserInteraction) report(layout, true); }}>
      <ResizablePanel id={primaryId} data-slot="split-review-primary" minSize={split ? minA + "px" : "0px"}
        maxSize={primaryVisible ? "100%" : "0%"} aria-hidden={!primaryVisible || undefined} inert={!primaryVisible}
        className="min-h-0 min-w-0">{primary}</ResizablePanel>
      <ResizableHandle aria-label={resizeLabel} disabled={!split} disableDoubleClick
        className={cn(
          "group/split shrink-0 text-(--ole-accent-blue-ui) aria-[orientation=vertical]:w-(--ole-interaction-resizable-visual-width)",
          "before:absolute before:inset-y-0 before:left-1/2 before:w-(--ole-interaction-resizable-hit-width) before:-translate-x-1/2",
          "hover:after:bg-current data-[separator=hover]:after:bg-current data-[separator=active]:after:bg-current focus-visible:after:bg-current focus-visible:outline-none",
          !split && "hidden",
        )}
        onDoubleClick={resetRatio} onKeyDownCapture={event => {
          if (event.key === "Enter") { event.preventDefault(); resetRatio(); }
          else if (["ArrowLeft", "ArrowRight", "Home", "End"].includes(event.key))
            requestAnimationFrame(() => report(group.current?.getLayout(), true));
        }}>
        <span aria-hidden="true" data-slot="split-review-grip" className="pointer-events-none absolute top-1/2 left-1/2 z-10 h-6 w-1 -translate-x-1/2 -translate-y-1/2 rounded-full bg-(--ole-border-control) group-hover/split:bg-current group-data-[separator=hover]/split:bg-current group-data-[separator=active]/split:bg-current group-focus-visible/split:bg-current group-focus-visible/split:outline-2 group-focus-visible/split:outline-solid group-focus-visible/split:outline-offset-2 group-focus-visible/split:outline-ring forced-colors:bg-[ButtonText]" />
      </ResizableHandle>
      <ResizablePanel id={secondaryId} data-slot="split-review-secondary" minSize={split ? minB + "px" : "0px"}
        maxSize={secondaryVisible ? "100%" : "0%"} defaultSize={(100 - fallback) + "%"}
        groupResizeBehavior="preserve-pixel-size" aria-hidden={!secondaryVisible || undefined} inert={!secondaryVisible}
        className="min-h-0 min-w-0">{secondary}</ResizablePanel>
    </ResizablePanelGroup>
  </div>;
}
