"use client";

import { useRender } from "@base-ui/react/use-render";
import { Bell, BellDot, BellRing, Search, X } from "lucide-react";
import { cloneElement, useId, useMemo, useRef, useState, useSyncExternalStore, type ComponentProps, type ReactElement, type ReactNode, type Ref } from "react";
import { cn } from "../cn.js";
import { Avatar, AvatarFallback, AvatarImage } from "../coss/avatar.js";
import { AutocompleteClear } from "../coss/autocomplete.js";
import { Badge, type BadgeProps } from "../coss/badge.js";
import { Button } from "../coss/button.js";
import {
  Command, CommandCollection, CommandDialog, CommandDialogPopup, CommandDialogPrimitive, CommandDialogTrigger,
  CommandEmpty, CommandFooter, CommandGroup, CommandGroupLabel, CommandInput, CommandItem, CommandList, CommandPanel,
} from "../coss/command.js";
import { Kbd } from "../coss/kbd.js";
import { Menu, MenuPopup, MenuSeparator, MenuTrigger } from "../coss/menu.js";
import { Popover, PopoverClose, PopoverPopup, PopoverTitle, PopoverTrigger } from "../coss/popover.js";
import { Tabs, TabsList, TabsTab, type TabsVariant } from "../coss/tabs.js";
import { tabsIndicatorClassNames, tabsListClassName, tabsRootClassName, tabsTabClassName } from "../coss/tabs-styles.js";
import { NumericText } from "../typography.js";

type NavTabProps = ComponentProps<typeof TabsTab>;
type DataAttributes = { [attribute: `data-${string}`]: string | number | boolean | undefined };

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
  /** Visual treatment of the active underline indicator. Defaults to Smart Prism dot-matrix. */
  indicatorTone?: "default" | "prism";
  className?: string;
  /** Used for button tabs. For route links, derive value from the current route. */
  onValueChange?: ComponentProps<typeof Tabs>["onValueChange"];
}

function WorkbenchRouteTab({ item, active, orientation, variant, indicatorTone }: {
  item: WorkbenchNavTabItem;
  active: boolean;
  orientation: NonNullable<WorkbenchNavTabsProps["orientation"]>;
  variant: TabsVariant;
  indicatorTone: NonNullable<WorkbenchNavTabsProps["indicatorTone"]>;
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
  const isPrismUnderline = variant === "underline" && indicatorTone === "prism";
  const indicatorPosition = variant === "default"
    ? "-inset-px"
    : orientation === "vertical"
      ? cn("-inset-y-px -left-[calc(--spacing(1)+2px)]", isPrismUnderline ? "w-[3px]" : "w-0.5")
      : cn("-inset-x-px -bottom-[calc(--spacing(1)+2px)]", isPrismUnderline ? "h-[3px]" : "h-0.5");

  // Append the indicator after the render slot has resolved its children.
  return cloneElement(tab, undefined, <>
    {tab.props.children}
    <span aria-hidden="true" data-slot="tab-indicator"
      data-indicator-tone={isPrismUnderline ? "prism" : undefined}
      data-orientation={orientation}
      className={cn("pointer-events-none absolute", tabsIndicatorClassNames[variant], indicatorPosition)} />
  </>);
}

export function WorkbenchNavTabs({
  "aria-label": label,
  items,
  value,
  variant = "underline",
  orientation = "horizontal",
  indicatorTone = "prism",
  className,
  onValueChange,
}: WorkbenchNavTabsProps) {
  const hasLinks = items.some(({ href, render }) => href !== undefined || render !== undefined);
  const listWidth = orientation === "vertical" ? "w-full items-stretch" : undefined;
  const prismTone = variant === "underline" && indicatorTone === "prism" ? "prism" : undefined;

  if (hasLinks) {
    return (
      <nav aria-label={label} data-slot="workbench-nav-tabs" data-orientation={orientation}
        data-indicator-tone={prismTone}
        className={cn(tabsRootClassName, className)}>
        <div data-slot="tabs-list" data-size="sm" data-variant={variant} data-orientation={orientation}
          className={tabsListClassName(variant, listWidth)}>
          {items.map((item) => (
            <WorkbenchRouteTab key={item.value} item={item} active={item.value === value}
              orientation={orientation} variant={variant} indicatorTone={indicatorTone} />
          ))}
        </div>
      </nav>
    );
  }

  return (
    <Tabs data-slot="workbench-nav-tabs" data-indicator-tone={prismTone} value={value} orientation={orientation}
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
  popupProps?: Omit<ComponentProps<typeof CommandDialogPopup>, "children" | "className"> & DataAttributes & { className?: string };
}

/** Place WorkbenchSearchTrigger in children and a WorkbenchCommandPalette or custom commands in content. */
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
      <CommandDialogPopup {...popupProps} className={cn("max-w-xl", popupProps?.className)}>
        <CommandDialogPrimitive.Title className="sr-only">{title}</CommandDialogPrimitive.Title>
        {description && <CommandDialogPrimitive.Description className="sr-only">{description}</CommandDialogPrimitive.Description>}
        {content}
      </CommandDialogPopup>
    </CommandDialog>
  );
}

