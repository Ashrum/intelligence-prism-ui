import assert from "node:assert/strict";

export const citationScenarioId = "ai-inline-citation";

const evidence = {
  3: {
    heading: "首期交付范围",
    excerpt: "聚焦桌面端核心链路，先收口通用交互再叠加业务上下文。",
  },
  4: {
    heading: "附件与发送键",
    excerpt: "弱网下附件上传失败不能丢失已编辑草稿。默认发送快捷键需要单独确认。",
  },
};
const sourceId = "project-materials-pdf";
const sourceFile = "项目材料.pdf";
const materialVersion = "材料版本 1";
const previewAction = "查看原文";
const answerParagraphs = [
  { page: 3, body: "首期聚焦桌面端核心流程，先统一通用交互，再接入各业务场景。" },
  { page: 4, body: "弱网下即使附件上传失败，也要保留已写的草稿。现在还需要确认的是默认用哪个快捷键发送。" },
];
const artifactName = "项目核对清单";
const reviewedItem = "首期交付聚焦桌面端核心链路。";
const draftItem = "请确认首期是否只覆盖桌面端核心链路。";
const protectedText = [
  sourceId, sourceFile, materialVersion,
  ...Object.values(evidence).flatMap(({ heading, excerpt }) => [heading, excerpt]),
  "原文节选",
  artifactName, reviewedItem, draftItem,
  "附件上传失败后保留草稿，并支持就地重试。",
  "默认发送快捷键暂保留手动发送。",
  "请确认附件失败后是否继续保留编辑草稿。",
];
const draftValue = "我会核对首期范围和附件恢复，再写教研反馈。";
const pageLabel = (number) => "第 " + number + " 页";
const citationLabel = (number) => "查看" + pageLabel(number) + "证据";
const button = (scope, name) => scope.getByRole("button", { name, exact: true });
const text = (scope, value) => scope.getByText(value, { exact: true });
const visible = (locator) => locator.waitFor({ state: "visible" });
const focused = (page, locator) => visible(locator.and(page.locator(":focus")));
const idSelector = (id) => "[id=" + JSON.stringify(id) + "]";

function activate(control, method) {
  if (method === "keyboard") return control.press("Enter");
  if (method === "touch") return control.tap();
  return control.click();
}

async function materialIdentity(surface, number, filename = text(surface, sourceFile)) {
  await visible(filename);
  const file = (await filename.innerText()).trim();
  const id = await surface.getAttribute("data-evidence-source");
  const version = await surface.getAttribute("data-evidence-version");
  assert.equal(file, sourceFile);
  assert.equal(id, sourceId);
  assert.equal(version, "1");
  if (number === undefined) return { id, file, version };
  assert.equal(await surface.getAttribute("data-evidence-page"), String(number));
  return { id, file, version, page: number };
}

async function readPreview(page, trigger, number) {
  assert.equal(await trigger.getAttribute("data-slot"), "ai-evidence-trigger", "Expected public EvidencePopover trigger");
  const expanded = trigger.and(page.locator('[aria-expanded="true"]'));
  await visible(expanded);
  const popupId = await expanded.getAttribute("aria-controls");
  assert.ok(popupId, "Expanded citation must identify its own preview");
  const popup = page.getByRole("dialog", { name: sourceFile, exact: true }).and(page.locator(idSelector(popupId)));
  await visible(popup);
  assert.equal(await popup.getAttribute("data-slot"), "ai-evidence-popover", "Expected public EvidencePopover content");
  await visible(text(popup, pageLabel(number) + " · " + evidence[number].heading));
  await visible(text(popup, evidence[number].excerpt));
  await visible(text(popup, materialVersion));
  return { popup, source: await materialIdentity(popup, number) };
}

async function openPreview(page, trigger, number, method) {
  assert.equal(await trigger.getAttribute("aria-expanded"), "false", "Citation trigger should start collapsed");
  await activate(trigger, method);
  return readPreview(page, trigger, number);
}

async function verifyClosedPreview(page, popup, trigger) {
  await popup.waitFor({ state: "hidden" });
  await focused(page, trigger);
  assert.equal(await trigger.getAttribute("aria-expanded"), "false");
}

