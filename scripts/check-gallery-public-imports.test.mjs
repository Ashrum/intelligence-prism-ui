import assert from "node:assert/strict";
import { test } from "node:test";
import { dirname, resolve } from "node:path";
import { fileURLToPath } from "node:url";
import { readFileSync } from "node:fs";
import { boundaryReason, requests } from "./check-gallery-public-imports.mjs";
const root = fileURLToPath(new URL("../", import.meta.url));
const file = resolve(root, "apps/gallery/src/demo.tsx");
const context = { root, exports: JSON.parse(readFileSync(resolve(root, "packages/ui/package.json"))).exports,
  aliases: [{ find: /^~ui\//, replacement: resolve(root, "packages/ui/src") + "/" }],
  paths: { "ui-internal/*": ["../../../packages/ui/src/*"] }, pathsBase: dirname(file) };
const reason = id => boundaryReason(id, file, context);

test("exports admit only published JS/CSS; inventory path strings are not imports", () => {
  for (const id of ["@ole/ui", "@ole/ui/ai", "@ole/ui/styles/theme.css", "./demo.css"]) assert.equal(reason(id), undefined);
  const source = 'const inventory = "packages/ui/src/ai/composer.tsx"; export { Composer } from "@ole/ui/ai";';
  assert.deepEqual(requests(file, source), [{ name: "@ole/ui/ai", line: 1 }]);
});
test("relative, TS and Vite aliases into workspace internals are rejected", () => {
  for (const id of ["../../../packages/ui/src/index", "ui-internal/ai/composer", "~ui/ai/composer", "@ole/ui/dist/index.js"])
    assert.ok(reason(id), id);
  assert.ok(boundaryReason("@ole/ui", file, { ...context, aliases: [{ find: "@ole/ui", replacement: resolve(root, "packages/ui/src") }] }));
});
test("CSS and dynamic module requests cannot bypass package exports", () => {
  for (const [ext, code] of [[".css", '@import url("@ole/ui/styles/private.css");'], [".css", '@import "../../../packages/ui/src/private.css";'],
    [".tsx", 'import("ui-internal/ai/composer");'], [".html", '<link href="@ole/ui/private.css">']]) {
    const refs = requests(file + ext, code); assert.equal(refs.length, 1); assert.ok(reason(refs[0].name));
  }
});

test("real Gallery check reads inherited tsconfig aliases, resolved Vite aliases and actual CSS imports together", async () => {
  const { mkdirSync, mkdtempSync, rmSync, writeFileSync } = await import("node:fs");
  const { checkGallery } = await import("./check-gallery-public-imports.mjs");
  // Local to this checkout so Vite/TS resolve through the same installed dependencies.
  const scratch = resolve(root, "node_modules"); const dir = mkdtempSync(resolve(scratch, ".gallery-import-test-"));
  const put = (name, value) => { const f = resolve(dir, name); mkdirSync(dirname(f), { recursive: true }); writeFileSync(f, value); };
  try {
    put("packages/ui/package.json", JSON.stringify({ exports: { ".": "./dist/index.js", "./styles/theme.css": "./styles/theme.css" } }));
    put("tsconfig.json", JSON.stringify({ compilerOptions: { paths: { "private/*": ["./packages/ui/src/*"] } } }));
    put("apps/gallery/tsconfig.json", JSON.stringify({ extends: "../../tsconfig.json", include: ["src"] }));
    put("apps/gallery/vite.config.mjs", 'export default {resolve:{alias:{shortcut:' + JSON.stringify(resolve(dir, "packages/ui/src")) + '}}};');
    put("apps/gallery/src/app.ts", 'import "private/x";\nimport "shortcut/y";\nimport "../../../packages/ui/src/z";');
    put("apps/gallery/src/app.css", '@import "@ole/ui/styles/not-exported.css";');
    const findings = await checkGallery(dir);
    assert.deepEqual(findings.map(s => s.split(": ").at(-1)).sort(), ["../../../packages/ui/src/z", "@ole/ui/styles/not-exported.css", "private/x", "shortcut/y"].sort());
    put("apps/gallery/src/app.ts", 'import "@ole/ui"; const documentation = "packages/ui/src/x";');
    put("apps/gallery/src/app.css", '@import "@ole/ui/styles/theme.css";');
    assert.deepEqual(await checkGallery(dir), []);
  } finally { rmSync(dir, { recursive: true, force: true }); }
});
