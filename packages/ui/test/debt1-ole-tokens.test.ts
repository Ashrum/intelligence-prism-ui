import assert from "node:assert/strict";
import { createHash } from "node:crypto";
import { readdirSync, readFileSync } from "node:fs";
import { test } from "node:test";

const styles = new URL("../styles/", import.meta.url);
const coss = new URL("../src/coss/", import.meta.url);
const tokens = readFileSync(new URL("tokens.css", styles));
const hash = (value: Buffer | string) => createHash("sha256").update(value).digest("hex");
const registeredTokens = new Set(
  Array.from(tokens.toString().matchAll(/(^|\s)(--ole-[\w-]+)\s*:/g), ([, , name]) => name),
);
const legacyVariable = /\bvar\(\s*--(?:(?:background|foreground|card|popover|primary|secondary|muted|accent|border|input|ring|destructive|info|success|warning|chromatic|radius)(?:-[\w-]+)?|sidebar(?:-(?:foreground|primary|accent|border|ring)(?:-foreground)?)?)\s*[,)]/;

function assertRegisteredTokens(source: string, filename: string) {
  for (const [name] of source.matchAll(/--ole-[\w-]+/g)) {
    assert.ok(registeredTokens.has(name), `${filename} references unregistered token ${name}`);
  }
}

test("tokens.css matches the generated v1.2.2-m2 artifact across LF and CRLF checkouts", () => {
  const expected = [
    "71643d51da61b404af7fdde9ac788e34d15a9e58abedf3c32475d8383d6dc003", // Git blob (LF)
    "adc2178412773fc6f4036653be0a97df79cce87b028f507dc9caefb53d53b175", // Windows checkout (CRLF)
  ];
  assert.ok(expected.includes(hash(tokens)));
  const baseline = tokens.toString().replaceAll("\r\n", "\n").replace(/^  --ole-feedback-[\w-]+:[^\n]+\n/gm, "");
  assert.equal(hash(baseline), "33fcf474f59954e78f42861ebeaf84e89713a4cb3aee64c90d870dc2554ff1a8");
});

test("public feedback utilities resolve to their intended semantic roles", () => {
  const workbench = readFileSync(new URL("theme-workbench.css", styles), "utf8");
  const colors = Object.fromEntries([...workbench.matchAll(/--color-([\w-]+): var\(--ole-([\w-]+)\);/g)].map(([, utility, token]) => [utility, token]));
  for (const role of ["info", "success", "warning"]) {
    assert.equal(colors[role], `feedback-${role}-subtle-bg`);
    assert.equal(colors[`${role}-foreground`], `feedback-${role}-subtle-fg`);
    assert.equal(colors[`${role}-border`], `feedback-${role}-ui`);
    assert.equal(colors[`${role}-text`], `feedback-${role}-text`);
  }
  for (const [utility, token] of Object.entries({
    destructive: "solid-bg",
    "destructive-foreground": "text",
    "danger-ink": "solid-fg",
    "danger-hover": "solid-bg-hover",
    "danger-pressed": "solid-bg-pressed",
    "danger-selected": "solid-bg-selected",
    "error-surface": "subtle-bg",
    "error-foreground": "subtle-fg",
    "error-border": "ui",
  })) assert.equal(colors[utility], `feedback-danger-${token}`);
  assert.equal(colors.ai, "action-ai-bg");
  assert.equal(colors["focus-inset-danger"], "focus-inset-on-danger");
});

test("the workbench and ruler styles consume the default palettes directly", () => {
  for (const filename of ["theme-workbench.css", "ruler.css"]) {
    const css = readFileSync(new URL(filename, styles), "utf8");
    assert.match(css, /@import "\.\/tokens\.css";/);
    assert.doesNotMatch(css, /--ole-(?:surface|text|accent)-[\w-]+\s*:/);
  }
});

test("production and standalone themes share registered OLE utilities without a legacy bridge", () => {
  const workbench = readFileSync(new URL("theme-workbench.css", styles), "utf8");
  const standalone = readFileSync(new URL("theme.css", styles), "utf8");
  assert.match(standalone, /@import "\.\/theme-workbench\.css";/);
  for (const [name, source] of Object.entries({ workbench, standalone })) {
    assert.doesNotMatch(source, legacyVariable, name);
    assert.doesNotMatch(source, /\bvar\(\s*--sidebar[\w-]*\s*[,)]/, name);
    assert.doesNotMatch(source, /\bprism-light\b|@container\s+style\s*\(|@media[^{}]*\b(?:width|device-width)\b/i, name);
    assert.doesNotMatch(source, /#[\da-f]{3,8}\b|\b(?:rgba?|hsla?|oklch|oklab|color)\(/i, name);
    assertRegisteredTokens(source, name);
  }
  const utilities = workbench.match(/@theme inline\s*\{([^}]+)\}/)?.[1];
  assert.ok(utilities, "Workbench must declare inline theme utilities");
  for (const [, name, value] of utilities.matchAll(/(--[\w-]+):\s*([^;]+);/g)) {
    const reference = /var\(--ole-[\w-]+\)/;
    if (name.startsWith("--animate-")) {
      assert.match(value, /var\(--ole-motion-duration-[\w-]+\)/, name);
      assert.match(value, /var\(--ole-motion-easing-standard\)/, name);
    } else {
      assert.match(value, new RegExp(`^${reference.source}$`), name);
    }
  }
  assert.match(workbench, /@media\s*\(prefers-reduced-motion:\s*reduce\)[\s\S]*?transition-duration:\s*var\(--ole-motion-reduced-duration\)/);
});

test("COSS primitives have no prototype styling, numeric overlay layers or untokenized timing", () => {
  for (const filename of readdirSync(coss).filter(name => name.endsWith(".tsx"))) {
    const source = readFileSync(new URL(filename, coss), "utf8");
    assert.doesNotMatch(source, legacyVariable, filename);
    assert.doesNotMatch(source, /prism-light:|before:shadow-\[|inset-shadow-\[/, filename);
    assert.doesNotMatch(source, /\bz-(?:40|50|60|70)\b/, filename);
    assert.doesNotMatch(source, /\b(?:duration|delay)-\d+\b|\bease-(?:in|out|in-out|linear)\b|\[transition:/, filename);
    assertRegisteredTokens(source, filename);
  }
});
