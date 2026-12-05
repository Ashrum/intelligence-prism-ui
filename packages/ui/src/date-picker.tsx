"use client";

import { useContext, useId, useRef, useState, type ComponentProps, type ReactElement } from "react";
import { DayPicker, type ClassNames, type DateRange, type DayPickerProps } from "react-day-picker";
import { zhCN } from "react-day-picker/locale";
import { cn } from "./cn.js";
import { Button } from "./coss/button.js";
import { FieldControl, FieldReadOnlyContext } from "./coss/field.js";
import { Popover, PopoverPopup, PopoverTrigger } from "./coss/popover.js";
import { getDatePickerConstraints } from "./date-picker-constraints.js";
import { CalendarDays, ChevronLeft, ChevronRight, ChevronsUpDown } from "./icons.js";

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

export interface DatePickerPreset<Value> {
  id: string;
  label: string;
  value: Value;
}

interface DatePickerBaseProps {
  label?: string;
  placeholder?: string;
  className?: string;
  id?: string;
  disabled?: boolean;
  invalid?: boolean;
  readOnly?: boolean;
  "aria-describedby"?: string;
  clearable?: boolean;
  open?: boolean;
  defaultOpen?: boolean;
  onOpenChange?: (open: boolean) => void;
  formatLocale?: string;
  portalProps?: ComponentProps<typeof PopoverPopup>["portalProps"];
}

export interface SingleDatePickerProps extends DatePickerBaseProps {
  mode?: "single";
  value?: Date;
  defaultValue?: Date;
  onValueChange?: (value: Date | undefined) => void;
  calendarProps?: PickerCalendarProps<"single">;
  presets?: readonly DatePickerPreset<Date>[];
}

export interface RangeDatePickerProps extends DatePickerBaseProps {
  mode: "range";
  value?: DateRange;
  defaultValue?: DateRange;
  onValueChange?: (value: DateRange | undefined) => void;
  /** The default minimum is one night, so the picker waits for an end date. */
  calendarProps?: PickerCalendarProps<"range">;
  presets?: readonly DatePickerPreset<DateRange>[];
}

export type DatePickerProps = SingleDatePickerProps | RangeDatePickerProps;
export type DateRangePickerProps = Omit<RangeDatePickerProps, "mode">;

export function formatDatePickerValue(value: Date | DateRange | undefined, locale = "zh-CN", timeZone?: string): string {
  const formatter = new Intl.DateTimeFormat(locale, { dateStyle: "medium", timeZone });
  if (value instanceof Date) return formatter.format(value);
  if (!value?.from) return value?.to ? formatter.format(value.to) : "";
  const start = formatter.format(value.from);
  return value.to ? `${start} – ${formatter.format(value.to)}` : start;
}

/** DatePicker uses the scoped COSS popover for collision handling and focus return. */
export function DatePicker(props: DatePickerProps): ReactElement {
  const fieldReadOnly = useContext(FieldReadOnlyContext);
  const valueId = useId();
  const controlled = "value" in props;
  const [value, setValue] = useState<Date | DateRange | undefined>(props.defaultValue);
  const selection = controlled ? props.value : value;
  const formatted = formatDatePickerValue(selection, props.formatLocale, props.calendarProps?.timeZone);
  const readOnly = fieldReadOnly || !!props.readOnly;

  return (
    <FieldControl
      id={props.id}
      disabled={props.disabled}
      value={formatted}
      aria-describedby={props["aria-describedby"]?.trim().split(/\s+/).filter(Boolean).join(" ")}
      render={(fieldProps, fieldState) => (
        <DatePickerPopover
          fieldProps={fieldProps as ComponentProps<"button">}
          disabled={fieldState.disabled}
          invalid={props.invalid || fieldState.valid === false}
          readOnly={readOnly}
          picker={props}
          formatted={formatted}
          valueId={valueId}
          selection={selection}
          setSelection={(next) => { if (!controlled) setValue(next); }}
        />
      )}
    />
  );
}

