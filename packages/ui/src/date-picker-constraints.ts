import {
  DateLib, TZDate, dateMatchModifiers, rangeContainsModifiers,
  type DateRange, type DayPickerProps, type Matcher,
} from "react-day-picker";

type DateBounds = Pick<DayPickerProps,
  "startMonth" | "endMonth" | "fromMonth" | "toMonth" | "fromDate" | "toDate" |
  "fromYear" | "toYear" | "disabled" | "hidden" | "timeZone" | "dateLib"
>;

export function getDatePickerConstraints(props: DateBounds = {}) {
  const dates = new DateLib({ timeZone: props.timeZone }, props.dateLib);
  const inZone = (day: Date) => props.timeZone ? new TZDate(day, props.timeZone) : day;
  const matchers: Matcher[] = [props.disabled, props.hidden].flatMap((matcher) =>
    matcher === undefined ? [] : Array.isArray(matcher) ? matcher : [matcher]);

  const firstMonth = props.startMonth ?? props.fromMonth;
  const lastMonth = props.endMonth ?? props.toMonth;
  if (firstMonth) matchers.push({ before: dates.startOfMonth(inZone(firstMonth)) });
  else if (props.fromYear != null) matchers.push({ before: dates.newDate(props.fromYear, 0, 1) });
  if (lastMonth) matchers.push({ after: dates.endOfMonth(inZone(lastMonth)) });
  else if (props.toYear != null) matchers.push({ after: dates.newDate(props.toYear, 11, 31) });
  if (props.fromDate) matchers.push({ before: inZone(props.fromDate) });
  if (props.toDate) matchers.push({ after: inZone(props.toDate) });

  function isDisabled(day: Date): boolean {
    return !Number.isFinite(day.getTime()) || dateMatchModifiers(inZone(day), matchers, dates);
  }

  function allowsRange(range: DateRange, min = 1, max = 0): boolean {
    if (!range.from || !range.to || isDisabled(range.from) || isDisabled(range.to)) return false;
    const from = inZone(range.from);
    const to = inZone(range.to);
    const nights = dates.differenceInCalendarDays(to, from);
    return nights >= min && (max <= 0 || nights <= max)
      && !rangeContainsModifiers({ from, to }, matchers, dates);
  }

  // Share bounds and the original matcher semantics with DayPicker's range selection.
  return { isDisabled, allowsRange, matchers };
}