export interface WorkbenchCommandItem {
  id: string;
  label: string;
  description?: string;
  icon?: ReactNode;
  closeOnSelect?: boolean;
  onSelect: () => void;
  keywords?: readonly string[];
  itemProps?: DataAttributes;
}

export interface WorkbenchCommandGroup {
  label: string;
  items: readonly WorkbenchCommandItem[];
}

export interface WorkbenchCommandPaletteProps {
  placeholder?: string;
  query?: string;
  onQueryChange?: (query: string) => void;
  groups: readonly WorkbenchCommandGroup[];
  emptyText?: string;
  resultCount?: number;
  openActionLabel?: string;
  closeLabel?: string;
  closeButtonLabel?: string;
  inputLabel?: string;
  clearButtonLabel?: string;
  inputRef?: Ref<HTMLInputElement>;
  /** Disable the built-in filter when groups already contain ranked results. */
  filter?: boolean;
  renderMatch?: (text: string) => ReactNode;
}

const commandKey = "h-[18px] min-w-(--ole-spacing-16) border border-border bg-card font-mono text-[.6875rem] leading-none whitespace-nowrap";

/** Grouped search content for WorkbenchSearchDialog. Selecting an item closes the dialog. */
export function WorkbenchCommandPalette({
  placeholder = "搜索…",
  query,
  onQueryChange,
  groups,
  emptyText = "未找到匹配结果。",
  resultCount,
  openActionLabel = "打开",
  closeLabel = "关闭",
  closeButtonLabel = closeLabel,
  inputLabel = placeholder,
  clearButtonLabel,
  inputRef,
  filter = true,
  renderMatch,
}: WorkbenchCommandPaletteProps) {
  const [localQuery, setLocalQuery] = useState("");
  const value = query ?? localQuery;
  const visibleGroups = useMemo(() => {
    const terms = value.normalize("NFKC").toLowerCase().trim().split(/\s+/);
    return groups.map((group) => ({
      ...group,
      items: filter && terms[0] ? group.items.filter(({ label, description, keywords }) => {
        const text = [label, description, ...(keywords ?? [])].join(" ").normalize("NFKC").toLowerCase();
        return terms.every((term) => text.includes(term));
      }) : group.items,
    })).filter(({ items }) => items.length > 0);
  }, [filter, groups, value]);
  const count = resultCount ?? visibleGroups.reduce((total, { items }) => total + items.length, 0);

  return (
    <Command items={visibleGroups} value={value} onValueChange={(next) => {
      if (query === undefined) setLocalQuery(next);
      onQueryChange?.(next);
    }} filter={null} itemToStringValue={(item) => (item as WorkbenchCommandItem).label}>
      <div data-slot="workbench-command-header"
        className="relative grid min-h-[calc(var(--ole-spacing-48)+var(--ole-spacing-8))] shrink-0 grid-cols-[minmax(0,1fr)_auto] items-center border-b border-border pe-3 has-[[data-slot=autocomplete-input]:focus-visible]:border-ring has-[[data-slot=autocomplete-input]:focus-visible]:shadow-[inset_0_-1px_var(--ole-focus-ring)] forced-colors:has-[[data-slot=autocomplete-input]:focus-visible]:border-[Highlight]">
        <CommandInput ref={inputRef} className="rounded-none border-0! shadow-none!" aria-label={inputLabel}
          placeholder={placeholder} spellCheck={false} />
        <div className="flex items-center gap-2">
          {clearButtonLabel && <AutocompleteClear aria-label={clearButtonLabel}
            render={({ className: _className, ...clearProps }) => (
              <Button {...clearProps} tabIndex={0} variant="ghost" size="sm" focusMode="inset">清空</Button>
            )} />}
          <CommandDialogPrimitive.Close aria-label={closeButtonLabel} aria-keyshortcuts="Escape"
            data-slot="workbench-command-close" render={<Button variant="ghost" size="icon-sm" />}>
            <X aria-hidden="true" />
          </CommandDialogPrimitive.Close>
        </div>
      </div>
      <CommandPanel className="flex max-h-[380px] flex-col border-0 bg-transparent">
        <CommandEmpty>{emptyText}</CommandEmpty>
        <CommandList aria-label="匹配结果">
          {({ label, items }: WorkbenchCommandGroup) => (
            <CommandGroup key={label} items={items}>
              <CommandGroupLabel>{label}</CommandGroupLabel>
              <CommandCollection>
                {(item: WorkbenchCommandItem) => (
                  <CommandItem key={item.id} value={item} onClick={item.onSelect}
                    render={item.closeOnSelect === false ? <div /> : <CommandDialogPrimitive.Close nativeButton={false} render={<div />} />}
                    className="group/command cursor-pointer gap-2 forced-colors:data-highlighted:outline forced-colors:data-highlighted:outline-[Highlight] forced-colors:data-highlighted:-outline-offset-1 [&_mark]:bg-transparent [&_mark]:font-bold [&_mark]:text-(--ole-accent-blue-text)"
                    {...item.itemProps}>
                    {item.icon && <span aria-hidden="true" className="flex shrink-0 text-muted-foreground [&_svg]:size-4">{item.icon}</span>}
                    <span className="grid min-w-0 flex-1 gap-0.5 leading-tight">
                      <span className="truncate text-ui-body font-semibold text-foreground">{renderMatch ? renderMatch(item.label) : item.label}</span>
                      {item.description && <span className="truncate text-ui-meta text-muted-foreground">
                        {renderMatch ? renderMatch(item.description) : item.description}
                      </span>}
                    </span>
                    <Kbd className={cn(commandKey, "invisible group-data-highlighted/command:visible")} aria-hidden="true">↵</Kbd>
                  </CommandItem>
                )}
              </CommandCollection>
            </CommandGroup>
          )}
        </CommandList>
      </CommandPanel>
      <CommandFooter className="relative shrink-0">
        <span className="flex flex-wrap gap-x-3 gap-y-1" aria-hidden="true">
          <span><Kbd className={commandKey}>↑</Kbd> <Kbd className={commandKey}>↓</Kbd> 切换</span>
          <span><Kbd className={commandKey}>↵</Kbd> {openActionLabel}</span>
          <span><Kbd className={commandKey}>Esc</Kbd> {closeLabel}</span>
        </span>
        <output className="shrink-0" aria-live="polite"><NumericText tone="muted">{count}</NumericText> 项结果</output>
      </CommandFooter>
    </Command>
  );
}

