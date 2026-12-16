import assert from "node:assert/strict";
import { test } from "node:test";
import { createElement } from "react";
import { renderToStaticMarkup } from "react-dom/server";
import { Tree, type TreeProps, type TreeMultipleProps } from "@ole/ui";

const gallery = {
  nodes: [{ id: "book", label: "教材", children: [{ id: "chapter", label: "第一章" }] }],
  dataKey: "gallery", label: "教材章节", expandedIds: ["book"], onExpandedChange() {},
  value: "chapter", onValueChange() {},
} satisfies TreeProps;

test("Gallery #38: single selection remains the default without extra props", () => {
  const html = renderToStaticMarkup(createElement(Tree, gallery));
  assert.match(html, /role="tree" aria-label="教材章节"/);
  assert.doesNotMatch(html, /aria-multiselectable|data-variant|data-slot="checkbox"/);
});

test("Course and controlled multiple selection can be enabled together", () => {
  const course = {
    ...gallery, multiple: true, value: ["chapter"], indeterminateIds: ["book"],
    variant: "course", renderTrailing: node => createElement("span", null, node.id),
  } satisfies TreeMultipleProps;
  const html = renderToStaticMarkup(createElement(Tree, course));
  assert.match(html, /aria-multiselectable="true"/);
  assert.match(html, /data-variant="course"/);
  assert.deepEqual(course.value, ["chapter"]);
});

test("An empty filtered course preserves the accessible empty state", () => {
  const html = renderToStaticMarkup(createElement(Tree, { ...gallery, variant: "course", nodes: [] }));
  assert.match(html, /暂无目录项/);
  assert.doesNotMatch(html, /role="treeitem"/);
});

const treeBrowserTool = process.env.OLE_TREE_PLAYWRIGHT;
test("controlled Tree · pointer, keyboard, and host mixed state on the built public API", {
  skip: treeBrowserTool ? false : "set OLE_TREE_PLAYWRIGHT to the path of the local Playwright module for real DOM validation",
}, async t => {
  const { mkdtemp, rm, symlink, writeFile } = await import("node:fs/promises");
  const { tmpdir } = await import("node:os");
  const { join } = await import("node:path");
  const { fileURLToPath } = await import("node:url");
  const { createRequire } = await import("node:module");
  const { build } = await import("vite");
  const { chromium } = createRequire(import.meta.url)(treeBrowserTool!);
  const temp = await mkdtemp(join(tmpdir(), "ole-tree-dom-"));
  t.after(() => rm(temp, { recursive: true, force: true }));
  await symlink(fileURLToPath(new URL("../../../node_modules/", import.meta.url)), join(temp, "node_modules"));
  const entry = join(temp, "entry.js");
  await writeFile(entry, `
    import { createElement as h, useState } from "react";
    import { createRoot } from "react-dom/client";
    import { Tree } from "@ole/ui";
    const nodes = [{ id: "book", label: "教材", children: [
      { id: "chapter", label: "第一章" }, { id: "exercise", label: "练习" },
    ] }];
    const trace = window.treeTrace = [];
    function Host() {
      const [value, setValue] = useState([]);
      const [expandedIds, onExpandedChange] = useState(["book"]);
      const partial = value.includes("chapter") !== value.includes("exercise");
      return h(Tree, { label: "教材多选", dataKey: "tree-test", nodes, variant: "course",
        multiple: true, value, expandedIds, onExpandedChange,
        indeterminateIds: partial ? ["book"] : [],
        onValueChange(ids, changedId) { trace.push([ids, changedId]); setValue(ids); },
      });
    }
    createRoot(document.querySelector("main")).render(h(Host));
  `);
  const built = await build({ configFile: false, root: temp, logLevel: "error",
    define: { "process.env.NODE_ENV": JSON.stringify("production") },
    build: { write: false, lib: { entry, formats: ["iife"], name: "TreeFixture" } },
  });
  const outputs = (Array.isArray(built) ? built : [built]).flatMap(result => "output" in result ? result.output : []);
  const bundle = outputs.find(part => part.type === "chunk" && part.isEntry);
  assert.ok(bundle && bundle.type === "chunk");
  const browser = await chromium.launch({ channel: "chrome", executablePath: process.env.GALLERY_CHROME_BIN });
  try {
    const page = await browser.newPage();
    page.setDefaultTimeout(6000);
    const errors: string[] = [];
    page.on("pageerror", (error: Error) => errors.push(error.message));
    page.on("console", (message: { type(): string; text(): string }) => {
      if (["error", "warning"].includes(message.type())) errors.push(message.text());
    });
    await page.setContent('<main></main><style>[role=checkbox]{display:inline-block;width:18px;height:18px}</style>');
    await page.addScriptTag({ content: bundle.code });
    const tree = page.getByRole("tree", { name: "教材多选" });
    try { await tree.waitFor(); } catch (error) {
      throw new Error("Tree did not mount: " + errors.join("; ") + " / " + await page.locator("main").innerText(), { cause: error });
    }
    assert.equal(await tree.getAttribute("aria-multiselectable"), "true");
    const row = (id: string) => tree.locator(`[role=treeitem][data-node="${id}"]`);
    const check = (id: string) => row(id).getByRole("checkbox");
    const trace = () => page.evaluate("window.treeTrace");
    await row("book").getByText("教材", { exact: true }).click();
    assert.equal(await row("book").getAttribute("aria-checked"), "true");
    assert.equal(await row("chapter").getAttribute("aria-checked"), "false", "Tree leaves propagation to the host");
    assert.deepEqual(await trace(), [[["book"], "book"]]);
    await check("book").click();
    assert.equal(await row("book").getAttribute("aria-checked"), "false");
    assert.deepEqual(await trace(), [[["book"], "book"], [[], "book"]], "a checkbox click must not also toggle the row");
    await row("book").focus();
    await page.keyboard.press("ArrowDown");
    assert.equal(await page.locator(":focus").getAttribute("data-node"), "chapter");
    await page.keyboard.press("Space");
    assert.equal(await row("chapter").getAttribute("aria-checked"), "true");
    assert.equal(await row("book").getAttribute("aria-checked"), "mixed");
    assert.equal(await check("book").getAttribute("aria-checked"), "mixed");
    assert.deepEqual((await trace()).at(-1), [["chapter"], "chapter"]);
    await page.keyboard.press("ArrowDown");
    assert.equal(await page.locator(":focus").getAttribute("data-node"), "exercise");
    await page.keyboard.press("Enter");
    assert.equal(await row("exercise").getAttribute("aria-checked"), "true");
    assert.equal(await row("book").getAttribute("aria-checked"), "false", "mixed state follows host input, not a cached DOM flag");
    assert.deepEqual((await trace()).at(-1), [["chapter", "exercise"], "exercise"]);
    assert.deepEqual(errors, []);
  } finally {
    await browser.close();
  }
});
