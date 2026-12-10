"use client";

import { Globe } from "lucide-react";
import type { ComponentProps, ReactNode } from "react";
import { cn } from "../../cn.js";
import { Button, type ButtonProps } from "../../coss/button.js";
import { sourcePill, type CitationSource, type SourceSelection } from "./source-selection.js";
import { Trace } from "../presentation.js";

export type { CitationSource, SourceSelection } from "./source-selection.js";

export type SourcesBarProps = Omit<ComponentProps<"div">, "onSelect"> & {
  sources?: readonly CitationSource[];
  selected?: SourceSelection;
  onSelect?: (selection: SourceSelection, trigger: HTMLButtonElement) => void;
  ariaLabel?: string;
  count?: number;
  summary?: ReactNode;
  icon?: ReactNode;
  open?: boolean;
  defaultOpen?: boolean;
  onOpenChange?: (open: boolean) => void;
};

export type SourcesBarGroupProps = ComponentProps<"div"> & { label?: string };
export type SourcesBarPillProps = Omit<ButtonProps, "onSelect"> & {
  active?: boolean;
  selection?: SourceSelection;
  onSelect?: (selection: SourceSelection, trigger: HTMLButtonElement) => void;
};

function SourcesBarView({
  ariaLabel = "来源", sources, selected, onSelect, count = sources?.length, children, summary, icon = <Globe />, open, defaultOpen, onOpenChange, className, ...props
}: SourcesBarProps) {
  if (count === 0) return null;

  const list = <div data-slot="ai-sources-bar" role="region" aria-label={ariaLabel} tabIndex={0}
    className={cn(
      "flex min-w-0 max-w-full flex-wrap items-center gap-3 p-1 focus-visible:outline-2 focus-visible:outline-ring focus-visible:-outline-offset-2",
      className,
    )} {...props}>{sources?.map(source => <Group key={source.id} aria-label={source.label}>
      <Pill selection={{ sourceId: source.id }} active={selected?.sourceId === source.id && selected.anchorId === undefined}
        onSelect={onSelect}>{source.label}</Pill>
      {source.anchors.map(anchor => <Pill key={anchor.id} selection={{ sourceId: source.id, anchorId: anchor.id }}
        active={selected?.sourceId === source.id && selected.anchorId === anchor.id} onSelect={onSelect}>{anchor.label}</Pill>)}
    </Group>)}{children}</div>;

  if (count === undefined && summary == null) return list;
  return <Trace variant="subtle" detailAppearance="rail" icon={icon} title={summary ?? `引用 ${count} 个来源`}
    open={open} defaultOpen={defaultOpen} onOpenChange={onOpenChange}>{list}</Trace>;
}

function Group({ label, children, className, ...props }: SourcesBarGroupProps) {
  return <div data-slot="ai-sources-group" role="group" aria-label={label}
    className={cn("flex min-w-0 max-w-full flex-wrap items-center gap-2", className)} {...props}>
    {label && <span aria-hidden="true" className="whitespace-nowrap text-ui-hint text-muted-foreground">{label}</span>}
    {children}
  </div>;
}

function Pill({ className, active, selection, onSelect, onClick, variant = "outline", size = "xs", ...props }: SourcesBarPillProps) {
  return <Button type="button" data-slot="ai-sources-pill" variant={variant} size={size} aria-current={active || undefined}
    data-source-id={selection?.sourceId} data-anchor-id={selection?.anchorId} className={cn(sourcePill, className)} onClick={event => {
      onClick?.(event);
      if (!event.defaultPrevented && selection) onSelect?.(selection, event.currentTarget);
    }} {...props} />;
}

export const SourcesBar = Object.assign(SourcesBarView, { Group, Pill });
