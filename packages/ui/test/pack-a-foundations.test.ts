import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { test } from "node:test";
import { createElement } from "react";
import { renderToStaticMarkup } from "react-dom/server";
import {
  Button, Checkbox, Combobox, ComboboxChips, ComboboxChipsInput, ComboboxInput, Input,
  PrismRulerShell, Radio, RadioGroup, Select, SelectTrigger, Switch, Textarea, Toggle,
} from "@ole/ui";

const ruler = readFileSync(new URL("../styles/ruler.css", import.meta.url), "utf8");
const theme = readFileSync(new URL("../styles/theme-workbench.css", import.meta.url), "utf8");
const ringWidth = "ring-[length:var(--ole-border-focus-ring-width)]";
const ringOffset = "ring-offset-[length:var(--ole-border-focus-ring-offset)]";

function block(css: string, selector: string) {
  const start = css.indexOf(`${selector} {`);
  assert.notEqual(start, -1, `Missing CSS rule ${selector}`);
  const firstBrace = start + selector.length + 1;
  let depth = 1;
  for (let next = firstBrace + 1; next < css.length; next++) {
    if (css[next] === "{") depth++;
    if (css[next] === "}" && --depth === 0) return css.slice(firstBrace + 1, next).trim();
  }
  assert.fail(`Unclosed CSS rule ${selector}`);
}

function slotTag(html: string, slot: string) {
  const tag = html.match(new RegExp(`<[^>]+ data-slot="${slot}"[^>]*>`))?.[0];
  assert.ok(tag, `Missing slot ${slot}`);
  return tag;
}

function classes(tag: string) {
  return tag.match(/ class="([^"]*)"/)?.[1].split(" ") ?? [];
}

test("ruler mobile, top-only and full tiers have mutually exclusive query paths", () => {
  const containerSupport = block(ruler, "@supports (container-type: inline-size)");
  const fallback = block(ruler, "@supports not (container-type: inline-size)");
  assert.doesNotMatch(containerSupport, /@media/);
  assert.doesNotMatch(fallback, /@container/);
  assert.equal(ruler.match(/@container /g)?.length, containerSupport.match(/@container /g)?.length);
  assert.equal(ruler.match(/@media /g)?.length, fallback.match(/@media /g)?.length);

  const shell = block(ruler, ".prism-ruler-shell");
  assert.match(shell, /container: prism-ruler-shell \/ inline-size;/);
  assert.match(shell, /border: var\(--ole-ruler-border-width\) solid var\(--ole-border-subtle\);/);
  assert.match(block(ruler, ":where(.prism-ruler-origin, .prism-ruler-top, .prism-ruler-left)"), /display: none;/);
  assert.match(block(ruler, ".prism-ruler-toolbar"), /display: flex;/);
  assert.match(block(ruler, ".prism-ruler-top"), /height: var\(--ole-ruler-top-height-compact\);/);
  assert.match(block(ruler, ".prism-ruler-origin"), /font-size: 12px;/);
  assert.match(block(ruler, ".prism-ruler-marks"), /var\(--ole-typography-font-family-mono\)/);

  const topOnly = block(containerSupport, "@container prism-ruler-shell (min-width: 768px)");
  assert.equal(block(topOnly, ".prism-ruler-top"), "display: grid;");
  assert.equal(block(topOnly, ".prism-ruler-toolbar"), "display: none;");
  assert.doesNotMatch(topOnly, /\.prism-ruler-(origin|left)/);
  const full = block(containerSupport, "@container prism-ruler-shell (min-width: 1024px)");
  assert.equal(block(full, ".prism-ruler-origin, .prism-ruler-left"), "display: grid;");
  assert.equal(block(full, ".prism-ruler-top"), "height: var(--prism-ruler-top-height);");
  assert.equal(block(fallback, "@media (min-width: 768px)"), topOnly);
  assert.equal(block(fallback, "@media (min-width: 1024px)"), full);
});

