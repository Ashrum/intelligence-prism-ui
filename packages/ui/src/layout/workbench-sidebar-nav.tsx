"use client";

import { useId, type ComponentProps, type ReactNode } from "react";
import { cn } from "../cn.js";
import { Badge } from "../coss/badge.js";
import { SidebarMenu, SidebarMenuItem, SidebarMenuSubButton } from "../coss/sidebar.js";
import { TogglePrimitive } from "../coss/toggle.js";
import { ToggleGroup } from "../coss/toggle-group.js";
import { NumericText } from "../typography.js";

export interface WorkbenchNavRailProps extends ComponentProps<typeof SidebarMenu> {
  /** Set for a single-select filter rail. Omit for a list of route links. */
  value?: string;
  onValueChange?: (value: string) => void;
}

export function WorkbenchNavRail({
  children,
  className,
  value,
  onValueChange,
  ...props
}: WorkbenchNavRailProps) {
  if (value === undefined) {
    return <SidebarMenu {...props} className={className} data-slot="workbench-nav-rail">{children}</SidebarMenu>;
  }

  return (
    <ToggleGroup orientation="vertical" value={[value]} className={cn("w-full gap-1", className)}
      data-slot="workbench-nav-rail"
      render={<SidebarMenu {...props} />} onValueChange={([next]) => { if (next !== undefined) onValueChange?.(next); }}>
      {children}
    </ToggleGroup>
  );
}

export type WorkbenchNavRailTone = "neutral" | "reminder";
type SidebarSubButtonProps = ComponentProps<typeof SidebarMenuSubButton>;

export interface WorkbenchNavRailItemProps extends Omit<SidebarSubButtonProps, "children"> {
  label: string;
  icon?: ReactNode;
  count?: number;
  tone?: WorkbenchNavRailTone;
  /** The item value in a single-select filter rail. Route links take href or render. */
  value?: string;
}

export function WorkbenchNavRailItem({
  label,
  icon,
  count,
  tone = "neutral",
  value,
  isActive = false,
  className,
  render,
  "aria-describedby": descriptionIds,
  ...props
}: WorkbenchNavRailItemProps) {
  const countId = useId();
  const hasCount = count !== undefined;
  const activeLink = value === undefined && isActive;
  const describedBy = [descriptionIds, hasCount ? countId : undefined].filter(Boolean).join(" ");

  return (
    <SidebarMenuItem>
      <SidebarMenuSubButton isActive={activeLink} aria-current={activeLink ? "page" : undefined}
        aria-label={label} aria-describedby={describedBy || undefined}
        className={cn(
          "relative w-full min-h-(--ole-control-height-lg) before:pointer-events-none before:absolute before:inset-s-0 before:inset-y-2 before:w-0.5 before:rounded-full",
          "[&:is([aria-pressed=true],[data-pressed],[aria-current]:not([aria-current=false]),[data-active=true])]:bg-sidebar-accent [&:is([aria-pressed=true],[data-pressed],[aria-current]:not([aria-current=false]),[data-active=true])]:font-medium [&:is([aria-pressed=true],[data-pressed],[aria-current]:not([aria-current=false]),[data-active=true])]:before:bg-foreground",
          "forced-colors:before:forced-color-adjust-none forced-colors:[&:is([aria-pressed=true],[data-pressed],[aria-current]:not([aria-current=false]),[data-active=true])]:before:bg-[Highlight]",
          "forced-colors:focus-visible:outline-solid forced-colors:focus-visible:outline-2 forced-colors:focus-visible:-outline-offset-2 forced-colors:focus-visible:outline-[Highlight]",
          className,
        )}
        {...props} render={value === undefined ? render : <TogglePrimitive value={value} />}>
        {icon}
        <span className="min-w-0 truncate">{label}</span>
        {hasCount && (
          <Badge id={countId} size="sm" variant={tone === "reminder" ? "review-recommended" : "secondary"}
            className="ms-auto h-auto min-w-(--ole-spacing-20) text-ui-meta sm:h-auto sm:text-ui-meta">
            <NumericText className="text-inherit">{count}</NumericText>
          </Badge>
        )}
      </SidebarMenuSubButton>
    </SidebarMenuItem>
  );
}
