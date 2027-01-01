import assert from "node:assert/strict";
import { spawnSync } from "node:child_process";
import { copyFileSync, lstatSync, mkdirSync, mkdtempSync, readFileSync, rmSync, writeFileSync } from "node:fs";
import { join } from "node:path";
import { test } from "node:test";
import { fileURLToPath } from "node:url";

const root = fileURLToPath(new URL("../", import.meta.url));
const ui = join(root, "packages/ui");
const cli = join(ui, "bin/ole-ui.mjs");
const manifest = JSON.parse(readFileSync(join(ui, "dist/agent-manifest.json"), "utf8"));

function fixture(t) {
  const cache = join(root, ".cache");
  mkdirSync(cache, { recursive: true });
  assert.ok(lstatSync(cache).isDirectory(), "fixture cache must be a local directory");
  const dir = mkdtempSync(join(cache, "ole-ui-cli-"));
  t.after(() => rmSync(dir, { recursive: true, force: true }));
  return dir;
}

function run(args, { cwd = root, file = cli, error, json = true } = {}) {
  const result = spawnSync(process.execPath, [file, ...args, ...(json ? ["--json"] : [])], { cwd, encoding: "utf8" });
  if (result.error) throw result.error;
  const { stdout, stderr, status } = result;
  assert.ok(error ? status > 0 : status === 0, `${args.join(" ")}: ${stderr || stdout}`);
  const data = JSON.parse(stdout);
  if (error) {
    assert.equal(data.error.code, error);
    assert.ok(data.error.message);
  }
  return { stdout, data };
}

const names = "Button,Select,Sheet";
test("default JSON responses are deterministic and fit their UTF-8 budgets, including LF", t => {
  function measure(args, limit) {
    const { stdout, data } = run(args);
    assert.equal(stdout, run(args).stdout);
    assert.ok(stdout.endsWith("\n"));
    const bytes = Buffer.byteLength(stdout, "utf8");
    t.diagnostic(`${args.join(" ")} --json = ${bytes} B`);
    assert.ok(bytes <= limit, `${bytes} > ${limit}`);
    return data;
  }
  const list = measure(["component", "--list"], 1536);
  assert.equal(list.groups.glass.count, 5);
  const glass = run(["component", "--list", "--group", "glass"]).data.exports;
  assert.deepEqual(glass.map(item => item.exportName), Object.keys(manifest.entries["@ole/ui/glass"]));
  assert.ok(glass.every(item => item.importPath === "@ole/ui/glass"));
  assert.ok(list.groups.icons.count && list.groups.icons.samples.length);
  assert.ok(list.forbiddenImports && list.expand.includes("--group"));
  const core = measure(["tokens"], 1536);
  assert.equal(core.role, "core");
  for (const scope of ["light", "dark", "paperForcedLight"]) {
    assert.equal(core.tokens[scope]["--ole-text-primary"], manifest.tokens[scope]["--ole-text-primary"]);
  }
  assert.ok(core.policy.workbenchBridge.forbiddenOverrides.length);

  const brief = measure(["brief", "--template", "none", "--components", names], 3584);
  assert.deepEqual(run(["brief", "--components", names], { json: false }).data, brief);
  assert.deepEqual(run(["component", "--list"], { json: false }).data, list);
  assert.equal(brief.receipt, `@ole/ui@${manifest.packageVersion}+${manifest.manifestDigest} | tpl:none | cmp:${names}`);
  assert.deepEqual(brief.components.map(c => c.exportName), names.split(","));
  for (const item of brief.components) {
    const original = manifest.entries["@ole/ui"][item.exportName];
    for (const key of ["props", "domFacts", "pitfalls"]) {
      assert.ok(item[key]?.length, `${item.exportName}.${key}`);
      assert.deepEqual(item[key], original[key]);
    }
  }
});

