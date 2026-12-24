import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { test } from "node:test";
import { createElement } from "react";
import { renderToStaticMarkup } from "react-dom/server";
import { Skeleton } from "@ole/ui";
const render = (props = {}) => renderToStaticMarkup(createElement(Skeleton, props));

test("Skeleton defaults to one locally positioned, repeating neutral shimmer with system motion opt-out", () => {
  const html = render();
  assert.match(html, /data-motion="shimmer"/);
  assert.match(html, /prism-shimmer[^"]*linear_infinite/);
  assert.match(html, /motion-reduce:animate-none/);
  assert.match(html, /motion-reduce:bg-none/);
  assert.doesNotMatch(html, /_fixed|animate-pulse|border-width/);
});
test("static Skeleton keeps custom geometry and a semantic base without a gradient or animation", () => {
  const html = render({animated:false, className:"size-9 rounded-full", "aria-hidden":true});
  assert.match(html, /data-motion="static"/); assert.match(html, /size-9 rounded-full/);
  assert.match(html, /bg-\(--ole-border-subtle\)/); assert.match(html,/aria-hidden="true"/);
  assert.doesNotMatch(html, /gradient|animate-|rounded-md/);
});

test("dark Skeleton has distinct base and highlight RGB after rounding to 8-bit channels", () => {
  const html = render();
  assert.match(html, /bg-\(--ole-border-subtle\)/);
  assert.match(html, /linear-gradient\(110deg,transparent,var\(--prism-skeleton-highlight,/);

  const styles = new URL("../styles/", import.meta.url);
  const dark = (name: string) => readFileSync(new URL(name, styles), "utf8")
    .match(/\[data-ole-context="dark"\]\s*\{([^}]+)\}/)?.[1] ?? "";
  const tokens = dark("tokens.css");
  const rgb = (token: string) => {
    const channels = tokens.match(new RegExp(token + String.raw`: color\(srgb ([\d. ]+) / 1\)`))?.[1];
    assert.ok(channels, token);
    return channels.split(" ").map(Number);
  };
  const mix = dark("theme-workbench.css").match(
    /--prism-skeleton-highlight:\s*color-mix\(in srgb, var\(--ole-border-subtle\) (\d+)%, var\(--ole-text-primary\)\)/,
  );
  assert.ok(mix);
  const base = rgb("--ole-border-subtle"), ink = rgb("--ole-text-primary");
  const weight = Number(mix[1]) / 100;
  const highlight = base.map((channel, i) => channel * weight + ink[i] * (1 - weight));
  const byte = (channel: number) => Math.round(channel * 255);
  assert.notDeepEqual(base.map(byte), highlight.map(byte));
});
