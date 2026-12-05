import assert from "node:assert/strict";
import { existsSync } from "node:fs";
import { test } from "node:test";
import { ui, ai, subjectTools } from "../apps/gallery/test/package-exports.mjs";
import { agentExperienceExamples, agentExperienceVariantFor, catalogSourcePaths, componentGroups, exampleHref, findGalleryExamples, fixtureExamples, galleryGroups } from "../apps/gallery/src/gallery-catalog.ts";
import { featuredSpecimens, shortcutSpecimens } from "../apps/gallery/src/gallery-featured.ts";
import { galleryNumbers } from "../apps/gallery/src/gallery-numbering.ts";
import { legacyPackEExamples, packEComponentExamples, releaseReferences, teacherActionExamples } from "../apps/gallery/src/gallery-pack-e-catalog.ts";

const ids = (query) => findGalleryExamples(query).flatMap(({ examples }) => examples.map(({ id }) => id));

test("the index and gallery cards share unique numbers and keep the original keyboard shortcuts", () => {
  const numbers = Object.values(galleryNumbers);
  assert.ok(numbers.every((number) => Number.isSafeInteger(number) && number > 0));
  assert.equal(new Set(numbers).size, numbers.length);
  for (const { canonicalId, galleryNumber } of featuredSpecimens) {
    assert.equal(galleryNumber, galleryNumbers[canonicalId]);
  }
  assert.deepEqual(shortcutSpecimens.map(({ galleryNumber }) => galleryNumber), [1, 2, 3, 4, 5, 6, 7, 8, 9]);
  assert.deepEqual(shortcutSpecimens.map(({ canonicalId }) => canonicalId), [
    "ai-teaching-input", "date-picker", "exam-stepper", "command", "card", "button", "tabs", "menu", "navigation",
  ]);
});

test("the Agent cards retain the original routes while each batch adds its intended index entries", () => {
  assert.deepEqual(featuredSpecimens.filter(({ id }) => id === "agent").map(({ canonicalId, galleryNumber }) =>
    [canonicalId, galleryNumber]), [["ai-teaching-input", 1], ["tag-mentions", 22], ["ai-message-scroller", 71],
    ["ai-message", 72], ["ai-prompt-suggestions", 91], ["ai-composer", 70], ["ai-trace", 73], ["ai-tool", 74],
    ["ai-confirmation", 75], ["ai-confidence-badge", 92], ["ai-inline-citation", 77],
    ["ai-sources-bar", 93], ["split-review-pane", 79], ["ai-stage-artifact-shell", 94]]);
  assert.deepEqual(agentExperienceExamples.map(({ id }) => id),
    ["ai-prompt-suggestions", "ai-confidence-badge", "ai-sources-bar", "ai-stage-artifact-shell"]);
  assert.deepEqual(agentExperienceVariantFor("ai-message-scroller")?.aiExports, ["AgentThread", "AgentMessage"]);
  assert.deepEqual(agentExperienceVariantFor("ai-message")?.aiExports, ["AgentMessage", "Trace", "EvidencePopover", "PromptComposer"]);
  assert.equal(agentExperienceVariantFor("ai-prompt-suggestions"), undefined);
  assert.deepEqual(agentExperienceExamples.find(({ id }) => id === "ai-prompt-suggestions")?.aiExports,
    ["PromptSuggestions", "PromptComposer"]);
  assert.deepEqual(agentExperienceVariantFor("ai-composer")?.aiExports, ["PromptComposer", "AgentMessage"]);
  assert.deepEqual(agentExperienceVariantFor("ai-trace")?.aiExports,
    ["ExecutionTrace", "Trace", "SourcesBar", "EvidencePopover", "AgentMessage"]);
  assert.deepEqual(agentExperienceVariantFor("ai-tool")?.aiExports,
    ["ToolCallCard", "CodeBlock", "Trace", "SourcesBar", "EvidencePopover"]);
  assert.ok(agentExperienceVariantFor("ai-confirmation")?.aiExports?.includes("ApprovalGate"));
  assert.ok(agentExperienceVariantFor("ai-inline-citation")?.aiExports?.includes("EvidencePopover"));
  assert.equal(agentExperienceVariantFor("ai-confidence-badge"), undefined);
  assert.ok(agentExperienceVariantFor("split-review-pane")?.aiExports?.includes("AgentStageLayout"));
  assert.equal(agentExperienceVariantFor("ai-sources-bar"), undefined);
  assert.equal(agentExperienceVariantFor("ai-stage-artifact-shell"), undefined);
  for (const name of ["AgentThread", "AgentMessage", "PromptSuggestions", "PromptComposer", "ExecutionTrace", "ToolCallCard",
    "ApprovalGate", "ConfidenceBadge", "EvidencePopover", "SourcesBar", "AgentStageLayout", "StageArtifactShell"]) {
    assert.ok(Object.hasOwn(ai, name));
    assert.ok(!Object.hasOwn(ui, name));
  }
  for (const [label, id] of [["AgentThread", "ai-message-scroller"], ["AgentMessage", "ai-message"],
    ["PromptSuggestions", "ai-prompt-suggestions"], ["PromptComposer", "ai-composer"],
    ["ExecutionTrace", "ai-trace"], ["ToolCallCard", "ai-tool"], ["ApprovalGate", "ai-confirmation"],
    ["ConfidenceBadge", "ai-confidence-badge"], ["EvidencePopover", "ai-inline-citation"],
    ["SourcesBar", "ai-sources-bar"], ["AgentStageLayout", "split-review-pane"],
    ["StageArtifactShell", "ai-stage-artifact-shell"]]) {
    const example = findGalleryExamples(label).flatMap(({ examples }) => examples).find((item) => item.id === id);
    assert.ok(example, label);
    assert.equal(exampleHref(example), `?component=${id}`);
  }
});

