import assert from "node:assert/strict";
import { test } from "node:test";
import { createElement } from "react";
import { renderToStaticMarkup } from "react-dom/server";
import { Stepper, type StepperProps } from "@ole/ui";

const props: StepperProps = {
  label: "过程导航", value: "scope", steps: [
    { id: "start", label: "起始", state: "done", selectable: true },
    { id: "scope", label: "范围", state: "error" },
    { id: "finish", label: "提交", state: "upcoming" },
  ],
};
const render = (extra: Partial<StepperProps> = {}) => renderToStaticMarkup(createElement(Stepper, { ...props, ...extra }));

test("static vertical Stepper names the navigation and the host-selected step without rendering buttons", () => {
  const html = render({ orientation: "vertical" });
  assert.match(html, /<nav aria-label="过程导航"/);
  assert.equal((html.match(/aria-current="step"/g) ?? []).length, 1);
  assert.match(html, /aria-current="step" data-state="error"/);
  assert.match(html, /当前步骤 · 需要处理/);
  assert.match(html, /已完成/);
  assert.doesNotMatch(html, /<button|auto-fit/);
  assert.match(render({ orientation: "horizontal" }), /auto-fit/);
});

test("an unknown step and an empty workflow never create an implicit current or completed step", () => {
  const html = render({ value: "retired" });
  assert.doesNotMatch(html, /aria-current=/);
  assert.equal((html.match(/data-state="done"/g) ?? []).length, 1);
  assert.doesNotMatch(render({ steps: [] }), /<li|aria-current=/);
});

test("interactive Stepper respects explicit eligibility and leaves completed read-only steps locked", () => {
  const html = render({ onValueChange: () => assert.fail("Rendering must preserve the host step"), steps: props.steps.map((step) => ({ ...step, selectable: false })) });
  const buttons = html.match(/<button\b[^>]*>/g) ?? [];
  assert.equal(buttons.length, 3);
  assert.match(buttons[0]!, /\sdisabled=""/);
  assert.doesNotMatch(buttons[1]!, /\s(?:aria-disabled|disabled)=/);
  assert.match(buttons[2]!, /\sdisabled=""/);
});
