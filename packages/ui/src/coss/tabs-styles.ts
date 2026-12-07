import { cn } from "../cn.js";
import {
  type SegmentedControlSize,
  segmentedControlItemSizeClassNames,
} from "../segmented-control.js";

export type TabsVariant = "default" | "underline";
export type TabsSize = SegmentedControlSize;

export const tabsRootClassName = "flex flex-col gap-2 data-[orientation=vertical]:flex-row";

const tabMinHeights: Record<TabsSize, string> = {
  sm: "min-h-(--ole-control-height-sm)",
  default: "min-h-(--ole-control-height-md)",
  lg: "min-h-(--ole-control-height-lg)",
};

export function tabsListClassName(variant: TabsVariant, className?: TabsClassName) {
  return cn(
    "relative z-0 flex w-fit items-center justify-center gap-x-0.5 text-muted-foreground",
    "data-[orientation=vertical]:flex-col",
    variant === "default"
      ? "rounded-lg bg-muted p-0.5"
      : "border-border data-[orientation=vertical]:border-e data-[orientation=vertical]:px-1 data-[orientation=horizontal]:border-b data-[orientation=horizontal]:py-1",
    className,
  );
}

type TabsClassName = Parameters<typeof cn>[number];

export function tabsTabClassName(size: TabsSize, className?: TabsClassName) {
  return cn(
    "relative flex shrink-0 grow cursor-pointer items-center justify-center whitespace-nowrap rounded-md border border-transparent font-medium text-base outline-none transition-[color,background-color,box-shadow] not-data-disabled:hover:bg-accent not-data-disabled:hover:text-accent-foreground focus-visible:ring-[length:var(--ole-border-focus-ring-width)] focus-visible:ring-ring data-disabled:pointer-events-none data-disabled:text-disabled-foreground data-[orientation=vertical]:w-full data-[orientation=vertical]:justify-start not-data-disabled:data-active:font-semibold not-data-disabled:data-active:text-foreground sm:text-sm",
    "gap-1.5 [&_svg:not([class*='size-'])]:size-4.5 sm:[&_svg:not([class*='size-'])]:size-4 [&_svg]:pointer-events-none [&_svg]:-mx-0.5 [&_svg]:shrink-0",
    segmentedControlItemSizeClassNames[size],
    "h-auto sm:h-auto",
    tabMinHeights[size],
    "forced-colors:focus-visible:outline-solid forced-colors:focus-visible:outline-2 forced-colors:focus-visible:outline-offset-2 forced-colors:focus-visible:outline-[Highlight]",
    className,
  );
}

export const tabsIndicatorClassNames = {
  underline: "z-10 bg-primary forced-colors:bg-[Highlight] forced-colors:forced-color-adjust-none",
  default: "-z-1 rounded-md border border-border bg-card shadow-tooltip contrast-more:border-input forced-colors:border-[CanvasText]",
};