test("Gallery examples name real package exports and checked-in source paths", () => {
  const examples = galleryGroups.flatMap(({ examples }) => examples);
  const routes = galleryGroups.flatMap(({ examples, fixture }) => examples.map((example) => exampleHref(example, fixture)));
  assert.equal(new Set(routes).size, routes.length);
  assert.equal(componentGroups.flatMap(({ examples }) => examples).length, 58);
  for (const example of examples) {
    for (const name of example.exports) assert.ok(Object.hasOwn(ui, name), `${example.id} lists unknown API ${name}`);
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
  assert.ok(!fixtureExamples.find(({ id }) => id === "grading").exports.includes("ProcessHost"));
  assert.deepEqual(fixtureExamples.map(({ id }) => id), [
    "list", "split", "form", "focus", "grading", "overlays", "states",
    "ai-input-recovery", "ai-tool-approval", "ai-document-basket",
  ]);
  assert.equal(Object.hasOwn(ai, "SplitReviewPane"), false);
});

test("teachers can look up each action and open its independent fixture", () => {
  const searchTargets = {
    "新建 切换": "ai-conversation-directory",
    "另起话题 只补登记": "ai-teaching-input",
    "按需语法高亮": "ai-streamed-answer",
    "站外链接 草稿": "ai-external-link",
    "停止服务端 查询原回执": "ai-generation-approval",
    "原消息附件 翻页": "ai-original-attachment",
    "只选一题": "ai-question-basket",
    "编排 仅重试关联": "ai-paper-versions",
    "返回上一层 键盘调宽": "ai-work-surface",
  };
  assert.deepEqual(teacherActionExamples.map(({ id }) => id).sort(), Object.values(searchTargets).sort());
  for (const [query, target] of Object.entries(searchTargets)) {
    assert.ok(ids(query).includes(target), query);
    const fixture = teacherActionExamples.find(({ id }) => id === target);
    assert.equal(exampleHref(fixture, true), `?fixture=${target}`);
  }
  assert.deepEqual(ids("教师动作").sort(), Object.values(searchTargets).sort());
});

test("each public Pack E component has an independent deep link and pinned selection evidence", () => {
  const focusedApis = {
    "ai-attachment": "Attachment",
    "ai-composer": "Composer",
    "ai-message-scroller": "MessageScroller",
    "ai-message": "Message",
    "ai-trace": "Trace",
    "ai-tool": "Tool",
    "ai-confirmation": "Confirmation",
    "ai-state-chip": "AiStateChip",
    "ai-inline-citation": "InlineCitation",
    "ai-code-block": "CodeBlock",
    "split-review-pane": "SplitReviewPane",
  };
  assert.deepEqual(packEComponentExamples.map(({ id }) => id).sort(), Object.keys(focusedApis).sort());
  for (const component of packEComponentExamples) {
    const api = focusedApis[component.id];
    assert.ok([...component.exports, ...(component.aiExports ?? [])].includes(api));
    assert.equal(exampleHref(component), `?component=${component.id}`);
    assert.ok(findGalleryExamples(api).some(({ examples }) => examples.includes(component)));
  }
  for (const example of [...legacyPackEExamples, ...teacherActionExamples, ...packEComponentExamples]) {
    assert.match(example.fidelity, /合成.*准入/);
    assert.ok(example.recipes?.length);
    assert.ok(example.related.length);
    assert.ok(example.hosts.every(({ href }) => /\/-\/blob\/[0-9a-f]{40}\//.test(href)), example.id);
    assert.ok(example.hosts.every(({ label, href }) => label.includes(/\/-\/blob\/([0-9a-f]{8})/.exec(href)?.[1] ?? "missing")), example.id);
  }
  assert.match(releaseReferences[0].label, /正式制品.*0\.6\.1/);
  assert.match(releaseReferences[1].label, /正式锁.*0\.6\.1.*主干快照.*941471ea/);
  assert.match(releaseReferences[2].label, /业务准入.*签收/);
  const teacherAnswer = teacherActionExamples.find(({ id }) => id === "ai-streamed-answer");
  assert.equal(teacherAnswer.practice.href, "?component=ai-message-scroller");
  for (const [query, id] of [["长对话 返回最新消息", "ai-message-scroller"], ["同名附件 版本", "ai-original-attachment"]]) {
    assert.ok(findGalleryExamples(query).flatMap(({ examples }) => examples).some((item) => item.id === id), query);
  }
  const input = legacyPackEExamples.find(({ id }) => id === "ai-input-recovery");
  assert.match(input.extension, /onCommand/);
  assert.ok(input.drivers.some(({ label }) => label.includes("TanStack Query")));
  const approval = legacyPackEExamples.find(({ id }) => id === "ai-tool-approval");
  assert.match(approval.extension, /onCopy/);
  assert.ok(["Trace", "CodeBlock"].every((api) => approval.aiExports.includes(api)));
  const document = legacyPackEExamples.find(({ id }) => id === "ai-document-basket");
  assert.ok(["DrawerChannelHost", "DrawerChannelProvider", "Field", "Input", "Button", "PortalScope", "ToggleGroup"]
    .every((api) => document.exports.includes(api)));
});

test("existing Gallery lookup includes upstream references and fixtures", () => {
  for (const [query, target] of [["教材 章节 方向键", "chapter-tree"], ["试卷 拖动 锁题", "paper-sortable"], ["考试 范围 草稿", "exam-stepper"], ["批阅 教师 改判 撤销", "grading-timeline"]]) {
    assert.ok(ids(query).includes(target));
    assert.equal(exampleHref({ id: target }), `./#${target}`);
  }
  assert.ok(ids("保存后离开").includes("form"));
  assert.ok(ids("工作台场景 焦点").includes("split"));
  assert.ok(ids("ｔａｎｓｔａｃｋ virtual").includes("virtual-list"));
  assert.deepEqual(ids("Dice UI"), ["tags-input", "editable", "file-upload"]);
  assert.ok(ids("加载 只重试失败项").includes("loading-states"));
  assert.ok(ids("图表 刷新 零值").includes("data-textures"));
  assert.deepEqual(ids("xq89--no-match"), []);
});

test("Gallery search keeps shown variant and size values associated with their public controls", () => {
  assert.ok(ids("Button ghost").includes("navigation-buttons"));
  assert.deepEqual(ids("Button icon-xs"), ["button", "controls"]);
  assert.deepEqual(ids("Ｂｕｔｔｏｎ OUTLINE icon-xs"), ["controls"]);
  assert.deepEqual(ids("Badge ai-suggested"), ["status-labels", "ai-state-chip"]);
  assert.deepEqual(ids("Badge default lg"), ["status-labels"]);
  assert.deepEqual(ids("Combobox subtle"), ["searchable-picker"]);
  assert.deepEqual(ids("Tabs underline"), ["tabs", "list"]);
  assert.deepEqual(ids("Alert warning"), ["inline-alerts"]);
  assert.deepEqual(ids("AlertDialog bare"), ["overlays"]);
  assert.deepEqual(ids("WorkbenchDialog lg"), ["overlays"]);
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
