import assert from "node:assert/strict";
import { test } from "node:test";
import {
  agentBaseSlotCatalog, agentSlotFenceLimits, agentSlotRenderFallback, parseAgentMarkdownSlots,
  type AgentMarkdownDisplayContext, type AgentMarkdownProjection, type AgentMarkdownSlotPart, type AgentSlotFencePhase,
} from "@ole/ui/ai";

const delimiter = "\x60".repeat(3);
const open = delimiter + "ole-slot\n";
const message = { conversationId: "lesson", branchId: "main", messageId: "response" };
const display: AgentMarkdownDisplayContext = {
  message, authzEpoch: "class-view-2", displayScope: "teacher:class-1", sourceVersion: "lesson-v1",
};
const citation = { slotKey: "citation", schemaVersion: 1, payload: { label: "例题", href: "https://example.test/" } };
const marker = { kind: "placeholder" };
const read = (markdown: string, safeSummaries?: Extract<AgentMarkdownProjection, { visibility: "readable" }>["safeSummaries"]) => ({
  ...display, visibility: "readable" as const, markdown, safeSummaries,
});

function fence(data: unknown = citation, end = "\n") {
  return open + JSON.stringify(data) + "\n" + delimiter + end;
}

function state(markdown: string, phase: AgentSlotFencePhase = "complete") {
  const part = parseAgentMarkdownSlots(read(markdown), display, phase)[0];
  assert.equal(part?.type, "slot");
  return part.state;
}

function fallback(offset: number, text?: string) {
  return { type: "slot", offset, state: "fallback", fallback: text === undefined ? marker : { kind: "summary", text } };
}

test("the base catalog is plain data with five registered versioned fixtures", () => {
  const fixtures = {
    "learning-summary-v1": ["learning-summary", { title: "课堂练习", summary: "复习配方法" }],
    "question-row-v1": ["question-row", { label: "第 2 题", questionId: "q-2", version: "v1" }],
    "citation-v1": ["citation", citation.payload],
    "artifact-v1": ["artifact", { title: "练习单", artifactId: "sheet-1", version: "v1" }],
    "approval-v1": ["approval", { label: "待确认", confirmationId: "confirm-1", version: "v1" }],
  } as const;

  for (const [fixtureId, [key, payload]] of Object.entries(fixtures)) {
    const definition = agentBaseSlotCatalog[key];
    assert.equal(definition.slotKey, key);
    assert.ok(definition.fixtureIds.includes(fixtureId));
    assert.equal(definition.schemaVersion, 1);
    assert.deepEqual(definition.readableVersions, { min: 1, max: 1 });
    assert.equal(definition.minWorkWidth, definition.layoutClass === "light" ? 480 : 560);
    assert.equal(definition.fallback, "safe-summary-or-placeholder");
    assert.equal(definition.errorState, "unavailable");
    assert.ok(Object.isFrozen(definition) && Object.isFrozen(definition.fixtureIds));
    assert.equal(state(fence({ slotKey: key, schemaVersion: definition.schemaVersion, payload })), "ready");
  }
  assert.deepEqual(JSON.parse(JSON.stringify(agentBaseSlotCatalog)), agentBaseSlotCatalog);
});

test("real fragments keep one stable placeholder until the closing line is confirmed", () => {
  const prefix = "正文👩\n";
  const body = prefix + fence();
  for (let end = prefix.length + delimiter.length + 1; end < body.length; end += 1) {
    assert.deepEqual(parseAgentMarkdownSlots(read(body.slice(0, end)), display, "streaming"), [
      { type: "markdown", offset: 0, text: prefix },
      { type: "slot", offset: prefix.length, state: "pending" },
    ]);
  }
  const live = parseAgentMarkdownSlots(read(body + "后续正文"), display, "streaming");
  assert.deepEqual(live, [
    { type: "markdown", offset: 0, text: prefix },
    { type: "slot", offset: prefix.length, state: "ready", slot: citation, fallback: marker },
    { type: "markdown", offset: body.length, text: "后续正文" },
  ]);
  assert.deepEqual(parseAgentMarkdownSlots(read(body + "后续正文"), display, "complete"), live);
  assert.equal(state(fence(citation, "")), "ready");
  assert.equal(state(fence(citation, ""), "streaming"), "pending");
  assert.equal(state(fence(citation, ""), "interrupted"), "fallback");
  assert.equal(state(fence().replace(/\n/g, "\r\n"), "streaming"), "ready");
});

