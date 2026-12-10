"use client";

import { Tabs as TabsPrimitive } from "@base-ui/react/tabs";
import * as React from "react";
import { cn } from "../cn.js";
import {
  tabsIndicatorClassNames,
  tabsListClassName,
  tabsRootClassName,
  tabsTabClassName,
  type TabsSize,
  type TabsVariant,
} from "./tabs-styles.js";

const TabsListContext: React.Context<TabsSize> =
  React.createContext<TabsSize>("default");

export function Tabs({
  className,
  ...props
}: TabsPrimitive.Root.Props): React.ReactElement {
  return (
    <TabsPrimitive.Root
      className={cn(tabsRootClassName, className)}
      data-slot="tabs"
      {...props}
    />
  );
}

export function TabsList({
  variant = "default",
  size = "default",
  className,
  children,
  ...props
}: TabsPrimitive.List.Props & {
  size?: TabsSize;
  variant?: TabsVariant;
}): React.ReactElement {
  return (
    <TabsPrimitive.List
      className={tabsListClassName(variant, className)}
      data-size={size}
      data-slot="tabs-list"
      {...props}
    >
      <TabsListContext.Provider value={size}>
        {children}
      </TabsListContext.Provider>
      <span aria-hidden="true" className="pointer-events-none absolute inset-0 overflow-clip rounded-[inherit]">
        <TabsPrimitive.Indicator
          className={cn(
            tabsIndicatorClassNames[variant],
            "pointer-events-none absolute z-0 left-(--active-tab-left) w-(--active-tab-width) transition-[left,width] duration-[var(--ole-motion-duration-normal)] motion-reduce:transition-none",
            variant === "default"
              ? "top-(--active-tab-top) h-(--active-tab-height)"
              : "data-[orientation=horizontal]:bottom-(--active-tab-bottom) data-[orientation=horizontal]:h-0.5 data-[orientation=vertical]:left-0 data-[orientation=vertical]:top-(--active-tab-top) data-[orientation=vertical]:h-(--active-tab-height) data-[orientation=vertical]:w-0.5",
          )}
          data-slot="tab-indicator"
        />
      </span>
    </TabsPrimitive.List>
  );
}

export function TabsTab({
  className,
  size,
  ...props
}: TabsPrimitive.Tab.Props & {
  size?: TabsSize;
}): React.ReactElement {
  const contextSize: TabsSize = React.useContext(TabsListContext);
  const resolvedSize: TabsSize = size ?? contextSize;

  return (
    <TabsPrimitive.Tab
      className={tabsTabClassName(resolvedSize, cn("z-10 not-data-disabled:hover:bg-transparent", className))}
      data-size={resolvedSize}
      data-slot="tabs-tab"
      {...props}
    />
  );
}

export function TabsPanel({
  className,
  ...props
}: TabsPrimitive.Panel.Props): React.ReactElement {
  return (
    <TabsPrimitive.Panel
      className={cn("flex-1 outline-none", className)}
      data-slot="tabs-content"
      {...props}
    />
  );
}

export {
  TabsPrimitive,
  TabsTab as TabsTrigger,
  TabsPanel as TabsContent,
  type TabsSize,
  type TabsVariant,
};
