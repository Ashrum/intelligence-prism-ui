import { useEffect, useId, useRef, useState } from "react";
import {
  Button, DatePicker, DateRangePicker, Field, FieldDescription, FieldError, FieldLabel, Input,
  Popover, PopoverPopup, PopoverTrigger, PortalScope, type DateRange,
} from "@ole/ui";
import "./b-stage-date.css";

const demoDate = (day: number) => new Date(2026, 11, day);
const today = demoDate(5);
const examDate = demoDate(10);
const blocked = demoDate(12);
const singlePresets = [
  { id: "today", label: "今天", value: today },
  { id: "next-week", label: "下周", value: demoDate(12) },
  { id: "month-end", label: "本月末", value: demoDate(31) },
];
const rangePresets = [
  { id: "week", label: "接下来一周", value: { from: today, to: demoDate(11) } },
  { id: "month-end", label: "月底两天", value: { from: demoDate(30), to: demoDate(31) } },
  { id: "blocked-week", label: "周末（含停用日）", value: { from: demoDate(11), to: demoDate(13) } },
];
const formatMonth = (month: Date) => `${month.getFullYear()} 年 ${month.getMonth() + 1} 月`;
const calendar = {
  today,
  defaultMonth: today,
  formatters: { formatCaption: formatMonth },
  labels: { labelGrid: formatMonth },
};
const specimenCalendar = {
  ...calendar,
  className: "sm:[--cell-size:var(--b-stage-date-cell-size)]",
};
const minHeight = 224;

export default function DateStage({ state }: { state: string }) {
  const disabled = state === "disabled";
  const related = state === "related";
  const isRange = state === "range" || related;
  const paperContext = related ? "paperForcedLight" : undefined;
  const triggerId = `b-stage-date-${useId()}`;
  const hintId = `${triggerId}-hint`;
  const canvas = useRef<HTMLDivElement>(null);
  const [portal, setPortal] = useState<HTMLDivElement | null>(null);
  const [date, setDate] = useState<Date | undefined>(() => state === "error" ? undefined : examDate);
  const [range, setRange] = useState<DateRange>();
  const [open, setOpen] = useState(state === "open");
  const [height, setHeight] = useState(minHeight);
  const error = state === "error" && !date;

  useEffect(() => {
    const surface = canvas.current;
    if (!surface || !portal) return;
    let frame: number | undefined;
    const popupResize = new ResizeObserver(schedule);
    const tracked = new Set<HTMLElement>();
    function measure() {
      frame = undefined;
      const popups = Array.from(portal!.querySelectorAll<HTMLElement>(
        '[data-slot="popover-popup"]:not([data-ending-style])',
      )).filter((el) => el.getClientRects().length > 0);
      for (const popup of tracked) if (!popups.includes(popup)) {
        popupResize.unobserve(popup);
        tracked.delete(popup);
      }
      for (const popup of popups) if (!tracked.has(popup)) {
        popupResize.observe(popup);
        tracked.add(popup);
      }
      const top = surface!.getBoundingClientRect().top;
      const required = Math.max(minHeight, ...popups.map((popup) => Math.ceil(popup.getBoundingClientRect().bottom - top + 64)));
      setHeight(required);
    }
    function schedule() {
      if (frame === undefined) frame = requestAnimationFrame(measure);
    }
    const popups = new MutationObserver(schedule);
    popups.observe(portal, { childList: true, subtree: true, attributes: true });
    window.addEventListener("scroll", schedule, { passive: true, capture: true });
    window.addEventListener("resize", schedule);
    popupResize.observe(surface);
    schedule();
    return () => {
      popupResize.disconnect();
      popups.disconnect();
      window.removeEventListener("scroll", schedule, true);
      window.removeEventListener("resize", schedule);
      if (frame !== undefined) cancelAnimationFrame(frame);
    };
  }, [portal]);

  const label = isRange ? "考试日期范围" : "考试日期";
  const help = disabled ? "当前日程已锁定，无法修改日期。"
    : isRange ? "先选开始日期，再选结束日期。"
    : error ? "考试日期为必填项。"
    : "用方向键移动，Home/End 跳到周首或周末，PgUp/PgDn 翻月。按 Esc 或点击空白处关闭。";
  const hintClassName = open ? "sr-only" : undefined;
  const pickerProps = {
    id: triggerId,
    label,
    "aria-describedby": hintId,
    open: open && portal !== null,
    onOpenChange: setOpen,
    clearable: true,
    className: "w-full",
  };

  return (
    <div data-date-stage="" data-ole-context={paperContext}>
      <PortalScope container={portal} oleContext={paperContext}>
        <div ref={canvas} className="b-stage-date-surface" style={{ minHeight: height }}>
          {related && <div className="b-stage-date-related">
            <Field readOnly className="b-stage-date-field">
              <FieldLabel>已确认日期</FieldLabel>
              <DatePicker value={today} className="w-full" />
            </Field>
            <div className="b-stage-date-tools">
              <Field className="b-stage-date-note">
                <FieldLabel className="sr-only">备注</FieldLabel>
                <Input size="sm" placeholder="备注（选填）" />
              </Field>
              <Popover>
                <PopoverTrigger render={<Button variant="ghost" size="sm" />}>更多日期选项</PopoverTrigger>
                <PopoverPopup align="start" aria-label="更多日期选项">
                  <DatePicker label="补考日期" calendarProps={calendar} />
                </PopoverPopup>
              </Popover>
            </div>
          </div>}
          <div data-stage-specimen="" className="b-stage-date-specimen">
            <Field className="b-stage-date-field" disabled={disabled} invalid={error}>
              <FieldLabel>{label}</FieldLabel>
              {isRange
                ? <DateRangePicker {...pickerProps} value={range} onValueChange={setRange}
                    presets={rangePresets} calendarProps={{ ...specimenCalendar, disabled: [{ before: today }, blocked] }} />
                : <DatePicker {...pickerProps} value={date} onValueChange={setDate}
                    presets={singlePresets} calendarProps={{ ...specimenCalendar, disabled: { before: today } }} />}
              <FieldDescription className={error ? "sr-only" : hintClassName} id={hintId}>
                {help}
              </FieldDescription>
              <FieldError className={hintClassName} match={error}>请选择今天或之后的考试日期。</FieldError>
            </Field>
          </div>
        </div>
        <div ref={setPortal} data-date-stage-portal="" />
      </PortalScope>
    </div>
  );
}
