import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { test } from "node:test";
import { createElement } from "react";
import { renderToStaticMarkup } from "react-dom/server";
import {
  Button, Checkbox, Combobox, ComboboxChips, ComboboxChipsInput, ComboboxInput, Field, FieldError, Input,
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
  return tag.match(/ class="([^"]*)"/)?.[1].replaceAll("&amp;", "&").split(" ") ?? [];
}

test("ruler mobile, top-only and full tiers have mutually exclusive query paths", () => {
  const containerSupport = block(ruler, "@supports (container-type: inline-size)");
  const fallback = block(ruler, "@supports not (container-type: inline-size)");
  assert.doesNotMatch(containerSupport, /@media/);
  assert.doesNotMatch(fallback, /@container/);
  assert.equal(ruler.match(/@container /g)?.length, containerSupport.match(/@container /g)?.length);
  assert.equal(ruler.match(/@media \(min-width:/g)?.length, fallback.match(/@media \(min-width:/g)?.length);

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
  assert.equal(block(topOnly, ".prism-paper-frame"), "margin-block-start: var(--prism-paper-top-height);");
  assert.equal(block(topOnly, ".prism-paper-top"), "display: grid;");
  assert.doesNotMatch(topOnly, /\.prism-paper-left/);
  const full = block(containerSupport, "@container prism-ruler-shell (min-width: 1024px)");
  assert.equal(block(full, ".prism-ruler-origin, .prism-ruler-left"), "display: grid;");
  assert.equal(block(full, ".prism-ruler-top"), "height: var(--prism-ruler-top-height);");
  assert.equal(block(full, ".prism-paper-frame"), "margin-inline: var(--prism-paper-left-width);");
  assert.equal(block(full, ".prism-paper-left"), "display: grid;");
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
    assert.match(block(ruler, rail), /border(?:-block-start)?: var\(--ole-ruler-border-width\) solid/);
  }
  assert.match(ruler, /var\(--ole-ruler-track-bg\)/);
  assert.equal(block(theme, '[data-slot="workbench-focus-frame"][data-ruler="top"]'),
    "--wb-ruler-top: var(--ole-ruler-top-height-compact);");
});

test("ruler tracks share one-pixel seams with the origin and canvas", () => {
  const originBorders = block(ruler, ".prism-ruler-origin").match(/border[-\w]*: [^;]+;/g);
  assert.deepEqual(originBorders, [
    "border-block-start: var(--ole-ruler-border-width) solid var(--ole-border-subtle);",
    "border-inline-start: var(--ole-ruler-border-width) solid var(--ole-border-subtle);",
  ]);
  for (const [rail, edge] of [[".prism-ruler-top", "block-end"], [".prism-ruler-left", "inline-end"]]) {
    assert.deepEqual(block(ruler, rail).match(/border[-\w]*: [^;]+;/g), [
      "border: var(--ole-ruler-border-width) solid var(--ole-border-subtle);",
      `border-${edge}: 0;`,
    ]);
  }
  assert.match(block(ruler, ".prism-ruler-marks"), /inset: calc\(-1 \* var\(--ole-ruler-border-width\)\);/);
  assert.match(block(ruler, ".prism-ruler-mark[data-active]::after"), /background: var\(--ole-ruler-active-cursor\);/);
});

test("inset rulers allocate tracks inside the host and share the original fine and major graduations", () => {
  assert.match(block(ruler, ".prism-ruler-shell[data-inset]"), /border: 0;/);
  const layout = block(ruler, ".prism-ruler-layout");
  assert.match(layout, /grid-template-columns: auto minmax\(0, 1fr\);/);
  assert.match(layout, /grid-template-rows: auto minmax\(0, 1fr\);/);
  assert.match(layout, /border: var\(--ole-ruler-border-width\) solid var\(--ole-border-subtle\);/);

  const host = block(ruler, ".prism-ruler-shell");
  assert.match(host, /--prism-ruler-minor-step: var\(--ole-spacing-16\);/);
  assert.match(host, /--prism-ruler-major-step: calc\(4 \* var\(--prism-ruler-minor-step\)\);/);
  assert.match(host, /--prism-ruler-major-length: var\(--ole-spacing-6\);/);
  assert.match(host, /--prism-ruler-minor-length: calc\(var\(--prism-ruler-major-length\) \/ 2\);/);
  for (const [rail, direction, inside] of [["top", "right", "block-end"], ["left", "bottom", "inline-end"]]) {
    const track = block(ruler, `.prism-ruler-${rail}, .prism-paper-${rail}`);
    for (const size of ["major", "minor"]) {
      assert.ok(track.includes(`repeating-linear-gradient(to ${direction}, var(--prism-ruler-${size}-ink)`));
      assert.ok(track.includes(`var(--prism-ruler-${size}-step)`));
    }
    const insetTrack = block(ruler, `.prism-ruler-layout > .prism-ruler-marks > .prism-ruler-${rail}`);
    assert.deepEqual(insetTrack.match(/border[-\w]*: [^;]+;/g), [
      "border: 0;", `border-${inside}: var(--ole-ruler-border-width) solid var(--ole-border-subtle);`,
    ]);
  }
});

test("the paper ruler frames the sheet only and puts both scales outside its rounded edge", () => {
  const host = block(ruler, '.prism-ruler-shell[data-appearance="paper"]');
  assert.match(host, /border: 0;/);
  assert.match(host, /background: transparent;/);
  assert.match(host, /--prism-paper-left-width: 14px;/);
  assert.match(host, /--prism-paper-top-height: 16px;/);
  const frame = block(ruler, ".prism-paper-frame");
  assert.match(frame, /border: var\(--ole-ruler-border-width\) solid var\(--prism-paper-line\);/);
  assert.match(frame, /border-radius: 14px;/);
  assert.doesNotMatch(frame, /margin/);
  assert.match(block(ruler, ".prism-paper-frame[data-has-rows]"), /--prism-paper-left-width: 22px;/);
  const top = block(ruler, "\n.prism-paper-top");
  const left = block(ruler, "\n.prism-paper-left");
  assert.match(top, /inset: auto 0 100%;/);
  assert.match(top, /repeat\(8, minmax\(0, 1fr\)\)/);
  assert.match(left, /inset: 0 100% 0 auto;/);
  const rails = block(ruler, ".prism-paper-top, .prism-paper-left");
  assert.match(rails, /display: none;/);
  assert.match(rails, /font: 9px\/1 var\(--ole-typography-font-family-mono\)/);
  assert.match(rails, /font-variant-numeric: tabular-nums slashed-zero/);
  assert.match(rails, /font-feature-settings: "tnum" 1, "zero" 1/);
  assert.doesNotMatch([rails, top, left].join(" "), /border(?:-[\w-]+)?:|background(?:-color)?:/);
});

test("paper marks highlight the selected label and a graduation facing the sheet", () => {
  const activeMark = '.prism-paper-mark[data-active="true"]';
  assert.match(block(ruler, activeMark), /color: var\(--ole-ruler-active-cursor\);/);
  assert.match(block(ruler, `${activeMark}::after`), /background: var\(--ole-ruler-active-cursor\);/);
  const top = block(ruler, `.prism-paper-top ${activeMark}::after`);
  assert.match(top, /inset-block-end: 0;/);
  assert.match(top, /inline-size: var\(--ole-ruler-cursor-thickness\);/);
  const left = block(ruler, `.prism-paper-left ${activeMark}::after`);
  assert.match(left, /inset-inline-end: 0;/);
  assert.match(left, /block-size: var\(--ole-ruler-cursor-thickness\);/);
});

test("plain paper supplies a bounded coordinate alphabet and fits its labels at fixed pitches", () => {
  const bare = renderToStaticMarkup(createElement(PrismRulerShell, null, "Paper"));
  assert.match(bare, /data-appearance="paper"/);
  const top = bare.match(/<div class="prism-paper-top" aria-hidden="true">(.+?)<\/div>/)?.[1];
  const expectedColumns = Array.from({ length: 21 }, (_, index) => String(index).padStart(2, "0"));
  assert.equal(top, expectedColumns.map(label => `<span>${label}</span>`).join(""));
  assert.match(bare, /data-coordinate-grid="true"/);
  const left = bare.match(/<div class="prism-paper-left" aria-hidden="true">(.+?)<\/div>/)?.[1];
  assert.equal(left, Array.from("ABCDEFGHIJKLMNOPQRSTUVWXYZ", label => `<span>${label}</span>`).join(""));
  const frame = block(ruler, ".prism-paper-frame[data-coordinate-grid]");
  assert.match(frame, /--prism-paper-label-step: calc\(10 \* var\(--ole-spacing-16\)\)/);
  assert.match(frame, /margin-inline: var\(--prism-paper-left-width\);/);
  assert.match(frame, /border-radius: var\(--ole-radius-lg\);/);
  assert.match(
    block(ruler, ".prism-paper-frame[data-coordinate-grid] > .prism-paper-surface"),
    /border-radius: calc\(var\(--ole-radius-lg\) - var\(--ole-ruler-border-width\)\);/,
  );
  const horizontal = block(ruler, ".prism-paper-frame[data-coordinate-grid] > .prism-paper-top");
  assert.match(horizontal, /repeat\(auto-fill, 2ch\)/);
  assert.match(horizontal, /column-gap: calc\(var\(--prism-paper-label-step\) - 2ch\)/);
  const vertical = block(ruler, ".prism-paper-frame[data-coordinate-grid] > .prism-paper-left");
  assert.match(vertical, /row-gap: calc\(var\(--prism-paper-label-step\) - 1em\)/);
  assert.doesNotMatch(vertical, /--prism-ruler-major-step:/);
  assert.doesNotMatch(bare, /prism-ruler-origin|prism-ruler-mark|data-active/);
  const plain = renderToStaticMarkup(createElement(PrismRulerShell, { appearance: "indexed" }, "Plain canvas"));
  assert.doesNotMatch(plain, /prism-ruler-marks|prism-paper-top|prism-paper-left/);
});

test("paper with only structural rows retains its eight top divisions", () => {
  const html = renderToStaticMarkup(createElement(PrismRulerShell, { appearance: "paper", rows: ["Q1"] }));
  const rail = html.match(/<div class="prism-paper-top" aria-hidden="true">(.+?)<\/div>/)?.[1];
  const labels = Array.from(rail?.matchAll(/<span>(\d+)<\/span>/g) ?? [], ([, label]) => label);
  assert.deepEqual(labels, ["00", "01", "02", "03", "04", "05", "06", "07"]);
});

test("paper ruler uses supplied structural labels and reports the selected coordinate", () => {
  const html = renderToStaticMarkup(createElement(PrismRulerShell, {
    appearance: "paper", columns: ["Stem", "Rubric"], rows: ["Q1", "Q2"], activeRow: "Q2", activeColumn: "Stem",
    formatReadout: (row, column) => `${row} · ${column}`,
  }, "Paper"));
  assert.match(html, /data-appearance="paper"/);
  assert.match(html, /class="prism-paper-frame" data-has-rows="true"/);
  const top = html.match(/class="prism-paper-top" aria-hidden="true" style="grid-template-columns:repeat\(2, minmax\(0, 1fr\)\)">(.+?)<\/div>/)?.[1];
  assert.equal(top, '<span class="prism-paper-mark" data-active="true">Stem</span><span class="prism-paper-mark">Rubric</span>');
  const left = html.match(/class="prism-paper-left" aria-hidden="true" style="grid-template-rows:repeat\(2, minmax\(0, 1fr\)\)">(.+?)<\/div>/)?.[1];
  assert.equal(left, '<span class="prism-paper-mark">Q1</span><span class="prism-paper-mark" data-active="true">Q2</span>');
  assert.match(html, /class="prism-ruler-toolbar"[^>]*><span aria-hidden="true">Q2 · Stem<\/span>/);
  assert.match(html, /aria-live="polite" aria-atomic="true">Q2 · Stem<\/span>/);
  assert.doesNotMatch(html, /data-inset|prism-ruler-origin|prism-ruler-mark|>01</);
});

test("PrismRulerShell synchronizes supplied structural indices with the active readout", () => {
  const columns = ["Prompt", "Response", "Rubric"];
  const rows = ["Q1", "Q2"];
  for (const [activeRow, activeColumn] of [["Q1", "Prompt"], ["Q2", "Rubric"]]) {
    const html = renderToStaticMarkup(createElement(PrismRulerShell, {
      rows, columns, activeRow, activeColumn, originLabel: "Q", className: "custom", maxWidth: "90%",
      readout: createElement("span", null, "Zoom 100%"),
    }, "Canvas content"));
    assert.match(html, /class="prism-ruler-shell custom" style="max-width:90%"/);
    assert.match(html, /class="prism-ruler-marks" aria-hidden="true"><div class="prism-ruler-origin">Q<\/div>/);
    for (const [rail, labels, active] of [["top", columns, activeColumn], ["left", rows, activeRow]] as const) {
      const markup = html.match(new RegExp(`class="prism-ruler-${rail}">(.+?)</div>`))?.[1] ?? "";
      const marks = [...markup.matchAll(/class="prism-ruler-mark"( data-active="true")?>([^<]+)<\/span>/g)];
      assert.deepEqual(marks.map(([, , label]) => label), labels);
      assert.deepEqual(marks.filter(([, marker]) => marker).map(([, , label]) => label), [active]);
    }
    assert.match(html, new RegExp(`aria-live="polite" aria-atomic="true">Row ${activeRow}, Column ${activeColumn}</span>`));
    assert.match(html, /Zoom 100%.*Canvas content/);
  }
  const unindexed = renderToStaticMarkup(createElement(PrismRulerShell, null, "Canvas"));
  assert.doesNotMatch(unindexed, /prism-ruler-(marks|toolbar)/);
  const singleRail = renderToStaticMarkup(createElement(PrismRulerShell, { columns, activeColumn: "Missing" }));
  assert.match(singleRail, /prism-ruler-top/);
  assert.doesNotMatch(singleRail, /prism-ruler-(left|origin|toolbar)|data-active/);
});

test("inset canvas and localised readings use the same validated coordinates at every width", () => {
  const html = renderToStaticMarkup(createElement(PrismRulerShell, {
    inset: true, rows: ["Q6"], columns: ["题干", "作答"], activeRow: "Q6", activeColumn: "作答",
    formatReadout: (row, column) => `${row} · ${column}`,
  }, "Paper"));
  assert.match(html, /data-inset="true"/);
  assert.match(html, /<div class="prism-ruler-layout">/);
  assert.match(html, /<div class="prism-ruler-content">Paper<\/div>/);
  assert.match(html, /class="prism-ruler-toolbar"[^>]*><span aria-hidden="true">Q6 · 作答<\/span>/);
  assert.match(html, /class="prism-ruler-accessible-reading" aria-live="polite" aria-atomic="true">Q6 · 作答<\/span>/);
  assert.doesNotMatch(html, /Row Q6|Column 作答/);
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

  const selectedDanger = slotTag(renderToStaticMarkup(createElement(Button, { variant: "destructive", "aria-pressed": true })), "button");
  assert.match(selectedDanger, /aria-pressed="true"/);
  for (const name of ["bg-destructive", "text-danger-ink", "not-aria-disabled:[&:where([aria-pressed=true])]:bg-danger-selected",
    "not-aria-disabled:hover:bg-danger-hover", "not-aria-disabled:active:bg-danger-pressed", "not-aria-disabled:data-pressed:bg-danger-pressed",
  ]) assert.ok(classes(selectedDanger).includes(name), `destructive requires ${name}`);
});

test("disabled Buttons neutralize while loading Buttons retain the role and show the label and spinner", () => {
  for (const [variant, bg, fg] of [
    ["default", "primary", "primary-foreground"], ["ai", "ai", "ai-foreground"],
    ["destructive", "destructive", "danger-ink"], ["magenta", "magenta-solid", "magenta-solid-foreground"],
  ] as const) {
    const disabled = slotTag(renderToStaticMarkup(createElement(Button, { variant, disabled: true })), "button");
    assert.match(disabled, / disabled=""/);
    assert.doesNotMatch(disabled, / data-loading="/);
    for (const name of ["aria-disabled:not-data-loading:border-border", "aria-disabled:not-data-loading:bg-muted", "aria-disabled:not-data-loading:text-disabled-foreground"]) {
      assert.ok(classes(disabled).includes(name));
    }

    const loading = renderToStaticMarkup(createElement(Button, { variant, loading: true }, "Working"));
    const tag = slotTag(loading, "button");
    assert.match(tag, / aria-busy="true"/);
    assert.match(tag, / data-loading=""/);
    assert.match(tag, / aria-disabled="true"/);
    assert.doesNotMatch(tag, / disabled=""/);
    assert.ok(classes(tag).includes(`bg-${bg}`));
    assert.ok(classes(tag).includes(`text-${fg}`));
    assert.doesNotMatch(tag, /text-transparent|disabled:opacity/);
    assert.match(loading, />Working<svg/);
    assert.match(loading, /data-slot="button-loading-indicator"/);
  }
  assert.match(theme, /--color-muted: var\(--ole-surface-layer-2\);/);
  assert.match(theme, /--color-disabled-foreground: var\(--ole-text-disabled\);/);
});

test("fields and choice groups preserve outer focus rings alongside invalid borders", () => {
  assert.match(theme, /--color-field-invalid: var\(--ole-border-invalid\);/);
  const invalid = { "aria-invalid": true } as const;
  const samples = [
    { focus: "input-control", input: "input", element: createElement(Input, invalid) },
    { focus: "select-trigger", element: createElement(Select, null, createElement(SelectTrigger, invalid)) },
    { focus: "input-control", input: "combobox-input", element: createElement(Combobox, null, createElement(ComboboxInput, invalid)) },
    { focus: "combobox-chips", input: "combobox-chips-input", element: createElement(Combobox<string, true>, { multiple: true },
      createElement(ComboboxChips, null, createElement(ComboboxChipsInput, invalid))) },
    { focus: "textarea-control", input: "textarea", element: createElement(Textarea, invalid) },
    { focus: "checkbox", element: createElement(Checkbox, invalid) },
    { focus: "radio", input: "radio-group", element: createElement(RadioGroup, invalid, createElement(Radio, { value: "draft" })) },
    { focus: "switch", element: createElement(Switch, invalid) },
  ];
  for (const { focus, input = focus, element } of samples) {
    const html = renderToStaticMarkup(element);
    assert.match(slotTag(html, input), / aria-invalid="true"/, input);
    const focusClasses = classes(slotTag(html, focus));
    if (["input-control", "select-trigger", "textarea-control", "combobox-chips"].includes(focus)) {
      for (const style of ["border-border", "contrast-more:border-input", "forced-colors:border-[CanvasText]"]) {
        assert.ok(focusClasses.includes(style), `${focus} needs ${style}`);
      }
    }
    const modifier = focus !== input && focus !== "radio" ? "has-focus-visible" : "focus-visible";
    assert.ok(focusClasses.includes(`${modifier}:${ringWidth}`), focus);
    assert.ok(focusClasses.includes(`${modifier}:${ringOffset}`), focus);
    assert.ok(focusClasses.includes("ring-ring") || focusClasses.includes(`${modifier}:ring-ring`), focus);
    assert.ok(focusClasses.some((name) => /aria-invalid.*:border-field-invalid$/.test(name)), focus);
    if (focus !== "switch") assert.ok(focusClasses.includes("bg-card"), focus);
    // Only valid inputs drop the gap. An invalid field keeps its separate error border and focus ring.
    const compactFocus = "has-focus-visible:not-has-aria-invalid:ring-offset-0";
    if (focus === "input-control") {
      assert.ok(focusClasses.includes(compactFocus));
      assert.ok(!focusClasses.includes("has-focus-visible:border-ring"));
    }
    assert.ok(!focusClasses.some((name) => name !== compactFocus && /aria-invalid.*:(?:ring|outline)/.test(name)), focus);
    assert.ok(focusClasses.some((name) => name.includes("hover:")), focus);
  }
  const group = renderToStaticMarkup(createElement(RadioGroup, invalid, createElement(Radio, { value: "draft" })));
  assert.ok(classes(slotTag(group, "radio")).includes("in-[[data-slot=radio-group][aria-invalid=true]]:border-field-invalid"));
  const field = renderToStaticMarkup(createElement(Field, null, createElement(FieldError, { match: true }, "Enter a title.")));
  assert.ok(classes(slotTag(field, "field-error")).includes("text-foreground"));
});

test("placeholder and disabled styles use opaque semantic foregrounds", () => {
  assert.match(theme, /--color-placeholder-foreground: var\(--ole-text-placeholder\);/);
  for (const control of ["input", "textarea", "select", "combobox", "toggle", "checkbox", "radio-group", "switch"]) {
    const source = readFileSync(new URL(`../src/coss/${control}.tsx`, import.meta.url), "utf8");
    assert.doesNotMatch(source, /(?:placeholder|text-muted-foreground)[^"\s]*\/72|(?:has-|data-)?disabled:opacity-64/, control);
    assert.match(source, /disabled:text-disabled-foreground/, control);
    assert.match(source, /disabled:cursor-not-allowed/, control);
    if (["input", "textarea", "select", "combobox"].includes(control)) {
      assert.match(source, /placeholder:text-placeholder-foreground/, control);
    }
  }
  assert.match(slotTag(renderToStaticMarkup(createElement(Toggle, { disabled: true })), "toggle"), / disabled=""/);
});
