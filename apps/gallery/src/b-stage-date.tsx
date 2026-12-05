import { useEffect, useId, useRef, useState } from "react";
import {
  Button, DatePicker, DateRangePicker, Field, FieldDescription, FieldError, FieldLabel, Input,
  Popover, PopoverPopup, PopoverTrigger, PortalScope, ToggleGroup, ToggleGroupItem, type DateRange,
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
const calendar = {
  today,
  defaultMonth: today,
  showOutsideDays: false,
  className: "b-stage-date-calendar",
  classNames: {
    month: "b-stage-date-month",
    month_grid: "b-stage-date-month-grid",
  },
  formatters: {
    formatCaption: (month: Date) => `${month.getFullYear()} 年 ${month.getMonth() + 1} 月`,
  },
};
const minHeight = 224;

export default function DateStage({ state }: { state: string }) {
  const error = state === "error";
  const disabled = state === "disabled";
  const triggerId = `b-stage-date-${useId()}`;
  const hintId = `${triggerId}-hint`;
  const canvas = useRef<HTMLDivElement>(null);
  const [portal, setPortal] = useState<HTMLDivElement | null>(null);
  const [mode, setMode] = useState<"single" | "range">("single");
  const [date, setDate] = useState<Date | undefined>(() => error ? undefined : examDate);
  const [range, setRange] = useState<DateRange>();
  const [open, setOpen] = useState(state === "open");
  const [height, setHeight] = useState(minHeight);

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

  const isRange = mode === "range";
  const pickerProps = {
    id: triggerId,
    label: "考试日期",
    "aria-describedby": hintId,
    open: open && portal !== null,
    onOpenChange: setOpen,
    clearable: true,
    className: "w-full",
  };

  return (
    <div data-date-stage="" data-ole-density="compact" className="b-stage-date">
      <PortalScope container={portal} oleContext="paperForcedLight" oleDensity="compact">
        <div ref={canvas} className="b-stage-date-surface" style={{ minHeight: height }}>
          <div data-stage-specimen="" className="b-stage-date-specimen">
            <Field className="b-stage-date-primary" disabled={disabled} invalid={error}>
              <div className="b-stage-date-field-head">
                <FieldLabel>考试日期</FieldLabel>
                <ToggleGroup className="b-stage-date-mode" aria-label="日期选择模式" size="sm"
                  disabled={disabled} value={[mode]} onValueChange={([next]) => {
                    if ((next === "single" || next === "range") && next !== mode) {
                      setOpen(false);
                      setMode(next);
                    }
                  }}>
                  <ToggleGroupItem value="single">单日</ToggleGroupItem>
                  <ToggleGroupItem value="range">范围</ToggleGroupItem>
                </ToggleGroup>
              </div>
              <div className="b-stage-date-paper" data-ole-context="paperForcedLight">
                {isRange
                  ? <DateRangePicker {...pickerProps} value={range} onValueChange={setRange}
                      presets={rangePresets} calendarProps={{ ...calendar, disabled: [{ before: today }, blocked] }} />
                  : <DatePicker {...pickerProps} value={date} onValueChange={setDate}
                      presets={singlePresets} calendarProps={{ ...calendar, disabled: { before: today } }} />}
              </div>
              <FieldDescription id={hintId}>
                {disabled ? "当前日程已锁定，无法修改日期。"
                  : isRange ? "选择开始与结束日期。"
                  : error ? "请选择今天或之后的考试日期。"
                  : "支持方向键、Home/End、PgUp/PgDn，按 Esc 归还焦点，点击空白处关闭。"}
              </FieldDescription>
              <FieldError match={error}>{isRange ? "请选择可用的考试日期范围。" : "请选择有效的考试日期。"}</FieldError>
            </Field>
            {error && <Field readOnly className="b-stage-date-confirmed">
              <FieldLabel>已确认日期</FieldLabel>
              <DatePicker value={today} />
              <FieldDescription>已确认日期为只读。</FieldDescription>
            </Field>}
          </div>
          <div className="b-stage-date-tools">
            <Field className="b-stage-date-note">
              <FieldLabel className="sr-only">备注</FieldLabel>
              <Input size="sm" placeholder="备注（选填）" />
            </Field>
            <Popover>
              <PopoverTrigger render={<Button variant="ghost" size="xs" />}>更多日期选项</PopoverTrigger>
              <PopoverPopup align="start" aria-label="更多日期选项">
                <DatePicker label="补考日期" calendarProps={{ today, defaultMonth: today }} />
              </PopoverPopup>
            </Popover>
          </div>
        </div>
        <div ref={setPortal} data-date-stage-portal="" className="b-stage-date-portal"
          data-ole-context="paperForcedLight" data-ole-density="compact" />
      </PortalScope>
    </div>
  );
}