const notificationStates = {
  idle: { icon: Bell, label: "Notifications" },
  unread: { icon: BellDot, label: "Notifications, unread" },
  active: { icon: BellRing, label: "Notifications, active" },
};

export type WorkbenchNotificationState = keyof typeof notificationStates;

type NotificationTriggerProps = Omit<ComponentProps<typeof PopoverTrigger>, "children" | "render" | "ref" | "nativeButton" | "className"> & DataAttributes & {
  className?: string;
  isActive?: boolean;
};

export interface WorkbenchNotificationItem {
  id: string;
  title: string;
  description?: string;
  badge?: { label: ReactNode; variant?: BadgeProps["variant"] };
  timestamp?: { label: string; dateTime?: string };
  unread?: boolean;
  action?: ReactNode;
  onSelect?: () => void;
  href?: string;
}

interface WorkbenchNotificationContentProps {
  heading?: string;
  unreadCount?: number;
  readCount?: number;
  onMarkAllRead?: () => void;
  markAllReadLabel?: string;
  closeLabel?: string;
  items?: readonly WorkbenchNotificationItem[];
  emptyState?: ReactNode;
  footer?: ReactNode;
}

export interface WorkbenchNotificationMenuProps extends Omit<ComponentProps<typeof Popover>, "children">, WorkbenchNotificationContentProps {
  /** Supply custom popup content in place of the structured notification list. */
  children?: ReactNode;
  "aria-label"?: string;
  state?: WorkbenchNotificationState;
  triggerRef?: Ref<HTMLButtonElement>;
  triggerProps?: NotificationTriggerProps;
  popupProps?: Omit<ComponentProps<typeof PopoverPopup>, "children" | "className"> & { className?: string };
}