test("interruption and render failures use only current per-slot authorized plain text", () => {
  const body = fence() + "相邻段落\n";
  const summary = "<b>获授权的摘要</b>";
  const summaries = [{ offset: 0, text: summary }, { offset: body.length, text: "未完成的说明" }];
  const input = Object.freeze(read(body + open + '{"label":"禁止回显', Object.freeze(summaries)));
  const parsed = parseAgentMarkdownSlots(input, display, "interrupted");
  assert.equal(parsed[0]?.type, "slot");
  assert.equal(parsed[0].state, "ready");
  assert.deepEqual(agentSlotRenderFallback(parsed[0]), fallback(0, summary));
  assert.deepEqual(parsed.slice(1), [
    { type: "markdown", offset: fence().length, text: "相邻段落\n" },
    fallback(body.length, "未完成的说明"),
  ]);
  assert.doesNotMatch(JSON.stringify(parsed), /禁止回显/);
  assert.deepEqual(parseAgentMarkdownSlots(input, { ...display, authzEpoch: "other-epoch" }, "complete"), [fallback(0)]);
  assert.deepEqual(parseAgentMarkdownSlots(input, undefined, "complete"), [fallback(0)]);
  assert.deepEqual(parseAgentMarkdownSlots({ visibility: "unavailable" }, display, "complete"), [fallback(0)]);
  assert.deepEqual(parseAgentMarkdownSlots(read(open, [
    { offset: 0, text: "第一份摘要" }, { offset: 0, text: "第二份摘要" },
  ]), display, "interrupted"), [fallback(0)]);
});

test("same-epoch stale identities and malformed display projections fail closed", () => {
  const input = read("受控正文\n" + fence({ ...citation, schemaVersion: 2 }), [{ offset: "受控正文\n".length, text: "受控摘要" }]);
  const mismatches = [
    { ...display, displayScope: "teacher:other-class" },
    { ...display, sourceVersion: "lesson-v2" },
    { ...display, message: { ...message, conversationId: "another-lesson" } },
    { ...display, message: { ...message, branchId: "another-branch" } },
    { ...display, message: { ...message, messageId: "another-response" } },
  ];
  for (const current of mismatches) {
    assert.deepEqual(parseAgentMarkdownSlots(input, current, "complete"), [fallback(0)]);
  }
  const unexpectedMarkdown = { ...input, markdown: null } as unknown as AgentMarkdownProjection;
  const absentMessage = { ...input, message: null } as unknown as AgentMarkdownProjection;
  assert.deepEqual(parseAgentMarkdownSlots(unexpectedMarkdown, display, "complete"), [fallback(0)]);
  assert.deepEqual(parseAgentMarkdownSlots(absentMessage, display, "complete"), [fallback(0)]);
});