async function verifyHoverPreview(page, trigger, draft, { work, workHeading, original }) {
  await focused(page, draft);
  await trigger.hover();
  const { popup, source } = await readPreview(page, trigger, 3);
  await focused(page, draft);
  const viewSource = button(popup, previewAction);
  await viewSource.hover();
  await visible(popup);
  await focused(page, draft);
  await page.mouse.move(0, 0);
  await popup.waitFor({ state: "hidden" });
  assert.equal(await trigger.getAttribute("aria-expanded"), "false");
  await focused(page, draft);

  const expanded = trigger.and(page.locator('[aria-expanded="true"]'));
  const directOpens = [];
  for (const dwell of [0, 650]) {
    await trigger.hover();
    await visible(expanded);
    const previewShownAt = performance.now();
    if (dwell > 0) await new Promise((resolve) => setTimeout(resolve, dwell));
    await trigger.click();
    const hoveredForMs = Math.round(performance.now() - previewShownAt);
    assert.ok(dwell === 0 ? hoveredForMs < 500 : hoveredForMs > 600, "Unexpected hover dwell before click: " + hoveredForMs);
    await popup.waitFor({ state: "hidden" });
    await focused(page, workHeading);
    const openedSource = await verifyOriginal(work, original, 3);
    assert.deepEqual(openedSource, source);
    await page.mouse.move(0, 0);
    await page.keyboard.press("Escape");
    await work.waitFor({ state: "hidden" });
    await verifyClosedPreview(page, popup, trigger);
    directOpens.push({ hoveredForMs, source: openedSource, escapedToTrigger: true });
  }
  return { retainedDraftFocus: true, enteredPreview: true, mouseExitClosed: true, directOpens };
}

export async function verifyCitationCanvas(page, host, hasTouch) {
  const backgrounds = host.getByRole("group", { name: "画布背景", exact: true });
  const clean = button(backgrounds, "纯净");
  const ruler = button(backgrounds, "标尺");
  const canvas = host.locator('[data-slot="ruler-sheet"][data-stage-scene="' + citationScenarioId + '"]');
  const top = canvas.locator('[data-slot="ruler-sheet-top"]');
  const left = canvas.locator('[data-slot="ruler-sheet-left"]');
  const readout = canvas.locator(".ole-ruler-sheet-readout");
  const mode = async (control, value) => {
    await visible(control.and(page.locator('[aria-pressed="true"]')));
    await visible(canvas.and(host.locator('[data-stage-background="' + value + '"]')));
  };
  const noRuler = async () => {
    await top.waitFor({ state: "hidden" });
    await left.waitFor({ state: "hidden" });
    await readout.waitFor({ state: "detached" });
  };

  await mode(clean, "clean");
  await noRuler();
  const method = hasTouch ? "touch" : "pointer";
  await activate(ruler, method);
  await mode(ruler, "ruler");
  await visible(top);
  await visible(left);
  await visible(readout);
  const coordinates = (await readout.innerText()).trim();
  assert.ok(coordinates, "Opt-in Gallery ruler should report coordinates");
  await activate(clean, method);
  await mode(clean, "clean");
  await noRuler();
  return { default: "clean", rulerReadout: coordinates, restored: "clean" };
}

async function selectedPanel(scope, tab) {
  await visible(tab.and(scope.locator('[aria-selected="true"]')));
  const panelId = await tab.getAttribute("aria-controls");
  assert.ok(panelId, "Selected tab must identify its panel");
  const panel = scope.getByRole("tabpanel").and(scope.locator(idSelector(panelId) + ":not([inert])"));
  await visible(panel);
  return panel;
}

async function verifyOriginal(work, original, number) {
  const panel = await selectedPanel(work, original);
  const pages = panel.getByRole("tablist", { name: "原文页码", exact: true });
  const tab = pages.getByRole("tab", { name: pageLabel(number), exact: true });
  const sourcePage = await selectedPanel(panel, tab);
  await visible(text(sourcePage, evidence[number].heading));
  await visible(text(sourcePage, evidence[number].excerpt));
  await visible(text(panel, "原文节选"));
  await visible(text(work, materialVersion));
  return materialIdentity(panel, number, work.getByRole("heading", { name: sourceFile, exact: true }));
}

function versionTab(work, version) {
  const versions = work.getByRole("tablist", { name: "清单版本", exact: true });
  return versions.getByRole("tab", { name: version === "V1" ? /^V1 草稿/ : /^V2 已确认/ });
}

