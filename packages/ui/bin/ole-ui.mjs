#!/usr/bin/env node
import { existsSync, readFileSync } from "node:fs";
import { dirname, join } from "node:path";
import { parseArgs } from "node:util";

const commands = {
  component: ["list", "group", "from"],
  tokens: ["role"],
  template: ["list", "templates"],
  brief: ["template", "components", "tokens", "templates"],
};
const groups = ["ai", "charts", "coss", "data", "glass", "icons", "layout"];
const core = new Set([
  "--ole-surface-layer-0", "--ole-surface-layer-1", "--ole-text-primary", "--ole-text-muted",
  "--ole-border-subtle", "--ole-action-primary-bg", "--ole-action-primary-fg", "--ole-focus-ring",
]);

function fail(code, message, details) {
  throw Object.assign(new Error(message), { response: { error: { code, message, ...details } } });
}

function requireArgs(valid, message) {
  if (!valid) fail("AMBIGUOUS_ARGUMENT", message);
}

function argumentsForCli() {
  const flags = ["json", "list"];
  const options = Object.fromEntries(["json", ...Object.values(commands).flat()].map(name =>
    [name, { type: flags.includes(name) ? "boolean" : "string" }]));
  let parsed;
  try {
    parsed = parseArgs({ options, allowPositionals: true, tokens: true });
  } catch (error) {
    fail("AMBIGUOUS_ARGUMENT", error.message);
  }
  const { values, positionals: [command, ...names], tokens } = parsed;
  requireArgs(Object.hasOwn(commands, command), "Expected component, tokens, template or brief.");
  const keys = Object.keys(values);
  requireArgs(tokens.filter(t => t.kind === "option").length === keys.length, "Specify each flag once.");
  for (const key of keys) {
    requireArgs(key === "json" || commands[command].includes(key), `Unexpected --${key} for ${command}.`);
    requireArgs(flags.includes(key) || values[key].trim(), `Missing value for --${key}.`);
  }
  return { command, names, options: values };
}

function loadManifest() {
  try {
    const path = new URL("../dist/agent-manifest.json", import.meta.url);
    const data = JSON.parse(readFileSync(path, "utf8"));
    if (data?.schemaVersion === "1.0.0" && data.entries?.["@ole/ui"] && data.tokens?.light &&
        data.policy?.workbenchBridge && /^[0-9a-f]{12}$/.test(data.manifestDigest)) return data;
  } catch {
    // Report an interrupted build in the same format as a missing manifest.
  }
  fail("MANIFEST_NOT_BUILT", "Build @ole/ui to generate dist/agent-manifest.json.");
}

function listComponents({ entries, policy }, group) {
  requireArgs(!group || groups.includes(group), "Expected --group " + groups.join("|"));
  const records = Object.keys(entries).sort().flatMap(importPath =>
    Object.keys(entries[importPath]).sort().map(exportName => {
      const { kind, group } = entries[importPath][exportName];
      return { importPath, exportName, kind, group };
    }));
  if (group) return { group, exports: records.filter(item => item.group === group) };
  const summary = {};
  for (const key of groups) {
    const items = records.filter(item => item.group === key);
    const examples = items.filter(item => item.kind === "component" || item.kind === "icon");
    summary[key] = { count: items.length, samples: examples.slice(0, 3).map(item => item.exportName) };
  }
  return {
    groups: summary,
    forbiddenImports: [
      "@ole/ui/dist/*", "@ole/ui/src/*", "@base-ui/*", "lucide-react", "@radix-ui/*",
      "radix-ui", "vaul", "sonner", "framer-motion", "@assistant-ui/*",
    ],
    retiredExports: policy.retiredExports,
    expand: "ole-ui component --list --group <group> --json",
  };
}

function lookup(entries, selectors, from) {
  requireArgs(selectors.length && !selectors.some(s => !s || /[,\s]/.test(s)), "Specify one or more export names.");
  requireArgs(!from || !selectors.some(s => s.includes("#")), "Choose either --from or qualified names.");
  return selectors.map(selector => {
    const parts = selector.split("#");
    const exportName = parts.pop();
    const entry = parts[0] ?? from;
    requireArgs(parts.length <= 1 && exportName && entry !== "", "Expected Name or @ole/ui[/entry]#Name.");
    const candidates = Object.keys(entries).sort().filter(path =>
      (!entry || path === entry) && Object.hasOwn(entries[path], exportName));
    if (!candidates.length) fail("EXPORT_NOT_FOUND", "Unknown export: " + selector, { exportName, importPath: entry });
    if (candidates.length > 1) {
      fail("AMBIGUOUS_EXPORT", "Multiple public entries export " + exportName, {
        exportName, candidates, hint: "Qualify as <entry>#Name or use component Name --from <entry>.",
      });
    }
    const [importPath] = candidates;
    return { importPath, exportName, ...entries[importPath][exportName] };
  });
}

function tokenSubset(tokens, role) {
  if (role === "all") return tokens;
  requireArgs(["core", "surface", "action", "accent", "border", "chart"].includes(role), "Unknown token role: " + role);
  const prefix = "--ole-" + role + "-";
  const result = {};
  for (const [scope, layer] of Object.entries(tokens)) {
    const selected = Object.entries(layer).filter(([name, value]) =>
      role === "core" ? core.has(name) : name.startsWith(prefix) || (scope === "alias" && value.includes("var(" + prefix)));
    if (selected.length) result[scope] = Object.fromEntries(selected);
  }
  return result;
}

