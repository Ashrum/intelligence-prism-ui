import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { test } from "node:test";
import { createElement as h } from "react";
import { renderToStaticMarkup } from "react-dom/server";
import {
  Badge, Calendar, DataTable, DatePicker, FileUpload, Meter, MeterValue, PageStatePanel,
  PaginationLink, PortalScope, Progress, ProgressIndicator, ProgressTrack, ProgressValue,
  Tabs, TabsList, TabsTab, useDataTable, type ColumnDef, type PageStatePanelProps,
} from "@ole/ui";
import { usePortalProps } from "../dist/portal-scope.js";

function slot(html: string, name: string) {
  const tag = html.match(new RegExp(`<[^>]+ data-slot="${name}"[^>]*>`))?.[0];
  assert.ok(tag, `Missing slot ${name}`);
  return tag;
}

function classList(tag: string) {
  return tag.match(/ class="([^"]*)"/)?.[1].replaceAll("&amp;", "&").split(" ") ?? [];
}

test("badge, tab and pagination render their default geometry and readable states", () => {
  for (const size of ["sm", "default", "lg"] as const) {
    const html = renderToStaticMarkup(h(Badge, { size, variant: "secondary" }, "128"));
    const classes = classList(slot(html, "badge"));
    assert.ok(classes.includes("rounded-sm"));
    assert.ok(classes.includes("tabular-nums"));
    assert.ok(classes.includes("[button&,a&]:hover:bg-accent"));
  }

  const tabs = renderToStaticMarkup(h(Tabs, { defaultValue: "ready" },
    h(TabsList, { size: "sm" },
      h(TabsTab, { value: "ready" }, "Ready"),
      h(TabsTab, { value: "archive", disabled: true }, "Archive"),
    ),
  ));
  const tabClasses = classList(slot(tabs, "tabs-tab"));
  assert.ok(tabClasses.includes("rounded-md"));
  assert.ok(tabClasses.includes("min-h-(--ole-control-height-sm)"));
  assert.ok(tabClasses.includes("data-disabled:text-disabled-foreground"));
  const indicator = classList(slot(tabs, "tab-indicator"));
  assert.ok(indicator.includes("bg-card"));
  assert.ok(indicator.includes("shadow-tooltip"));
  assert.ok(indicator.includes("contrast-more:border-input"));
  assert.doesNotMatch(tabs, /opacity-/);
  assert.match(tabs, /aria-selected="true"/);
  const underline = renderToStaticMarkup(h(Tabs, { defaultValue: "ready" },
    h(TabsList, { variant: "underline" }, h(TabsTab, { value: "ready" }, "Ready")),
  ));
  assert.ok(classList(slot(underline, "tab-indicator")).includes("bg-primary"));

  for (const render of [undefined, h("button")]) {
    const html = renderToStaticMarkup(h(PaginationLink, { isActive: true, render }, "12"));
    const link = slot(html, "pagination-link");
    assert.match(link, /aria-current="page"/);
    assert.ok(classList(link).includes("tabular-nums"));
    if (!render) {
      assert.ok(classList(link).includes("rounded-md"));
      assert.ok(classList(link).includes("bg-[color:var(--ole-accent-blue-subtle-bg)]"));
    }
  }
});

test("progress has a visible indeterminate treatment and numeric readings stay tabular", () => {
  const html = renderToStaticMarkup(h(Progress, { value: null, "aria-label": "Fetching" },
    h(ProgressTrack, null, h(ProgressIndicator)),
  ));
  assert.doesNotMatch(html, /aria-valuenow/);
  assert.ok(classList(slot(html, "progress-track")).includes("rounded-xs"));
  assert.ok(classList(slot(html, "progress-indicator")).includes("bg-[color:var(--ole-accent-blue-ui)]"));
  assert.ok(classList(slot(html, "progress-indicator")).includes("data-indeterminate:border-dashed"));
  assert.match(slot(html, "progress-indicator"), /data-indeterminate=""/);

  const progress = renderToStaticMarkup(h(Progress, { value: 42 }, h(ProgressValue)));
  const meter = renderToStaticMarkup(h(Meter, { value: 42 }, h(MeterValue)));
  assert.ok(classList(slot(progress, "progress-value")).includes("tabular-nums"));
  assert.ok(classList(slot(meter, "meter-value")).includes("tabular-nums"));
});

