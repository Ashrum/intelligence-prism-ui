"use client";

import { createContext, useCallback, useContext, useId, useRef, type ReactElement } from "react";
import {
  Group, Panel, Separator, useParentGroup,
  type GroupProps, type Layout, type PanelImperativeHandle, type PanelProps, type SeparatorProps,
} from "react-resizable-panels";
import { cn } from "./cn.js";

interface RegisteredPanel {
  handle: PanelImperativeHandle;
  defaultSize: PanelProps["defaultSize"];
  disabled: boolean;
}

const PanelsContext = createContext<{
  panels: Map<string, RegisteredPanel>;
  initialLayout: React.RefObject<Layout | undefined>;
  defaultLayout: Layout | undefined;
  disabled: boolean;
} | null>(null);

export type ResizablePanelGroupProps = GroupProps;

export function ResizablePanelGroup({
  children, className, defaultLayout, disabled = false, onLayoutChange, ...props
}: ResizablePanelGroupProps): ReactElement {
  const panels = useRef(new Map<string, RegisteredPanel>());
  const initialLayout = useRef<Layout>(undefined);
  return (
    <PanelsContext.Provider value={{ panels: panels.current, initialLayout, defaultLayout, disabled }}>
      <Group
        className={cn("min-h-0 min-w-0", className)}
        data-slot="resizable-panel-group"
        defaultLayout={defaultLayout}
        disabled={disabled}
        onLayoutChange={(layout) => {
          if (Object.keys(layout).length) initialLayout.current ??= { ...layout };
          onLayoutChange?.(layout);
        }}
        {...props}
      >
        {children}
      </Group>
    </PanelsContext.Provider>
  );
}

export type ResizablePanelProps = PanelProps;
export type ResizablePanelHandle = PanelImperativeHandle;

export function ResizablePanel({
  id: idProp, panelRef, defaultSize, disabled = false, ...props
}: ResizablePanelProps): ReactElement {
  const generatedId = useId();
  const id = idProp ?? generatedId;
  const panels = useContext(PanelsContext)?.panels;
  const registerPanel = useCallback((handle: PanelImperativeHandle | null) => {
    if (handle) panels?.set(id, { handle, defaultSize, disabled });
    else panels?.delete(id);

    if (typeof panelRef === "function") {
      const cleanup = panelRef(handle);
      if (typeof cleanup === "function") return () => {
        panels?.delete(id);
        cleanup();
      };
    } else if (panelRef) {
      panelRef.current = handle;
    }
  }, [panels, id, defaultSize, disabled, panelRef]);

  return <Panel data-slot="resizable-panel" id={id} panelRef={registerPanel} defaultSize={defaultSize} disabled={disabled} {...props} />;
}

export interface ResizableHandleProps extends SeparatorProps {
  /** Show the shared decorative grip. Custom children take its place. */
  withHandle?: boolean;
  /** Optional legacy pixel step. Supplying either pixel override keeps both steps in pixels. */
  keyboardStep?: number;
  /** Shift+arrow pixel step when using legacy pixel overrides. */
  largeKeyboardStep?: number;
}

