import assert from "node:assert/strict";
import { existsSync, readFileSync } from "node:fs";
import { test } from "node:test";
import { ui, ai, charts, subjectTools } from "../apps/gallery/test/package-exports.mjs";
import { agentEvidenceExample, catalogSourcePaths, componentGroups, exampleHref, findGalleryExamples, fixtureExamples, galleryGroups } from "../apps/gallery/src/gallery-catalog.ts";
import { featuredSpecimens, shortcutSpecimens } from "../apps/gallery/src/gallery-featured.ts";
import { specimenProfiles } from "../apps/gallery/src/specimen-profiles.ts";
import { galleryNumbers } from "../apps/gallery/src/gallery-numbering.ts";
import { packEComponentExamples, releaseReferences, teacherActionExamples } from "../apps/gallery/src/gallery-pack-e-catalog.ts";

const ids = (query) => findGalleryExamples(query).flatMap(({ examples }) => examples.map(({ id }) => id));

test("the index and gallery cards share unique numbers and keep the original keyboard shortcuts", () => {
  const numbers = Object.values(galleryNumbers);
  assert.ok(numbers.every((number) => Number.isSafeInteger(number) && number > 0));
  assert.equal(new Set(numbers).size, numbers.length);
  for (const { canonicalId, galleryNumber } of featuredSpecimens) {
    assert.equal(galleryNumber, galleryNumbers[canonicalId]);
  }
  assert.deepEqual(shortcutSpecimens.map(({ galleryNumber }) => galleryNumber), [1, 2, 3, 4, 5, 6, 7, 8]);
  assert.deepEqual(shortcutSpecimens.map(({ canonicalId }) => canonicalId), [
    "ai-teaching-input", "date-picker", "exam-stepper", "command", "card", "button", "tabs", "menu",
  ]);
});

test("the EvidencePopover pilot shares number 53 with its Pack E compatibility fixture", () => {
  const id = agentEvidenceExample.id;
  const matches = (query) => findGalleryExamples(query, true).flatMap(({ examples }) => examples.map(({ id }) => id));
  const legacy = packEComponentExamples.find((item) => item.id === id);
  assert.equal(galleryNumbers[id], 53);
  assert.equal(Object.keys(galleryNumbers).length, 83);
  assert.match(agentEvidenceExample.extension, /撤权隐藏预览、原文与清单，保留后续跟进草稿/);
  assert.ok(agentEvidenceExample.related.some(({ href }) => href === "./?component=ai-inline-citation"));
  assert.equal(exampleHref(legacy), "?component=ai-inline-citation");
  assert.ok(legacy.aiExports.includes("InlineCitation"));
  assert.ok(!legacy.aiExports.includes("EvidencePopover"));
  assert.deepEqual(ids("EvidencePopover"), []);
  assert.deepEqual(matches("EvidencePopover"), [id]);
  assert.deepEqual(matches("证据引用与回看"), [id]);
  assert.equal(featuredSpecimens.filter(({ id }) => id === "agent").at(1)?.canonicalId, id);
  for (const name of agentEvidenceExample.exports) assert.ok(Object.hasOwn(ui, name), name);
  for (const name of agentEvidenceExample.aiExports) assert.ok(Object.hasOwn(ai, name), name);
});

test("Gallery examples name real package exports and checked-in source paths", () => {
  const examples = galleryGroups.flatMap(({ examples }) => examples);
  const routes = galleryGroups.flatMap(({ examples, fixture }) => examples.map((example) => exampleHref(example, fixture)));
  assert.equal(new Set(routes).size, routes.length);
  assert.equal(componentGroups.flatMap(({ examples }) => examples).length, 62);
  for (const example of examples) {
    const api = example.exportModule === "@ole/ui/charts" ? charts : ui;
    for (const name of example.exports) assert.ok(Object.hasOwn(api, name), `${example.id} lists unknown API ${name}`);
    for (const name of example.aiExports ?? []) {
      assert.ok(Object.hasOwn(ai, name), `${example.id} lists unknown AI API ${name}`);
      if (name === "AiStateChip") assert.equal(ui.AiStateChip, ai.AiStateChip);
      else assert.equal(Object.hasOwn(ui, name), false, `${name} must stay on @ole/ui/ai`);
    }
    for (const name of example.subjectExports ?? []) assert.ok(Object.hasOwn(subjectTools, name), `Unknown subject API ${name}`);
    for (const { component, family, values } of example.options ?? []) {
      const exports = [...example.exports, ...(example.aiExports ?? [])];
      assert.ok(exports.includes(component) && (!family || exports.includes(family)), `${example.id} indexes an unlisted API`);
      assert.ok(values.length, `${example.id} indexes a control with no shown values`);
    }
  }
  for (const path of catalogSourcePaths) assert.ok(existsSync(new URL(`../${path}`, import.meta.url)), path);
  assert.ok(fixtureExamples.find(({ id }) => id === "form").exports.includes("ProcessHost"));
  assert.deepEqual(fixtureExamples.map(({ id }) => id), [
    "list", "form",
  ]);
  assert.equal(Object.hasOwn(ai, "SplitReviewPane"), false);
});