async function verifyVersion(work, version) {
  const shell = work.locator('[data-slot="ai-stage-artifact"]');
  await visible(shell);
  const panel = await selectedPanel(shell, versionTab(shell, version));
  await visible(text(panel, "项目材料.pdf · 第 3–4 页"));
  const item = version === "V1" ? draftItem : reviewedItem;
  await visible(panel.getByRole("listitem").filter({ hasText: item }));
  const count = await panel.getByRole("listitem").count();
  assert.equal(count, version === "V1" ? 2 : 3, "Unexpected checklist version contents");
  return { version, count };
}

async function verifyBounds(surface) {
  await visible(surface);
  const bounds = await surface.evaluate((node) => {
    const { left, right, top, bottom, width, height } = node.getBoundingClientRect();
    const { clientWidth: viewportWidth, clientHeight: viewportHeight, scrollWidth } = document.documentElement;
    return { left, right, top, bottom, width, height, viewportWidth, viewportHeight, pageOverflowPx: scrollWidth - viewportWidth };
  });
  assert.ok(bounds.width > 0 && bounds.height > 0 && bounds.left >= -1 && bounds.right <= bounds.viewportWidth + 1
    && bounds.pageOverflowPx <= 1, "Citation surface is clipped horizontally: " + JSON.stringify(bounds));
  return { ...bounds, intersectsViewport: bounds.bottom > 0 && bounds.top < bounds.viewportHeight };
}

async function verifyPreviewBounds(popup, trigger) {
  const bounds = await verifyBounds(popup);
  assert.ok(bounds.intersectsViewport, "Citation preview is outside the viewport");
  const side = await popup.getAttribute("data-side");
  const anchor = await trigger.boundingBox();
  assert.ok(anchor, "Citation preview has no visible trigger");
  assert.ok(["top", "bottom", "left", "right"].includes(side), "Unknown citation preview placement: " + side);
  const vertical = side === "top" || side === "bottom";
  const crossAxisOverlapPx = vertical
    ? Math.min(bounds.right, anchor.x + anchor.width) - Math.max(bounds.left, anchor.x)
    : Math.min(bounds.bottom, anchor.y + anchor.height) - Math.max(bounds.top, anchor.y);
  assert.ok(crossAxisOverlapPx > 0,
    "Visible citation preview is detached from its trigger: " + JSON.stringify({ bounds, anchor, side, crossAxisOverlapPx }));
  return { ...bounds, anchor, side, crossAxisOverlapPx };
}

async function verifyReadableReply(page, reply) {
  await visible(reply);
  assert.equal(await reply.getByRole("heading").count(), 0, "The answer should open with its prose");
  assert.equal(await text(reply, "OLE Agent").isVisible(), false, "The accessible reply label should not repeat as a visible byline");
  const paragraphs = reply.locator("p").filter({ has: page.locator('[data-slot="ai-evidence-trigger"]') });
  assert.equal(await paragraphs.count(), answerParagraphs.length, "Expected two cited response paragraphs");

  const protectedCopy = [];
  for (const [index, expected] of answerParagraphs.entries()) {
    const paragraph = paragraphs.nth(index);
    await visible(button(paragraph, citationLabel(expected.page)));
    assert.equal(await paragraph.getByRole("button").count(), 1, "Each response paragraph should cite its own page");
    const copy = await paragraph.evaluate((node) => {
      const normalize = (value) => value.replace(/\s+/g, " ").trim();
      const prose = node.cloneNode(true);
      prose.querySelector('[data-slot="ai-evidence-trigger"]').remove();
      return { visible: normalize(node.innerText), prose: normalize(prose.textContent) };
    });
    assert.equal(copy.prose, expected.body, "Unexpected response on cited page " + expected.page);
    assert.ok(copy.visible.includes(expected.body), "The complete response should render in its cited paragraph");
    const sentences = copy.prose.split("。").filter(Boolean);
    protectedCopy.push(copy.visible, copy.prose, ...sentences);
  }
  return protectedCopy;
}

