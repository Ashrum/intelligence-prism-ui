import assert from "node:assert/strict";
import { test } from "node:test";
import { createElement } from "react";
import { renderToStaticMarkup } from "react-dom/server";
import { Button } from "@ole/ui";

test("a pending submit button stays focusable while exposing busy and unavailable states", () => {
  const html = renderToStaticMarkup(createElement(Button, { loading: true, type: "submit" }, "Run"));
  assert.match(html, /type="submit"/);
  assert.match(html, /aria-busy="true"/);
  assert.match(html, /aria-disabled="true"/);
  assert.doesNotMatch(html, /\sdisabled(?:=|\s|>)/);
});

test("a disabled link render loses the URL and tab stop while keeping link semantics", () => {
  const anchor = createElement("a", { href: "#review" });
  const enabled = renderToStaticMarkup(createElement(Button, { render: anchor }, "Review"));
  const disabled = renderToStaticMarkup(createElement(Button, { disabled: true, render: anchor }, "Review"));
  assert.match(enabled, /href="#review"/);
  assert.match(disabled, /role="link"/);
  assert.match(disabled, /tabindex="-1"/i);
  assert.match(disabled, /aria-disabled="true"/);
  assert.doesNotMatch(disabled, /href=|\sdisabled=/);
});