test("all thirteen numbered chart specimens document the public charts entry point", () => {
  const chartIds = Object.keys(galleryNumbers).filter((id) => id.startsWith("chart-"));
  const chartExamples = componentGroups.flatMap(({ examples }) => examples)
    .filter(({ id }) => id.startsWith("chart-"));
  assert.equal(chartIds.length, 13);
  assert.deepEqual(chartExamples.map(({ id }) => id).sort(), chartIds.sort());
  for (const example of chartExamples) {
    assert.equal(example.exportModule, "@ole/ui/charts", example.id);
    assert.ok(example.exports.length > 0, example.id);
    for (const name of example.exports) {
      assert.ok(Object.hasOwn(charts, name), name);
      assert.equal(Object.hasOwn(ui, name), false, name);
    }
  }
});

async function galleryRoutes() {
  const lock = JSON.parse(readFileSync(new URL("../docs/legacy-anchors.lock.json", import.meta.url), "utf8"));
  globalThis.__GALLERY_MANIFEST__ = {
    ...lock,
    compatibility: lock.compatibility.filter(({ parameter }) => parameter),
    scenarios: lock.scenario,
  };
  return import("../apps/gallery/src/gallery-routes.ts").finally(() => {
    delete globalThis.__GALLERY_MANIFEST__;
  });
}