function WorkbenchNotificationRow({ item }: { item: WorkbenchNotificationItem }) {
  const statusId = useId();
  const { title, description, badge, timestamp, unread, action, onSelect, href } = item;
  const interactive = href !== undefined || onSelect !== undefined;
  const content = <>
    <span aria-hidden="true" className="grid w-2 shrink-0 place-items-center pt-1.5">
      {unread && <span className="size-1.5 rounded-full bg-(--ole-feedback-info-ui)" />}
    </span>
    <span className="grid min-w-0 gap-1">
      <span className={cn("text-ui-body underline-offset-2 group-hover/notice:underline", unread ? "font-semibold" : "font-medium")}>{title}</span>
      {description && <span className="text-ui-meta font-normal text-muted-foreground">{description}</span>}
      {(badge || timestamp) && <span className="flex flex-wrap items-center gap-x-2 gap-y-1">
        {badge && <Badge variant={badge.variant}>{badge.label}</Badge>}
        {timestamp && <time dateTime={timestamp.dateTime} className="text-ui-meta font-normal text-muted-foreground">
          <NumericText tone="muted">{timestamp.label}</NumericText>
        </time>}
      </span>}
    </span>
  </>;

  return (
    <li data-slot="workbench-notification-row" data-unread={unread || undefined}
      className="grid grid-cols-[minmax(0,1fr)_auto] items-center gap-1 py-1">
      {interactive ? (
        <Button variant="ghost" size={null} focusMode="inset" aria-describedby={unread === undefined ? undefined : statusId}
          render={href === undefined ? undefined : <a href={href} />}
          className="group/notice w-full min-w-0 items-start justify-start gap-2 whitespace-normal px-2 py-2 text-start"
          onClick={onSelect}>
          {content}
        </Button>
      ) : <div className="flex min-w-0 items-start gap-2 px-2 py-2">{content}</div>}
      {unread !== undefined && <span id={statusId} className="sr-only">{unread ? "未读" : "已读"}</span>}
      {action}
    </li>
  );
}

