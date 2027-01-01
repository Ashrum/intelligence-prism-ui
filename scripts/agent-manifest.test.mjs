import assert from "node:assert/strict";
import { createHash } from "node:crypto";
import { readFileSync } from "node:fs";
import { isBuiltin } from "node:module";
import { test } from "node:test";
import ts from "typescript";
import { galleryGroups } from "../apps/gallery/src/gallery-catalog.ts";
import { buildManifest, cssValue } from "./build-agent-manifest.mjs";
import { RETIRED } from "./check-retired-exports.mjs";

const ui = new URL("../packages/ui/", import.meta.url);
const json = name => JSON.parse(readFileSync(new URL(name, ui), "utf8"));
const pkg = json("package.json");
const manifest = json("dist/agent-manifest.json");
const root = manifest.entries["@ole/ui"];
const paths = ["@ole/ui", "@ole/ui/ai", "@ole/ui/charts", "@ole/ui/glass", "@ole/ui/icons", "@ole/ui/scoped-overlays"];

test("all six entries match the shipped runtime and distinguish types, aliases and collisions", async () => {
  assert.deepEqual(Object.keys(manifest.entries), paths);
  for (const path of paths) {
    const records = manifest.entries[path];
    const runtime = await import(path);
    assert.deepEqual(Object.keys(records).filter(name => records[name].kind !== "type"), Object.keys(runtime).sort(), path);
    assert.ok(Object.values(records).some(record => record.kind === "type"), path);
  }
  for (const name of ["OTPField", "SplitReviewPane", "Menu", "AiStateChip", "BatchTrack", "OpticalBatchTrack"]) {
    assert.equal(root[name].kind, "component", name);
  }
  const glass = manifest.entries["@ole/ui/glass"];
  assert.deepEqual(Object.keys(glass), ["GlassSurface", "HoldAction", "HoldActionProps", "HoldChoice", "VoiceWave"]);
  for (const [name, record] of Object.entries(glass)) {
    assert.equal(record.group, "glass");
    assert.equal(record.kind, ["HoldActionProps", "HoldChoice"].includes(name) ? "type" : "component");
    assert.equal(root[name], undefined);
  }
  assert.equal(root.BatchTrack.aliasOf, "OpticalBatchTrack");
  assert.equal(root.BatchTrack.props, root.OpticalBatchTrack.props);
  assert.equal(root.proportionSlots, undefined);
  assert.equal(root.MenuCreateHandle.kind, "utility");
  assert.equal(root.useOlePortalAttributes.kind, "hook");
  assert.equal(manifest.entries["@ole/ui/icons"].Menu.kind, "icon");
  assert.equal(manifest.entries["@ole/ui/icons"].Menu.props, "IconProps");
  assert.equal(root.MenuPrimitive.aliasOf, undefined);
  assert.equal(manifest.entries["@ole/ui/icons"].IconComponent.kind, "type");
  assert.equal(manifest.entries["@ole/ui/ai"].AiStateChip.props, root.AiStateChip.props);
});

test("compact props keep required fields, CVA choices, Omit and discriminated alternatives", () => {
  assert.match(root.Button.props, /variant\?:[^;}]*"ai"/);
  assert.match(root.Button.props, /focusMode\?:[^;}]*"inset"/);
  assert.doesNotMatch(root.Button.props, /asChild|onPointerMove|onAnimationEnd/);
  assert.match(root.ScoreRateMeter.props, /[;{]label:string[;}]/);
  assert.match(root.ScoreRateMeter.props, /[;{]value:number[;}]/);
  assert.match(root.AiStateChip.props, /tone\?:/);
  assert.doesNotMatch(root.AiStateChip.props, /variant/);
  assert.match(root.Tree.props, /multiple:true/);
  assert.match(root.Tree.props, /multiple\?:false/);
  assert.match(root.Calendar.props, /selected:Date\|undefined/);
  assert.match(root.BulkActionBar.props, /actions:[^}]*onClick/);
});