function DatePickerPopover({ fieldProps, disabled, invalid, readOnly, picker, formatted, valueId, selection, setSelection }: {
  fieldProps: ComponentProps<"button">;
  disabled: boolean;
  invalid: boolean;
  readOnly: boolean;
  picker: DatePickerProps;
  formatted: string;
  valueId: string;
  selection: Date | DateRange | undefined;
  setSelection: (next: Date | DateRange | undefined) => void;
}) {
  const { className, portalProps } = picker;
  const range = picker.mode === "range";
  const label = picker.label ?? (range ? "日期范围" : "日期");
  const placeholder = picker.placeholder ?? (range ? "选择日期范围" : "选择日期");
  const [uncontrolledOpen, setUncontrolledOpen] = useState(picker.defaultOpen ?? false);
  const calendarRef = useRef<HTMLDivElement>(null);
  const open = picker.open ?? uncontrolledOpen;
  const constraints = getDatePickerConstraints(picker.calendarProps);
  const min = range ? picker.calendarProps?.min ?? 1 : 0;
  const max = range ? picker.calendarProps?.max : undefined;
  const selectedDay = selection instanceof Date ? selection : selection?.from ?? selection?.to;
  const defaultMonth = selectedDay ?? picker.calendarProps?.defaultMonth;
  const rangePresets = range ? picker.presets : undefined;
  const singlePresets = range ? undefined : picker.presets;
  const showActions = !!(picker.clearable || singlePresets?.length || rangePresets?.length);

  function changeOpen(next: boolean) {
    if (next === open || (next && (disabled || readOnly))) return;
    if (picker.open === undefined) setUncontrolledOpen(next);
    picker.onOpenChange?.(next);
  }

  function changeDate(next: Date | undefined) {
    if (picker.mode === "range" || disabled || readOnly || (next && constraints.isDisabled(next))) return;
    setSelection(next);
    picker.onValueChange?.(next);
    changeOpen(false);
  }

  function changeRange(next: DateRange | undefined) {
    if (picker.mode !== "range" || disabled || readOnly) return;
    if (next?.from && (next.to ? !constraints.allowsRange(next, min, max) : constraints.isDisabled(next.from))) return;
    setSelection(next);
    picker.onValueChange?.(next);
    if (!next || next.to) changeOpen(false);
  }

  return (
    <Popover open={!disabled && !readOnly && open} onOpenChange={changeOpen} triggerId={fieldProps.id}>
      <PopoverTrigger
        {...fieldProps}
        disabled={disabled}
        aria-disabled={readOnly || undefined}
        aria-invalid={invalid || undefined}
        aria-label={fieldProps["aria-labelledby"] ? undefined : `${label} · ${formatted || placeholder}`}
        aria-labelledby={fieldProps["aria-labelledby"] ? `${fieldProps["aria-labelledby"]} ${valueId}` : undefined}
        data-readonly={readOnly || undefined}
        data-date-picker-trigger=""
        onKeyDown={(event) => {
          fieldProps.onKeyDown?.(event);
          if (event.defaultPrevented || event.nativeEvent.isComposing || event.key !== "ArrowDown") return;
          event.preventDefault();
          if (!open && !readOnly) event.currentTarget.click();
        }}
        render={<Button variant="outline" className={cn(
          "max-w-full justify-start hover:bg-accent data-pressed:bg-accent aria-invalid:border-field-invalid",
          "data-readonly:aria-disabled:cursor-default data-readonly:aria-disabled:bg-card data-readonly:aria-disabled:text-foreground",
          className,
        )} />}
      >
        <CalendarDays />
        <span id={valueId} className={cn("min-w-0 truncate tabular-nums", !formatted && "text-placeholder-foreground")}>{formatted || placeholder}</span>
      </PopoverTrigger>
      <PopoverPopup
        ref={calendarRef}
        aria-label={label}
        align="start"
        className="min-w-0"
        sideOffset={6}
        portalProps={portalProps}
        initialFocus={(interaction) => interaction
          ? calendarRef.current?.querySelector<HTMLElement>('[data-slot="calendar"] [data-day] button[tabindex="0"]') ?? true
          : false}
      >
        {range ? (
          <Calendar
            {...picker.calendarProps}
            defaultMonth={defaultMonth}
            min={min}
            disabled={constraints.matchers}
            excludeDisabled
            mode="range"
            selected={selection instanceof Date ? undefined : selection}
            onSelect={changeRange}
          />
        ) : (
          <Calendar
            {...picker.calendarProps}
            defaultMonth={defaultMonth}
            disabled={constraints.matchers}
            mode="single"
            selected={selection instanceof Date ? selection : undefined}
            onSelect={changeDate}
          />
        )}
        {showActions && (
          <div className="mt-2 flex flex-wrap items-center gap-1 border-t border-border pt-2">
            {singlePresets?.map((preset) => (
              <Button key={preset.id} type="button" variant="ghost" size="sm"
                disabled={constraints.isDisabled(preset.value)} onClick={() => changeDate(preset.value)}>{preset.label}</Button>
            ))}
            {rangePresets?.map((preset) => (
              <Button key={preset.id} type="button" variant="ghost" size="sm"
                disabled={!constraints.allowsRange(preset.value, min, max)} onClick={() => changeRange(preset.value)}>{preset.label}</Button>
            ))}
            {picker.clearable && (
              <Button type="button" variant="ghost" size="sm" disabled={!selection}
                onClick={() => range ? changeRange(undefined) : changeDate(undefined)}>清除</Button>
            )}
          </div>
        )}
      </PopoverPopup>
    </Popover>
  );
}

export function DateRangePicker(props: DateRangePickerProps): ReactElement {
  return <DatePicker {...props} mode="range" />;
}