async function verifyRevoked(page, { stage, presetGroup, work, sources, draft, mode, popup, pointer, replyCopy }) {
  const revoke = button(presetGroup, "访问已撤回");
  if (mode === "工作面打开") await visible(work);
  else await work.waitFor({ state: "hidden" });
  if (popup) {
    await visible(popup);
    await activate(revoke, pointer);
  } else {
    await revoke.press("Enter");
  }
  await visible(revoke.and(page.locator('[aria-pressed="true"]')));
  const notice = stage.getByRole("status").and(text(stage, "来源访问已撤回"));
  await visible(notice);
  await focused(page, notice);
  await work.waitFor({ state: "detached" });
  await stage.locator('[data-slot="ai-stage-artifact"]').waitFor({ state: "detached" });
  const portal = page.locator('[data-slot="ai-evidence-popover"]');
  await portal.waitFor({ state: "detached" });
  const material = page.locator("[data-evidence-source], [data-evidence-version], [data-evidence-page]");
  await material.first().waitFor({ state: "detached" });
  await stage.locator('[data-slot="ai-evidence-trigger"]').first().waitFor({ state: "detached" });
  await sources.waitFor({ state: "detached" });
  await visible(draft);
  assert.equal(await draft.inputValue(), draftValue, "Draft changed on permission revocation");
  const leaked = await page.locator("body").evaluate((root, expected) => {
    const normalize = (value) => value.replace(/\s+/g, " ");
    const text = normalize(root.textContent);
    const attributes = Array.from(root.querySelectorAll("*"), (node) =>
      Array.from(node.attributes, ({ value }) => normalize(value)));
    return expected.filter((value) => text.includes(value)
      || attributes.some((values) => values.some((attribute) => attribute.includes(value))));
  }, [...protectedText, ...replyCopy]);
  assert.deepEqual(leaked, [], "Protected source or derivative remains in the DOM after revocation");
  return { mode, focus: await notice.innerText(), draftRetained: true, portalRemoved: true, protectedTextMatches: leaked };
}

