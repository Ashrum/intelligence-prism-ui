import { createHash } from "node:crypto";
import { readFileSync, writeFileSync } from "node:fs";
import { fileURLToPath } from "node:url";
import ts from "typescript";
import { galleryGroups } from "../apps/gallery/src/gallery-catalog.ts";
import { RETIRED } from "./check-retired-exports.mjs";
import { colorTokenNames, cssParts } from "./vendor/m4-color/color-rules.mjs";

const ui = new URL("../packages/ui/", import.meta.url);
const read = path => readFileSync(new URL(path, ui), "utf8").replaceAll("\r\n", "\n");
const pkg = JSON.parse(read("package.json"));
const hints = JSON.parse(read("agent-hints.json"));
const examples = galleryGroups.flatMap(group => group.examples);

function canonical(value) {
  if (Array.isArray(value)) return value.map(canonical);
  if (value && typeof value === "object") {
    return Object.fromEntries(Object.keys(value).sort().map(key => [key, canonical(value[key])]));
  }
  return value;
}

// Short display types only. Never include a compiler-generated absolute import path.
function displayType(checker, type, location, fallback, optional = false) {
  if (type.isUnion()) {
    const members = type.types.filter(t => !optional || !(t.flags & ts.TypeFlags.Undefined));
    if (members.length === 1) return displayType(checker, members[0], location, fallback);
    if (members.every(t => t.isLiteral() || (t.flags & ts.TypeFlags.Null))) {
      return members.map(t => checker.typeToString(t)).sort().join("|");
    }
  }
  if (type.getCallSignatures().length) return "callback";
  const text = checker.typeToString(type, location, ts.TypeFormatFlags.UseAliasDefinedOutsideCurrentScope)
    .replace(/import\("[^"]+"\)\./g, "").replaceAll(" | ", "|")
    .replace(/(?:React\.)?ReactElement<unknown, string\|React\.JSXElementConstructor<any>>/g, "ReactElement");
  if (text.includes("import(")) return fallback;
  const name = optional ? text.replace(/\|undefined$/, "") : text;
  if (name.length <= 112 && !name.includes("...")) return name;
  if (type.isUnion() && !type.aliasSymbol && type.types.length <= 6) {
    const alternatives = type.types.filter(t => !optional || !(t.flags & ts.TypeFlags.Undefined))
      .map(t => displayType(checker, t, location, fallback));
    if (!alternatives.includes(fallback)) return [...new Set(alternatives)].sort().join("|");
  }
  // A reference to the exact field is more useful than an invented object or array shape.
  return fallback;
}

// Factor shared fields out of overloads and unions instead of repeating an entire
// base interface for every choice of mode or controlled/uncontrolled state.
function combine(branches) {
  const shared = branches[0].filter(field => branches.every(fields => fields.includes(field)));
  const shape = fields => "{" + fields.sort().join(";") + "}";
  if (branches.length === 1) return shape(shared);
  const options = branches.map(fields => shape(fields.filter(field => !shared.includes(field))));
  const distinct = [...new Set(options)].sort();
  if (distinct.length === 1) return shape(shared);
  const union = distinct.join("|");
  return shared.length ? shape(shared) + "&(" + union + ")" : union;
}

function propsSignature(checker, signature, componentName) {
  const param = signature.parameters[0];
  if (!param) return "{}";
  const location = signature.getDeclaration();
  const props = checker.getTypeOfSymbolAtLocation(param, location);
  // Keep discriminated alternatives separate so required fields do not become optional.
  const branches = props.isUnion() ? props.types : [props];
  const signatures = branches.map(branch => {
    const fields = [];
    for (const field of checker.getPropertiesOfType(branch)) {
      const name = field.getName();
      const optional = (field.flags & ts.SymbolFlags.Optional) !== 0;
      if (optional) {
        if (["ref", "key", "className", "style"].includes(name)) continue;
        const declarations = field.getDeclarations() ?? [];
        if (declarations.length && declarations.every(d => d.getSourceFile().fileName.includes("/@types/react/"))
            && !["children", "disabled", "type", "value", "checked", "required"].includes(name)) continue;
      }
      const type = checker.getTypeOfSymbolAtLocation(field, location);
      const key = /^[\w$]+$/.test(name) ? name : JSON.stringify(name);
      const fallback = "ComponentProps<typeof " + componentName + ">[" + JSON.stringify(name) + "]";
      fields.push(key + (optional ? "?:" : ":") + displayType(checker, type, location, fallback, optional));
    }
    return fields;
  });
  return combine(signatures);
}

function groupOf(subpath, target) {
  if (subpath === "./scoped-overlays") return "coss";
  if (subpath !== ".") return subpath.slice(2);
  const file = target.declarations?.[0]?.getSourceFile().fileName ?? "";
  if (file.includes("/dist/ai/")) return "ai";
  if (/\/dist\/(layout\/workbench-data-primitives|particles\/|data-table|virtual-list|typography)/.test(file)) return "data";
  if (/\/dist\/(layout\/|ruler-|resizable-panels|use-media-query)/.test(file)) return "layout";
  return "coss";
}

function describe(checker, symbol, subpath) {
  const alias = symbol.flags & ts.SymbolFlags.Alias;
  const target = alias ? checker.getAliasedSymbol(symbol) : symbol;
  const name = symbol.name;
  if (!target.declarations?.length) throw new Error("Unresolved public export " + name);
  const info = { group: groupOf(subpath, target), kind: "utility" };
  if (!(target.flags & ts.SymbolFlags.Value) || (alias && checker.getTypeOnlyAliasDeclaration(symbol))) {
    info.kind = "type";
  } else if (subpath === "./icons") {
    info.kind = "icon";
    info.props = "IconProps";
  } else {
    const signatures = checker.getTypeOfSymbolAtLocation(target, target.declarations[0]).getCallSignatures();
    if (/^use[A-Z]/.test(name) && signatures.length) info.kind = "hook";
    else if (/^[A-Z]/.test(name) && signatures.length && !name.endsWith("CreateHandle")) {
      info.kind = "component";
      info.props = [...new Set(signatures.map(sig => propsSignature(checker, sig, name)))].sort().join("|");
    }
  }
  return info;
}

function publicEntries() {
  const roots = Object.entries(pkg.exports).filter(([, entry]) => entry.types && entry.import)
    .map(([subpath, entry]) => ({ subpath, path: fileURLToPath(new URL(entry.types, ui)) }));
  const program = ts.createProgram(roots.map(root => root.path), {
    module: ts.ModuleKind.NodeNext, moduleResolution: ts.ModuleResolutionKind.NodeNext,
    target: ts.ScriptTarget.ES2022, strict: true, types: [], noEmit: true, skipLibCheck: true,
  });
  const checker = program.getTypeChecker();
  const entries = {};
  for (const { subpath, path } of roots) {
    const source = program.getSourceFile(path);
    const module = source && checker.getSymbolAtLocation(source);
    if (!module) throw new Error("Build declarations before indexing " + subpath);
    const entry = pkg.name + subpath.slice(1);
    // getExportsOfModule resolves export * and explicit, selective re-exports.
    const symbols = checker.getExportsOfModule(module);
    const byName = new Map(symbols.map(symbol => [symbol.name, symbol]));
    entries[entry] = Object.fromEntries(symbols.map(symbol => {
      const info = describe(checker, symbol, subpath);
      // Namespace targets can be TS-internal filenames. Link only actual public siblings.
      if (symbol.flags & ts.SymbolFlags.Alias) {
        const target = checker.getAliasedSymbol(symbol);
        const original = byName.get(target.name);
        if (original && original !== symbol && (original === target ||
            (original.flags & ts.SymbolFlags.Alias && checker.getAliasedSymbol(original) === target))) {
          info.aliasOf = original.name;
        }
      }
      return [symbol.name, info];
    }));
  }
  for (const { id, exports, exportModule = pkg.name, aiExports = [] } of examples) {
    for (const [entry, names] of [[exportModule, exports], [pkg.name + "/ai", aiExports]]) {
      for (const name of names) {
        const item = entries[entry]?.[name];
        if (!item) throw new Error("Unknown Gallery export " + entry + "#" + name);
        (item.specimens ??= []).push(id);
      }
    }
  }
  for (const [name, hint] of Object.entries(hints)) {
    const item = entries[pkg.name][name];
    if (item?.kind !== "component") throw new Error("Unmatched component hint " + name);
    Object.assign(item, hint);
  }
  for (const group of Object.values(entries)) {
    for (const item of Object.values(group)) {
      if (item.specimens) item.specimens = [...new Set(item.specimens)].sort();
    }
  }
  return entries;
}

export function cssValue(value) {
  // Match ONLY whole opaque values. A scrim or a color inside a shadow is not a hex swatch.
  const rgb = /^color\(srgb ([\d.]+) ([\d.]+) ([\d.]+)(?: \/ 1(?:\.0+)?)?\)$/.exec(value);
  if (!rgb) return value;
  const channels = rgb.slice(1).map(Number);
  if (!channels.every(c => c >= 0 && c <= 1)) return value;
  return "#" + channels.map(c => Math.round(c * 255).toString(16).padStart(2, "0")).join("").toUpperCase();
}

function setToken(layer, key, value) {
  if (Object.hasOwn(layer, key) && layer[key] !== value) throw new Error("Conflicting token " + key);
  layer[key] = value;
}

function tokenLayers() {
  const css = read("styles/tokens.css");
  const tokens = {};
  const selectors = new Map([
    [":root", "light"],
    ['[data-ole-context="light"]', "light"],
    ['[data-ole-context="dark"]', "dark"],
    ['[data-ole-context="paperForcedLight"]', "paperForcedLight"],
    [':root, [data-ole-density="default"]', "density:default"],
    ['[data-ole-density="compact"]', "density:compact"],
  ]);
  for (const { header, fields } of cssParts(css).blocks) {
    const scope = selectors.get(header.replace(/\s+/g, " "));
    for (const [key, value] of fields) {
      if (!key.startsWith("--")) continue;
      if (!scope) throw new Error("Unknown token selector " + header);
      setToken(tokens[scope] ??= {}, key, cssValue(value));
    }
  }
  const names = colorTokenNames(css);
  // Only public Tailwind aliases, never the local layout variables on individual slots.
  tokens.alias = {};
  for (const { header, fields } of cssParts(read("styles/theme-workbench.css")).blocks) {
    if (header !== "@theme inline") continue;
    for (const [key, value] of fields) {
      if (!key.startsWith("--")) continue;
      for (const [token] of value.matchAll(/--ole-[\w-]+/g)) {
        if (!names.has(token)) throw new Error("Unresolved token " + token);
      }
      setToken(tokens.alias, key, value);
    }
  }
  return tokens;
}

export function buildManifest() {
  const content = canonical({
    schemaVersion: "1.0.0", packageName: pkg.name, packageVersion: pkg.version,
    entries: publicEntries(), tokens: tokenLayers(),
    policy: {
      contextAttr: "data-ole-context", deprecatedColors: "unknown", retiredExports: [...RETIRED].sort(),
      workbenchBridge: {
        source: "host-convention",
        note: "prism.css 经 --wb-color-* 桥接。祖先保留 [data-ole-context]，自建 Portal 宿主用 useOlePortalAttributes()。",
        forbiddenOverrides: ["--wb-color-*", "--color-*", "--ole-*", "--prism-ruler-*", "[data-slot=*]"],
      },
    },
  });
  const manifestDigest = createHash("sha256").update(JSON.stringify(content)).digest("hex").slice(0, 12);
  return { ...content, manifestDigest };
}

if (import.meta.main) {
  const manifest = buildManifest();
  writeFileSync(new URL("dist/agent-manifest.json", ui), JSON.stringify(manifest) + "\n");
  console.log("Built agent manifest " + manifest.manifestDigest);
}
