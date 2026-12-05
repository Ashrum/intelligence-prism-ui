import { useEffect, useId, useRef, useState } from "react";
import {
  Button, DatePicker, DateRangePicker, Field, FieldDescription, FieldError, FieldLabel, Input,
  Popover, PopoverPopup, PopoverTrigger, PortalScope, type DateRange,
} from "@ole/ui";

const demoDate = (day: number) => new Date(2026, 11, day);
const today = demoDate(5);
const blocked = demoDate(12);
const presets = [
  { id: "week", label: "接下来一周", value: { from: today, to: demoDate(11) } },
  { id: "month-end", label: "月底两天", value: { from: demoDate(30), to: demoDate(31) } },
  { id: "blocked-week", label: "周末（含停用日）", value: { from: demoDate(11), to: demoDate(13) } },
];
const minHeight = 224;

export default function DateStage({ state }: { state: string }) {
  const error = state === "error";
  const triggerId = `b-stage-date-${useId()}`;
  const hintId = `${triggerId}-hint`;
  const canvas = useRef<HTMLDivElement>(null);
  const [portal, setPortal] = useState<HTMLDivElement | null>(null);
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

  return (
    <div data-date-stage="" data-ole-context="paperForcedLight" data-ole-density="compact"
      className="rounded-md border border-border bg-card text-foreground">
      <PortalScope container={portal} oleContext="paperForcedLight" oleDensity="compact">
          <div ref={canvas} className="flex min-w-0 items-start justify-center px-3 pt-6 pb-8 sm:px-8 sm:pt-8"
            style={{ minHeight: height }}>
            <div className="grid w-full max-w-sm gap-4">
              <Field>
                <FieldLabel>备注</FieldLabel>
                <Input placeholder="输入备注" />
              </Field>
              <Field disabled={state === "disabled"} invalid={error}>
                <FieldLabel>考试日期范围</FieldLabel>
                <DateRangePicker id={triggerId} aria-describedby={hintId} value={range} open={open && portal !== null} onOpenChange={setOpen} onValueChange={setRange}
                  presets={presets} clearable className="w-full"
                  calendarProps={{ today, defaultMonth: today, disabled: blocked }} />
                <FieldDescription id={hintId}>选择开始与结束日期。</FieldDescription>
                <FieldError match={error}>请选择可用的考试日期范围。</FieldError>
              </Field>
              {error && <Field readOnly>
                <FieldLabel>已确认日期</FieldLabel>
                <DatePicker value={today} />
                <FieldDescription>已确认日期为只读。</FieldDescription>
              </Field>}
              <div>
                <Popover>
                  <PopoverTrigger render={<Button variant="ghost" size="sm" />}>更多日期选项</PopoverTrigger>
                  <PopoverPopup align="start" aria-label="更多日期选项">
                    <DatePicker label="补考日期" calendarProps={{ today, defaultMonth: today }} />
                  </PopoverPopup>
                </Popover>
              </div>
            </div>
          </div>
        <div ref={setPortal} data-date-stage-portal="" />
      </PortalScope>
    </div>
  );
}
