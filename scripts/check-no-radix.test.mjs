import assert from "node:assert/strict";
import { createHash } from "node:crypto";
import { mkdirSync, mkdtempSync, rmSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { dirname, join } from "node:path";
import { test } from "node:test";
import { checkUiDependencies, sourceTokenFingerprint } from "./check-no-radix.mjs";

function fixture(t, files = {}, dependencies = {}, locked = {}) {
  const root = mkdtempSync(join(tmpdir(), "ole-ui-dependencies-"));
  t.after(() => rmSync(root, { recursive: true, force: true }));
  const write = (path, content) => {
    const target = join(root, path);
    mkdirSync(dirname(target), { recursive: true });
    writeFileSync(target, content);
  };
  mkdirSync(join(root, "packages/ui/styles"), { recursive: true });
  mkdirSync(join(root, "apps/gallery/src"), { recursive: true });
  const manifest = { dependencies, exports: { "./ai": { types: "./dist/ai/index.d.ts", import: "./dist/ai/index.js" } } };
  write("packages/ui/package.json", JSON.stringify(manifest));
  write("packages/ui/PACK-E-SOURCES.json", '{"schemaVersion":1,"sources":[]}');
  write("package-lock.json", JSON.stringify({ lockfileVersion: 3, packages: { "packages/ui": manifest, ...locked } }));
  write("packages/ui/src/index.ts", 'export const className = "motion-reduce:transition-none";');
  write("packages/ui/dist/ai/index.js", "export {};");
  write("packages/ui/dist/ai/index.d.ts", "export {};");
  for (const [path, content] of Object.entries(files)) write(path, content);
  return root;
}

test("UI guard permits semantic CSS classes and valid AI entry artifacts", (t) => {
  const root = fixture(t, {
    "packages/ui/styles/theme.css": '.motion-reduce\\:transition-none { transition: none; }',
  });
  assert.deepEqual(checkUiDependencies(root, { verifyDist: true }).issues, []);
});

test("UI guard rejects forbidden families and copied source in source and AI artifacts", (t) => {
  const root = fixture(t, {
    "apps/gallery/src/source.tsx": 'import { Root } from "@radix-ui/react-dialog";',
    "packages/ui/src/ai/foreign.ts": 'export { motion } from "motion/react";',
    "packages/ui/dist/ai/index.d.ts": 'export type Binding = import("@assistant-ui/react").Message;',
    "packages/ui/dist/ai/nested/foreign.cjs": 'module.exports = require("framer-motion");',
    "packages/ui/dist/ai/local.js.map": '{"sources":["../../vendor/kokonutui/scroll-index.tsx"]}',
    "packages/ui/src/ai/renamed.ts": '// Port from https://github.com/kokonut-labs/kokonutui/blob/main/component.tsx\nexport {};',
    "packages/ui/src/vendor/kokonutui/copied.ts": "export {};",
  });
  const { issues } = checkUiDependencies(root, { verifyDist: true });
  for (const expected of [
    "apps/gallery/src/source.tsx:1 uses @radix-ui/react-dialog",
    "packages/ui/src/ai/foreign.ts:1 uses motion/react",
    "packages/ui/dist/ai/index.d.ts:1 uses @assistant-ui/react",
    "packages/ui/dist/ai/nested/foreign.cjs:1 uses framer-motion",
    "packages/ui/dist/ai/local.js.map maps to ../../vendor/kokonutui/scroll-index.tsx",
    "packages/ui/src/ai/renamed.ts attributes code to a forbidden upstream",
    "packages/ui/src/vendor/kokonutui/copied.ts has a forbidden source path",
  ]) assert.ok(issues.includes(expected), issues.join("\n"));
});

test("UI guard rejects a hoisted transitive alias and a disguised package origin", (t) => {
  const root = fixture(t, {}, { good: "1.0.0" }, {
    "node_modules/good": { version: "1.0.0", dependencies: { widget: "npm:@assistant-ui/react@1.0.0", local: "1.0.0" } },
    "node_modules/widget": { version: "1.0.0", name: "@assistant-ui/react" },
    "node_modules/local": { version: "1.0.0", resolved: "https://github.com/motiondivision/motion/archive/refs/tags/v1.tar.gz" },
  });
  const { issues } = checkUiDependencies(root, { verifyDist: true });
  assert.ok(issues.includes("node_modules/good uses @assistant-ui/react"));
  assert.ok(issues.includes("node_modules/widget uses @assistant-ui/react"));
  assert.ok(issues.some((issue) => issue.startsWith("node_modules/local uses forbidden origin")));
});

test("existing dist must contain JavaScript or declarations even when CSS is valid", (t) => {
  const root = fixture(t);
  const dist = join(root, "packages/ui/dist");
  rmSync(dist, { recursive: true });
  assert.deepEqual(checkUiDependencies(root).issues, []);
  assert.match(checkUiDependencies(root, { verifyDist: true }).issues.join("\n"), /No JavaScript or declaration artifacts/);

  const ai = join(dist, "ai");
  mkdirSync(ai, { recursive: true });
  assert.match(checkUiDependencies(root).issues.join("\n"), /No JavaScript or declaration artifacts/);
  writeFileSync(join(ai, "theme.css"), ".motion-reduce { transition: none; }");
  assert.match(checkUiDependencies(root, { verifyDist: true }).issues.join("\n"), /No JavaScript or declaration artifacts/);

  writeFileSync(join(ai, "index.js"), "export {};");
  assert.equal(checkUiDependencies(root).javascriptFiles, 1);
  assert.match(checkUiDependencies(root, { verifyDist: true }).issues.join("\n"), /Missing AI export artifact/);
  writeFileSync(join(ai, "index.d.ts"), "export {};");
  const complete = checkUiDependencies(root, { verifyDist: true });
  assert.equal(complete.declarationFiles, 1);
  assert.deepEqual(complete.issues, []);
});

test("UI guard checks scoped npm ownership inside source maps and leaves legal paths intact", (t) => {
  const blocked = "../../node_modules/@radix-ui/react-portal/dist/index.mjs";
  const nested = "../../node_modules/ui-wrapper/node_modules/@emotion/react/dist/index.js";
  const root = fixture(t, {
    "packages/ui/dist/ai/index.js.map": JSON.stringify({
      sources: [blocked, nested, "../../node_modules/ui-wrapper/node_modules/@base-ui/react/index.js", "../../src/ai/index.ts"],
    }),
    "packages/ui/dist/ai/theme.css.map": JSON.stringify({
      sourceRoot: "webpack:///./node_modules/@mui",
      sources: ["system/index.css"],
    }),
  });
  assert.deepEqual(checkUiDependencies(root, { verifyDist: true }).issues, [
    `packages/ui/dist/ai/index.js.map maps to ${nested}`,
    `packages/ui/dist/ai/index.js.map maps to ${blocked}`,
    "packages/ui/dist/ai/theme.css.map maps to system/index.css",
  ].sort());
});

test("UI guard distinguishes real CSS imports from text and comments", (t) => {
  const root = fixture(t, {
    "packages/ui/styles/theme.css": '/* @import "motion"; */\n.legal::before { content: \'@import "motion"\'; }',
    "packages/ui/dist/ai/negative.css": '@import /* theme */ "motion";\n@import url(@radix-ui/react-dialog);',
  });
  assert.deepEqual(checkUiDependencies(root, { verifyDist: true }).issues, [
    "packages/ui/dist/ai/negative.css:1 uses motion",
    "packages/ui/dist/ai/negative.css:2 uses @radix-ui/react-dialog",
  ]);
});

test("UI guard follows source provenance across a rename and ignores governance prose", (t) => {
  const origin = "https://kokonutui.com/r/scroll-index.json";
  const original = "// original notice\nexport const widget = 5;\n";
  const registeredTarget = "packages/ui/src/ai/candidate.ts";
  const unlistedCopy = "packages/ui/src/ai/renamed.ts";
  const root = fixture(t, {
    "packages/ui/PACK-E-SOURCES.json": JSON.stringify({ schemaVersion: 1, sources: [{
      origin, target: registeredTarget,
      sourceSha256: createHash("sha256").update(original).digest("hex"),
      tokenSha256: sourceTokenFingerprint(original),
    }] }),
    [registeredTarget]: "export const edited = 3;",
    [unlistedCopy]: "export const widget = 5;",
    "packages/ui/PACK-E-UI.md": `Forbidden origin for review: ${origin}`,
  });
  assert.deepEqual(checkUiDependencies(root, { verifyDist: true }).issues, [
    `${registeredTarget} matches forbidden registered source ${origin}`,
    `${unlistedCopy} matches forbidden registered source ${origin}`,
  ]);
});


test("the UI guard bans cmdk globally and follows formula dependency edges from the AI entry", (t) => {
  const dependencies = { adapter: "1.0.0", mathlive: "1.0.0", cmdk: "1.0.0" };
  const packages = {
    "node_modules/adapter": { version: "1.0.0", dependencies: { math: "npm:mathlive@1.0.0" } },
    "node_modules/math": { version: "1.0.0", name: "mathlive" },
    "node_modules/mathlive": { version: "1.0.0" },
    "node_modules/cmdk": { version: "1.0.0" },
  };
  const root = fixture(t, {
    "packages/ui/src/formula.ts": 'import "mathlive";',
    "packages/ui/src/ai/index.ts": 'export * from "../shared.js";',
    "packages/ui/src/shared.ts": 'import "adapter";',
    "packages/ui/dist/ai/index.js": 'export * from "../built.js";',
    "packages/ui/dist/built.js": 'import "mathlive";',
  }, dependencies, packages);
  const { issues } = checkUiDependencies(root, { verifyDist: true });

  assert.ok(issues.includes("node_modules/cmdk uses cmdk"));
  assert.ok(issues.includes("node_modules/adapter exposes mathlive to @ole/ui/ai"));
  assert.ok(issues.includes("packages/ui/dist/built.js exposes mathlive to @ole/ui/ai"));
  assert.ok(!issues.some((issue) => issue.startsWith("packages/ui/src/formula.ts")));
});