test("group and all-role queries expand the summary", () => {
  const icons = run(["component", "--list", "--group", "icons"]).data.exports;
  assert.deepEqual(icons.map(item => item.exportName), Object.keys(manifest.entries["@ole/ui/icons"]).sort());
  assert.deepEqual(run(["tokens", "--role", "all"]).data.tokens, manifest.tokens);
  for (const role of ["surface", "accent", "border", "chart"]) {
    const { light } = run(["tokens", "--role", role]).data.tokens;
    assert.ok(Object.keys(light).length && Object.keys(light).every(key => key.startsWith("--ole-" + role + "-")));
  }
  const action = run(["tokens", "--role", "action"]).data.tokens;
  assert.equal(action.alias["--color-primary"], "var(--ole-action-primary-bg)");
  assert.equal(action.dark["--ole-action-primary-bg"], manifest.tokens.dark["--ole-action-primary-bg"]);
  assert.ok(!Object.hasOwn(action.light, "--ole-text-primary"));
  const core = run(["brief", "--components", "Button", "--tokens", "core"]).data.tokens;
  assert.deepEqual(core, run(["tokens"]).data.tokens);
});

test("component and brief resolve names by public entry and report ambiguity", () => {
  for (const args of [["component", "Menu"], ["brief", "--components", "Button,Menu"]]) {
    const { data } = run(args, { error: "AMBIGUOUS_EXPORT" });
    assert.deepEqual(data.error.candidates, ["@ole/ui", "@ole/ui/icons"]);
  }
  run(["component", "AiStateChip"], { error: "AMBIGUOUS_EXPORT" });
  run(["component", "NotAnOleExport"], { error: "EXPORT_NOT_FOUND" });
  run(["component", "@ole/ui/icons#Menu", "--from", "@ole/ui"], { error: "AMBIGUOUS_ARGUMENT" });
  run(["brief", "--components", "Button,"], { error: "AMBIGUOUS_ARGUMENT" });
  const { components } = run(["component", "Sheet", "@ole/ui/icons#Menu", "@ole/ui#AiStateChip"]).data;
  assert.deepEqual(components.map(c => c.importPath), ["@ole/ui", "@ole/ui/icons", "@ole/ui"]);
  assert.ok(components[0].recipe && components[0].specimen);
  assert.equal(components[1].kind, "icon");
  assert.deepEqual(run(["component", "Menu", "--from", "@ole/ui/icons"]).data.components, [components[1]]);
  const both = run(["brief", "--components", "Button,@ole/ui#Menu,@ole/ui/icons#Menu"]).data;
  assert.deepEqual(both.components.map(c => c.importPath), ["@ole/ui", "@ole/ui", "@ole/ui/icons"]);
  assert.equal(both.components[2].props, "IconProps");
  const once = run(["brief", "--components", "Button,Button,@ole/ui#Button"]).data;
  assert.deepEqual(once, run(["brief", "--components", "Button"]).data);
});

test("invalid flag combinations fail without fallback or a partial result", () => {
  for (const args of [
    ["unknown"], ["component", "--list", "Button"], ["component", "--group", "coss"],
    ["component", "--list", "--list"], ["template", "x", "y"], ["brief", "--components", " "],
    ["tokens", "--group", "layout"], ["tokens", "--role", "other"],
  ]) run(args, { error: "AMBIGUOUS_ARGUMENT" });
});

test("a missing build and an oversized brief produce actionable JSON errors", t => {
  const dir = fixture(t);
  mkdirSync(join(dir, "bin"));
  const file = join(dir, "bin/ole-ui.mjs");
  copyFileSync(cli, file);
  run(["component", "--list"], { file, error: "MANIFEST_NOT_BUILT" });
  run(["unknown"], { file, error: "AMBIGUOUS_ARGUMENT" });
  mkdirSync(join(dir, "dist"));
  writeFileSync(join(dir, "dist/agent-manifest.json"), "{}");
  run(["tokens"], { file, error: "MANIFEST_NOT_BUILT" });
  const large = names + ",NumericText,ScoreRateMeter,Meter,Progress,ProgressDotTrack,PrismRulerShell,PageHeader,LayoutList,LayoutForm,LayoutFocus,SplitReviewPane";
  const { data } = run(["brief", "--components", large], { error: "BRIEF_BUDGET_EXCEEDED" });
  assert.ok(data.error.hint);
});

