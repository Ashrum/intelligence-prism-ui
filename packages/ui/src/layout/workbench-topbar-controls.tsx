"use client";

import { Bell, BellDot, BellRing, Search } from "lucide-react";
import { useSyncExternalStore, type ComponentProps, type ReactNode } from "react";
import { cn } from "../cn.js";
import { Avatar, AvatarFallback, AvatarImage } from "../coss/avatar.js";
import { Button } from "../coss/button.js";
import { CommandDialog, CommandDialogPopup, CommandDialogPrimitive, CommandDialogTrigger } from "../coss/command.js";
import { Kbd } from "../coss/kbd.js";
import { Menu, MenuPopup, MenuTrigger } from "../coss/menu.js";
import { Popover, PopoverPopup, PopoverTrigger } from "../coss/popover.js";
import { Tabs, TabsList, TabsTab, type TabsVariant } from "../coss/tabs.js";

type NavTabProps = ComponentProps<typeof TabsTab>;

export interface WorkbenchNavTabItem {
  value: string;
  label: ReactNode;
  icon?: ReactNode;
  reminder?: ReactNode;
  href?: string;
  /** Render a router link. Forward the provided props and ref to its anchor. */
  render?: NavTabProps["render"];
  onClick?: NavTabProps["onClick"];
}

export interface WorkbenchNavTabsProps {
  "aria-label": string;
  items: readonly WorkbenchNavTabItem[];
  value: string | null;
  variant?: TabsVariant;
  orientation?: "horizontal" | "vertical";
  className?: string;
  /** Used for button tabs. For route links, derive value from the current route. */
  onValueChange?: ComponentProps<typeof Tabs>["onValueChange"];
}

export function WorkbenchNavTabs({
  "aria-label": label,
  items,
  value,
  variant = "underline",
  orientation = "horizontal",
  className,
  onValueChange,
}: WorkbenchNavTabsProps) {
  const hasLinks = items.some(({ href, render }) => href !== undefined || render !== undefined);
  return (
    <Tabs render={<nav aria-label={label} />} data-slot="workbench-nav-tabs"
      value={value} orientation={orientation} className={className}
      onValueChange={hasLinks ? undefined : onValueChange}>
      <TabsList variant={variant} size="sm" data-variant={variant}
        className={orientation === "vertical" ? "w-full items-stretch" : undefined}
        {...(hasLinks ? { role: "presentation", "aria-orientation": undefined } : {})}>
        {items.map(({ value: itemValue, label, icon, reminder, href, render, onClick }) => {
          const isLink = href !== undefined || render !== undefined;
          const link = render ?? (isLink ? <a /> : undefined);

          return (
            <TabsTab key={itemValue} value={itemValue} onClick={onClick}
              nativeButton={!isLink} render={link} {...(href === undefined ? {} : { href })}
              aria-current={itemValue === value ? "page" : undefined}
              {...(hasLinks ? { role: isLink ? "link" : "button", "aria-selected": undefined, tabIndex: 0 } : {})}>
              {icon}
              {label}
              {reminder}
            </TabsTab>
          );
        })}
      </TabsList>
    </Tabs>
  );
}

const compactSearch = "w-(--ole-spacing-32) min-w-0 px-0";
const responsiveSearch = "max-md:w-(--ole-spacing-32) max-md:min-w-0 max-md:px-0 @max-3xl/workbench-topbar:w-(--ole-spacing-32) @max-3xl/workbench-topbar:min-w-0 @max-3xl/workbench-topbar:px-0";
const responsiveSearchLabel = "max-md:hidden @max-3xl/workbench-topbar:hidden";
const subscribeToShortcut = () => () => {};
const getControlShortcut = () => "Ctrl K";
const getPlatformShortcut = () => /Mac|iPad|iPhone/i.test(navigator.platform) ? "⌘ K" : getControlShortcut();

export interface WorkbenchSearchTriggerProps extends Omit<ComponentProps<typeof CommandDialogTrigger>, "children" | "render"> {
  label?: string;
  /** Auto responds to the viewport and an optional CSS container named workbench-topbar. */
  compact?: boolean | "auto";
}

