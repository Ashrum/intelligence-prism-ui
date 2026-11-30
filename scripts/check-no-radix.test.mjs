import assert from "node:assert/strict";
import { mkdirSync, mkdtempSync, rmSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { dirname, join } from "node:path";
import { test } from "node:test";
import { checkUiDependencies } from "./check-no-radix.mjs";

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
