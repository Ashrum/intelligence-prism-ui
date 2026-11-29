"use client";

import { CalendarDays, ChevronLeft, ChevronRight, ChevronsUpDown } from "lucide-react";
import { useRef, useState, type ComponentProps, type ReactElement } from "react";
import { DayPicker, type ClassNames, type DateRange, type DayPickerProps } from "react-day-picker";
import { zhCN } from "react-day-picker/locale";
import { cn } from "./cn.js";
import { Button } from "./coss/button.js";
import { Popover, PopoverPopup, PopoverTrigger } from "./coss/popover.js";

export type { DateRange } from "react-day-picker";

export type CalendarProps = Extract<DayPickerProps, { mode: "single" | "range" }>;

// COSS Calendar, adapted for the package's DayPicker 9 API and Geist tokens. See SOURCE.md.
const calendarButton = "relative flex size-(--cell-size) items-center justify-center rounded-md text-base text-foreground outline-none not-in-data-selected:not-aria-disabled:enabled:hover:bg-accent disabled:pointer-events-none disabled:text-disabled-foreground aria-disabled:text-disabled-foreground focus-visible:z-1 focus-visible:ring-[length:var(--ole-border-focus-ring-width)] focus-visible:ring-ring [&_svg]:pointer-events-none [&_svg]:size-4.5 [&_svg]:shrink-0 sm:text-sm sm:[&_svg]:size-4";
const calendarClasses: Partial<ClassNames> = {
  button_next: calendarButton,
  button_previous: calendarButton,
  caption_label: "flex h-full items-center gap-2 text-base font-medium sm:text-sm",
  day: "size-(--cell-size) py-px text-center",
  day_button: cn(calendarButton,
    "in-data-disabled:line-through in-data-outside:text-muted-foreground in-data-selected:bg-primary in-data-selected:font-semibold in-data-selected:text-primary-foreground in-[[data-selected].range-middle]:rounded-none in-[[data-selected].range-middle]:bg-accent in-[[data-selected].range-middle]:text-foreground in-[[data-selected].range-end:not(.range-start)]:rounded-s-none in-[[data-selected].range-start:not(.range-end)]:rounded-e-none forced-colors:in-data-selected:outline forced-colors:in-data-selected:outline-[Highlight]"),
  dropdown: "absolute inset-0 bg-popover opacity-0",
  dropdown_root: "relative flex h-(--cell-size) items-center gap-1 rounded-md border border-input px-2 has-focus-visible:border-ring has-focus-visible:ring-[length:var(--ole-border-focus-ring-width)] has-focus-visible:ring-ring [&_svg]:size-4",
  dropdowns: "flex h-(--cell-size) w-full items-center justify-center gap-1.5 text-sm",
  hidden: "invisible",
  month: "max-w-full",
  month_caption: "relative z-2 mx-(--cell-size) mb-1 flex h-(--cell-size) items-center justify-center px-1",
  month_grid: "w-full border-separate border-spacing-0",
  months: "relative flex flex-col gap-2 sm:flex-row sm:flex-wrap",
  nav: "absolute top-0 z-1 flex w-full justify-between",
  outside: "text-muted-foreground",
  range_end: "range-end",
  range_middle: "range-middle",
  range_start: "range-start",
  today: "[&>button]:after:pointer-events-none [&>button]:after:absolute [&>button]:after:bottom-1 [&>button]:after:start-1/2 [&>button]:after:size-[3px] [&>button]:after:-translate-x-1/2 [&>button]:after:rounded-full [&>button]:after:bg-primary [&[data-selected]:not(.range-middle)>button]:after:bg-primary-foreground [&[data-disabled]>button]:after:bg-muted-foreground",
  weekday: "size-(--cell-size) p-0 text-xs font-medium text-muted-foreground",
  week_number: "size-(--cell-size) p-0 text-xs font-medium text-muted-foreground",
};

const calendarComponents: DayPickerProps["components"] = {
  Chevron: ({ orientation, className, ...props }) => {
    const Icon = orientation === "left" ? ChevronLeft : orientation === "right" ? ChevronRight : ChevronsUpDown;
    return <Icon {...props} className={cn(className, "rtl:rotate-180")} aria-hidden="true" />;
  },
};