test("full ruler geometry follows density and the stage top-only tier stays at 20px", () => {
  for (const [density, boundary] of [
    ["default", ':where(:root, [data-ole-density="default"])'],
    ["compact", ':where([data-ole-density="compact"])'],
  ]) {
    const geometry = block(ruler, boundary);
    assert.ok(geometry.includes(`--prism-ruler-left-width: var(--ole-ruler-left-width-${density});`));
    assert.ok(geometry.includes(`--prism-ruler-top-height: var(--ole-ruler-top-height-${density});`));
    const stageGeometry = block(theme, boundary);
    assert.ok(stageGeometry.includes(`--wb-ruler-full-left: var(--ole-ruler-left-width-${density});`));
    assert.ok(stageGeometry.includes(`--wb-ruler-full-top: var(--ole-ruler-top-height-${density});`));
  }
  for (const rail of [".prism-ruler-top", ".prism-ruler-left", ".prism-ruler-origin"]) {
    assert.match(block(ruler, rail), /border: var\(--ole-ruler-border-width\) solid/);
  }
  assert.match(ruler, /var\(--ole-ruler-track-bg\)/);
  assert.equal(block(theme, '[data-slot="workbench-focus-frame"][data-ruler="top"]'),
    "--wb-ruler-top: var(--ole-ruler-top-height-compact);");
});

