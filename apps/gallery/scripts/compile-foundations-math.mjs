// Authoring only. Rebuild with: node apps/gallery/scripts/compile-foundations-math.mjs <temml@0.13.4/dist/temml.mjs>
import { writeFileSync } from "node:fs";
import { pathToFileURL } from "node:url";
const { default: temml } = await import(pathToFileURL(process.argv[2]).href);
if (temml.version !== "0.13.4") throw Error("Expected Temml 0.13.4");
const formulas = {
  roots: [String.raw`x=\frac{-b\pm\sqrt{b^2-4ac}}{2a}`, true],
  interval: [String.raw`f(x)=2\times x,\quad x\in[0,+\infty)`, true],
  half: [String.raw`\frac{1}{2}`, false],
  series: [String.raw`\sum_{k=1}^{n}\frac{1}{2^k}=1-\frac{1}{2^n}`, true],
};
const result = Object.fromEntries(Object.entries(formulas).map(([key,[tex, displayMode]]) =>
  [key, temml.renderToString(tex, { displayMode, throwOnError: true, trust: false, annotate: true })]));
writeFileSync(new URL("../src/fixtures/foundations-math.json", import.meta.url), JSON.stringify(result,null,2)+"\n");
