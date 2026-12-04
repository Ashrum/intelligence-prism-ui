import assert from "node:assert/strict";
import { readFileSync } from "node:fs";

const [fixture, diagnostics, status] = process.argv.slice(2);
assert(fixture && diagnostics && status, "usage: agent-contract-package-diagnostics.mjs <forbidden fixture> <tsc log> <tsc exit code>");
assert.equal(Number(status), 2, "tsc must report source diagnostics");

const contents = readFileSync(fixture, "utf8");
const byLine = new Map();
for (const [index, line] of contents.split(/\r?\n/).entries()) {
  const codes = Array.from(line.matchAll(/\bTS(\d{4})\b/g), (match) => match[1]);
  if (codes.length) byLine.set(index + 1, codes);
}
const text = readFileSync(diagnostics, "utf8");
const found = Array.from(text.matchAll(/^((?:.*[\\/])?agent-contract-package-forbidden\.ts)\((\d+),(\d+)\): error TS(\d+): /gm));
assert.equal(found.length, byLine.size, text);
assert.equal((text.match(/\berror TS\d+:/g) ?? []).length, found.length, text);
for (const [, , expectedLine, , code] of found) {
  assert(byLine.get(Number(expectedLine))?.includes(code), `Unexpected diagnostic TS${code} at line ${expectedLine}`);
  byLine.delete(Number(expectedLine));
}
assert.equal(byLine.size, 0);
console.log(`Verified ${found.length} expected tsc diagnostics against the forbidden imports.`);