test("DataTable puts keyboard scrolling on its bounded container and tabular numbers on its table", () => {
  const data = [{ title: "Practice", count: 28 }];
  const columns: ColumnDef<(typeof data)[number]>[] = [
    { accessorKey: "title", header: "Title" }, { accessorKey: "count", header: "Submissions" },
  ];
  function Example() {
    const table = useDataTable({ data, columns });
    return h(DataTable<(typeof data)[number]>, { table, "aria-label": "Assignments", tableClassName: "min-w-[84rem]" });
  }
  const html = renderToStaticMarkup(h(Example));
  const container = slot(html, "table-container");
  const table = slot(html, "table");
  assert.match(container, /tabindex="0"/i);
  assert.match(container, /aria-label="Assignments scroll area"/);
  for (const name of ["overflow-x-auto", "min-w-0", "max-w-full"]) assert.ok(classList(container).includes(name), name);
  assert.ok(classList(table).includes("min-w-[84rem]"));
  assert.ok(classList(table).includes("tabular-nums"));
  assert.match(html, /scope="col"/);
  assert.match(html, />28<\/td>/);
});

test("file sizes, the selected date and calendar grid use tabular figures", () => {
  const file = new File([new Uint8Array(2048)], "review.txt");
  const upload = renderToStaticMarkup(h(FileUpload, { defaultValue: [file], maxSize: 4096 }));
  assert.match(upload, /<li[^>]+data-slot="attachment"/);
  assert.match(upload, /data-slot="attachment-title"[^>]*>review\.txt/);
  assert.match(upload, /data-slot="attachment-description"[^>]*>2 KiB/);
  assert.match(upload, /data-slot="attachment-action"[^>]*aria-label="Remove review\.txt"/);
  assert.match(upload, /class="[^"]*tabular-nums[^"]*">Up to 4 KiB per file/);
  assert.match(upload, /class="[^"]*tabular-nums[^"]*">2 KiB/);
  const date = new Date(2026, 10, 23);
  const picker = renderToStaticMarkup(h(DatePicker, { defaultValue: date, formatLocale: "en" }));
  assert.match(picker, /<span[^>]*class="[^"]*\btabular-nums\b[^"]*">Nov 23, 2026/);
  const calendar = renderToStaticMarkup(h(Calendar, { mode: "single", defaultMonth: date, selected: date }));
  assert.match(calendar, /class="[^"]*tabular-nums[^"]*"/);
  assert.match(calendar, /aria-selected="true"/);
});

test("all six page states have a named panel and a decorative status icon", () => {
  const props: PageStatePanelProps[] = [
    { state: "loading" }, { state: "empty" }, { state: "error", onRetry() {} },
    { state: "partial-success", onRetryFailed() {} }, { state: "no-results", onReset() {} }, { state: "forbidden" },
  ];
  const iconNames = new Set<string>();
  for (const sample of props) {
    const html = renderToStaticMarkup(h(PageStatePanel, { ...sample, description: "Details" }));
    const panel = slot(html, "workbench-page-state");
    assert.match(panel, new RegExp(`data-state="${sample.state}"`));
    const titleId = panel.match(/aria-labelledby="([^"]+)"/)?.[1];
    assert.ok(titleId);
    assert.ok(slot(html, "workbench-page-state-title").includes(`id="${titleId}"`));
    assert.match(html, /<svg[^>]+aria-hidden="true"/);
    const icon = html.match(/class="lucide lucide-([\w-]+)\b/)?.[1];
    assert.ok(icon);
    iconNames.add(icon);
    assert.match(html, sample.state === "error" ? /role="alert"/ : /role="status"/);
    assert.equal(html.includes("<button"), ["error", "partial-success", "no-results"].includes(sample.state));
  }
  assert.equal(iconNames.size, 6);
});

test("nested portal options resolve logical theme and density independently of the chosen container", () => {
  const original = { current: null };
  const override = { current: null };
  function Probe() {
    assert.deepEqual(usePortalProps(), {
      container: original, "data-ole-context": "paperForcedLight", "data-ole-density": "compact",
    });
    assert.deepEqual(usePortalProps({ container: override }), {
      container: override, "data-ole-context": "paperForcedLight", "data-ole-density": "compact",
    });
    assert.equal(usePortalProps({ container: null })?.container, null);
    return null;
  }
  function DefaultHost() {
    assert.deepEqual(usePortalProps(), { "data-ole-context": "paperForcedLight", "data-ole-density": "default" });
    return null;
  }
  renderToStaticMarkup(h(PortalScope, { container: original, oleContext: "dark", oleDensity: "compact",
    children: h(PortalScope, { oleContext: "paperForcedLight",
      children: [h(Probe, { key: "scoped" }), h(PortalScope, { key: "default", container: undefined, oleDensity: "default", children: h(DefaultHost) })],
    }),
  }));
});