function templatePath() {
  for (let dir = process.cwd(); ; dir = dirname(dir)) {
    const pkg = join(dir, "package.json");
    if (existsSync(pkg)) {
      if (JSON.parse(readFileSync(pkg, "utf8"))?.name === "ole-workbench") return join(dir, "workbench-templates.json");
      break;
    }
    if (existsSync(join(dir, ".git")) || dirname(dir) === dir) break;
  }
}

function loadTemplates(path) {
  let text;
  try {
    const file = path ?? templatePath();
    if (file) text = readFileSync(file, "utf8");
  } catch {
    // An explicit path or the nearest package is authoritative, even on failure.
  }
  if (text === undefined) fail("TEMPLATES_UNAVAILABLE", "Supply a readable template manifest with --templates <path>.");
  let data;
  try {
    data = JSON.parse(text);
  } catch {
    fail("INVALID_TEMPLATE_MANIFEST", "Expected valid template JSON.");
  }
  const nonempty = item => typeof item === "string" && item.trim().length > 0;
  const valid = item => nonempty(item?.id) && item.id !== "none" && nonempty(item.status) &&
    [item.invariants, item.creativeSlots, item.sourceFiles].every(Array.isArray);
  if (data?.schemaVersion !== "1.0.0" || !Array.isArray(data.templates) || !data.templates.every(valid) ||
      new Set(data.templates.map(item => item.id)).size !== data.templates.length) {
    fail("INVALID_TEMPLATE_MANIFEST", "Expected schemaVersion 1.0.0 and unique template IDs. The ID none is reserved.");
  }
  return data.templates;
}

function templateById(templates, id) {
  const selected = templates.find(item => item.id === id);
  if (!selected) fail("TEMPLATE_NOT_FOUND", "Unknown template: " + id);
  return selected;
}

function query(manifest, { command, names, options }) {
  const { entries, tokens, policy: { contextAttr, deprecatedColors, workbenchBridge } } = manifest;
  const policy = { contextAttr, deprecatedColors, workbenchBridge };
  switch (command) {
    case "component":
      if (options.list) {
        requireArgs(!names.length && !options.from, "Use --list without names or --from.");
        return listComponents(manifest, options.group);
      }
      requireArgs(!options.group, "Use --group with --list.");
      return { components: lookup(entries, names, options.from) };
    case "tokens": {
      requireArgs(!names.length, "Use tokens --role <role>.");
      const role = options.role ?? "core";
      return { role, tokens: tokenSubset(tokens, role), policy };
    }
    case "template": {
      requireArgs(names.length === (options.list ? 0 : 1), "Specify either --list or one template ID.");
      const templates = loadTemplates(options.templates);
      if (!options.list) return { template: templateById(templates, names[0]) };
      templates.sort((a, b) => a.id < b.id ? -1 : a.id > b.id ? 1 : 0);
      return { templates: templates.map(({ id, status }) => ({ id, status })) };
    }
    case "brief": {
      requireArgs(!names.length && options.components, "Use brief --components Name,Name.");
      const requested = options.components.split(",").map(name => name.trim());
      const selectors = [];
      const components = [];
      const seen = new Set();
      for (const [i, item] of lookup(entries, requested).entries()) {
        const { importPath, exportName, props, domFacts, pitfalls } = item;
        const key = importPath + "#" + exportName;
        if (seen.has(key)) continue;
        seen.add(key);
        selectors.push(requested[i]);
        components.push({ importPath, exportName, props, domFacts, pitfalls });
      }
      const id = options.template ?? "none";
      const version = `${manifest.packageName}@${manifest.packageVersion}+${manifest.manifestDigest}`;
      const receipt = `${version} | tpl:${id} | cmp:${selectors.join(",")}`;
      const result = { receipt, components, policy };
      if (id !== "none") {
        const { status, invariants, creativeSlots } = templateById(loadTemplates(options.templates), id);
        result.template = { id, status, invariants, creativeSlots };
      }
      if (options.tokens) result.tokens = tokenSubset(tokens, options.tokens);
      return result;
    }
  }
}

try {
  const args = argumentsForCli();
  const manifest = loadManifest();
  const result = query(manifest, args);
  const compact = JSON.stringify(result) + "\n";
  if (args.command === "brief" && Buffer.byteLength(compact) > 3584) {
    fail("BRIEF_BUDGET_EXCEEDED", "Brief exceeds 3,584 UTF-8 bytes.", {
      hint: "Request fewer components or omit --tokens. Query tokens or template separately.",
    });
  }
  const readable = args.options.json ? compact : JSON.stringify(result, null, 2) + "\n";
  process.stdout.write(Buffer.byteLength(readable) <= (args.command === "brief" ? 3584 : 1536) ? readable : compact);
} catch (error) {
  if (!error.response) throw error;
  process.stdout.write(JSON.stringify(error.response) + "\n");
  process.exitCode = 1;
}
