"use client";

import {
  cloneElement, useLayoutEffect, useRef, useState, type ComponentProps, type ReactElement, type ReactNode,
} from "react";
import { cn } from "../../cn.js";
import { Button } from "../../coss/button.js";
import { SplitReviewPane, type SplitReviewPaneProps } from "../../layout/split-review-pane.js";
import { ResizableHandle, type ResizableHandleProps } from "../../resizable-panels.js";

export type AgentStageLayoutToggleState = { open: boolean; onToggle: () => void };
export type AgentStageLayoutPaneProps = ComponentProps<"div">;
export type AgentStageLayoutHandleProps = ResizableHandleProps;

export interface AgentStageLayoutProps extends Pick<SplitReviewPaneProps,
  "secondaryPercentage" | "onSecondaryPercentageChange" | "primaryMinSize" | "secondaryMinSize" | "defaultSecondarySize"> {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  thread: ReactNode;
  stage: ReactNode;
  handle?: ReactElement<AgentStageLayoutHandleProps>;
  renderToggle?: (state: AgentStageLayoutToggleState) => ReactNode;
  openLabel?: ReactNode;
  closeLabel?: ReactNode;
  className?: string;
}

function AgentStageLayoutView({
  open, onOpenChange, thread, stage, handle, renderToggle, openLabel = "打开工作面", closeLabel = "关闭工作面",
  primaryMinSize = 360, secondaryMinSize = 480, className, ...props
}: AgentStageLayoutProps) {
  const root = useRef<HTMLDivElement>(null);
  const toolbar = useRef<HTMLDivElement>(null);
  const right = useRef<HTMLDivElement>(null);
  const left = useRef<HTMLDivElement>(null);
  const previousFocus = useRef<"thread" | "stage" | undefined>(undefined);
  const [fits, setFits] = useState(true);
  const mode = open ? fits ? "split" : "secondary" : "primary";

  useLayoutEffect(() => {
    const element = root.current;
    if (!element) return;
    function measure() {
      if (element) setFits(element.clientWidth >= primaryMinSize + secondaryMinSize + 8);
    }
    measure();
    const observer = new ResizeObserver(measure);
    observer.observe(element);
    return () => observer.disconnect();
  }, [primaryMinSize, secondaryMinSize]);

  useLayoutEffect(() => {
    const areaHidden = (mode === "primary" && previousFocus.current === "stage") ||
      (mode === "secondary" && previousFocus.current === "thread");
    if (!areaHidden || !root.current) return;
    const active = root.current.ownerDocument.activeElement;
    if (active && active !== root.current.ownerDocument.body && !root.current.contains(active)) return;
    (toolbar.current?.querySelector<HTMLElement>("button:not(:disabled)") ?? root.current).focus({ preventScroll: true });
    previousFocus.current = undefined;
  }, [mode]);

  const toggle = { open, onToggle: () => onOpenChange(!open) };
  return <div ref={root} data-slot="ai-agent-stage-layout" data-mode={mode} tabIndex={-1}
    className={cn("flex h-full min-h-0 min-w-0 flex-col", className)}
    onFocusCapture={(event) => {
      previousFocus.current = right.current?.contains(event.target) ? "stage"
        : left.current?.contains(event.target) ? "thread" : undefined;
    }}>
    <div ref={toolbar} data-slot="ai-agent-stage-toolbar" className="flex min-w-0 shrink-0 justify-end gap-2 pb-2">
      {renderToggle ? renderToggle(toggle)
        : <Button type="button" size="sm" variant="outline" aria-expanded={open} onClick={toggle.onToggle}>
            {open ? closeLabel : openLabel}
          </Button>}
    </div>
    <div className="min-h-0 min-w-0 flex-1">
      <SplitReviewPane {...props} mode={mode} primaryMinSize={primaryMinSize} secondaryMinSize={secondaryMinSize}
        resizeLabel="调整工作面宽度"
        renderResizeHandle={handle && ((handleProps) => cloneElement(handle, {
          ...handle.props, ...handleProps,
          className: cn(handle.props.className, handleProps.className),
          "aria-label": handle.props["aria-label"] ?? handleProps["aria-label"],
          onKeyDownCapture: (event) => {
            handle.props.onKeyDownCapture?.(event);
            if (!event.defaultPrevented) handleProps.onKeyDownCapture?.(event);
          },
        }))}
        primary={<div ref={left} className={cn("h-full min-h-0 min-w-0", mode === "primary" && "mx-auto w-full max-w-3xl")}>{thread}</div>}
        secondary={<div ref={right} className="h-full min-h-0 min-w-0">{stage}</div>} />
    </div>
  </div>;
}

function ThreadPane({ className, ...props }: AgentStageLayoutPaneProps) {
  return <div data-slot="ai-stage-thread-pane" className={cn("flex h-full min-h-0 min-w-0 flex-col", className)} {...props} />;
}

function StagePane({ className, ...props }: AgentStageLayoutPaneProps) {
  return <div data-slot="ai-stage-work-pane" className={cn("flex h-full min-h-0 min-w-0 flex-col", className)} {...props} />;
}

function Handle(props: AgentStageLayoutHandleProps) {
  return <ResizableHandle data-slot="ai-stage-resizable-handle" {...props} />;
}

export const AgentStageLayout = Object.assign(AgentStageLayoutView, { ThreadPane, StagePane, Handle });