export async function verifyCitationScenario(page, stage, presetGroup, { hasTouch }) {
  const pointer = hasTouch ? "touch" : "pointer";
  const draft = stage.getByRole("textbox", { name: "后续跟进草稿", exact: true });
  const reply = stage.getByRole("article", { name: "OLE Agent 的回复", exact: true });
  const sources = stage.getByRole("region", { name: "来源", exact: true, includeHidden: true });
  const bodyTrigger = (number) => button(reply, citationLabel(number));
  const listTrigger = (number) => button(sources, pageLabel(number));
  const fileTrigger = button(sources, sourceFile);
  const work = stage.getByRole("region", { name: "证据工作面", exact: true, includeHidden: true });
  const workHeading = work.getByRole("heading", { name: sourceFile, exact: true });
  const workTabs = work.getByRole("tablist", { name: "工作面视图", exact: true });
  const original = workTabs.getByRole("tab", { name: "原文", exact: true });
  const checklist = workTabs.getByRole("tab", { name: artifactName, exact: true });
  const openWork = (popup, method) => activate(button(popup, previewAction), method);
  const replyCopy = await verifyReadableReply(page, reply);
  const reopenAccess = async () => {
    await button(presetGroup, "可读").press("Enter");
    await visible(sources);
    assert.deepEqual(await verifyReadableReply(page, reply), replyCopy, "The readable response changed after access was restored");
    assert.equal(await draft.inputValue(), draftValue, "Draft changed when access was restored");
  };
  const revokeAccess = (mode, popup) => verifyRevoked(page, { stage, presetGroup, work, sources, draft, mode, popup, pointer, replyCopy });
  const pickOriginalPage = (number) => work.getByRole("tablist", { name: "原文页码", exact: true })
    .getByRole("tab", { name: pageLabel(number), exact: true });

  await visible(fileTrigger);
  assert.equal(await sources.locator('[data-slot="ai-evidence-trigger"]').count(), 2, "The file should expose two cited pages");
  const listedMaterial = await materialIdentity(sources.locator("[data-evidence-source]"), undefined, fileTrigger);
  await draft.fill(draftValue);
  const hover = hasTouch ? null : await verifyHoverPreview(page, bodyTrigger(3), draft, { work, workHeading, original });
  const entryPoints = [];
  for (const number of [3, 4]) {
    const fromBody = bodyTrigger(number);
    const fromList = listTrigger(number);
    const hitArea = await fromBody.boundingBox();
    assert.ok(hitArea && hitArea.width >= 24 && hitArea.height >= 24,
      "Inline citation must have a 24 × 24 CSS pixel hit area: " + JSON.stringify({ page: number, hitArea }));
    const bodyInput = hasTouch && number === 4 ? "touch" : "keyboard";
    const body = await openPreview(page, fromBody, number, bodyInput);
    const bodyBounds = await verifyPreviewBounds(body.popup, fromBody);
    await page.keyboard.press("Escape");
    await verifyClosedPreview(page, body.popup, fromBody);
    const list = await openPreview(page, fromList, number, pointer);
    const listBounds = await verifyPreviewBounds(list.popup, fromList);
    assert.deepEqual(list.source, { ...listedMaterial, page: number });
    assert.deepEqual(list.source, body.source);
    entryPoints.push({ body: body.source, list: list.source, bodyBounds, listBounds, bodyInput, listInput: pointer,
      bodyHitArea: { width: hitArea.width, height: hitArea.height } });
    if (number === 3) {
      await activate(button(list.popup, "关闭引用预览"), pointer);
      await verifyClosedPreview(page, list.popup, fromList);
    } else {
      await openWork(list.popup, pointer);
      await list.popup.waitFor({ state: "hidden" });
    }
  }

  await focused(page, workHeading);
  const initialSource = await verifyOriginal(work, original, 4);
  assert.deepEqual(initialSource, entryPoints[1].list);
  const workBounds = await verifyBounds(work);
  await pickOriginalPage(3).click();
  const switchedSource = await verifyOriginal(work, original, 3);
  assert.deepEqual(switchedSource, entryPoints[0].list);
  await pickOriginalPage(4).click();
  await verifyOriginal(work, original, 4);

  await checklist.click();
  await selectedPanel(work, checklist);
  const initialVersion = await verifyVersion(work, "V2");
  await versionTab(work, "V1").click();
  const selectedVersion = await verifyVersion(work, "V1");
  await page.keyboard.press("Escape");
  await focused(page, original);
  const returnedSource = await verifyOriginal(work, original, 4);
  assert.deepEqual(returnedSource, initialSource);
  await checklist.click();
  const retainedVersion = await verifyVersion(work, "V1");
  assert.deepEqual(retainedVersion, selectedVersion);
  await original.click();
  await verifyOriginal(work, original, 4);
  await button(work, "关闭工作面").click();
  await work.waitFor({ state: "hidden" });
  await focused(page, listTrigger(4));
  await visible(draft);
  assert.equal(await draft.inputValue(), draftValue, "Draft changed while switching between evidence and artifact");

  await activate(fileTrigger, pointer);
  await focused(page, workHeading);
  const directSource = await verifyOriginal(work, original, 3);
  assert.deepEqual(directSource, entryPoints[0].body);
  await activate(button(work, "关闭工作面"), pointer);
  await work.waitFor({ state: "hidden" });
  await focused(page, fileTrigger);
  assert.equal(await draft.inputValue(), draftValue, "Draft changed while entering original from the source file");

  const closed = await revokeAccess("工作面关闭");

  await reopenAccess();
  const bodyPreview = await openPreview(page, bodyTrigger(3), 3, "keyboard");
  await openWork(bodyPreview.popup, "keyboard");
  assert.deepEqual(await verifyOriginal(work, original, 3), bodyPreview.source);
  await page.keyboard.press("Escape");
  await work.waitFor({ state: "hidden" });
  await focused(page, bodyTrigger(3));
  await visible(draft);
  assert.equal(await draft.inputValue(), draftValue, "Draft changed after closing the work surface with Escape");

  const openPreviewAtRevoke = await openPreview(page, bodyTrigger(4), 4, "keyboard");
  const previewRevoked = await revokeAccess("引用浮层打开", openPreviewAtRevoke.popup);

  await reopenAccess();
  const artifactPreview = await openPreview(page, bodyTrigger(3), 3, "keyboard");
  await openWork(artifactPreview.popup, "keyboard");
  await verifyOriginal(work, original, 3);
  await checklist.click();
  await versionTab(work, "V1").click();
  await verifyVersion(work, "V1");
  const open = await revokeAccess("工作面打开");

  return { listedMaterial, entryPoints, hover, initialSource, switchedSource, returnedSource, directSource, initialVersion, selectedVersion,
    retainedVersion, closedToListTrigger: true, closedToFileTrigger: true, escapedToBodyTrigger: true, workBounds,
    revocations: [closed, previewRevoked, open] };
}
