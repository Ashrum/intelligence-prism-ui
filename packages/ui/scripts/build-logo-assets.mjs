import { resolve } from "node:path";
import { readFile, writeFile } from "node:fs/promises";

const publicDirectory = new URL("../../../apps/gallery/public/", import.meta.url);
const [brand, mono] = await Promise.all([
  readFile(new URL("ole-mark.svg", publicDirectory)),
  readFile(new URL("ole-mark-mono.svg", publicDirectory)),
]);

function svgDataUrl(svg) {
  return JSON.stringify(`data:image/svg+xml;base64,${svg.toString("base64")}`);
}

const output = process.argv[2] ? resolve(process.argv[2], "ole-logo-assets.js")
  : new URL("../dist/ole-logo-assets.js", import.meta.url);
await writeFile(
  output,
  `export const brandLogo = ${svgDataUrl(brand)};\nexport const monoLogo = ${svgDataUrl(mono)};\n`,
);
