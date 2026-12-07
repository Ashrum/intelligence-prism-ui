"use client";

import { useRender } from "@base-ui/react/use-render";
import { Bell, BellDot, BellRing, Search } from "lucide-react";
import { cloneElement, useSyncExternalStore, type ComponentProps, type ReactElement, type ReactNode, type Ref } from "react";
import { cn } from "../cn.js";
import { Avatar, AvatarFallback, AvatarImage } from "../coss/avatar.js";
import { Button } from "../coss/button.js";
import { CommandDialog, CommandDialogPopup, CommandDialogPrimitive, CommandDialogTrigger } from "../coss/command.js";
import { Kbd } from "../coss/kbd.js";
import { Menu, MenuPopup, MenuTrigger } from "../coss/menu.js";
import { Popover, PopoverPopup, PopoverTrigger } from "../coss/popover.js";
import { Tabs, TabsList, TabsTab, type TabsVariant } from "../coss/tabs.js";
import { tabsIndicatorClassNames, tabsListClassName, tabsRootClassName, tabsTabClassName } from "../coss/tabs-styles.js";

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
  /** ID of the panel controlled by a button tab. */
  controlsId?: string;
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

function WorkbenchRouteTab({ item, active, orientation, variant }: {
  item: WorkbenchNavTabItem;
  active: boolean;
  orientation: NonNullable<WorkbenchNavTabsProps["orientation"]>;
  variant: TabsVariant;
}) {
  const { href, render, onClick, icon, label, reminder } = item;
  const isLink = href !== undefined || render !== undefined;
  const tab = useRender({
    defaultTagName: isLink ? "a" : "button",
    render,
    state: { active, orientation, disabled: false, tabActivationDirection: "none" as const },
    props: {
      href,
      type: isLink ? undefined : "button",
      onClick,
      "aria-current": active ? "page" : undefined,
      "data-size": "sm",
      "data-slot": "tabs-tab",
      className: tabsTabClassName("sm"),
      children: (
        <>
          {icon}
          {label}
          {reminder}
        </>
      ),
    },
  }) as ReactElement<{ children?: ReactNode }>;

  if (!active) return tab;

  // Position the underline at the same list edge as the TabsList indicator.
  const indicatorPosition = variant === "default"
    ? "-inset-px"
    : orientation === "vertical"
      ? "-inset-y-px -left-[calc(--spacing(1)+2px)] w-0.5"
      : "-inset-x-px -bottom-[calc(--spacing(1)+2px)] h-0.5";

  // Append the indicator after the render slot has resolved its children.
  return cloneElement(tab, undefined, <>
    {tab.props.children}
    <span aria-hidden="true" data-slot="tab-indicator"
      className={cn("pointer-events-none absolute", tabsIndicatorClassNames[variant], indicatorPosition)} />
  </>);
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
  const listWidth = orientation === "vertical" ? "w-full items-stretch" : undefined;

  if (hasLinks) {
    return (
      <nav aria-label={label} data-slot="workbench-nav-tabs" data-orientation={orientation}
        className={cn(tabsRootClassName, className)}>
        <div data-slot="tabs-list" data-size="sm" data-variant={variant} data-orientation={orientation}
          className={tabsListClassName(variant, listWidth)}>
          {items.map((item) => (
            <WorkbenchRouteTab key={item.value} item={item} active={item.value === value}
              orientation={orientation} variant={variant} />
          ))}
        </div>
      </nav>
    );
  }

  return (
    <Tabs data-slot="workbench-nav-tabs" value={value} orientation={orientation}
      className={className} onValueChange={onValueChange}>
      <TabsList aria-label={label} variant={variant} size="sm" data-variant={variant} className={listWidth}>
        {items.map(({ value: itemValue, label, icon, reminder, onClick, controlsId }) => (
          <TabsTab key={itemValue} value={itemValue} onClick={onClick}
            {...(controlsId === undefined ? {} : { "aria-controls": controlsId })}>
            {icon}
            {label}
            {reminder}
          </TabsTab>
        ))}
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

export interface WorkbenchSearchTriggerProps extends Omit<ComponentProps<typeof CommandDialogTrigger>, "children" | "render" | "className"> {
  className?: string;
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
  popupProps?: Omit<ComponentProps<typeof CommandDialogPopup>, "children" | "className"> & { className?: string };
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

type NotificationTriggerProps = Omit<ComponentProps<typeof PopoverTrigger>, "children" | "render" | "ref" | "nativeButton" | "className"> & {
  className?: string;
  isActive?: boolean;
  [attribute: `data-${string}`]: string | number | boolean | undefined;
};

export interface WorkbenchNotificationMenuProps extends Omit<ComponentProps<typeof Popover>, "children"> {
  children?: ReactNode;
  "aria-label"?: string;
  state?: WorkbenchNotificationState;
  triggerRef?: Ref<HTMLButtonElement>;
  triggerProps?: NotificationTriggerProps;
  popupProps?: Omit<ComponentProps<typeof PopoverPopup>, "children" | "className"> & { className?: string };
}

export function WorkbenchNotificationMenu({
  "aria-label": label,
  state = "idle",
  triggerRef,
  triggerProps,
  popupProps,
  children,
  ...props
}: WorkbenchNotificationMenuProps) {
  const { icon: Icon, label: defaultLabel } = notificationStates[state];
  const { isActive, ...buttonProps } = triggerProps ?? {};

  return (
    <Popover modal={false} {...props}>
      <PopoverTrigger aria-label={label ?? defaultLabel} data-state={state} data-active={isActive || undefined}
        {...buttonProps} ref={triggerRef} data-slot="workbench-notification-menu"
        render={<Button variant="ghost" size="icon-sm" className="data-[active=true]:bg-accent" />}>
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
