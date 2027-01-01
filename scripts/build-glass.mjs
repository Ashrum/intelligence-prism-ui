// Opt-in glass. The published M2 stylesheet and its verification stay independent.
import { createHash } from "node:crypto";
import { mkdirSync, readFileSync, writeFileSync } from "node:fs";
import ts from "typescript";
import { findGallerySelectIssues } from "./check-gallery-select.mjs";
import { colorTokenNames, scanColorSource } from "./vendor/m4-color/color-rules.mjs";

const root = new URL("../", import.meta.url);
const read = file => readFileSync(new URL(file, root), "utf8").replaceAll("\r\n", "\n");
const sha = text => createHash("sha256").update(text).digest("hex");
const baseline = read("packages/ui/styles/tokens.css");
const delta = read("packages/ui/glass/glass.tokens.css");
const glass = sha(delta);
const composite = sha(baseline + "\n" + delta);
if (glass !== "a381031aeb5c723052c9502d2edb450c4fce780d067a232a066e6da4de58803c" ||
    composite !== "09f49d34ad4d1bed5f1699e87f8e0f88e8e493429d4d65da1492e1fe4786550e") {
  throw new Error("M2 glass extension or foundation mismatch. Verify and copy the governance output.");
}

const tokenNames = colorTokenNames(baseline + "\n" + delta);
const controls = "packages/ui/glass/controls.css";
const files = [controls, "packages/ui/src/glass/index.tsx", "packages/ui/src/glass/gesture.ts"];
if (process.argv.includes("--check")) files.push("apps/gallery/glass/main.tsx", "apps/gallery/glass/scene.css");
const findings = files.flatMap(file => scanColorSource({ file, text: read(file), ts, tokenNames }));
if (findings.length) throw new Error("M4-COLOR glass violation " + JSON.stringify(findings));
const css = delta + "\n" + read(controls);
const ui = "packages/ui/";
const { exports: paths } = JSON.parse(read(ui + "package.json"));
if (process.argv.includes("--check")) {
  const sample = "apps/gallery/glass/main.tsx";
  const issues = findGallerySelectIssues(sample, read(sample));
  if (issues.length) throw new Error(issues.join("\n"));
  if (read(ui + paths["./styles/glass.css"]) !== css) throw new Error("Missing or stale glass CSS. Rebuild @ole/ui.");
  for (const kind of ["types", "import"]) {
    if (!read(ui + paths["./glass"][kind]).trim()) throw new Error("Empty glass " + kind);
  }
} else {
  const out = new URL("packages/ui/dist/glass/", root);
  mkdirSync(out, { recursive: true });
  writeFileSync(new URL("glass.css", out), css);
}
console.log("[glass] Verified " + files.length + " sources. M2 delta " + glass + ", composite " + composite);