test("malformed summary entries leave adjacent prose and valid authorized summaries readable", () => {
  const intro = "有效前文\n";
  const unknown = fence({ ...citation, schemaVersion: 2 });
  const between = "中间正文\n";
  const secondOffset = intro.length + unknown.length + between.length;
  const input = {
    ...read(intro + unknown + between + unknown + "有效后文"),
    safeSummaries: [null, false, { offset: intro.length, text: 123 }, { offset: secondOffset, text: "可显示摘要" }],
  } as unknown as AgentMarkdownProjection;
  assert.deepEqual(parseAgentMarkdownSlots(input, display, "complete"), [
    { type: "markdown", offset: 0, text: intro },
    fallback(intro.length),
    { type: "markdown", offset: intro.length + unknown.length, text: between },
    fallback(secondOffset, "可显示摘要"),
    { type: "markdown", offset: secondOffset + unknown.length, text: "有效后文" },
  ]);
  const unexpectedSummaries = { ...read(unknown), safeSummaries: { offset: 0, text: "禁止回显" } };
  assert.deepEqual(parseAgentMarkdownSlots(unexpectedSummaries as unknown as AgentMarkdownProjection, display, "complete"), [fallback(0)]);
});

test("unknown schemas, malformed JSON and extra fields isolate their prose and other slots", () => {
  const inputs = [
    fence({ ...citation, schemaVersion: 2 }),
    fence({ ...citation, slotKey: "unknown-slot" }),
    fence({ ...citation, schemaVersion: "1" }),
    fence({ ...citation, safeSummary: "围栏内文本" }),
    fence({ ...citation, payload: { ...citation.payload, onClick: "event" } }),
    fence({ ...citation, payload: { ...citation.payload, detail: { excerpt: "text", style: "hidden" } } }),
    open + '{"slotKey":"citation","schemaVersion":1,"payload":{"label":"text","href":"https://example.test","__proto__":{"changed":"yes"}}}' + "\n" + delimiter + "\n",
    open + '{"slotKey":"citation","payload":' + "\n" + delimiter + "\n",
    fence().replace("ole-slot", "ole-slot extra=ignored"),
    fence().replace("ole-slot", "ole-slot" + " ".repeat(16_384) + "extra=ignored"),
  ];
  const before = "前置段落\n";
  const between = "相邻正文\n";
  for (const invalid of inputs) {
    const validOffset = before.length + invalid.length + between.length;
    const parsed = parseAgentMarkdownSlots(read(before + invalid + between + fence(), [
      { offset: before.length, text: "可显示说明" },
    ]), display, "complete");
    assert.deepEqual(parsed, [
      { type: "markdown", offset: 0, text: before },
      fallback(before.length, "可显示说明"),
      { type: "markdown", offset: before.length + invalid.length, text: between },
      { type: "slot", offset: validOffset, state: "ready", slot: citation, fallback: marker },
    ]);
  }
  assert.equal(Object.prototype.hasOwnProperty("changed"), false);
});

test("fence bodies count UTF-8 bytes, including the final newline", () => {
  const body = JSON.stringify(citation);
  const bytes = new TextEncoder().encode(body).byteLength + 1;
  const exact = agentSlotFenceLimits.payloadBytes;
  const sized = (size: number) => open + body + " ".repeat(size - bytes) + "\n" + delimiter + "\n";
  for (const phase of ["streaming", "complete", "interrupted"] as const) {
    assert.equal(state(sized(exact - 1), phase), "ready");
    assert.equal(state(sized(exact), phase), "ready");
    assert.equal(state(sized(exact + 1), phase), "fallback");
  }
});

test("depth and field shapes enforce their exact boundary and reject extra containers", () => {
  const withDetail = (detail: unknown) => fence({ ...citation, payload: { ...citation.payload, detail } });
  assert.equal(agentSlotFenceLimits.jsonDepth, 3);
  assert.equal(state(fence()), "ready");
  assert.equal(state(withDetail({ excerpt: "片段" })), "ready");
  assert.equal(state(withDetail({ excerpt: ["片段"] })), "fallback");
  assert.equal(state(withDetail({ excerpt: { text: "片段" } })), "fallback");
  assert.equal(state(withDetail({})), "fallback");
  assert.equal(state(fence({ ...citation, payload: { href: citation.payload.href } })), "fallback");
  assert.equal(state(fence({ ...citation, payload: [citation.payload] })), "fallback");
});