export function WorkbenchSearchTrigger({
  label = "Search",
  compact = "auto",
  className,
  ...props
}: WorkbenchSearchTriggerProps) {
  const shortcut = useSyncExternalStore(subscribeToShortcut, getPlatformShortcut, getControlShortcut);
  const labelClass = compact === "auto" ? responsiveSearchLabel : undefined;

  return (
    <CommandDialogTrigger aria-label={label} aria-keyshortcuts="Control+K Meta+K"
      className={cn(compact === true && compactSearch, compact === "auto" && responsiveSearch, className)}
      {...props} data-slot="workbench-search-trigger" render={<Button variant="outline" size="sm" />}>
      <Search aria-hidden="true" />
      {compact !== true && <>
        <span className={labelClass}>{label}</span>
        <Kbd className={labelClass} aria-hidden="true">{shortcut}</Kbd>
      </>}
    </CommandDialogTrigger>
  );
}

export interface WorkbenchSearchDialogProps extends Omit<ComponentProps<typeof CommandDialog>, "children"> {
  children?: ReactNode;
  title: string;
  description?: string;
  content: ReactNode;
  popupProps?: Omit<ComponentProps<typeof CommandDialogPopup>, "children">;
}

/** Place WorkbenchSearchTrigger in children and the search commands in content. */
export function WorkbenchSearchDialog({
  title,
  description,
  content,
  popupProps,
  children,
  ...props
}: WorkbenchSearchDialogProps) {
  return (
    <CommandDialog {...props}>
      {children}
      <CommandDialogPopup {...popupProps} className={cn("max-w-sm", popupProps?.className)}>
        <CommandDialogPrimitive.Title className="sr-only">{title}</CommandDialogPrimitive.Title>
        {description && <CommandDialogPrimitive.Description className="sr-only">{description}</CommandDialogPrimitive.Description>}
        {content}
      </CommandDialogPopup>
    </CommandDialog>
  );
}

const notificationStates = {
  idle: { icon: Bell, label: "Notifications" },
  unread: { icon: BellDot, label: "Notifications, unread" },
  active: { icon: BellRing, label: "Notifications, active" },
};

export type WorkbenchNotificationState = keyof typeof notificationStates;

export interface WorkbenchNotificationMenuProps extends Omit<ComponentProps<typeof Popover>, "children"> {
  children?: ReactNode;
  "aria-label"?: string;
  state?: WorkbenchNotificationState;
  popupProps?: Omit<ComponentProps<typeof PopoverPopup>, "children">;
}

export function WorkbenchNotificationMenu({
  "aria-label": label,
  state = "idle",
  popupProps,
  children,
  ...props
}: WorkbenchNotificationMenuProps) {
  const { icon: Icon, label: defaultLabel } = notificationStates[state];

  return (
    <Popover modal={false} {...props}>
      <PopoverTrigger aria-label={label ?? defaultLabel} data-slot="workbench-notification-menu"
        data-state={state} render={<Button variant="ghost" size="icon-sm" />}>
        <Icon aria-hidden="true" className={cn(
          state === "unread" && "[&_circle]:fill-(--ole-accent-magenta-ui) [&_circle]:stroke-(--ole-accent-magenta-ui)",
          state === "active" && "text-(--ole-accent-magenta-ui)",
        )} />
      </PopoverTrigger>
      <PopoverPopup align="end" collisionPadding={8} {...popupProps}
        className={cn("w-72 max-w-(--available-width)", popupProps?.className)}>
        {children}
      </PopoverPopup>
    </Popover>
  );
}

export interface WorkbenchUserMenuProps extends Omit<ComponentProps<typeof Menu>, "children"> {
  children?: ReactNode;
  "aria-label"?: string;
  name: string;
  fallback: ReactNode;
  avatarSrc?: string;
  online?: boolean;
  onlineLabel?: string;
  popupProps?: Omit<ComponentProps<typeof MenuPopup>, "children">;
}

export function WorkbenchUserMenu({
  "aria-label": label,
  name,
  fallback,
  avatarSrc,
  online = false,
  onlineLabel = "Online",
  popupProps,
  children,
  ...props
}: WorkbenchUserMenuProps) {
  return (
    <Menu {...props}>
      <MenuTrigger aria-label={label ?? (online ? `${name}, ${onlineLabel}` : name)}
        data-slot="workbench-user-menu" render={<Button variant="ghost" size="icon-sm" />}>
        <span className="relative inline-flex">
          <Avatar aria-hidden="true" className="size-7">
            {avatarSrc && <AvatarImage src={avatarSrc} alt="" />}
            <AvatarFallback>{fallback}</AvatarFallback>
          </Avatar>
          {online && <span aria-hidden="true" data-slot="workbench-user-online"
            className="absolute end-0 bottom-0 size-2.5 rounded-full border border-card bg-(--ole-feedback-success-ui)" />}
        </span>
      </MenuTrigger>
      <MenuPopup align="end" {...popupProps}>{children}</MenuPopup>
    </Menu>
  );
}