function WorkbenchNotificationContent({
  heading = "最近通知",
  unreadCount,
  readCount,
  onMarkAllRead,
  markAllReadLabel = "全部标为已读",
  closeLabel = "关闭通知",
  items,
  emptyState,
  footer,
}: WorkbenchNotificationContentProps) {
  const close = useRef<HTMLButtonElement>(null);

  return <>
    <header data-slot="workbench-notification-header"
      className="flex flex-wrap items-start justify-between gap-x-2 gap-y-1 border-b border-border pb-2">
      <div className="min-w-0">
        <PopoverTitle className="text-ui-action">{heading}</PopoverTitle>
        {(unreadCount !== undefined || readCount !== undefined) && (
          <p className="mt-1 text-ui-meta text-muted-foreground" role="status" aria-atomic="true">
            <NumericText tone="muted">{unreadCount ?? 0}</NumericText> 条未读 · <NumericText tone="muted">{readCount ?? 0}</NumericText> 条已读
          </p>
        )}
      </div>
      <div className="ms-auto flex items-center gap-1">
        {onMarkAllRead && unreadCount !== 0 && <Button variant="ghost" size="sm" onClick={() => {
          close.current?.focus({ preventScroll: true });
          onMarkAllRead();
        }}>{markAllReadLabel}</Button>}
        <PopoverClose ref={close} render={<Button variant="ghost" size="icon-sm" aria-label={closeLabel} />}>
          <X aria-hidden="true" />
        </PopoverClose>
      </div>
    </header>
    {items?.length ? (
      <ul aria-label={heading} className="divide-y divide-border">
        {items.map((item) => <WorkbenchNotificationRow key={item.id} item={item} />)}
      </ul>
    ) : emptyState}
    {footer != null && <footer className="flex justify-end border-t border-border pt-2">{footer}</footer>}
  </>;
}

export function WorkbenchNotificationMenu({
  "aria-label": label,
  state = "idle",
  triggerRef,
  triggerProps,
  popupProps,
  children,
  heading,
  unreadCount,
  readCount,
  onMarkAllRead,
  markAllReadLabel,
  closeLabel,
  items,
  emptyState,
  footer,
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
        {children === undefined ? <WorkbenchNotificationContent heading={heading} unreadCount={unreadCount}
          readCount={readCount} onMarkAllRead={onMarkAllRead} markAllReadLabel={markAllReadLabel} closeLabel={closeLabel}
          items={items} emptyState={emptyState} footer={footer} /> : children}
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
  subtitle?: ReactNode;
  showProfileHeader?: boolean;
  triggerRef?: Ref<HTMLButtonElement>;
  online?: boolean;
  onlineLabel?: string;
  popupProps?: Omit<ComponentProps<typeof MenuPopup>, "children"> & DataAttributes;
}

export function WorkbenchUserMenu({
  "aria-label": label,
  name,
  fallback,
  avatarSrc,
  subtitle,
  showProfileHeader = subtitle != null,
  triggerRef,
  online = false,
  onlineLabel = "Online",
  popupProps,
  children,
  ...props
}: WorkbenchUserMenuProps) {
  return (
    <Menu {...props}>
      <MenuTrigger aria-label={label ?? (online ? `${name}, ${onlineLabel}` : name)}
        ref={triggerRef} data-slot="workbench-user-menu" render={<Button variant="ghost" size="icon-sm" />}>
        <span className="relative inline-flex">
          <Avatar aria-hidden="true" className="size-7">
            {avatarSrc && <AvatarImage src={avatarSrc} alt="" />}
            <AvatarFallback>{fallback}</AvatarFallback>
          </Avatar>
          {online && <span aria-hidden="true" data-slot="workbench-user-online"
            className="absolute end-0 bottom-0 size-2.5 rounded-full border border-card bg-(--ole-feedback-success-ui)" />}
        </span>
      </MenuTrigger>
      <MenuPopup align="end" {...popupProps} className={cn("w-72 max-w-[calc(100vw-2rem)]", popupProps?.className)}>
        {showProfileHeader && <>
          <div className="flex items-center gap-3 px-2 py-2" data-slot="workbench-user-profile">
            <Avatar className="size-10" aria-hidden="true">
              {avatarSrc && <AvatarImage src={avatarSrc} alt="" />}
              <AvatarFallback>{fallback}</AvatarFallback>
            </Avatar>
            <div className="grid min-w-0 gap-0.5">
              <p className="text-ui-action font-semibold">{name}</p>
              {subtitle != null && <p className="text-ui-meta text-muted-foreground">{subtitle}</p>}
            </div>
          </div>
          <MenuSeparator />
        </>}
        {children}
      </MenuPopup>
    </Menu>
  );
}
