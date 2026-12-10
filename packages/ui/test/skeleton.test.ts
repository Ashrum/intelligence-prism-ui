import assert from "node:assert/strict";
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
