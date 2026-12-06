import { useEffect, useId, useRef, useState } from "react";
import {
  Button, DatePicker, DateRangePicker, Field, FieldDescription, FieldError, FieldLabel, Input,
  Popover, PopoverPopup, PopoverTrigger, PortalScope, type DateRange,
} from "@ole/ui";
import { ChevronDown } from "lucide-react";
import "./b-stage-date.css";

const demoDate = (day: number) => new Date(2026, 11, day);
const today = demoDate(5);
const examDate = demoDate(10);
const blocked = demoDate(12);
const examRange = { from: today, to: demoDate(11) };
const singlePresets = [
  { id: "today", label: "今天", value: today },
  { id: "next-week", label: "下周", value: demoDate(12) },
  { id: "month-end", label: "本月末", value: demoDate(31) },
];
const rangePresets = [
  { id: "week", label: "未来一周", value: examRange },
  { id: "month-end", label: "月底两天", value: { from: demoDate(30), to: demoDate(31) } },
  { id: "blocked-week", label: "含停用日", value: { from: demoDate(11), to: demoDate(13) } },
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
  className: "b-stage-date-calendar",
};

export default function DateStage({ state }: { state: string }) {
  const disabled = state === "disabled";
  const related = state === "related";
  const isRange = state === "range" || related;
  const paperContext = related ? "paperForcedLight" : undefined;
  const triggerId = `b-stage-date-${useId()}`;
  const hintId = `${triggerId}-hint`;
  const field = useRef<HTMLDivElement>(null);
  const [portal, setPortal] = useState<HTMLDivElement | null>(null);
  const [date, setDate] = useState<Date | undefined>(() => state === "error" ? undefined : examDate);
  const [range, setRange] = useState<DateRange | undefined>(() => state === "range" ? examRange : undefined);
  const [makeupDate, setMakeupDate] = useState<Date>();
  const [open, setOpen] = useState(state === "open" || state === "range");
  const [popupSpace, setPopupSpace] = useState(0);
  const error = state === "error" && !date;

  useEffect(() => {
    const anchor = field.current;
    const host = portal;
    if (!anchor || !host) return;
    let frame: number | undefined;
    const resize = new ResizeObserver(schedule);
    const tracked = new Set<HTMLElement>();
    const measure = () => {
      frame = undefined;
      const positioners = Array.from(host.querySelectorAll<HTMLElement>('[data-slot="popover-positioner"][data-open]'));
      for (const positioner of tracked) if (!positioners.includes(positioner)) {
        resize.unobserve(positioner);
        tracked.delete(positioner);
      }
      for (const positioner of positioners) if (!tracked.has(positioner)) {
        resize.observe(positioner);
        tracked.add(positioner);
      }
      // Reserve the open layers below the field using their layout bounds.
      const fieldBottom = anchor.getBoundingClientRect().bottom;
      const popupBottom = Math.max(fieldBottom, ...positioners
        .filter((positioner) => positioner.style.opacity !== "0")
        .map((positioner) => positioner.getBoundingClientRect().bottom));
      setPopupSpace(Math.ceil(popupBottom - fieldBottom));
    };
    function schedule() {
      if (frame === undefined) frame = requestAnimationFrame(measure);
    }
    const changes = new MutationObserver(schedule);
    changes.observe(host, {
      childList: true, subtree: true, attributes: true,
      attributeFilter: ["data-open", "style"],
    });
    resize.observe(anchor);
    schedule();
    return () => {
      resize.disconnect();
      changes.disconnect();
      if (frame !== undefined) cancelAnimationFrame(frame);
    };
  }, [portal]);

  const label = isRange ? "考试日期范围" : "考试日期";
  const help = disabled ? "当前日程已锁定，无法修改日期。"
    : isRange ? "先选开始日期，再选结束日期。清除后可以重新选择。"
    : error ? "考试日期为必填项。"
    : "用方向键移动，按 Esc 关闭日历。";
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
        <div className="b-stage-date-surface">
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
                <PopoverTrigger render={<Button variant="ghost" size="sm" className="group/date-options aria-expanded:bg-accent" />}>
                  更多日期选项 <ChevronDown aria-hidden="true" className="group-aria-expanded/date-options:rotate-180" />
                </PopoverTrigger>
                <PopoverPopup align="end" aria-label="更多日期选项" className="b-stage-date-more-popup">
                  <Field className="b-stage-date-field">
                    <FieldLabel>补考日期</FieldLabel>
                    <DatePicker label="补考日期" value={makeupDate} onValueChange={setMakeupDate}
                      className="w-full" calendarProps={calendar} />
                  </Field>
                </PopoverPopup>
              </Popover>
            </div>
          </div>}
          <div data-stage-specimen="" className="b-stage-date-specimen" style={{ paddingBlockEnd: popupSpace }}>
            <Field ref={field} className="b-stage-date-field" disabled={disabled} invalid={error}>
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
