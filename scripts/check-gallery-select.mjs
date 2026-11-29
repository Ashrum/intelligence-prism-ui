import { readFileSync } from "node:fs";
import { relative, sep } from "node:path";
import { fileURLToPath } from "node:url";
import ts from "typescript";

// Entries identify one use by file and data-ole-native-select, with its technical
// reason and a regression test or browser check that exercises that exception.
const exceptions = [];

function effectiveAttribute(attributes, name) {
  for (let index = attributes.length - 1; index >= 0; index--) {
    const attr = attributes[index];
    if (ts.isJsxSpreadAttribute(attr)) return undefined;
    if (ts.isIdentifier(attr.name) && attr.name.text === name) return attr;
  }
}

export function findGallerySelectIssues(path, text, registry = exceptions) {
  const source = ts.createSourceFile(path, text, ts.ScriptTarget.Latest, true, ts.ScriptKind.TSX);
  const issues = [];
  const usedExceptions = new Set();
  function visit(node) {
    if ((ts.isJsxOpeningElement(node) || ts.isJsxSelfClosingElement(node)) &&
        ts.isIdentifier(node.tagName) && node.tagName.text === "select") {
      const attrs = node.attributes.properties;
      const hidden = effectiveAttribute(attrs, "hidden");
      const alwaysHidden = hidden && (!hidden.initializer || (ts.isJsxExpression(hidden.initializer) &&
        hidden.initializer.expression?.kind === ts.SyntaxKind.TrueKeyword));
      const id = effectiveAttribute(attrs, "data-ole-native-select")?.initializer;
      const exception = id && ts.isStringLiteral(id) && id.text.trim() && registry.find(entry =>
        entry.file === path && entry.id === id.text && entry.reason?.trim() && entry.verification?.trim());
      if (!alwaysHidden) {
        const { line } = source.getLineAndCharacterOfPosition(node.getStart(source));
        if (!exception) {
          issues.push(`${path}:${line + 1} use Select from @ole/ui, or register this native select with its technical reason and verification.`);
        } else if (usedExceptions.has(exception.id)) {
          issues.push(`${path}:${line + 1} native select exception "${exception.id}" already identifies another JSX site in this file.`);
        } else {
          usedExceptions.add(exception.id);
        }
      }
    }
    ts.forEachChild(node, visit);
  }
  visit(source);
  return issues;
}

if (import.meta.main) {
  const root = fileURLToPath(new URL("../", import.meta.url));
  const gallery = fileURLToPath(new URL("../apps/gallery/src/", import.meta.url));
  const files = ts.sys.readDirectory(gallery, [".tsx", ".jsx"]);
  if (!files.length) throw new Error("No Gallery JSX files found in apps/gallery/src.");
  const issues = files.flatMap(file =>
    findGallerySelectIssues(relative(root, file).split(sep).join("/"), readFileSync(file, "utf8")));
  if (issues.length) {
    console.error(issues.join("\n"));
    process.exitCode = 1;
  } else {
    console.log(`[gallery-select] Checked ${files.length} Gallery JSX files.`);
  }
}