test("template discovery honors package and Git boundaries and never falls back from explicit paths", t => {
  const host = fixture(t);
  const cwd = join(host, "nested");
  mkdirSync(cwd);
  const template = { id: "z", status: "candidate", invariants: ["keep"], creativeSlots: [], sourceFiles: [] };
  const write = (path, value) => writeFileSync(join(host, path), JSON.stringify(value));
  write("package.json", { name: "ole-workbench" });
  write("workbench-templates.json", { schemaVersion: "1.0.0", templates: [template, { ...template, id: "a" }] });
  const list = ["template", "--list"];
  assert.deepEqual(run(list, { cwd }).data.templates.map(item => item.id), ["a", "z"]);
  assert.deepEqual(run(["template", "z"], { cwd }).data.template, template);
  assert.deepEqual(run(["brief", "--components", "Button", "--template", "z"], { cwd }).data.template.invariants, ["keep"]);
  run(["template", "missing"], { cwd, error: "TEMPLATE_NOT_FOUND" });
  run([...list, "--templates", "missing.json"], { cwd, error: "TEMPLATES_UNAVAILABLE" });
  write("nested/bad.json", { schemaVersion: "1.0.0", templates: [{ ...template, invariants: "bad" }] });
  run([...list, "--templates", "bad.json"], { cwd, error: "INVALID_TEMPLATE_MANIFEST" });
  for (const data of [
    { schemaVersion: "1.0.0", templates: [template, template] },
    { schemaVersion: "1.0.0", templates: [{ ...template, id: "none" }] },
    { schemaVersion: "0.0.1", templates: [] },
  ]) {
    write("nested/bad.json", data);
    run([...list, "--templates", "bad.json"], { cwd, error: "INVALID_TEMPLATE_MANIFEST" });
  }
  writeFileSync(join(cwd, "bad.json"), "{");
  run([...list, "--templates", "bad.json"], { cwd, error: "INVALID_TEMPLATE_MANIFEST" });
  const blocked = join(host, "blocked");
  mkdirSync(join(blocked, ".git"), { recursive: true });
  run(list, { cwd: blocked, error: "TEMPLATES_UNAVAILABLE" });
  write("nested/package.json", { name: "other" });
  assert.deepEqual(run(["template", "z", "--templates", "../workbench-templates.json"], { cwd }).data.template, template);
  run(list, { cwd, error: "TEMPLATES_UNAVAILABLE" });
  for (const option of [[], ["--template", "none"]]) {
    const { data } = run(["brief", "--components", "Button", ...option, "--templates", "bad.json"], { cwd });
    assert.match(data.receipt, /tpl:none/);
  }
});

test("the offline npm package includes the executable and manifest, excluding build hints", t => {
  const dir = fixture(t);
  const result = spawnSync("npm", ["pack", "--dry-run", "--json"], {
    cwd: ui, encoding: "utf8",
    env: {
      PATH: process.env.PATH, HOME: dir, TMPDIR: dir, npm_config_cache: join(dir, "npm-cache"),
      npm_config_userconfig: join(dir, "user.npmrc"), npm_config_globalconfig: join(dir, "global.npmrc"),
      npm_config_offline: "true", npm_config_ignore_scripts: "true", npm_config_update_notifier: "false",
    },
  });
  if (result.error) throw result.error;
  assert.equal(result.status, 0, result.stderr);
  const [pack] = JSON.parse(result.stdout);
  assert.equal(pack.name, "@ole/ui");
  const files = new Map(pack.files.map(file => [file.path, file.mode]));
  assert.ok(files.get("bin/ole-ui.mjs") & 0o111, "missing or non-executable CLI");
  assert.match(readFileSync(cli, "utf8"), /^#!\/usr\/bin\/env node\n/);
  assert.ok(files.has("dist/agent-manifest.json"));
  const paths = JSON.parse(readFileSync(join(ui, "package.json"), "utf8")).exports;
  for (const entry of [...Object.values(paths["./glass"]), paths["./styles/glass.css"]]) {
    assert.ok(files.has(entry.slice(2)), "missing public glass asset " + entry);
  }
  assert.ok(!files.has("agent-hints.json"));
});
