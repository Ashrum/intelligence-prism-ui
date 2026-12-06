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
const sourceFile = "项目材料.pdf";
const materialVersion = "材料版本 1";
const artifactName = "项目核对清单";
const reviewedItem = "首期交付聚焦桌面端核心链路。";
const draftItem = "请确认首期是否只覆盖桌面端核心链路。";
const protectedText = [
  sourceFile, materialVersion, ...Object.values(evidence).flatMap(({ heading, excerpt }) => [heading, excerpt]),
  "先完成桌面端核心链路，统一通用交互后再接入业务场景。",
  "弱网下上传失败时保留草稿并就地重试，默认发送方式待确认。",
  artifactName, reviewedItem, draftItem,
  "附件上传失败后保留草稿，并支持就地重试。",
  "默认发送快捷键暂保留手动发送。",
  "请确认附件失败后是否继续保留编辑草稿。",
];
const draftValue = "我会核对首期范围和附件恢复，再写教研反馈。";
const pageLabel = (number) => "第 " + number + " 页";
const button = (scope, name) => scope.getByRole("button", { name, exact: true });
const text = (scope, value) => scope.getByText(value, { exact: true });
const visible = (locator) => locator.waitFor({ state: "visible" });
const focused = (page, locator) => visible(locator.and(page.locator(":focus")));
const idSelector = (id) => "[id=" + JSON.stringify(id) + "]";

async function materialIdentity(surface, number) {
  const filename = text(surface, sourceFile);
  await visible(filename);
  const file = (await filename.innerText()).trim();
  const id = await surface.getAttribute("data-evidence-source");
  const version = await surface.getAttribute("data-evidence-version");
  assert.equal(file, sourceFile);
  assert.equal(id, "project-materials-pdf");
  assert.equal(version, "1");
  if (number === undefined) return { id, file, version };
  await visible(text(surface, materialVersion));
  assert.equal(await surface.getAttribute("data-evidence-page"), String(number));
  return { id, file, version, page: number };
}

async function openPreview(page, trigger, number, method) {
  assert.equal(await trigger.getAttribute("data-slot"), "ai-evidence-trigger", "Expected public EvidencePopover trigger");
  assert.equal(await trigger.getAttribute("aria-expanded"), "false", "Citation trigger should start collapsed");
  await (method === "keyboard" ? trigger.press("Enter") : trigger.click());
  const expanded = trigger.and(page.locator('[aria-expanded="true"]'));
  await visible(expanded);
  const popupId = await expanded.getAttribute("aria-controls");
  assert.ok(popupId, "Expanded citation must identify its own preview");
  const popup = page.getByRole("dialog", { name: sourceFile, exact: true }).and(page.locator(idSelector(popupId)));
  await visible(popup);
  assert.equal(await popup.getAttribute("data-slot"), "ai-evidence-popover", "Expected public EvidencePopover content");
  await visible(text(popup, pageLabel(number) + " · " + evidence[number].heading));
  await visible(text(popup, evidence[number].excerpt));
  return { popup, source: await materialIdentity(popup, number) };
}

