// Optional fixture authoring tool: node compile-classroom-question-math.mjs /path/to/temml@0.13.4/dist/temml.mjs
// Outputs trusted, static MathML. The renderer is not installed in @ole/ui or shipped to the Gallery browser.
import { readFileSync, writeFileSync } from "node:fs";
import { pathToFileURL } from "node:url";
import ts from "typescript";
import { practicePreviewResponses } from "../src/question-related-examples.ts";
import { questionFormulaParts } from "../src/question-formula-parts.ts";

const engine = (await import(pathToFileURL(process.argv[2]).href)).default;
if (engine.version !== "0.13.4") throw Error("Expected Temml 0.13.4");
const corpus = new Set();
function add(text) {
  for (const part of questionFormulaParts(text)) if (part.formula) corpus.add(part.text);
}
function collect(item) {
  if (typeof item === "string") add(item);
  else if (item && typeof item === "object") Object.values(item).forEach(collect);
}
for (const { key, items } of practicePreviewResponses()) {
  if (key.startsWith("q-nine-") || key.startsWith("hs-physics-")) {
    for (const item of items) collect([item.stem, item.parts, item.options?.map(option => option.content), item.answer, item.explanation, item.teachingUse]);
  }
}
// The main samples also contain TSX imports; read their literal fixture copy without executing UI code.
for (const file of ["question-bank-examples.ts", "classroom-question-specimen.tsx", "question-create-preview-specimen.tsx", "question-answer-figure.tsx"]) {
  const source = ts.createSourceFile(file, readFileSync(new URL("../src/" + file, import.meta.url), "utf8"), ts.ScriptTarget.Latest, true, ts.ScriptKind.TSX);
  const sampleNames = new Set(["bankQuestions", "secondMathQuestion", "questions", "coefficientTerms", "equationEnding"]);
  function fixture(node) {
    if (ts.isObjectLiteralExpression(node)) {
      const subject = node.properties.find(p => ts.isPropertyAssignment(p) && p.name.getText(source) === "subject");
      if (subject && ts.isStringLiteral(subject.initializer) && !["数学", "物理"].includes(subject.initializer.text)) return;
    }
    if (ts.isPropertyAssignment(node) && ["id", "title", "chapter", "knowledge", "kind", "response", "source", "version"].includes(node.name.getText(source))) return;
    if (ts.isStringLiteralLike(node)) add(node.text);
    else ts.forEachChild(node, fixture);
  }
  function scan(node) {
    if (ts.isVariableDeclaration(node) && sampleNames.has(node.name.getText(source)) && node.initializer) fixture(node.initializer);
    else ts.forEachChild(node, scan);
  }
  scan(source);
}
const result = {};
for (const source of [...corpus].sort()) {
  const tex = source.replaceAll("²", "^{2}").replaceAll("³", "^{3}").replaceAll("−", "-")
    .replaceAll("×", "\\times ").replaceAll("÷", "\\div ").replaceAll("≠", "\\ne ").replaceAll("≤", "\\le ").replaceAll("≥", "\\ge ").replaceAll("±", "\\pm ");
  // Typeset SI units upright and leave a proper space between a quantity and its unit.
  const withUnits = tex.replace(/(?<=\d)\s+(kg|mm|m\/s|[Nms])(?=\W|$)/g, (_, unit) => "\\,\\mathrm{" + unit + "}");
  const markup = engine.renderToString(withUnits, { displayMode: false, throwOnError: true, trust: false });
  result[source] = markup.replace(/^<math[^>]*>|<\/math>$/g, "");
}
writeFileSync(new URL("../src/fixtures/classroom-question-math.json", import.meta.url), JSON.stringify(result, null, 2) + "\n");
console.log("Temml", engine.version, "-", Object.keys(result).length, "classroom formula fragments");
