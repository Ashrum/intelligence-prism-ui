import assert from "node:assert/strict";
import { test } from "node:test";
import { dirname, resolve } from "node:path";
import { fileURLToPath } from "node:url";
import { mkdirSync, mkdtempSync, readFileSync, rmSync, writeFileSync } from "node:fs";
import { boundaryReason, checkGallery, requests } from "./check-gallery-public-imports.mjs";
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

async function withGalleryFixture(run) {
  // Local to this checkout so Vite/TS resolve through the same installed dependencies.
  const scratch = resolve(root, "node_modules"); const dir = mkdtempSync(resolve(scratch, ".gallery-import-test-"));
  const put = (name, value) => { const f = resolve(dir, name); mkdirSync(dirname(f), { recursive: true }); writeFileSync(f, value); };
  try {
    put("packages/ui/package.json", JSON.stringify({ exports: { ".": "./dist/index.js", "./ai": "./dist/ai/index.js", "./styles/theme.css": "./styles/theme.css" } }));
    put("tsconfig.json", JSON.stringify({ compilerOptions: { paths: { "private/*": ["./packages/ui/src/*"] } } }));
    put("apps/gallery/tsconfig.json", JSON.stringify({ extends: "../../tsconfig.json", include: ["src"] }));
    put("apps/gallery/vite.config.mjs", 'export default {resolve:{alias:{shortcut:' + JSON.stringify(resolve(dir, "packages/ui/src")) + '}}};');
    put("apps/gallery/src/app.ts", 'export {};');
    await run(put, () => checkGallery(dir));
  } finally { rmSync(dir, { recursive: true, force: true }); }
}

test("real Gallery check reads inherited tsconfig aliases, resolved Vite aliases and actual CSS imports together", () =>
  withGalleryFixture(async (put, check) => {
    put("apps/gallery/src/app.ts", 'import "private/x";\nimport "shortcut/y";\nimport "../../../packages/ui/src/z";');
    put("apps/gallery/src/app.css", '@import "@ole/ui/styles/not-exported.css";');
    const findings = await check();
    assert.deepEqual(findings.map(s => s.split(": ").at(-1)).sort(), ["../../../packages/ui/src/z", "@ole/ui/styles/not-exported.css", "private/x", "shortcut/y"].sort());
    put("apps/gallery/src/app.ts", 'import "@ole/ui"; const documentation = "packages/ui/src/x";');
    put("apps/gallery/src/app.css", '@import "@ole/ui/styles/theme.css";');
    assert.deepEqual(await check(), []);
  }));

test("full gate locates inline HTML module requests and accepts only public entries", () =>
  withGalleryFixture(async (put, check) => {
    const html = (a, b, c) => [
      '<link rel="stylesheet" href="@ole/ui/styles/theme.css">',
      '<script type="module" src="./src/app.ts">import "@ole/ui/ignored-external-body";</script>',
      '<script type="application/json">{"text":"private/ignored"}</script>',
      '<!-- <script type="module">import "@ole/ui/ignored-comment";</script> -->',
      '<SCRIPT data-note="x > y" data-src="metadata" TYPE=module>',
      `import "${a}";`, `export { Composer } from "${b}";`, `void import("${c}");`, '</SCRIPT>',
    ].join("\n");
    put("apps/gallery/index.html", html("../../packages/ui/src/a", "@ole/ui/src/b", "shortcut/c"));
    assert.deepEqual(await check(), [
      "apps/gallery/index.html:6: 绕过 @ole/ui 公开入口: ../../packages/ui/src/a",
      "apps/gallery/index.html:7: 未公开的 @ole/ui 子路径: @ole/ui/src/b",
      "apps/gallery/index.html:8: 绕过 @ole/ui 公开入口: shortcut/c",
    ]);
    put("apps/gallery/index.html", '<link href="@ole/ui/bad.css"><script src="@ole/ui/bad.js"></script>');
    assert.deepEqual(await check(), [
      "apps/gallery/index.html:1: 未公开的 @ole/ui 子路径: @ole/ui/bad.css",
      "apps/gallery/index.html:1: 未公开的 @ole/ui 子路径: @ole/ui/bad.js",
    ]);
    put("apps/gallery/index.html", '<textarea><script type="module">import "@ole/ui/ignored";</script></textarea>\n'
      + html("@ole/ui", "@ole/ui/ai", "@ole/ui/styles/theme.css"));
    assert.deepEqual(await check(), []);
  }));