test("retired hashes show a missing page and active hashes still resolve", async () => {
  const { galleryEntries, readGalleryRoute } = await galleryRoutes();
  assert.deepEqual(galleryEntries.map(({ canonicalId }) => canonicalId).sort(), Object.keys(galleryNumbers).sort());
  for (const id of ["navigation", "tag-mentions", "ai-stage-artifact-shell", "grading", "split"]) {
    for (const href of [`/#${id}`, `/?view=specimen#${id}`, `/?view=components#${id}`, `/preview/${id}`, `/embedded/${id}`, `/?component=${id}`, `/?fixture=${id}`, `/#browse?sample=${id}`]) {
      assert.deepEqual(readGalleryRoute(new URL(href, "https://gallery.test")), { kind: "gallery", view: "library" }, href);
    }
  }
  for (const path of ["/#data-textures", "/?view=components&state=results#data-textures", "/?view=specimen#data-textures", "/preview/data-textures", "/#browse?sample=data-textures", "/?view=library#browse?sample=data-textures"]) {
    assert.deepEqual(readGalleryRoute(new URL(path, "https://gallery.test")), { kind: "missing", id: "data-textures" });
  }
  for (const [path, id] of [
    ["/#teacher-topbar", "top-bar"],
    ["/components?teacher-area=resources#teacher-topbar", "top-bar"],
    ["/preview/top-bar", "top-bar"],
    ["/preview/workbench-search", "workbench-search"],
  ]) {
    const route = readGalleryRoute(new URL(path, "https://gallery.test"));
    assert.equal(route.kind, "preview", path);
    assert.equal(route.entry.canonicalId, id, path);
    assert.equal(galleryEntries.includes(route.entry), false, path);
  }
  for (const path of ["/?view=components", "/components?query=button", "/?view=components#foundations"]) {
    const route = readGalleryRoute(new URL(path, "https://gallery.test"));
    assert.deepEqual(route, { kind: "gallery", view: "audit" }, path);
  }
  assert.deepEqual(readGalleryRoute(new URL("/?view=review", "https://gallery.test")), { kind: "gallery", view: "review" });
  for (const suffix of ["", "&query=old#review-category-2", "&fixture=old#data-textures", "&group=agent"]) {
    const route = readGalleryRoute(new URL("/?view=unknown-view" + suffix, "https://gallery.test"));
    assert.deepEqual(route, { kind: "gallery", view: "library" }, suffix);
  }
  for (const path of ["/#inline-submission", "/preview/inline-submission"]) {
    const inlineAlias = readGalleryRoute(new URL(path, "https://gallery.test"));
    assert.equal(inlineAlias.kind, "stage", path);
    assert.equal(inlineAlias.entry.canonicalId, "button", path);
  }
  const statesAlias = readGalleryRoute(new URL("/?fixture=states", "https://gallery.test"));
  assert.equal(statesAlias.kind, "stage");
  assert.equal(statesAlias.entry.canonicalId, "page-states");
  const { stageOptions } = await import("../apps/gallery/src/b-stage-routes.ts");
  assert.equal(stageOptions("page-states", new URL("/?fixture=states", "https://gallery.test")).state, "examples");
  for (const id of ["virtual-list", "indicators", "fixture-overlays"]) assert.deepEqual(readGalleryRoute(new URL(`/#browse?sample=${id}`, "https://gallery.test")), { kind: "missing", id });
  for (const id of ["navigation-buttons", "editable", "file-upload", "paper-sortable", "grading-timeline", "reui-data-table", "filter-list-bulk", "data", "virtual-list", "indicators", "fixture-overlays"]) {
    assert.deepEqual(readGalleryRoute(new URL(`/#${id}`, "https://gallery.test")), { kind: "missing", id });
  }
  for (const path of ["/#chart-treemap", "/?view=specimen#chart-treemap"]) {
    const treemap = readGalleryRoute(new URL(path, "https://gallery.test"));
    assert.equal(treemap.kind, "gallery", path);
    assert.equal(treemap.view, "specimen", path);
    assert.equal(treemap.entry.canonicalId, "chart-treemap", path);
  }
  const treemapPreviewUrl = new URL("/preview/chart-treemap?state=loading", "https://gallery.test");
  const treemapPreview = readGalleryRoute(treemapPreviewUrl);
  assert.equal(treemapPreview.kind, "stage");
  assert.equal(treemapPreview.entry.canonicalId, "chart-treemap");
  assert.equal(stageOptions("chart-treemap", treemapPreviewUrl).state, "loading");
  const composerAlias = readGalleryRoute(new URL("/?view=specimen#ai-composer", "https://gallery.test"));
  assert.equal(composerAlias.kind, "gallery");
  assert.equal(composerAlias.entry.canonicalId, "ai-teaching-input");
  assert.equal(readGalleryRoute(new URL("/?component=ai-composer", "https://gallery.test")).kind, "missing");
  for (const path of ["/?fixture=overlays", "/preview/fixture-overlays", "/embedded/fixture-overlays", "/?fixture=ai-input-recovery", "/?fixture=ai-paper-versions", "/?component=ai-code-block", "/?fixture=unknown"]) {
    const route = readGalleryRoute(new URL(path, "https://gallery.test"));
    assert.equal(route.kind, "missing", path);
  }
  for (const entry of galleryEntries) {
    const related = entry.example.related ?? [];
    assert.equal(new Set(related.map(({ href }) => href)).size, related.length, `${entry.canonicalId}: duplicate related link`);
    const references = [...related, ...(entry.example.practice ? [entry.example.practice] : [])];
    for (const reference of references) {
      if (!reference.href || /^(?:https?:|mailto:)/.test(reference.href)) continue;
      const url = new URL(reference.href, "https://gallery.test/");
      const route = readGalleryRoute(url);
      assert.notEqual(route.kind, "missing", `${entry.canonicalId}: ${reference.href}`);
      if (url.searchParams.has("fixture") || url.searchParams.has("component")) {
        assert.ok(route.kind !== "gallery" || route.view !== "audit", `${entry.canonicalId}: ${reference.href}`);
      }
    }
  }
  const topBarDetail = readGalleryRoute(new URL("/?view=specimen#top-bar", "https://gallery.test"));
  assert.equal(topBarDetail.kind, "gallery");
  assert.equal(topBarDetail.view, "specimen");
  assert.equal(topBarDetail.entry.canonicalId, "top-bar");
  for (const path of ["/#progress", "/?view=specimen#progress"]) {
    const route = readGalleryRoute(new URL(path, "https://gallery.test"));
    assert.equal(route.kind, "gallery");
    assert.equal(route.view, "specimen");
    assert.equal(route.entry.canonicalId, "progress");
  }
});

