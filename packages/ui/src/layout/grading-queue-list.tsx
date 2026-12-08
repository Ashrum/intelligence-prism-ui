"use client";

import { ArrowRight, ChevronDown, ChevronUp } from "lucide-react";
import { useId, useState, type ComponentPropsWithoutRef, type ReactElement, type ReactNode, type Ref } from "react";
import { cn } from "../cn.js";
import { Badge, type BadgeProps } from "../coss/badge.js";
import { Button } from "../coss/button.js";
import { Card } from "../coss/card.js";
import { Collapsible, CollapsiblePanel, CollapsibleTrigger } from "../coss/collapsible.js";
import { Tabs, TabsList, TabsPanel, TabsTab } from "../coss/tabs.js";
import { NumericText } from "../typography.js";
import { PageStatePanel, type PageStatePanelProps } from "./page-states.js";

export interface GradingQueueStatusProps {
  label: string;
  variant?: BadgeProps["variant"];
}

export interface GradingQueuePrimaryAction {
  label: string;
  accessibleName?: string;
  icon?: ReactNode;
  onClick?: ComponentPropsWithoutRef<typeof Button>["onClick"];
  /** Compose the supplied button with a host trigger, such as DrawerTrigger. */
  render?: (button: ReactElement) => ReactNode;
}

export interface GradingQueueRowItem {
  id: string;
  title: string;
  metadata?: ReactNode;
  needsAttention?: boolean;
  status: GradingQueueStatusProps;
  timestamp?: { label: string; dateTime?: string };
  /** The single action for the entire row, including its padding. */
  primaryAction?: GradingQueuePrimaryAction;
  /** Content for the trailing slot when primaryAction is omitted. */
  action?: ReactNode;
  rowRef?: Ref<HTMLLIElement>;
}

type GradingQueueEmptyState = Extract<PageStatePanelProps, { state: "no-results" }>
  | (Pick<PageStatePanelProps, "title" | "description"> & { state: "empty" });

export interface GradingQueueTab {
  value: string;
  label: string;
  /** Rows in display order for this filter. */
  items: readonly GradingQueueRowItem[];
  emptyState?: GradingQueueEmptyState;
}

export interface GradingQueueListProps extends Omit<ComponentPropsWithoutRef<"section">, "children" | "title"> {
  title: ReactNode;
  headerTrailing?: ReactNode;
  /** Rows in display order when no tabs are provided. */
  items?: readonly GradingQueueRowItem[];
  tabs?: readonly GradingQueueTab[];
  tabsLabel?: string;
  tabValue?: string;
  defaultTabValue?: string;
  onTabValueChange?: (value: string) => void;
  emptyState?: GradingQueueEmptyState;
  previewLimit?: number;
  expanded?: boolean;
  defaultExpanded?: boolean;
  onExpandedChange?: (expanded: boolean) => void;
  expandLabel?: (count: ReactNode) => ReactNode;
  collapseLabel?: ReactNode;
}

function GradingQueueRow({ item }: { item: GradingQueueRowItem }) {
  const { primaryAction } = item;
  let action = item.action;
  if (primaryAction) {
    const { label, accessibleName = `${label} · ${item.title}`, icon = <ArrowRight />, onClick, render } = primaryAction;
    const button = (
      <Button type="button" variant="outline" size="sm" aria-label={accessibleName} onClick={onClick}
        className="static h-auto min-h-(--ole-control-height-sm) min-w-(--ole-interaction-min-hit-target) max-w-full whitespace-normal wrap-anywhere before:hidden after:absolute after:inset-0 after:z-(--ole-z-index-content) after:content-[''] focus-visible:ring-0">
        {label}{icon != null && <span aria-hidden="true" className="inline-flex shrink-0">{icon}</span>}
      </Button>
    );
    action = render ? render(button) : button;
  }

  return (
    <li ref={item.rowRef} data-slot="grading-queue-row" data-grading-queue-row={item.id}
      data-needs-attention={item.needsAttention || undefined} tabIndex={-1}
      className="relative isolate grid min-w-0 grid-cols-[minmax(0,1fr)_auto] items-center gap-x-3 gap-y-2 border-s-[3px] border-s-transparent px-3 py-2.5 outline-offset-[calc(-1*var(--ole-border-focus-ring-width))] outline-ring transition-colors hover:bg-muted/40 focus-visible:outline-solid focus-visible:outline-[length:var(--ole-border-focus-ring-width)] has-focus-visible:outline-solid has-focus-visible:outline-[length:var(--ole-border-focus-ring-width)] data-[needs-attention]:border-s-(--ole-accent-magenta-ui) data-[needs-attention]:bg-(--ole-surface-layer-2) @min-[34rem]:grid-cols-[minmax(0,1fr)_11.5rem_7rem] @min-[34rem]:px-4">
      <div className="col-span-full min-w-0 @min-[34rem]:col-span-1">
        <h3 className="text-ui-body wrap-anywhere font-medium">{item.title}</h3>
        {item.metadata != null && <div data-slot="grading-queue-metadata"
          className="text-ui-meta wrap-anywhere text-muted-foreground tabular-nums">{item.metadata}</div>}
      </div>
      <div data-slot="grading-queue-status" className="flex min-w-0 flex-wrap items-center gap-x-2 gap-y-1 @min-[34rem]:grid @min-[34rem]:grid-cols-[6.25rem_minmax(0,1fr)] @min-[34rem]:items-center">
        <Badge variant={item.status.variant} className="justify-self-start">{item.status.label}</Badge>
        {item.timestamp && <time dateTime={item.timestamp.dateTime} className="max-w-full text-ui-meta wrap-anywhere">
          <NumericText tone="muted">{item.timestamp.label}</NumericText>
        </time>}
      </div>
      {action != null && <div className="min-w-0 justify-self-end">{action}</div>}
    </li>
  );
}