test("one overflow placeholder bounds output even when excess fences surround prose", () => {
  const count = agentSlotFenceLimits.slotsPerMessage;
  const parsed = parseAgentMarkdownSlots(read(fence().repeat(count) + fence() + "中间正文\n" + fence().repeat(3)), display, "complete");
  assert.equal(parsed.filter((part) => part.type === "slot" && part.state === "ready").length, count);
  assert.deepEqual(parsed.slice(count), [
    fallback(count * fence().length),
    { type: "markdown", offset: (count + 1) * fence().length, text: "中间正文\n" },
  ]);
  assert.equal(parseAgentMarkdownSlots(read(fence().repeat(count - 1)), display, "complete").length, count - 1);
  assert.equal(parseAgentMarkdownSlots(read(fence({ ...citation, schemaVersion: 2 }) + fence().repeat(count)), display, "complete").length, count + 1);
});

test("text, identifiers, URLs and safe summaries stay within their respective byte limits", () => {
  const withCitation = (fields: object) => state(fence({ ...citation, payload: { ...citation.payload, ...fields } }));
  const withId = (id: string) => state(fence({ slotKey: "question-row", schemaVersion: 1, payload: { label: "Q2", questionId: id, version: "v1" } }));
  const { labelBytes, idBytes, longTextBytes, urlBytes, safeSummaryBytes, urlProtocols } = agentSlotFenceLimits;
  assert.deepEqual(urlProtocols, ["https:"]);
  for (const delta of [-1, 0, 1]) {
    const expected = delta > 0 ? "fallback" : "ready";
    assert.equal(withCitation({ label: "x".repeat(labelBytes + delta) }), expected);
    assert.equal(withId("x".repeat(idBytes + delta)), expected);
    assert.equal(withCitation({ detail: { excerpt: "x".repeat(longTextBytes + delta) } }), expected);
    assert.equal(withCitation({ href: citation.payload.href + "x".repeat(urlBytes + delta - citation.payload.href.length) }), expected);
    const text = "x".repeat(safeSummaryBytes + delta);
    const parts = parseAgentMarkdownSlots(read(open, [{ offset: 0, text }]), display, "interrupted");
    assert.deepEqual(parts, [fallback(0, delta > 0 ? undefined : text)]);
  }
  for (const href of [
    "http://example.test/", "mailto:reader@example.test", "data:text/plain,example",
    "javascript:void(0)", "//example.test/", "/references", "https://reader@example.test/",
    "https:///example.test/", "https://example.test/\n",
  ]) assert.equal(withCitation({ href }), "fallback", href);
  assert.equal(withCitation({ href: "HTTPS://example.test/#section" }), "ready");
});

test("ordinary Markdown code stays intact and each message parses independently with no writes", (t) => {
  const ordinary = "~~~~markdown\n" + fence() + "~~~~\n";
  const fetch = t.mock.method(globalThis, "fetch", () => { throw new Error("Unexpected parser request"); });
  const outside = Object.freeze(read(ordinary + fence()));
  const separate = Object.freeze({
    ...read(open + '{"slotKey":'),
    message: Object.freeze({ ...message, messageId: "another-response" }),
  });
  const before = JSON.stringify([outside, separate]);
  const parsed: readonly AgentMarkdownSlotPart[] = parseAgentMarkdownSlots(outside, display, "complete");
  assert.deepEqual(parsed[0], { type: "markdown", offset: 0, text: ordinary });
  assert.equal(parsed[1]?.type, "slot");
  assert.equal(parsed[1].state, "ready");
  assert.deepEqual(parseAgentMarkdownSlots(separate, { ...display, message: separate.message }, "interrupted"), [fallback(0)]);
  assert.deepEqual(parseAgentMarkdownSlots(outside, display, "complete"), parsed);
  assert.equal(JSON.stringify([outside, separate]), before);
  assert.equal(fetch.mock.callCount(), 0);
});
