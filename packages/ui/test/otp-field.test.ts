import assert from "node:assert/strict";
import { test } from "node:test";
import { createElement as h } from "react";
import { renderToStaticMarkup } from "react-dom/server";
import { OTPField, OTPFieldGroup, OTPFieldInput, OTPFieldSeparator } from "@ole/ui";

test("OTPField exports grouped numeric slots and one normalized form value", () => {
  const group = (length: number) => h(OTPFieldGroup, null, ...Array.from({ length }, () => h(OTPFieldInput)));
  const html = renderToStaticMarkup(h(OTPField, {
    name: "date", length: 8, defaultValue: "a20-2612-24", "aria-invalid": true,
  }, group(4), h(OTPFieldSeparator), group(2), h(OTPFieldSeparator), group(2)));
  assert.equal(html.match(/data-slot="otp-field-group"/g)?.length, 3);
  assert.equal(html.match(/data-slot="otp-field-separator"/g)?.length, 2);
  const slots = html.match(/<input[^>]*data-slot="otp-field-input"[^>]*>/g) ?? [];
  assert.equal(slots.length, 8);
  for (const slot of slots) {
    assert.match(slot, /inputMode="numeric"/);
    assert.match(slot, /tabular-nums/);
    assert.match(slot, /aria-invalid="true"/);
  }
  assert.equal(slots.map(slot => slot.match(/value="(\d)"/)?.[1]).join(""), "20261224");
  assert.equal(html.match(/name="date"/g)?.length, 1);
  assert.match(html, /name="date"[^>]*value="20261224"/);
});