test("teachers can look up each action and open its independent fixture", () => {
  const searchTargets = {
    "另起话题 只补登记": "ai-teaching-input",
    "只选一题": "ai-question-basket",
  };
  assert.deepEqual(teacherActionExamples.map(({ id }) => id).sort(), Object.values(searchTargets).sort());
  for (const [query, target] of Object.entries(searchTargets)) {
    assert.ok(ids(query).includes(target), query);
    const fixture = teacherActionExamples.find(({ id }) => id === target);
    assert.equal(exampleHref(fixture, true), `?fixture=${target}`);
  }
  assert.deepEqual(ids("教师动作").sort(), [...Object.values(searchTargets), "classroom-question", "student-scan", "grading-monitor", "teaching-image"].sort());
  const classroomQuestion = galleryGroups.find(({ label }) => label === "题目与工作面").examples
    .find(({ id }) => id === "classroom-question");
  assert.equal(exampleHref(classroomQuestion, true), "./#classroom-question");
});

test("each public Pack E component has an independent deep link and pinned selection evidence", () => {
  const focusedApis = {
    "ai-message-scroller": "MessageScroller",
    "ai-message": "AgentMessage",
    "ai-trace": "Trace",
    "ai-tool": "Tool",
    "ai-confirmation": "Confirmation",
    "ai-inline-citation": "InlineCitation",
    "split-review-pane": "SplitReviewPane",
  };
  assert.deepEqual(packEComponentExamples.map(({ id }) => id).sort(), Object.keys(focusedApis).sort());
  for (const component of packEComponentExamples) {
    const api = focusedApis[component.id];
    assert.ok([...component.exports, ...(component.aiExports ?? [])].includes(api));
    assert.equal(exampleHref(component), `?component=${component.id}`);
    assert.ok(findGalleryExamples(api).some(({ examples }) => examples.includes(component)));
  }
  for (const example of [...teacherActionExamples, ...packEComponentExamples]) {
    assert.match(example.fidelity, /合成.*准入/);
    assert.ok(example.recipes?.length);
    assert.ok(example.related.length);
    assert.ok(example.hosts.every(({ href }) => /\/-\/blob\/[0-9a-f]{40}\//.test(href)), example.id);
    assert.ok(example.hosts.every(({ label, href }) => label.includes(/\/-\/blob\/([0-9a-f]{8})/.exec(href)?.[1] ?? "missing")), example.id);
  }
  assert.match(releaseReferences[0].label, /正式制品.*0\.6\.1/);
  assert.match(releaseReferences[1].label, /正式锁.*0\.6\.1.*主干快照.*941471ea/);
  assert.match(releaseReferences[2].label, /业务准入.*签收/);
  for (const [query, id] of [["长对话 返回最新消息", "ai-message-scroller"]]) {
    assert.ok(findGalleryExamples(query).flatMap(({ examples }) => examples).some((item) => item.id === id), query);
  }

});

test("existing Gallery lookup includes upstream references and fixtures", () => {
  const list = fixtureExamples.find(({ id }) => id === "list");
  assert.equal(galleryNumbers.list, 55);
  assert.equal(featuredSpecimens.find(({ canonicalId }) => canonicalId === "list")?.id, "education");
  assert.equal(exampleHref(list, true), "?fixture=list");
  assert.ok(ids("批阅待办").includes("list"));
  for (const [query, target] of [["教材 章节 方向键", "chapter-tree"], ["考试 范围 草稿", "exam-stepper"]]) {
    assert.ok(ids(query).includes(target));
    assert.equal(exampleHref({ id: target }), `./#${target}`);
  }
  assert.ok(ids("保存后离开").includes("form"));
  assert.ok(ids("工作台场景").includes("list"));
  assert.ok(!ids("ｔａｎｓｔａｃｋ virtual").includes("virtual-list"));
  assert.deepEqual(ids("Dice UI"), ["tags-input"]);
  assert.ok(ids("加载 静态降级").includes("loading-states"));
  assert.ok(!ids("只重试失败项").includes("loading-states"));
  assert.ok(!ids("图表 刷新 零值").includes("data-textures"));
  assert.deepEqual(ids("xq89--no-match"), []);
});

test("Gallery search keeps shown variant and size values associated with their public controls", () => {
  assert.ok(ids("Button ghost").includes("button"));
  assert.deepEqual(ids("Button icon-xs"), ["button", "controls"]);
  assert.deepEqual(ids("Ｂｕｔｔｏｎ OUTLINE icon-xs"), ["controls"]);
  assert.deepEqual(ids("Badge ai-suggested"), ["status-labels"]);
  assert.deepEqual(ids("Badge default lg"), ["status-labels"]);
  assert.deepEqual(ids("Combobox subtle"), ["searchable-picker"]);
  assert.deepEqual(ids("Tabs underline"), ["tabs", "list"]);
  assert.deepEqual(ids("Alert warning"), ["inline-alerts"]);
  assert.deepEqual(ids("AlertDialog bare"), ["overlays"]);
  assert.deepEqual(ids("WorkbenchDialog lg"), []);
  assert.deepEqual(ids("Meter hatch"), ["foundations"]);
  assert.deepEqual(ids("Button ghost ai-suggested"), []);
  assert.deepEqual(ids("Button ai-suggested"), []);
  assert.deepEqual(ids("Button ghost icon-xs"), []);
  assert.deepEqual(ids("Tabs outline"), []);
  assert.deepEqual(ids("Badge outline lg"), []);
  const controls = componentGroups.flatMap(({ examples }) => examples).find(({ id }) => id === "controls");
  assert.equal(exampleHref(controls, false, "Button icon-xs"), "?controls=buttons#controls");
  assert.equal(exampleHref(controls, false, "Button ghost"), "?controls=buttons#controls");
  assert.equal(exampleHref(controls, false, "Input default"), "./#controls");
  assert.equal(exampleHref(controls, false, "Button Toggle"), "./#controls");
  for (const query of ["Ｔｏｇｇｌｅ", "bookmark", "收藏切换"]) {
    assert.ok(ids(query).includes("controls"));
    assert.equal(exampleHref(controls, false, query), "?view=specimen&state=bookmark-state#controls");
  }
  assert.equal(exampleHref(controls), "./#controls");
});

test("AI component and image preview routes bind the public API, number, stage presets and source files", async () => {
  const { aiElementExamples, aiElementStates } = await import("../apps/gallery/src/ai-elements-catalog.ts");
  const { isAgentReadingStage, stageOptions } = await import("../apps/gallery/src/b-stage-routes.ts");
  const { readGalleryRoute } = await galleryRoutes();
  const apis = ["Queue", "Questionnaire", "Artifact", "Branch", "Plan", "Task", "ModelSelector", "ImagePreview", "ThreadOutline"];
  assert.equal(aiElementExamples.length, apis.length);
  for (const [index, example] of aiElementExamples.entries()) {
    const { id, label, sample } = example;
    assert.equal(galleryNumbers[id], 80 + index);
    if (id === "image-preview") {
      assert.equal(example.exports[0], apis[index]);
      assert.deepEqual(example.aiExports, []);
    } else if (id === "ai-thread-outline") {
      assert.deepEqual(example.aiExports, [apis[index], "AgentThread", "AgentMessage", "MessageMetadata"]);
    } else assert.deepEqual(example.aiExports, [apis[index]]);
    assert.equal(featuredSpecimens.find(item => item.canonicalId === id).title, label);
    assert.ok(ids(apis[index]).includes(id));
    assert.ok(catalogSourcePaths.includes(sample));
    assert.ok(isAgentReadingStage(id));
    for (const state of Object.keys(aiElementStates[id])) {
      const url = new URL(`https://gallery.test/preview/${id}?state=${state}`);
      const route = readGalleryRoute(url);
      assert.equal(route.kind, "stage");
      assert.equal(route.entry.canonicalId, id);
      assert.equal(stageOptions(id, url).state, state);
    }
  }
});