export function GradingQueueList({
  title, headerTrailing, items = [], tabs, tabsLabel = "筛选", tabValue, defaultTabValue, onTabValueChange,
  emptyState = { state: "empty" }, previewLimit = 3, expanded, defaultExpanded = false, onExpandedChange,
  expandLabel = (count) => <>展开其余 {count} 项</>, collapseLabel = "收起其余项", className, ...sectionProps
}: GradingQueueListProps) {
  const heading = useId();
  const [localTab, setLocalTab] = useState(defaultTabValue);
  const [localExpanded, setLocalExpanded] = useState(defaultExpanded);
  const open = expanded ?? localExpanded;
  const activeTab = tabs?.find(({ value }) => value === (tabValue ?? localTab)) ?? tabs?.[0];
  const limit = Number.isNaN(previewLimit) ? 3 : Math.max(0, Math.trunc(previewLimit));

  function renderRows(rows: readonly GradingQueueRowItem[], empty: GradingQueueEmptyState) {
    if (!rows.length) return <PageStatePanel {...empty} />;

    const preview = rows.slice(0, limit);
    const remainder = rows.slice(limit);
    return (
      <Collapsible open={open && remainder.length > 0} onOpenChange={(next) => {
        if (expanded === undefined) setLocalExpanded(next);
        onExpandedChange?.(next);
      }}>
        {preview.length > 0 && <ul className="divide-y divide-border">
          {preview.map((item) => <GradingQueueRow key={item.id} item={item} />)}
        </ul>}
        {remainder.length > 0 && <>
          <div className={cn("flex justify-center px-3 py-1.5", preview.length > 0 && "border-t border-border")}>
            <CollapsibleTrigger render={<Button variant="ghost" size="sm" />}>
              {open
                ? <>{collapseLabel}<ChevronUp aria-hidden="true" /></>
                : <>{expandLabel(<NumericText>{remainder.length}</NumericText>)}<ChevronDown aria-hidden="true" /></>}
            </CollapsibleTrigger>
          </div>
          <CollapsiblePanel>
            <ul className="divide-y divide-border border-t border-border">
              {remainder.map((item) => <GradingQueueRow key={item.id} item={item} />)}
            </ul>
          </CollapsiblePanel>
        </>}
      </Collapsible>
    );
  }

  return (
    <Card render={<section />} aria-labelledby={sectionProps["aria-label"] ? undefined : heading} {...sectionProps}
      data-slot="grading-queue-list"
      className={cn("@container w-full min-w-0 border-border", className)}>
      <header className="flex flex-wrap items-center justify-between gap-x-4 gap-y-2 px-3 py-3 @min-[34rem]:px-4">
        <h2 id={heading} className="text-ui-title wrap-anywhere">{title}</h2>
        {headerTrailing}
      </header>
      {activeTab ? (
        <Tabs className="min-w-0 gap-0" value={activeTab.value} onValueChange={(value) => {
          if (typeof value !== "string") return;
          if (tabValue === undefined) setLocalTab(value);
          onTabValueChange?.(value);
        }}>
          <TabsList aria-label={tabsLabel} size="sm" variant="underline"
            className="w-full min-w-0 flex-wrap justify-start px-3 @min-[34rem]:px-4">
            {tabs?.map(({ value, label, items: rows }) => (
              <TabsTab key={value} value={value} className="grow-0 px-2.5">
                {label} <NumericText className="text-ui-meta" tone="muted">{rows.length}</NumericText>
              </TabsTab>
            ))}
          </TabsList>
          {tabs?.map(({ value, items: rows, emptyState: tabEmpty }) => (
            <TabsPanel key={value} value={value}>
              {value === activeTab.value && renderRows(rows, tabEmpty ?? emptyState)}
            </TabsPanel>
          ))}
        </Tabs>
      ) : renderRows(items, emptyState)}
    </Card>
  );
}
