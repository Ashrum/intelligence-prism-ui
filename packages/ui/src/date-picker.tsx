"use client";

import { useContext, useId, useRef, useState, type ComponentProps, type ReactElement } from "react";
import type { DateRange, DayPickerProps } from "react-day-picker";
import { zhCN } from "react-day-picker/locale";
import { cn } from "./cn.js";
import { Button } from "./coss/button.js";
import { Calendar as CossCalendar } from "./coss/calendar.js";
import { FieldControl, FieldReadOnlyContext } from "./coss/field.js";
import { Popover, PopoverPopup, PopoverTrigger } from "./coss/popover.js";
import { getDatePickerConstraints } from "./date-picker-constraints.js";
import { CalendarDays } from "./icons.js";

export type { DateRange } from "react-day-picker";

export type CalendarProps = Extract<DayPickerProps, { mode: "single" | "range" }>;

const calendarFocus = "focus-visible:ring-[length:var(--ole-border-focus-ring-width)] focus-visible:ring-ring forced-colors:focus-visible:outline-solid forced-colors:focus-visible:outline-2 forced-colors:focus-visible:outline-[Highlight]";
const presetButtonClassName = "max-w-full whitespace-normal wrap-anywhere";

export function Calendar({ locale = zhCN, weekStartsOn = 1, className, classNames, labels, lang, ...props }: CalendarProps): ReactElement {
  const navigationLabels = locale.code === "zh-CN" ? {
    labelNav: () => "月份导航",
    labelPrevious: () => "上个月",
    labelNext: () => "下个月",
  } : undefined;
  return (
    <CossCalendar
      {...props}
      animate={false}
      locale={locale}
      lang={lang ?? locale.code}
      weekStartsOn={weekStartsOn}
      className={cn("max-w-full tabular-nums", className)}
      classNames={{
        ...classNames,
        button_next: cn(calendarFocus, classNames?.button_next),
        button_previous: cn(calendarFocus, classNames?.button_previous),
        day_button: cn(calendarFocus, "forced-colors:in-data-selected:outline forced-colors:in-data-selected:outline-[Highlight]", classNames?.day_button),
      }}
      labels={{ ...navigationLabels, ...labels }}
    />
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
          "max-w-full justify-start text-left aria-invalid:border-field-invalid",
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
          // The calendar sets the popup width. The actions can grow vertically as labels wrap.
          <div className="mt-2 flex flex-wrap items-center gap-1 border-t border-border pt-2 [contain:inline-size]">
            {singlePresets?.map((preset) => (
              <Button key={preset.id} type="button" variant="ghost" size="sm" className={presetButtonClassName}
                disabled={constraints.isDisabled(preset.value)} onClick={() => changeDate(preset.value)}>{preset.label}</Button>
            ))}
            {rangePresets?.map((preset) => (
              <Button key={preset.id} type="button" variant="ghost" size="sm" className={presetButtonClassName}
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
