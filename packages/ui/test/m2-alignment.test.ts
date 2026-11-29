import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { test } from "node:test";
import { createElement } from "react";
import { renderToStaticMarkup } from "react-dom/server";
import {
  AppShell, BreadcrumbLink, Button, Combobox, ComboboxChips, ComboboxInput, Input, InputGroup, LayoutList,
  MainViewport, Meter, MeterIndicator, MeterTrack, NumberField, NumberFieldDecrement, NumberFieldGroup, NumberFieldIncrement,
  PageHeader, Select, SelectButton, SelectTrigger, TagsInput, Textarea, Toggle,
} from "@ole/ui";

function slotTag(html: string, slot: string) {
  const tag = html.match(new RegExp(`<[^>]+ data-slot="${slot}"[^>]*>`))?.[0];
  assert.ok(tag, `Missing slot ${slot}`);
  return tag;
}

function classes(tag: string) {
  return tag.match(/ class="([^"]*)"/)?.[1].split(" ") ?? [];
}

test("meter track hatching is optional and preserves the measured fill", () => {
  for (const pattern of [undefined, "solid", "hatch"] as const) {
    for (const value of [0, 72, 100]) {
      const html = renderToStaticMarkup(createElement(Meter, { value, "aria-label": "Marked papers" },
        createElement(MeterTrack, { pattern }, createElement(MeterIndicator, null, "Original content")),
      ));
      assert.ok(html.includes(`aria-valuenow="${value}"`));
      assert.ok(slotTag(html, "meter-indicator").includes(`width:${value}%`));
      assert.equal((html.match(/data-slot="meter-indicator"/g) ?? []).length, 1);
      assert.equal(classes(slotTag(html, "meter-track")).includes("prism-meter-hatch-track"), pattern === "hatch");
      assert.equal(html.includes('Original content<span class="prism-meter-remainder" aria-hidden="true">'), pattern === "hatch");
      assert.equal(html.includes('class="prism-hatch-ink"'), pattern === "hatch");
      assert.match(html, /Original content/);
    }
  }
});

test("interactive controls use the M2 6px radius and matching inset corners", () => {
  const tokens = readFileSync(new URL(import.meta.resolve("@ole/ui/styles/tokens.css")), "utf8");
  const theme = readFileSync(new URL(import.meta.resolve("@ole/ui/styles/theme-workbench.css")), "utf8");
  const radii = [...tokens.matchAll(/--ole-radius-md:\s*([^;]+);/g)].map(([, value]) => value);
  assert.deepEqual(new Set(radii), new Set(["6px"]));
  assert.match(theme, /--radius-md:\s*var\(--ole-radius-md\);/);

  const html = renderToStaticMarkup(createElement("div", null,
    createElement(Button),
    createElement(Input),
    createElement(SelectButton),
    createElement(Select, null, createElement(SelectTrigger)),
    createElement(Textarea),
    createElement(Toggle),
    createElement(Combobox, null, createElement(ComboboxInput)),
    createElement(Combobox<string, true>, { multiple: true }, createElement(ComboboxChips)),
    createElement(NumberField, null, createElement(NumberFieldGroup, null,
      createElement(NumberFieldDecrement), createElement(NumberFieldIncrement),
    )),
    createElement(InputGroup),
    createElement(TagsInput, { label: "Tags" }),
  ));

  const tagsControl = html.match(/data-slot="tags-input"><div [^>]+>/)?.[0] ?? "";
  for (const [slot, tag] of [
    ...[
      "button", "input-control", "select-button", "select-trigger", "textarea-control", "toggle",
      "combobox-trigger", "combobox-chips", "number-field-group", "input-group",
    ].map((slot) => [slot, slotTag(html, slot)]),
    ["tags-input control", tagsControl],
  ]) {
    assert.ok(classes(tag).includes("rounded-md"), slot);
    assert.ok(!classes(tag).includes("rounded-lg"), slot);
  }
  for (const [slot, prefix] of [
    ["button", "before:rounded"],
    ["toggle", "before:rounded"],
    ["number-field-decrement", "rounded-s"],
    ["number-field-increment", "rounded-e"],
  ]) {
    assert.ok(classes(slotTag(html, slot)).includes(`${prefix}-[calc(var(--ole-radius-md)-1px)]`), slot);
  }
});