async function verifyClosedPreview(page, popup, trigger) {
  await popup.waitFor({ state: "hidden" });
  await focused(page, trigger);
  assert.equal(await trigger.getAttribute("aria-expanded"), "false");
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
  return materialIdentity(panel, number);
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

async function verifyRevoked(page, { stage, presetGroup, work, draft, mode, popup }) {
  const revoke = button(presetGroup, "访问已撤回");
  if (mode === "工作面打开") await visible(work);
  else await work.waitFor({ state: "hidden" });
  if (popup) {
    await visible(popup);
    await revoke.click();
  } else {
    await revoke.press("Enter");
  }
  await visible(revoke.and(page.locator('[aria-pressed="true"]')));
  const notice = stage.getByRole("status").and(text(stage, "来源访问已撤回"));
  await visible(notice);
  await focused(page, notice);
  await work.waitFor({ state: "hidden" });
  const portal = page.locator('[data-slot="ai-evidence-popover"]');
  await portal.waitFor({ state: "detached" });
  const material = page.locator("[data-evidence-source], [data-evidence-version], [data-evidence-page]");
  await material.waitFor({ state: "detached" });
  await visible(draft);
  assert.equal(await draft.inputValue(), draftValue, "Draft changed on permission revocation");
  const leaked = await page.locator("body").evaluate((root, expected) => {
    const normalize = (value) => value.replace(/\s+/g, " ");
    const text = normalize(root.textContent);
    const attributes = Array.from(root.querySelectorAll("*"), (node) =>
      Array.from(node.attributes, ({ value }) => normalize(value)));
    return expected.filter((value) => text.includes(value)
      || attributes.some((values) => values.some((attribute) => attribute.includes(value))));
  }, protectedText);
  assert.deepEqual(leaked, [], "Protected source or derivative remains in the DOM after revocation");
  return { mode, focus: await notice.innerText(), draftRetained: true, portalRemoved: true, protectedTextMatches: leaked };
}

export async function verifyCitationScenario(page, stage, presetGroup) {
  const draft = stage.getByRole("textbox", { name: "后续跟进草稿", exact: true });
  const sources = stage.getByRole("region", { name: "来源", exact: true });
  const bodyTrigger = (number) => button(stage, "查看第 " + number + " 页证据");
  const listTrigger = (number) => button(sources, pageLabel(number));
  const work = stage.getByRole("region", { name: "证据工作面", exact: true });
  const workTabs = work.getByRole("tablist", { name: "工作面视图", exact: true });
  const original = workTabs.getByRole("tab", { name: "原文", exact: true });
  const checklist = workTabs.getByRole("tab", { name: artifactName, exact: true });
  const openWork = (popup) => button(popup, "在工作面查看").click();
  const reopenAccess = async () => {
    await button(presetGroup, "可读").press("Enter");
    await visible(sources);
    assert.equal(await draft.inputValue(), draftValue, "Draft changed when access was restored");
  };
  const revokeAccess = (mode, popup) => verifyRevoked(page, { stage, presetGroup, work, draft, mode, popup });
  const pickOriginalPage = (number) => work.getByRole("tablist", { name: "原文页码", exact: true })
    .getByRole("tab", { name: pageLabel(number), exact: true });

  await visible(text(sources, "1 份文件 · 2 处引用"));
  const listedMaterial = await materialIdentity(sources.locator("[data-evidence-source]"));
  await draft.fill(draftValue);
  const entryPoints = [];
  for (const number of [3, 4]) {
    const fromBody = bodyTrigger(number);
    const fromList = listTrigger(number);
    const body = await openPreview(page, fromBody, number, "keyboard");
    const bodyBounds = await verifyBounds(body.popup);
    assert.ok(bodyBounds.intersectsViewport, "Body citation preview is outside the viewport");
    await page.keyboard.press("Escape");
    await verifyClosedPreview(page, body.popup, fromBody);
    const list = await openPreview(page, fromList, number, "pointer");
    const listBounds = await verifyBounds(list.popup);
    assert.ok(listBounds.intersectsViewport, "Source list preview is outside the viewport");
    assert.deepEqual(list.source, { ...listedMaterial, page: number });
    assert.deepEqual(list.source, body.source);
    entryPoints.push({ body: body.source, list: list.source, bodyBounds, listBounds });
    if (number === 3) {
      await page.keyboard.press("Escape");
      await verifyClosedPreview(page, list.popup, fromList);
    } else {
      await openWork(list.popup);
      await list.popup.waitFor({ state: "hidden" });
    }
  }

  await focused(page, work.getByRole("heading", { name: "证据工作面", exact: true }));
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

  const closed = await revokeAccess("工作面关闭");

  await reopenAccess();
  const bodyPreview = await openPreview(page, bodyTrigger(3), 3, "keyboard");
  await openWork(bodyPreview.popup);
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
  await openWork(artifactPreview.popup);
  await verifyOriginal(work, original, 3);
  await checklist.click();
  await versionTab(work, "V1").click();
  await verifyVersion(work, "V1");
  const open = await revokeAccess("工作面打开");

  return { listedMaterial, entryPoints, initialSource, switchedSource, returnedSource, initialVersion, selectedVersion,
    retainedVersion, closedToListTrigger: true, escapedToBodyTrigger: true, workBounds, revocations: [closed, previewRevoked, open] };
}