test("full gate checks TS import types (including typeof), alias resolution, and leaves inventory text alone", () =>
  withGalleryFixture(async (put, check) => {
    const types = (a, b) => `type T = import("${a}").Thing;\ntype Api = typeof import("${b}");`;
    put("apps/gallery/src/app.ts", types("@ole/ui/src/private", "private/internal"));
    put("apps/gallery/scene-source.mjs", 'const doc = "packages/ui/src/ai/composer.tsx";');
    assert.deepEqual(await check(), [
      "apps/gallery/src/app.ts:1: 未公开的 @ole/ui 子路径: @ole/ui/src/private",
      "apps/gallery/src/app.ts:2: 绕过 @ole/ui 公开入口: private/internal",
    ]);
    put("apps/gallery/src/app.ts", types("@ole/ui/ai", "@ole/ui"));
    assert.deepEqual(await check(), []);
    put("apps/gallery/scene-source.mjs", 'import "@ole/ui/src/private";');
    assert.deepEqual(await check(), ["apps/gallery/scene-source.mjs:1: 未公开的 @ole/ui 子路径: @ole/ui/src/private"]);
  }));

test("full gate resumes HTML modules after SVG/MathML without treating foreign title/style as HTML raw text", () =>
  withGalleryFixture(async (put, check) => {
    const page = id => [
      '<svg><g><svg><title/></svg><style/></g></svg>',
      '<math><mrow><mtext><svg><title/></svg></mtext></mrow></math>',
      '<svg/><math/><textarea><script type="module">import "private/inert";</script></textarea>',
      '<svg><foreignObject><textarea><script type="module">import "private/inert";</script></textarea></foreignObject></svg>',
      '<!-- <script type="module">import "private/inert";</script> -->',
      '<script type="text/plain">import "private/inert";</script>',
      `<script type="module">import "${id}";</script>`,
    ].join("\n");
    put("apps/gallery/index.html", page("private/live"));
    assert.deepEqual(await check(), ["apps/gallery/index.html:7: 绕过 @ole/ui 公开入口: private/live"]);
    put("apps/gallery/index.html", page("@ole/ui/ai"));
    assert.deepEqual(await check(), []);
    const integrationPoint = id => [
      '<svg><foreignObject><script type="module">import "' + id + '";</script></foreignObject></svg>',
      '<math><annotation-xml encoding="text&sol;html"><script type="module">import "' + id + '";</script></annotation-xml></math>',
      '<svg><script type="module">import "' + id + '";</script></svg>',
    ].join("\n");
    put("apps/gallery/index.html", integrationPoint("private/live"));
    assert.deepEqual(await check(), [
      "apps/gallery/index.html:1: 绕过 @ole/ui 公开入口: private/live",
      "apps/gallery/index.html:2: 绕过 @ole/ui 公开入口: private/live",
      "apps/gallery/index.html:3: 绕过 @ole/ui 公开入口: private/live",
    ]);
    put("apps/gallery/index.html", integrationPoint("@ole/ui/ai"));
    assert.deepEqual(await check(), []);
  }));

test("full gate decodes type and asset attributes once before checking HTML module imports", () =>
  withGalleryFixture(async (put, check) => {
    const page = (a, b, c, d) => [
      `<script type="&#109;odule">import "${a}";</script>`,
      `<script type=" &#X4D;ODuLe ">import "${b}";</script>`,
      `<script src="&commat;ole&sol;ui&sol;${c}"></script>`,
      `<link href="&#64;ole&#x2F;ui&sol;styles&sol;${d}&period;css">`,
      '<script type="&amp;#109;odule">import "private/inert";</script>',
    ].join("\n");
    put("apps/gallery/index.html", page("private/a", "private/b", "c", "d"));
    assert.deepEqual(await check(), [
      "apps/gallery/index.html:1: 绕过 @ole/ui 公开入口: private/a",
      "apps/gallery/index.html:2: 绕过 @ole/ui 公开入口: private/b",
      "apps/gallery/index.html:3: 未公开的 @ole/ui 子路径: @ole/ui/c",
      "apps/gallery/index.html:4: 未公开的 @ole/ui 子路径: @ole/ui/styles/d.css",
    ]);
    put("apps/gallery/index.html", page("@ole/ui", "@ole/ui/ai", "ai", "theme"));
    assert.deepEqual(await check(), []);
  }));

test("HTML attribute references respect boundaries, replacement characters and literal module source", () => {
  const names = s => requests("doc.html", s).map(ref => ref.name);
  assert.deepEqual(names('<link href="&#65&#x41;&#X42;&amp=1&amp!&sol;&sol&lowbar;&apos;&quot;&lt;&gt;">'),
    ['AAB&amp=1&!/&sol_\'"<>']);
  assert.deepEqual(names('<link href="&#0;&#55296;&#x110000;&#x80;&amp;sol;">'), ["\uFFFD\uFFFD\uFFFD€&sol;"]);
  assert.deepEqual(names('<script type="module">import "./literal&amp;.js";</script>'), ["./literal&amp;.js"]);
});