export function ResizableHandle({
  children, className, disabled, disableDoubleClick, keyboardStep, largeKeyboardStep, withHandle,
  onKeyDownCapture, onDoubleClick, ...props
}: ResizableHandleProps): ReactElement {
  const parent = useParentGroup();
  const context = useContext(PanelsContext);
  const isDisabled = disabled || context?.disabled;

  function reset(element: HTMLDivElement) {
    const id = element.getAttribute("aria-controls");
    if (!id || !context || isDisabled) return;
    const panel = context.panels.get(id);
    if (!panel || panel.disabled) return;
    const percentage = context.defaultLayout?.[id];
    const initialPercentage = context.initialLayout.current?.[id];
    const size = percentage !== undefined ? `${percentage}%` : panel.defaultSize;
    if (size !== undefined) panel.handle.resize(size);
    else if (initialPercentage !== undefined) panel.handle.resize(`${initialPercentage}%`);
  }

  return (
    <Separator
      aria-label="Resize panels"
      className={cn(
        "relative grid place-items-center bg-transparent outline-none after:pointer-events-none after:bg-border after:transition-colors focus-visible:outline-solid focus-visible:outline-2 focus-visible:-outline-offset-2 focus-visible:outline-ring data-[separator=active]:after:bg-(--ole-accent-blue-ui) data-[separator=hover]:after:bg-(--ole-accent-blue-ui) aria-disabled:cursor-default",
        "aria-[orientation=vertical]:w-(--ole-interaction-min-hit-target) aria-[orientation=vertical]:cursor-col-resize aria-[orientation=vertical]:after:h-full aria-[orientation=vertical]:after:w-(--ole-interaction-resizable-visual-width)",
        "aria-[orientation=horizontal]:h-(--ole-interaction-min-hit-target) aria-[orientation=horizontal]:cursor-row-resize aria-[orientation=horizontal]:after:h-(--ole-interaction-resizable-visual-width) aria-[orientation=horizontal]:after:w-full",
        "[&[aria-orientation=horizontal]>[data-slot=resizable-handle-grip]]:rotate-90",
        className,
      )}
      data-slot="resizable-handle"
      disabled={isDisabled}
      disableDoubleClick
      onDoubleClick={(event) => {
        onDoubleClick?.(event);
        if (!disableDoubleClick && !event.defaultPrevented) reset(event.currentTarget);
      }}
      onKeyDownCapture={(event) => {
        onKeyDownCapture?.(event);
        if (event.defaultPrevented || isDisabled || !parent || !context || event.target !== event.currentTarget) return;
        const element = event.currentTarget;
        if (event.key === "Enter") {
          event.preventDefault();
          reset(element);
          return;
        }

        // Home, End, F6, and pointer capture use the upstream Separator behavior.
        const horizontal = parent.orientation === "horizontal";
        const backward = horizontal ? "ArrowLeft" : "ArrowUp";
        const forward = horizontal ? "ArrowRight" : "ArrowDown";
        if (event.key !== backward && event.key !== forward) return;
        event.preventDefault();
        const id = element.getAttribute("aria-controls");
        const panel = id && context.panels.get(id);
        if (!panel || panel.disabled) return;
        const rtl = horizontal && getComputedStyle(element).direction === "rtl";
        const direction = (event.key === forward ? 1 : -1) * (rtl ? -1 : 1);
        if (direction > 0 && panel.handle.isCollapsed()) {
          panel.handle.expand();
          return;
        }
        const { asPercentage, inPixels } = panel.handle.getSize();
        // The separator's ARIA bounds include the constraints of the other panels.
        const min = Number(element.getAttribute("aria-valuemin"));
        const max = Number(element.getAttribute("aria-valuemax"));
        if (keyboardStep !== undefined || largeKeyboardStep !== undefined) {
          const step = event.shiftKey ? largeKeyboardStep ?? 24 : keyboardStep ?? 8;
          const pixelsPerPercent = inPixels / asPercentage;
          const target = inPixels + direction * step;
          const next = pixelsPerPercent > 0 ? Math.max(min * pixelsPerPercent, Math.min(max * pixelsPerPercent, target)) : target;
          panel.handle.resize(Math.max(0, next));
        } else {
          const step = event.shiftKey ? 1 : 5;
          const next = Math.max(min, Math.min(max, asPercentage + direction * step));
          panel.handle.resize(`${next}%`);
        }
      }}
      {...props}
    >
      {children ?? (withHandle && (
        <div data-slot="resizable-handle-grip" aria-hidden="true"
          className="pointer-events-none absolute z-10 flex h-7 w-2.5 shrink-0 flex-col items-center justify-center gap-0.5 rounded-full border border-border bg-card shadow-(--ole-shadow-tooltip) transition-colors group-data-[separator=hover]:border-(--ole-accent-blue-ui)">
          <span className="size-0.5 rounded-full bg-muted-foreground/60" />
          <span className="size-0.5 rounded-full bg-muted-foreground/60" />
          <span className="size-0.5 rounded-full bg-muted-foreground/60" />
        </div>
      ))}
    </Separator>
  );
}
