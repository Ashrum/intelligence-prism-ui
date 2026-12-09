import { existsSync, readFileSync, realpathSync, readdirSync } from "node:fs";
import { dirname, isAbsolute, join, relative, resolve, sep } from "node:path";
import { fileURLToPath } from "node:url";
import ts from "typescript";
import { resolveConfig } from "vite";

const repo = fileURLToPath(new URL("../", import.meta.url));
const sourceExt = /\.(?:[cm]?[tj]sx?|css|html)$/i;
const literals = node => node && (ts.isStringLiteralLike(node) || ts.isNoSubstitutionTemplateLiteral(node))
  ? [node.text] : node && ts.isArrayLiteralExpression(node) ? node.elements.flatMap(literals) : [];

// Only module/stylesheet requests count; source inventory strings are not imports.
export function requests(file, source) {
  const result = [];
  const add = (name, line) => result.push({ name, line });
  if (/\.html$/i.test(file)) {
    // Only executable inline modules share the JS walker; src scripts and link assets remain direct requests.
    const tags = /<!--[\s\S]*?(?:-->|$)|<([\w:-]+)(?=[\s/>])((?:[^>"']|"[^"]*"|'[^']*')*)>/gi;
    for (let tag; (tag = tags.exec(source));) {
      const name = tag[1]?.toLowerCase();
      if (!name) continue;
      if (/^(?:textarea|title|style|noscript|iframe|noembed|noframes|xmp)$/.test(name)) {
        const close = new RegExp(`</${name}\\s*>`, "gi");
        close.lastIndex = tags.lastIndex;
        tags.lastIndex = close.exec(source) ? close.lastIndex : source.length;
        continue;
      }
      if (name !== "link" && name !== "script") continue;
      const attrs = new Map();
      for (const attr of tag[2].matchAll(/([^\s=/>]+)(?:\s*=\s*(?:"([^"]*)"|'([^']*)'|([^\s>]+)))?/g)) {
        const key = attr[1].toLowerCase();
        if (!attrs.has(key)) attrs.set(key, attr[2] ?? attr[3] ?? attr[4] ?? "");
      }
      const external = attrs.get(name === "link" ? "href" : "src");
      if (external) add(external, source.slice(0, tag.index).split("\n").length);
      if (name !== "script") continue;
      const start = tags.lastIndex;
      const close = /<\/script\s*>/gi;
      close.lastIndex = start;
      const end = close.exec(source);
      tags.lastIndex = end ? close.lastIndex : source.length;
      if (!attrs.has("src") && attrs.get("type")?.toLowerCase() === "module") {
        const lineOffset = source.slice(0, start).split("\n").length - 1;
        for (const { name: spec, line } of requests(file + ".mjs", source.slice(start, end?.index))) add(spec, lineOffset + line);
      }
    }
  } else if (/\.css$/i.test(file)) {
    const css = source.replace(/\/\*[\s\S]*?\*\//g, text => text.replace(/[^\n]/g, " "));
    const pattern = /@(?:import|reference|source)\s+["']([^"']+)["']|url\(\s*["']?([^)"'\s]+)["']?\s*\)/gi;
    for (const match of css.matchAll(pattern)) add(match[1] ?? match[2], css.slice(0, match.index).split("\n").length);
  } else {
    const tree = ts.createSourceFile(file, source, ts.ScriptTarget.Latest, true);
    const visit = node => {
      let spec;
      if (ts.isImportDeclaration(node) || ts.isExportDeclaration(node)) spec = node.moduleSpecifier;
      else if (ts.isImportTypeNode(node) && ts.isLiteralTypeNode(node.argument)) spec = node.argument.literal;
      else if (ts.isExternalModuleReference(node)) spec = node.expression;
      else if (ts.isCallExpression(node) && (node.expression.kind === ts.SyntaxKind.ImportKeyword ||
        /^(?:require(?:\.resolve)?|import\.meta\.glob)$/.test(node.expression.getText(tree)))) spec = node.arguments[0];
      else if (ts.isNewExpression(node) && node.expression.getText(tree) === "URL" &&
        node.arguments?.[1]?.getText(tree) === "import.meta.url") spec = node.arguments[0];
      for (const name of literals(spec)) add(name, 1 + tree.getLineAndCharacterOfPosition(spec.getStart(tree)).line);
      ts.forEachChild(node, visit);
    };
    visit(tree);
  }
  return result;
}

function physical(path) {
  // Resolve workspace symlinks even when a requested subpath does not exist yet.
  if (existsSync(path)) return realpathSync(path);
  const parent = dirname(path);
  return parent === path ? path : join(physical(parent), path.slice(parent.length + (parent.endsWith(sep) ? 0 : 1)));
}

export function boundaryReason(spec, file, { root, exports, aliases = [], paths = {}, pathsBase }) {
  const clean = spec.replace(/[?#].*$/, "").replaceAll("\\", "/");
  if (!clean || /^(?:data|https?|blob):/.test(clean)) return;
  const targets = [clean];
  for (const { find, replacement } of aliases) {
    const match = typeof find === "string" ? clean === find || clean.startsWith(find + "/") : new RegExp(find).test(clean);
    if (match) { targets.push(clean.replace(find, replacement)); break; }
  }
  for (const [key, replacements] of Object.entries(paths)) {
    const star = key.indexOf("*");
    const capture = star < 0 ? "" : clean.slice(star, clean.length - (key.length - star - 1));
    if (star < 0 ? key !== clean : !clean.startsWith(key.slice(0, star)) || !clean.endsWith(key.slice(star + 1))) continue;
    for (const item of replacements) targets.push(resolve(pathsBase, item.replace("*", capture)));
  }
  const ui = physical(join(root, "packages/ui"));
  for (let target of targets) {
    if (target === "@ole/ui" || target.startsWith("@ole/ui/")) {
      if (!Object.hasOwn(exports, "." + target.slice(7))) return "未公开的 @ole/ui 子路径";
      continue;
    }
    if (target.startsWith("/@fs/")) target = target.slice(4);
    if (!target.startsWith(".") && !isAbsolute(target)) {
      if (!target.startsWith("packages/ui/")) continue;
      target = resolve(root, target);
    }
    const path = physical(resolve(dirname(file), target)); const rel = relative(ui, path);
    if (rel === "" || (rel !== ".." && !rel.startsWith(".." + sep) && !isAbsolute(rel))) return "绕过 @ole/ui 公开入口";
  }
}

function* files(dir) {
  for (const entry of readdirSync(dir, { withFileTypes: true })) {
    const path = join(dir, entry.name);
    if (entry.isDirectory()) {
      if (!["dist", "node_modules", ".cache", ".vite"].includes(entry.name)) yield* files(path);
    } else if (sourceExt.test(entry.name)) yield path;
  }
}

export async function checkGallery(root = repo) {
  const gallery = join(root, "apps/gallery");
  const manifest = JSON.parse(readFileSync(join(root, "packages/ui/package.json"), "utf8"));
  const configFile = join(gallery, "tsconfig.json");
  const tsconfig = ts.getParsedCommandLineOfConfigFile(configFile, {}, { ...ts.sys, onUnRecoverableConfigFileDiagnostic(d) { throw Error(String(d.messageText)); } });
  if (!tsconfig || tsconfig.errors.length) throw Error("无法核对 Gallery TS 配置");
  const { paths, baseUrl, pathsBasePath } = tsconfig.options;
  const vite = await resolveConfig({ root: gallery, logLevel: "silent" }, "build");
  const context = { root, exports: manifest.exports, aliases: vite.resolve.alias, paths, pathsBase: baseUrl ?? pathsBasePath ?? gallery };
  const errors = [];
  for (const file of files(gallery)) {
    for (const { name, line } of requests(file, readFileSync(file, "utf8"))) {
      const reason = boundaryReason(name, file, context);
      if (reason) errors.push(`${relative(root, file)}:${line}: ${reason}: ${name}`);
    }
  }
  return errors;
}

if (import.meta.main) {
  const errors = await checkGallery();
  if (errors.length) { console.error(errors.join("\n")); process.exitCode = 1; }
  else console.log("Gallery public imports: 0 violations");
}