test("PrismRulerShell exposes the unit, both rails and a mobile readout", () => {
  const html = renderToStaticMarkup(createElement(PrismRulerShell, { className: "custom" }, "Canvas content"));
  assert.match(html, /class="prism-ruler-shell custom" style="max-width:1280px"/);
  assert.match(html, /class="prism-ruler-marks" aria-hidden="true"><div class="prism-ruler-origin">mm<\/div>/);
  assert.match(html, /class="prism-ruler-top"><span>01<\/span>.*<span>08<\/span>/);
  assert.match(html, /class="prism-ruler-left"><span>A<\/span>.*<span>D<\/span>/);
  assert.match(html, /class="prism-ruler-toolbar" role="group" aria-label="Canvas ruler readout"><span>mm<\/span><span>Columns 01–08<\/span><span>Rows A–D<\/span>/);
  assert.match(html, /Canvas content/);
  const custom = renderToStaticMarkup(createElement(PrismRulerShell, { originLabel: "cm", maxWidth: "90%" }));
  assert.match(custom, /max-width:90%/);
  assert.match(custom, /prism-ruler-origin">cm<\/div>/);
  assert.match(custom, /Canvas ruler readout"><span>cm<\/span>/);
});

test("Buttons expose role fills, foregrounds and inset focus without an outer offset", () => {
  for (const [variant, focusRole] of [
    ["default", "primary"], ["ai", "ai"], ["destructive", "danger"], ["magenta", "magenta"], ["outline", null],
  ] as const) {
    const outer = classes(slotTag(renderToStaticMarkup(createElement(Button, { variant })), "button"));
    const inset = classes(slotTag(renderToStaticMarkup(createElement(Button, { variant, focusMode: "inset" })), "button"));
    for (const name of [`focus-visible:${ringWidth}`, "ring-ring", `focus-visible:${ringOffset}`]) {
      assert.ok(outer.includes(name), `${variant} outer focus requires ${name}`);
    }
    for (const name of [`focus-visible:${ringWidth}`, "focus-visible:ring-inset", "focus-visible:ring-offset-0",
      focusRole ? `focus-visible:ring-focus-inset-${focusRole}` : "ring-ring",
    ]) {
      assert.ok(inset.includes(name), `${variant} inset focus requires ${name}`);
    }
    assert.ok(!inset.includes(`focus-visible:${ringOffset}`));
    assert.ok(!outer.includes("focus-visible:ring-inset"));
    if (focusRole) assert.match(theme, new RegExp(`--color-focus-inset-${focusRole}: var\\(--ole-focus-inset-on-${focusRole}\\);`));
  }

  for (const [variant, fill, hover, pressed, fg] of [
    ["ai", "ai", "ai-hover", "ai-pressed", "ai-foreground"],
    ["magenta", "magenta-solid", "magenta-solid-hover", "magenta-solid-hover", "magenta-solid-foreground"],
  ] as const) {
    const button = classes(slotTag(renderToStaticMarkup(createElement(Button, { variant })), "button"));
    for (const name of [`bg-${fill}`, `hover:bg-${hover}`, `active:bg-${pressed}`, `data-pressed:bg-${pressed}`, `text-${fg}`]) {
      assert.ok(button.includes(name), `${variant} requires ${name}`);
    }
  }
});

test("disabled Buttons neutralize while loading Buttons retain the role and show the label and spinner", () => {
  for (const [variant, bg, fg] of [
    ["default", "primary", "primary-foreground"], ["ai", "ai", "ai-foreground"],
    ["destructive", "destructive", "danger-ink"], ["magenta", "magenta-solid", "magenta-solid-foreground"],
  ] as const) {
    const disabled = slotTag(renderToStaticMarkup(createElement(Button, { variant, disabled: true })), "button");
    assert.match(disabled, / disabled=""/);
    assert.doesNotMatch(disabled, / data-loading="/);
    for (const name of ["disabled:not-data-loading:bg-card", "disabled:not-data-loading:text-disabled-foreground"]) {
      assert.ok(classes(disabled).includes(name));
    }

    const loading = renderToStaticMarkup(createElement(Button, { variant, loading: true, disabled: true }, "Working"));
    const tag = slotTag(loading, "button");
    assert.match(tag, /aria-busy="true".*data-loading="".*disabled=""/);
    assert.ok(classes(tag).includes(`bg-${bg}`));
    assert.ok(classes(tag).includes(`text-${fg}`));
    assert.doesNotMatch(tag, /text-transparent|disabled:opacity/);
    assert.match(loading, />Working<svg/);
    assert.match(loading, /data-slot="button-loading-indicator"/);
  }
  assert.match(theme, /--color-card: var\(--ole-surface-layer-1\);/);
  assert.match(theme, /--color-disabled-foreground: var\(--ole-text-disabled\);/);
});

test("basic controls preserve outer focus rings alongside invalid borders", () => {
  const invalid = { "aria-invalid": true } as const;
  const samples = [
    { focus: "button", element: createElement(Button, invalid) },
    { focus: "input-control", input: "input", element: createElement(Input, invalid) },
    { focus: "select-trigger", element: createElement(Select, null, createElement(SelectTrigger, invalid)) },
    { focus: "input-control", input: "combobox-input", element: createElement(Combobox, null, createElement(ComboboxInput, invalid)) },
    { focus: "combobox-chips", input: "combobox-chips-input", element: createElement(Combobox<string, true>, { multiple: true },
      createElement(ComboboxChips, null, createElement(ComboboxChipsInput, invalid))) },
    { focus: "textarea-control", input: "textarea", element: createElement(Textarea, invalid) },
    { focus: "toggle", element: createElement(Toggle, invalid) },
    { focus: "checkbox", element: createElement(Checkbox, invalid) },
    { focus: "radio", input: "radio-group", element: createElement(RadioGroup, invalid, createElement(Radio, { value: "draft" })) },
    { focus: "switch", element: createElement(Switch, invalid) },
  ];
  for (const { focus, input = focus, element } of samples) {
    const html = renderToStaticMarkup(element);
    assert.match(slotTag(html, input), / aria-invalid="true"/, input);
    const focusClasses = classes(slotTag(html, focus));
    const modifier = focus !== input && focus !== "radio" ? "has-focus-visible" : "focus-visible";
    assert.ok(focusClasses.includes(`${modifier}:${ringWidth}`), focus);
    assert.ok(focusClasses.includes(`${modifier}:${ringOffset}`), focus);
    assert.ok(focusClasses.includes("ring-ring") || focusClasses.includes(`${modifier}:ring-ring`), focus);
    assert.ok(focusClasses.some((name) => /aria-invalid.*:border-error-border$/.test(name)), focus);
    assert.ok(!focusClasses.some((name) => /aria-invalid.*:(?:ring|outline)/.test(name)), focus);
    assert.ok(focusClasses.some((name) => name.includes("hover:")), focus);
  }
  const group = renderToStaticMarkup(createElement(RadioGroup, invalid, createElement(Radio, { value: "draft" })));
  assert.ok(classes(slotTag(group, "radio")).includes("in-[[data-slot=radio-group][aria-invalid=true]]:border-error-border"));
});
