import { existsSync, readFileSync, realpathSync, readdirSync } from "node:fs";
import { dirname, isAbsolute, join, relative, resolve, sep } from "node:path";
import { fileURLToPath } from "node:url";
import ts from "typescript";
import { resolveConfig } from "vite";

const repo = fileURLToPath(new URL("../", import.meta.url));
const sourceExt = /\.(?:[cm]?[tj]sx?|css|html)$/i;
const literals = node => node && (ts.isStringLiteralLike(node) || ts.isNoSubstitutionTemplateLiteral(node))
  ? [node.text] : node && ts.isArrayLiteralExpression(node) ? node.elements.flatMap(literals) : [];

// HTML names producing ASCII (the module/path alphabet), plus the common legacy nbsp.
const asciiRefs = {
  AMP: "&", amp: "&", apos: "'", ast: "*", bsol: "\\", colon: ":", comma: ",", commat: "@", DiacriticalGrave: "`",
  dollar: "$", equals: "=", excl: "!", fjlig: "fj", grave: "`", GT: ">", gt: ">", Hat: "^", lbrace: "{",
  lbrack: "[", lcub: "{", lowbar: "_", lpar: "(", lsqb: "[", LT: "<", lt: "<", midast: "*", nbsp: "\u00a0",
  NewLine: "\n", num: "#", percnt: "%", period: ".", plus: "+", quest: "?", QUOT: '"', quot: '"', rbrace: "}",
  rbrack: "]", rcub: "}", rpar: ")", rsqb: "]", semi: ";", sol: "/", Tab: "\t", UnderBar: "_", verbar: "|",
  vert: "|", VerticalLine: "|",
};
const c1 = new TextDecoder("windows-1252");
function attributeValue(raw) {
  return raw.replace(/&(?:#[xX]([\da-fA-F]+);?|#(\d+);?|([a-zA-Z][a-zA-Z0-9]*)(;?))/g,
    (whole, hex, decimal, name, semi, index) => {
      if (name) {
        if (!Object.hasOwn(asciiRefs, name)) return whole;
        if (!semi && (!/^(?:AMP|amp|LT|lt|GT|gt|QUOT|quot|nbsp)$/.test(name) ||
            /[=a-zA-Z0-9]/.test(raw.charAt(index + whole.length)))) return whole;
        return asciiRefs[name];
      }
      const n = Number.parseInt(hex ?? decimal, hex ? 16 : 10);
      if (!n || n > 0x10ffff || (n >= 0xd800 && n <= 0xdfff)) return "\uFFFD";
      return n >= 0x80 && n <= 0x9f ? c1.decode(Uint8Array.of(n)) : String.fromCodePoint(n);
    });
}

const htmlSpace = /^[\t\n\f\r ]+|[\t\n\f\r ]+$/g;
const voidHtml = /^(?:area|base|br|col|embed|hr|img|input|link|meta|param|source|track|wbr)$/;
function elementNamespace(parent, name) {
  // An integration point is itself foreign; its eligible *children* are parsed as HTML.
  if (parent?.ns === "svg" && !/^(?:desc|title|foreignobject)$/.test(parent.name)) return "svg";
  if (parent?.ns === "math") {
    if (parent.name === "annotation-xml" && name === "svg") return "svg";
    const textPoint = /^(?:mi|mo|mn|ms|mtext)$/.test(parent.name) && !/^(?:mglyph|malignmark)$/.test(name);
    if (!textPoint && !parent.htmlAnnotation) return "math";
  }
  return name === "svg" || name === "math" ? name : "html";
}

function htmlRequests(file, source, add) {
  const stack = [];
  const tags = /<!--[\s\S]*?(?:-->|$)|<!\[CDATA\[|<(\/?)([a-z][\w:-]*)(?=[\t\n\f\r />])((?:[^>"']|"[^"]*"|'[^']*')*)>/gi;
  for (let tag; (tag = tags.exec(source));) {
    const name = tag[2]?.toLowerCase();
    if (!name) {
      if (!tag[0].startsWith("<!--")) {
        // CDATA is special in foreign content only; in HTML it is a bogus comment ending at the next ">".
        const terminator = stack.at(-1) && stack.at(-1).ns !== "html" ? "]]>" : ">";
        const i = source.indexOf(terminator, tags.lastIndex);
        tags.lastIndex = i < 0 ? source.length : i + terminator.length;
      }
      continue;
    }
    if (tag[1]) {
      const i = stack.findLastIndex(el => el.name === name);
      if (i >= 0) stack.length = i;
      continue;
    }
    const ns = elementNamespace(stack.at(-1), name);
    const attrs = new Map();
    let selfClosing = false;
    for (const attr of tag[3].matchAll(/([^\t\n\f\r =/>]+)(?:[\t\n\f\r ]*=[\t\n\f\r ]*(?:"([^"]*)"|'([^']*)'|([^\t\n\f\r >]+)))?|(\/)/g)) {
      // A trailing slash inside an unquoted value is data, not the self-closing flag.
      if (attr[5]) { selfClosing = attr.index === tag[3].length - 1; continue; }
      const key = attr[1].toLowerCase();
      if (!attrs.has(key)) attrs.set(key, attributeValue(attr[2] ?? attr[3] ?? attr[4] ?? ""));
    }
    const external = name === "link" ? attrs.get("href") : name === "script" ? attrs.get("src") : undefined;
    if (external) add(external.replace(htmlSpace, "").replace(/[\t\n\r]/g, ""), source.slice(0, tag.index).split("\n").length);
    if (ns !== "html" && selfClosing) continue;
    // HTML raw-text/RCDATA rules do not apply to identically named SVG or MathML elements.
    // Vite also extracts non-self-closing module script tags from inline SVG.
    if (name === "script" || (ns === "html" && /^(?:textarea|title|style|noscript|iframe|noembed|noframes|xmp)$/.test(name))) {
      const start = tags.lastIndex;
      const close = new RegExp(`</${name}(?=[\\t\\n\\f\\r />])(?:[^>"']|"[^"]*"|'[^']*')*>`, "gi");
      close.lastIndex = start;
      const end = close.exec(source);
      tags.lastIndex = end ? close.lastIndex : source.length;
      if (name === "script" && !attrs.has("src") && attrs.get("type")?.replace(htmlSpace, "").toLowerCase() === "module") {
        const offset = source.slice(0, start).split("\n").length - 1;
        for (const ref of requests(file + ".mjs", source.slice(start, end?.index))) add(ref.name, offset + ref.line);
      }
    } else if (ns !== "html" || !voidHtml.test(name)) {
      stack.push({ ns, name, htmlAnnotation: name === "annotation-xml" && /^(?:text\/html|application\/xhtml\+xml)$/i.test(attrs.get("encoding")) });
    }
  }
}

// Only module/stylesheet requests count; source inventory strings are not imports.
export function requests(file, source) {
  const result = [];
  const add = (name, line) => result.push({ name, line });
  if (/\.html$/i.test(file)) {
    htmlRequests(file, source, add);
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