test("buttons and toggles use the host density at every viewport width", () => {
  for (const [size, tokenSize, iconSize] of [
    ["sm", "sm", "icon-sm"], ["default", "md", "icon"], ["lg", "lg", "icon-lg"],
  ] as const) {
    const height = `min-h-(--ole-control-height-${tokenSize})`;
    for (const control of [createElement(Button, { size }), createElement(Toggle, { size })]) {
      const html = renderToStaticMarkup(control);
      assert.ok(classes(html).includes(height));
      assert.doesNotMatch(html, /(?:^|[ "])(?:sm:)?h-\d/);
    }
    const icon = classes(renderToStaticMarkup(createElement(Button, { size: iconSize })));
    assert.ok(icon.includes(height));
    assert.ok(icon.includes(`min-w-(--ole-control-height-${tokenSize})`));
  }

  for (const size of ["xs", "icon-xs"] as const) {
    const button = classes(renderToStaticMarkup(createElement(Button, { size })));
    assert.ok(button.includes("min-h-(--ole-interaction-min-hit-target)"));
    assert.ok(button.includes("min-w-(--ole-interaction-min-hit-target)"));
  }
});

test("breadcrumb links allocate a hit target and retain the destination", () => {
  const html = renderToStaticMarkup(createElement(BreadcrumbLink, { href: "/papers" }, "P"));
  assert.match(html, /href="\/papers"/);
  const link = classes(slotTag(html, "breadcrumb-link"));
  assert.ok(link.includes("min-h-(--ole-interaction-min-hit-target)"));
  assert.ok(link.includes("min-w-(--ole-interaction-min-hit-target)"));
});

test("the tags editor uses the shared input group focus ring and forced-color outline", () => {
  const html = renderToStaticMarkup(createElement(TagsInput, { label: "Tags" }));
  const styles = classes(slotTag(html, "input-group"));
  assert.ok(styles.includes("has-[input:focus-visible,textarea:focus-visible]:ring-[length:var(--ole-border-focus-ring-width)]"));
  for (const rule of ["outline-solid", "outline-[Highlight]", "outline-[length:var(--ole-border-focus-ring-width)]",
    "outline-offset-[length:var(--ole-border-focus-ring-offset)]"]) {
    assert.ok(styles.includes(`forced-colors:has-[input:focus-visible,textarea:focus-visible]:${rule}`));
  }
});

test("PageHeader renders controls inside the heading before actions in both widths", () => {
  const props = {
    title: "Results",
    controls: createElement("input", { "aria-label": "Find results" }),
    secondaryActions: [{ id: "filter", label: "Filter", onSelect() {} }],
    primaryAction: { id: "create", label: "Create", onSelect() {} },
  };
  for (const compact of [false, true]) {
    const html = renderToStaticMarkup(createElement(PageHeader, { ...props, compact }));
    const heading = html.match(/data-slot="workbench-page-heading">([\s\S]*?)<\/div>/)?.[1];
    assert.ok(heading);
    assert.match(heading, /<\/h1><input aria-label="Find results"[^>]*\/><button/);
    assert.match(heading, /Create/);
  }
});

test("PageHeader only exposes non-default surfaces", () => {
  for (const surface of [undefined, "default", "transparent", "layer1"] as const) {
    const html = renderToStaticMarkup(createElement(PageHeader, { title: "Results", surface }));
    const header = slotTag(html, "workbench-page-header");
    const expected = surface === "default" ? undefined : surface;
    assert.equal(header.match(/ data-surface="([^"]+)"/)?.[1], expected);
  }
});

test("LayoutList and AppShell expose independent surfaces on the list and main viewport", () => {
  for (const [mainSurface, listSurface] of [
    [undefined, undefined], ["layer0", "layer1"], ["layer1", "layer0"],
  ] as const) {
    const html = renderToStaticMarkup(createElement(AppShell, {
      surface: mainSurface,
      children: createElement(LayoutList, { surface: listSurface, children: "Results" }),
    }));
    assert.equal(slotTag(html, "workbench-main").match(/ data-surface="([^"]+)"/)?.[1], mainSurface);
    assert.equal(slotTag(html, "workbench-layout-list").match(/ data-surface="([^"]+)"/)?.[1], listSurface);
    assert.doesNotMatch(slotTag(html, "workbench-shell"), /data-surface=/);
  }

  const html = renderToStaticMarkup(createElement(MainViewport, {
    scroll: "page", surface: "layer1", children: "Results",
  }));
  const main = slotTag(html, "workbench-main");
  assert.match(main, /data-surface="layer1"/);
  assert.match(main, /data-scroll="page"/);
});

test("workbench surface styles apply to the element that declares the surface", () => {
  const theme = readFileSync(new URL(import.meta.resolve("@ole/ui/styles/theme-workbench.css")), "utf8");
  assert.match(theme, /\[data-slot="workbench-page-header"\]\[data-surface="transparent"\]\s*\{\s*background:\s*transparent;/);
  assert.match(theme, /\[data-slot="workbench-main"\][^{}]*\[data-surface="layer1"\]\s*\{\s*background:\s*var\(--ole-surface-layer-1\);/);
  assert.match(theme, /\[data-slot="workbench-layout-list"\][^{}]*\[data-surface="layer0"\]\s*\{\s*background:\s*var\(--ole-surface-layer-0\);/);
});