test("Pack B foreground roles meet contrast on the five neutral surfaces and overlay edges survive the scrim", () => {
  const css = readFileSync(new URL(import.meta.resolve("@ole/ui/styles/tokens.css")), "utf8");
  const rule = readFileSync(new URL(import.meta.resolve("@ole/ui/styles/theme-workbench.css")), "utf8");
  assert.match(rule, /--color-overlay-edge: var\(--ole-overlay-edge\)/);
  assert.match(rule, /--shadow-menu: var\(--ole-shadow-menu\)/);
  for (const [name, shadow] of [
    ["alert-dialog", "shadow-overlay"], ["context-menu", "shadow-menu"], ["preview-card", "shadow-menu"],
    ["tooltip", "shadow-tooltip"],
  ]) {
    const source = readFileSync(new URL(`../src/coss/${name}.tsx`, import.meta.url), "utf8");
    const popupClasses = source.match(/"([^"\n]*bg-popover[^"\n]*)"/)?.[1]?.split(" ");
    assert.ok(popupClasses?.includes("border-border"), name);
    assert.ok(popupClasses.includes("contrast-more:border-foreground"), name);
    assert.ok(popupClasses.includes("forced-colors:border-[CanvasText]"), name);
    assert.ok(popupClasses.includes(shadow), name);
  }

  const luminance = ([r, g, b]: number[]) => [r, g, b].reduce((sum, channel, index) =>
    sum + [0.2126, 0.7152, 0.0722][index] * (channel <= 0.04045 ? channel / 12.92 : ((channel + 0.055) / 1.055) ** 2.4), 0);
  const contrast = (first: number[], second: number[]) => {
    const a = luminance(first);
    const b = luminance(second);
    return (Math.max(a, b) + 0.05) / (Math.min(a, b) + 0.05);
  };

  for (const context of ["light", "dark", "paperForcedLight"]) {
    const palette = css.match(new RegExp(`\\[data-ole-context="${context}"\\][^{]*\\{([^}]+)\\}`))?.[1];
    assert.ok(palette, context);
    function color(name: string) {
      const value = palette!.match(new RegExp(`--ole-${name}: color\\(srgb ([^/]+) / ([.\\d]+)\\)`));
      assert.ok(value, name);
      return [...value[1].trim().split(" ").map(Number), Number(value[2])];
    }
    const [r, g, b, alpha] = color("overlay-scrim");
    for (const surface of ["surface-layer-0", "surface-layer-1", "surface-layer-2", "surface-overlay", "surface-hover"]) {
      const background = color(surface);
      for (const foreground of ["text-primary", "text-muted", "text-disabled", "status-issue-blocking-error-fg"]) {
        assert.ok(contrast(color(foreground), background) >= 4.5, `${context} ${foreground} on ${surface}`);
      }
      const composited = background.slice(0, 3).map((channel, index) => channel * (1 - alpha) + [r, g, b][index] * alpha);
      assert.ok(contrast(color("overlay-edge"), composited) >= 3, `${context} edge over scrim on ${surface}`);
    }
    assert.ok(contrast(color("overlay-edge"), color("surface-overlay")) >= 3, `${context} edge against popup`);
    assert.ok(contrast(color("accent-blue-ui"), color("surface-layer-2")) >= 3, `${context} progress fill against its track`);
    assert.ok(contrast(color("text-muted"), color("surface-layer-2")) >= 3, `${context} progress remainder hatching`);
    for (const series of ["chart-categorical-series-1", "chart-categorical-series-2"]) {
      assert.ok(contrast(color(series), color("surface-layer-1")) >= 3, `${context} ${series} against its plot`);
    }
    assert.ok(contrast(color("accent-blue-subtle-fg"), color("accent-blue-subtle-bg")) >= 4.5, `${context} selected controls`);
  }
});