test("hints and catalog references resolve without inventing specimen IDs", () => {
  const ids = new Set(galleryGroups.flatMap(group => group.examples.map(item => item.id)));
  const hints = json("agent-hints.json");
  assert.equal(Object.keys(hints).length, 14);
  for (const [name, hint] of Object.entries(hints)) {
    assert.deepEqual(Object.keys(hint).sort(), ["domFacts", "pitfalls", "recipe", "specimen"]);
    assert.ok(hint.recipe.startsWith("<") && !/[\r\n]/.test(hint.recipe));
    assert.ok(hint.domFacts.length && hint.pitfalls.length <= 3);
    assert.ok(hint.pitfalls.every(text => [...text].length <= 80));
    assert.ok(hint.specimen === null || ids.has(hint.specimen), name);
    for (const key of Object.keys(hint)) assert.deepEqual(root[name][key], hint[key], name);
  }
  assert.ok(root.Button.specimens.includes("button"));
  assert.equal(manifest.policy.deprecatedColors, "unknown");
  assert.equal(manifest.policy.workbenchBridge.source, "host-convention");
  assert.deepEqual(manifest.policy.retiredExports, [...RETIRED].sort());
});

test("tokens preserve all contexts, alpha, density, composite CSS values and alias scope", () => {
  assert.equal(cssValue("color(srgb 1.2 0 0)"), "color(srgb 1.2 0 0)");
  assert.equal(cssValue("color(srgb 1 0 0 / 1.0)"), "#FF0000");
  const tokens = manifest.tokens;
  const primary = "--ole-action-primary-bg";
  assert.equal(tokens.light[primary], "#171717");
  assert.equal(tokens.dark[primary], "#EDEDED");
  assert.equal(tokens.paperForcedLight[primary], "#171717");
  assert.equal(tokens.light["--ole-overlay-scrim"], "color(srgb 0 0 0 / 0.32)");
  assert.match(tokens.dark["--ole-shadow-menu"], /^0px .*color\(srgb .* \/ 0\.55\)$/);
  for (const density of ["default", "compact"]) {
    assert.equal(tokens["density:" + density]["--ole-control-height-sm"], "var(--ole-density-" + density + "-control-height-sm)");
  }
  assert.equal(tokens.alias["--color-primary"], "var(--ole-action-primary-bg)");
  assert.match(tokens.alias["--animate-skeleton"], /var\(.*\).*var\(/);
  assert.equal(tokens.alias["--wb-page-padding"], undefined);
});

test("digest identifies deterministic manifest content across independent extractions", () => {
  const { manifestDigest, ...content } = manifest;
  assert.equal(content.schemaVersion, "1.0.0");
  assert.equal(content.packageName, pkg.name);
  assert.equal(content.packageVersion, pkg.version);
  const pathPattern = /\/(?:Users|home|builds|tmp|opt|var|root|node_modules)\/|[A-Z]:[\\/]|import\(/;
  assert.ok(!pathPattern.test(JSON.stringify(content)), "Machine-local path in manifest");
  assert.equal(manifestDigest, createHash("sha256").update(JSON.stringify(content)).digest("hex").slice(0, 12));
  assert.equal(buildManifest().manifestDigest, manifestDigest);
});

test("browser module closures contain no builtins, CLI or manifest imports", () => {
  const seen = new Set();
  function visit(url) {
    if (seen.has(url.href)) return;
    seen.add(url.href);
    const source = readFileSync(url, "utf8");
    assert.doesNotMatch(source, /agent-manifest\.json|bin\/ole-ui\.mjs/, url.pathname);
    function inspect(node) {
      const call = ts.isCallExpression(node) && (node.expression.kind === ts.SyntaxKind.ImportKeyword ||
        (ts.isIdentifier(node.expression) && node.expression.text === "require"));
      const specifier = call ? node.arguments[0] : node.moduleSpecifier;
      if (specifier || call) {
        assert.ok(specifier && ts.isStringLiteralLike(specifier), "Unknown browser dependency in " + url.pathname);
        const name = specifier.text;
        assert.ok(!isBuiltin(name) && !name.startsWith("node:"), url.pathname + " imports " + name);
        if (name.startsWith(".")) visit(new URL(name, url));
      }
      ts.forEachChild(node, inspect);
    }
    inspect(ts.createSourceFile(url.pathname, source, ts.ScriptTarget.Latest, false, ts.ScriptKind.JS));
  }
  for (const entry of Object.values(pkg.exports)) {
    if (entry.import) visit(new URL(entry.import, ui));
  }
  assert.ok(seen.has(new URL("dist/coss/button.js", ui).href));
});
