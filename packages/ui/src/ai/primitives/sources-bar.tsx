"use client";

import { Globe } from "lucide-react";
import { useLayoutEffect, useRef, type ComponentProps, type ReactNode } from "react";
import { cn } from "../../cn.js";
import { Button, type ButtonProps } from "../../coss/button.js";
import { sourceReadable, type SourceAccess, sourcePill, type CitationSource, type SourceSelection } from "./source-selection.js";
import { BarFallback, SourceBoundary } from "./source-boundary.js";
import { Trace } from "./trace.js";

export type { CitationSource, SourceSelection } from "./source-selection.js";

export type SourcesBarProps = Omit<ComponentProps<"div">, "onSelect"> & SourceAccess & {
  onSelectionInvalidated?: () => void;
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

function validLink(href: string) {
  try {
    const url = new URL(href);
    return (url.protocol === "https:" || url.protocol === "http:") && !url.username && !url.password;
  } catch { return false; }
}

function SourcesBarView({
  ariaLabel = "来源", sources: all, selected, onSelect, count: total, children, summary, icon = <Globe />,
  access, scopeKey, projectionKey, restoreFocus, onSelectionInvalidated, open, defaultOpen, onOpenChange, className, ...props
}: SourcesBarProps) {
  const allowed = sourceReadable({ access, scopeKey, projectionKey });
  const sources = all?.filter(source => (source.href === undefined || validLink(source.href)) && (scopeKey === undefined ? sourceReadable(source) :
    (source.scopeKey ?? source.projectionKey) === scopeKey && sourceReadable({ ...source, scopeKey })));
  const count = total === 0 ? 0 : sources && sources.length !== all?.length ? sources.length : total ?? sources?.length;
  const invalid = selected && (!allowed || count === 0 || (sources && !sources.some(source =>
    source.href === undefined && source.id === selected.sourceId && (selected.anchorId === undefined || source.anchors.some(a => a.id === selected.anchorId)))));
  const notified = useRef<string>(undefined);
  useLayoutEffect(() => {
    const id = invalid ? JSON.stringify([scopeKey, selected]) : undefined;
    if (notified.current === id) return;
    notified.current = id;
    if (id) onSelectionInvalidated?.();
  }, [invalid, scopeKey, selected, onSelectionInvalidated]);
  if (!allowed || count === 0) return null;
  if (sources && sources.length !== all?.length) summary = undefined;

  const list = <div key={scopeKey} data-slot="ai-sources-bar" role="region" aria-label={ariaLabel} tabIndex={0}
    className={cn(
      "flex min-w-0 max-w-full flex-wrap items-center gap-3 p-1 focus-visible:outline-2 focus-visible:outline-ring focus-visible:-outline-offset-2",
      className,
    )} {...props}>{sources?.map(source => <SourceBoundary key={JSON.stringify([source.id, source.scopeKey])}>
      {source.href ? <a href={source.href} target="_blank" rel="noopener noreferrer"
        className="flex w-full min-w-0 flex-col rounded-sm text-start wrap-anywhere hover:underline focus-visible:outline-2 focus-visible:outline-ring">
        <span className="text-foreground">{source.label}</span>
        <span className="text-ui-hint text-muted-foreground">{new URL(source.href).hostname}</span>
      </a> : <Group aria-label={source.label}>
        <Pill selection={{ sourceId: source.id }} active={selected?.sourceId === source.id && selected.anchorId === undefined}
          onSelect={onSelect}>{source.label}</Pill>
        {source.anchors.map(anchor => <SourceBoundary key={anchor.id}>
          <Pill selection={{ sourceId: source.id, anchorId: anchor.id }}
            active={selected?.sourceId === source.id && selected.anchorId === anchor.id} onSelect={onSelect}>{anchor.label}</Pill>
        </SourceBoundary>)}
      </Group>}
    </SourceBoundary>)}{children}</div>;

  return <BarFallback value={restoreFocus}><SourceBoundary key={scopeKey} restoreFocus={restoreFocus}>
    {count === undefined && summary == null ? list :
      <Trace scopeKey={scopeKey} variant="subtle" detailAppearance="rail" icon={icon} title={summary ?? `引用 ${count} 个来源`}
        open={open} defaultOpen={defaultOpen} onOpenChange={onOpenChange}>{list}</Trace>}
  </SourceBoundary></BarFallback>;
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
