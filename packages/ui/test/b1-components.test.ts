import assert from "node:assert/strict";
import { test } from "node:test";
import { createElement } from "react";
import { renderToStaticMarkup } from "react-dom/server";
import { AiStateChip, DateRangePicker, Field, FieldLabel, FormWizard, PrismRulerShell, RulerSheet } from "@ole/ui";
import { AiStateChip as ScopedAiStateChip } from "@ole/ui/ai";
import { CalendarDays } from "@ole/ui/icons";
import { getDatePickerConstraints } from "../dist/date-picker-constraints.js";

const day = (date: number) => new Date(2026, 11, date);

test("picker presets share inclusive day bounds, blocked dates, and minimum/maximum stays", () => {
  const limits = getDatePickerConstraints({ fromDate: day(2), toDate: day(29), disabled: day(12) });
  assert.equal(limits.isDisabled(day(1)), true);
  assert.equal(limits.isDisabled(day(2)), false);
  assert.equal(limits.isDisabled(day(12)), true);
  assert.equal(limits.isDisabled(day(30)), true);
  assert.equal(limits.allowsRange({ from: day(2), to: day(3) }), true);
  assert.equal(limits.allowsRange({ from: day(10), to: day(13) }), false);
  assert.equal(limits.allowsRange({ from: day(10), to: day(10) }), false);
  assert.equal(limits.allowsRange({ from: day(10), to: day(10) }, 0), true);
  assert.equal(limits.allowsRange({ from: day(14), to: day(20) }, 1, 3), false);
  assert.equal(limits.allowsRange({ from: day(14), to: day(13) }, 0), false);
});

test("picker range nights use the calendar time zone across daylight saving changes", () => {
  const match = getDatePickerConstraints({ timeZone: "America/Los_Angeles", disabled: { dayOfWeek: [0] } });
  const range = { from: new Date("2026-03-08T07:00:00Z"), to: new Date("2026-03-09T06:30:00Z") };
  assert.equal(match.allowsRange(range), false);
  const available = getDatePickerConstraints({ timeZone: "America/Los_Angeles" });
  assert.equal(available.allowsRange(range, 1, 1), true);
});

test("explicit undefined stays controlled and Field readonly/invalid reach the native trigger", () => {
  const html = renderToStaticMarkup(createElement(Field, { readOnly: true, invalid: true },
    createElement(FieldLabel, null, "已确认日期"),
    createElement(DateRangePicker, { id: "exam-date", defaultValue: { from: day(3), to: day(4) }, value: undefined }),
  ));
  const labelTarget = html.match(/<label[^>]+\sfor="([^"]+)"/)?.[1];
  const buttonId = html.match(/<button[^>]+\sid="([^"]+)"/)?.[1];
  assert.ok(labelTarget);
  assert.equal(buttonId, labelTarget);
  assert.match(html, /aria-invalid="true"/);
  assert.match(html, /data-readonly="true"/);
  assert.match(html, /选择日期范围/);
  assert.doesNotMatch(html, /12月3日/);
});

test("public icon and state exports preserve decoration and component identity", () => {
  const html = renderToStaticMarkup(createElement(CalendarDays, { size: 20 }));
  assert.match(html, /stroke="currentColor"/);
  assert.match(html, /stroke-width="1.75"/);
  assert.match(html, /aria-hidden="true"/);
  assert.equal(AiStateChip, ScopedAiStateChip);
});

test("FormWizard uses restored stable step IDs and isolates the new ruler's markup", () => {
  const wizard = renderToStaticMarkup(createElement(FormWizard, {
    label: "步骤", defaultValues: {}, defaultStep: "scope",
    steps: [{ id: "info", label: "信息", render: () => "Info" }, { id: "scope", label: "范围", render: () => "Scope" }],
  }));
  assert.match(wizard, /data-step="scope"/);
  assert.match(wizard, /data-state="done"/);
  assert.doesNotMatch(wizard, />Info</);
  const ruler = renderToStaticMarkup(createElement(RulerSheet, null, "画布"));
  const oldShell = renderToStaticMarkup(createElement(PrismRulerShell, null, "画布"));
  assert.match(ruler, /data-slot="ruler-sheet-top"/);
  assert.match(ruler, /data-slot="ruler-sheet-left"/);
  assert.doesNotMatch(oldShell, /ole-ruler-sheet/);
});