export function Calendar({ locale = zhCN, weekStartsOn = 1, showOutsideDays = true, className, classNames, labels, components, ...props }: CalendarProps): ReactElement {
  const navigationLabels = locale.code === "zh-CN" ? {
    labelNav: () => "月份导航",
    labelPrevious: () => "上个月",
    labelNext: () => "下个月",
  } : undefined;
  const mergedClassNames = { ...classNames };
  for (const slot of Object.keys(calendarClasses) as (keyof ClassNames)[]) {
    mergedClassNames[slot] = cn(calendarClasses[slot], classNames?.[slot]);
  }
  return (
    <div data-slot="calendar" className="max-w-full" lang={locale.code}>
      <DayPicker
        {...props}
        animate={false}
        locale={locale}
        weekStartsOn={weekStartsOn}
        showOutsideDays={showOutsideDays}
        className={cn("w-fit max-w-full tabular-nums [--cell-size:--spacing(10)] sm:[--cell-size:--spacing(9)]", className)}
        labels={{ ...navigationLabels, ...labels }}
        classNames={mergedClassNames}
        components={{ ...calendarComponents, ...components }}
      />
    </div>
  );
}

type PickerCalendarProps<T extends CalendarProps["mode"]> = Omit<
  Extract<CalendarProps, { mode: T; required?: false }>, "mode" | "selected" | "onSelect" | "required" | "autoFocus"
>;

interface DatePickerBaseProps {
  label?: string;
  placeholder?: string;
  className?: string;
  disabled?: boolean;
  formatLocale?: string;
  portalProps?: ComponentProps<typeof PopoverPopup>["portalProps"];
}

export interface SingleDatePickerProps extends DatePickerBaseProps {
  mode?: "single";
  value?: Date;
  defaultValue?: Date;
  onValueChange?: (value: Date | undefined) => void;
  calendarProps?: PickerCalendarProps<"single">;
}

export interface RangeDatePickerProps extends DatePickerBaseProps {
  mode: "range";
  value?: DateRange;
  defaultValue?: DateRange;
  onValueChange?: (value: DateRange | undefined) => void;
  /** The default minimum is one night, so the picker waits for an end date. */
  calendarProps?: PickerCalendarProps<"range">;
}

export type DatePickerProps = SingleDatePickerProps | RangeDatePickerProps;

export function formatDatePickerValue(value: Date | DateRange | undefined, locale = "zh-CN", timeZone?: string): string {
  const formatter = new Intl.DateTimeFormat(locale, { dateStyle: "medium", timeZone });
  if (value instanceof Date) return formatter.format(value);
  if (!value?.from) return value?.to ? formatter.format(value.to) : "";
  const start = formatter.format(value.from);
  return value.to ? `${start} – ${formatter.format(value.to)}` : start;
}

/** DatePicker uses the scoped COSS popover for collision handling and focus return. */
export function DatePicker(props: DatePickerProps): ReactElement {
  const { className, disabled, formatLocale, portalProps } = props;
  const range = props.mode === "range";
  const label = props.label ?? (range ? "日期范围" : "日期");
  const placeholder = props.placeholder ?? (range ? "选择日期范围" : "选择日期");
  const controlled = "value" in props;
  const [value, setValue] = useState<Date | DateRange | undefined>(props.defaultValue);
  const [open, setOpen] = useState(false);
  const calendarRef = useRef<HTMLDivElement>(null);
  const selection = controlled ? props.value : value;
  const formatted = formatDatePickerValue(selection, formatLocale, props.calendarProps?.timeZone);
  const sharedCalendarProps = {
    defaultMonth: selection instanceof Date ? selection : selection?.from ?? selection?.to,
  };

  return (
    <Popover open={open} onOpenChange={setOpen}>
      <PopoverTrigger
        disabled={disabled}
        aria-label={`${label} · ${formatted || placeholder}`}
        render={<Button variant="outline" className={cn("justify-start hover:bg-accent data-pressed:bg-accent", className)} />}
      >
        <CalendarDays aria-hidden="true" />
        <span className={cn("tabular-nums", !formatted && "text-placeholder-foreground")}>{formatted || placeholder}</span>
      </PopoverTrigger>
      <PopoverPopup
        ref={calendarRef}
        aria-label={label}
        align="start"
        className="min-w-0"
        portalProps={portalProps}
        initialFocus={() => calendarRef.current?.querySelector<HTMLElement>('button[tabindex="0"]') ?? true}
      >
        {range ? (
          <Calendar
            {...sharedCalendarProps}
            min={1}
            {...props.calendarProps}
            mode="range"
            selected={selection instanceof Date ? undefined : selection}
            onSelect={(next) => {
              if (!controlled) setValue(next);
              props.onValueChange?.(next);
              if (next?.from && next.to) setOpen(false);
            }}
          />
        ) : (
          <Calendar
            {...sharedCalendarProps}
            {...props.calendarProps}
            mode="single"
            selected={selection instanceof Date ? selection : undefined}
            onSelect={(next) => {
              if (!controlled) setValue(next);
              props.onValueChange?.(next);
              setOpen(false);
            }}
          />
        )}
      </PopoverPopup>
    </Popover>
  );
}
