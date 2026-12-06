import assert from "node:assert/strict";

export const teachingScenarioId = "ai-teaching-input";

const draftA = "请核对项目材料。";
const draftB = "下节课做图像练习。";
const selectedText = "分组核对";
const keepFile = "M5 项目摘要.txt";
const removedFile = "M5 讨论提纲.txt";
const filePayload = (name) => ({ name, mimeType: "text/plain", buffer: Buffer.from(name + "\nGallery synthetic material") });
const button = (scope, name) => scope.getByRole("button", { name, exact: true });
const label = (scope, name) => scope.getByText(name, { exact: true });
const visible = (locator) => locator.waitFor({ state: "visible" });

function activate(control, method) {
  if (method === "keyboard") return control.press("Enter");
  if (method === "touch") return control.tap();
  return control.click();
}

async function expectThinking(stage, pressed) {
  const control = button(stage, "Thinking");
  const pressedState = stage.locator('[data-slot="agent-thinking-toggle"][aria-pressed="' + pressed + '"]');
  await visible(control.and(pressedState));
}

async function changeThinking(stage, pressed, method) {
  await expectThinking(stage, !pressed);
  await activate(button(stage, "Thinking"), method);
  await expectThinking(stage, pressed);
}

async function above(before, after, message) {
  await visible(before);
  await visible(after);
  const [upper, lower] = await Promise.all([before.boundingBox(), after.boundingBox()]);
  assert.ok(upper && lower && upper.y + upper.height <= lower.y + 1, message);
}

async function readTeachingAttachment(page, trigger, filename, method) {
  await activate(trigger, method);
  const preview = page.getByRole("dialog", { name: filename, exact: true });
  await visible(preview);
  const original = preview.locator("pre");
  await visible(original);
  assert.equal(await original.textContent(), filePayload(filename).buffer.toString("utf8"));
  await activate(button(preview, "关闭预览"), method);
  await preview.waitFor({ state: "hidden" });
  await visible(trigger.and(page.locator(":focus")));
}

export async function attachTeachingFiles(page, stage, files, method = "pointer") {
  const attach = button(stage, "添加附件");
  const sourceMenu = await attach.getAttribute("aria-haspopup") === "menu";
  if (sourceMenu) await activate(attach, method);
  const local = sourceMenu ? page.getByRole("menuitem", { name: "从设备选择", exact: true }) : attach;
  const [chooser] = await Promise.all([
    page.waitForEvent("filechooser"),
    activate(local, method),
  ]);
  assert.ok(chooser.isMultiple(), "The composer must accept several materials from one selection");
  await chooser.setFiles(files);
}

export async function selectTeachingOption(page, scope, name, value, method = "pointer") {
  const trigger = scope.getByRole("combobox", { name, exact: true });
  await activate(trigger, method);
  const option = page.getByRole("option", { name: value, exact: true });
  await visible(option);
  if (method === "keyboard") {
    const options = page.getByRole("option").and(page.locator(':not([aria-disabled="true"])'));
    const focus = page.locator(":focus");
    const focusedOption = options.and(focus);
    await visible(focusedOption);
    const labels = (await options.allTextContents()).map((entry) => entry.trim());
    const start = labels.indexOf((await focusedOption.innerText()).trim());
    const destination = labels.indexOf(value);
    assert.ok(start >= 0 && destination >= 0, name + " could not resolve the current and target options");
    const direction = destination >= start ? 1 : -1;
    for (let index = start; index !== destination; index += direction) {
      await page.keyboard.press(direction === 1 ? "ArrowDown" : "ArrowUp");
      await visible(options.nth(index + direction).and(focus));
    }
    await visible(option.and(focus));
    await page.keyboard.press("Enter");
  } else {
    await activate(option, method);
  }
  await option.waitFor({ state: "hidden" });
  assert.equal((await trigger.innerText()).trim(), value, name + " did not select " + value);
}

export async function openTeachingSettings(page, stage) {
  const settings = button(stage, "会话设置");
  await settings.click();
  await visible(page.getByRole("combobox", { name: "回执方式", exact: true }));
  return settings;
}

export async function closeTeachingSettings(page, settings) {
  await page.keyboard.press("Escape");
  await page.getByRole("combobox", { name: "回执方式", exact: true }).waitFor({ state: "hidden" });
  await visible(settings.and(page.locator(":focus")));
}

async function waitForMaterialStatus(list, filename, status) {
  const remove = button(list.page(), "移除 " + filename);
  const item = list.getByRole("listitem").filter({ has: remove });
  await visible(button(item, "移除 " + filename));
  await visible(label(item, status));
}

export function waitForReadyMaterial(list, filename) {
  return waitForMaterialStatus(list, filename, "已就绪");
}

async function selectChineseText(page, editor, checkNoHandoff) {
  const input = await page.context().newCDPSession(page);
  const trace = await editor.evaluateHandle((node) => {
    const events = [];
    const types = ["compositionstart", "compositionupdate", "compositionend", "keydown", "input"];
    const observe = (event) => events.push({ type: event.type, data: event.data, key: event.key,
      trusted: event.isTrusted, composing: event.isComposing, keyCode: event.keyCode, inputType: event.inputType });
    for (const type of types) node.addEventListener(type, observe, { passive: true });
    return { events, stop: () => types.forEach((type) => node.removeEventListener(type, observe)) };
  });
  const readTrace = () => trace.evaluate(({ events }) => events);
  try {
    // A browser IME composition provides trusted DOM events, including when Chrome runs headless.
    await input.send("Input.imeSetComposition", { text: "fenzu", selectionStart: 5, selectionEnd: 5 });
    await input.send("Input.imeSetComposition", { text: selectedText, selectionStart: selectedText.length, selectionEnd: selectedText.length });
    await checkNoHandoff();
    const enterKey = { key: "Enter", code: "Enter", windowsVirtualKeyCode: 13, nativeVirtualKeyCode: 13 };
    // Send only the key transition. The IME commits the candidate as text, without a paragraph keystroke.
    await input.send("Input.dispatchKeyEvent", { type: "rawKeyDown", ...enterKey });
    await input.send("Input.dispatchKeyEvent", { type: "keyUp", ...enterKey });
    const afterEnter = await readTrace();
    const enter = afterEnter.findIndex(({ type, key, trusted, composing }) =>
      type === "keydown" && key === "Enter" && trusted && composing);
    assert.ok(enter >= 0, "The candidate-confirmation Enter did not reach the composer during composition");
    await checkNoHandoff();
    if (!afterEnter.some(({ type }) => type === "compositionend")) {
      await input.send("Input.insertText", { text: selectedText });
    }
    const events = await readTrace();
    const start = events.findIndex(({ type, trusted }) => type === "compositionstart" && trusted);
    const update = events.findIndex(({ type, data, trusted }) => type === "compositionupdate" && data === selectedText && trusted);
    // Chromium can report isTrusted false for the compositionend it creates during a native commit.
    const end = events.findIndex(({ type, data }) => type === "compositionend" && data === selectedText);
    const committed = events.findIndex(({ type, data, inputType, trusted }, index) =>
      index > enter && type === "input" && inputType === "insertCompositionText" && data === selectedText && trusted);
    assert.ok(start >= 0 && start <= update && update < enter && enter < committed && committed < end,
      "Invalid Chinese composition sequence: " + JSON.stringify(events));
    assert.equal(await editor.innerText(), draftA + selectedText, "Candidate confirmation changed the surrounding draft");
    await checkNoHandoff();
    return { mechanism: "Chrome DevTools IME composition, trusted Enter, and browser text commit", events };
  } finally {
    await trace.evaluate(({ stop }) => stop());
    await trace.dispose();
    await input.detach();
  }
}

const modelUsageTitle = "模型与用量";
const usageContent = '[data-slot="agent-composer-usage-content"]';
const limitsContent = '[data-slot="agent-composer-limits-content"]';

async function openModelUsage(page, stage, method) {
  const trigger = button(stage, modelUsageTitle);
  await visible(trigger);
  assert.equal(await trigger.count(), 1, "The composer exposes multiple model and usage entries");
  for (const oldName of ["模型与回复设置", "用量与费用"]) {
    assert.equal(await button(stage, oldName).count(), 0, "A separate composer entry is still present: " + oldName);
  }
  await visible(button(stage, "Thinking"));
  const ring = trigger.locator('[data-slot="agent-composer-usage-ring"]');
  await visible(ring);
  assert.equal(await ring.locator("circle[stroke-dashoffset]").count(), 1, "The usage marker must draw the reported share of the ring");
  const marker = await ring.boundingBox();
  assert.ok(marker && marker.width <= 24 && marker.height <= 24, "The usage ring is too large for the trigger");
  await activate(trigger, method);
  const panel = page.getByRole("dialog", { name: modelUsageTitle, exact: true });
  await visible(panel);
  assert.equal(await panel.count(), 1);
  return { trigger, panel };
}

async function selectModelUsageTab(page, panel, name, method) {
  const tabs = panel.getByRole("tablist", { name: modelUsageTitle, exact: true });
  const tab = tabs.getByRole("tab", { name, exact: true });
  await visible(tab);
  if (await tab.getAttribute("aria-selected") !== "true") await activate(tab, method);
  await visible(tab.and(page.locator('[aria-selected="true"]')));
  const content = panel.getByRole("tabpanel", { name, exact: true });
  await visible(content);
  return content;
}

async function closeModelUsage(page, trigger, panel, method = "keyboard") {
  if (method === "touch") await button(panel, "关闭" + modelUsageTitle).tap();
  else await page.keyboard.press("Escape");
  await panel.waitFor({ state: "hidden" });
  await visible(trigger.and(page.locator(":focus")));
}

async function modelUsagePanelSize(panel, name, { expanded = false } = {}) {
  const geometry = await panel.evaluate(async (node) => {
    const viewport = node.querySelector('[data-slot="popover-viewport"]');
    const positioner = node.closest('[data-slot="popover-positioner"]');
    if (!viewport || !positioner) throw new Error("Missing the popover viewport or positioner");

    // Base UI can animate the previous panel's height while the newly selected tab is already visible.
    const deadline = performance.now() + 1_200;
    let previous;
    let stableFrames = 0;
    while (performance.now() < deadline) {
      await new Promise((resolve) => requestAnimationFrame(resolve));
      viewport.scrollTop = 0;
      const rect = node.getBoundingClientRect();
      const observed = {
        x: rect.x, y: rect.y, width: rect.width, height: rect.height,
        windowWidth: innerWidth, windowHeight: innerHeight,
        clientWidth: viewport.clientWidth, scrollWidth: viewport.scrollWidth,
        clientHeight: viewport.clientHeight, scrollHeight: viewport.scrollHeight,
      };
      const frame = JSON.stringify(observed);
      const moving = viewport.hasAttribute("data-transitioning") ||
        positioner.getAnimations({ subtree: true }).some((animation) =>
          (animation.pending || animation.playState === "running") &&
          Number.isFinite(animation.effect?.getComputedTiming().endTime));
      stableFrames = !moving && frame === previous ? stableFrames + 1 : 0;
      if (stableFrames === 2) return observed;
      previous = frame;
    }
    throw new Error("Model and usage layout did not settle: " + previous);
  });
  const { x, y, width, height, windowWidth, windowHeight, clientWidth, scrollWidth, clientHeight, scrollHeight } = geometry;
  const heightLimit = Math.min(windowHeight * 0.52 + 16, 356);
  const message = name + " panel exceeds its viewport or size limit: " + JSON.stringify(geometry);
  assert.ok(x >= -1 && y >= -1 && x + width <= windowWidth + 1 && y + height <= windowHeight + 1, message);
  assert.ok(height <= heightLimit, message);
  assert.ok(clientWidth > 0 && scrollWidth <= clientWidth + 1, message);
  if (!expanded) assert.ok(clientHeight > 0 && scrollHeight <= clientHeight + 1, message);
  return Math.round(height);
}

async function collapseUsageDetails(page, usage, method, { firstOpen = false } = {}) {
  const details = button(usage, "用量明细");
  const content = usage.locator('[data-slot="agent-composer-usage-details"]');
  await visible(details);
  if (firstOpen) assert.equal(await details.getAttribute("aria-expanded"), "false", "Usage details must start collapsed");
  if (await details.getAttribute("aria-expanded") === "true") await activate(details, method);
  await visible(details.and(page.locator('[aria-expanded="false"]')));
  await content.waitFor({ state: "hidden" });
  return { details, content };
}

async function verifyUsageAndEditor(page, stage, input, method) {
  async function readPanel(verifyTabs = false) {
    const { trigger, panel } = await openModelUsage(page, stage, method);
    const model = await selectModelUsageTab(page, panel, "模型", method);
    await visible(model.getByRole("radiogroup", { name: "模型", exact: true }));
    assert.equal(await model.getByRole("meter").count(), 0, "Usage appears again on the model tab");
    assert.equal(await model.locator(usageContent + "," + limitsContent).count(), 0);
    const panelHeights = { model: await modelUsagePanelSize(panel, "Model") };
    if (verifyTabs && method === "keyboard") {
      const modelTab = panel.getByRole("tab", { name: "模型", exact: true });
      await modelTab.press("ArrowRight");
      await visible(panel.getByRole("tab", { name: "用量", exact: true }).and(page.locator(":focus")));
    }

    const usage = await selectModelUsageTab(page, panel, "用量", method);
    await visible(usage.locator(usageContent));
    const context = usage.getByRole("meter", { name: "上下文已用", exact: true });
    await visible(context);
    assert.equal(await usage.getByRole("meter").count(), 1);
    for (const title of ["输入", "输出", "合计"]) await visible(label(usage, title));
    const cost = usage.locator('[data-slot="agent-composer-usage-cost"]');
    await visible(cost);
    assert.equal(await cost.count(), 1, "Usage reference cost is repeated");
    const { details, content: detailsContent } = await collapseUsageDetails(page, usage, method, { firstOpen: verifyTabs });
    panelHeights.usage = await modelUsagePanelSize(panel, "Usage");
    const contextValue = Number(await context.getAttribute("aria-valuenow"));
    if (!verifyTabs) await visible(context.locator('[data-slot="agent-composer-context-segment"][data-segment="draft"]'));

    let quotaMeters;
    if (verifyTabs) {
      await activate(details, method);
      await visible(details.and(page.locator('[aria-expanded="true"]')));
      await visible(label(detailsContent, "草稿"));
      await visible(label(detailsContent, "材料与引用"));
      await visible(label(detailsContent, "缓存读取"));
      await visible(label(detailsContent, "缓存写入"));
      assert.equal(await label(detailsContent, "未上报").count(), 2);
      await visible(detailsContent.getByText(/Qwen3\.8-Flash/u));
      await modelUsagePanelSize(panel, "Expanded usage", { expanded: true });
      await collapseUsageDetails(page, usage, method);

      const quota = await selectModelUsageTab(page, panel, "额度", method);
      await visible(quota.locator(limitsContent));
      quotaMeters = await quota.getByRole("meter").count();
      assert.equal(quotaMeters, 4, "Expected 5-hour and weekly windows for both model groups");
      const resetTimes = await quota.locator("time").evaluateAll((times) => times.map((time) => time.dateTime));
      assert.equal(resetTimes.length, quotaMeters);
      assert.ok(resetTimes.every((time) => Number.isFinite(Date.parse(time))), "The quota resets omit valid timestamps");
      assert.equal(await quota.locator(usageContent).count(), 0);
      assert.equal(await quota.locator('[data-slot="agent-composer-usage-cost"]').count(), 0);
      panelHeights.quota = await modelUsagePanelSize(panel, "Quota");

      const restoredUsage = await selectModelUsageTab(page, panel, "用量", method);
      await collapseUsageDetails(page, restoredUsage, method);
      panelHeights.usageAfterQuota = await modelUsagePanelSize(panel, "Usage after quota");
    }
    await closeModelUsage(page, trigger, panel, verifyTabs ? "keyboard" : method);
    return { contextValue, quotaMeters, panelHeights };
  }

  const empty = await readPanel(true);
  const longText = "请核对材料的版本，列出需要进一步查证的教学目标。".repeat(100);
  await input.fill(longText);
  const expand = button(stage, "展开草稿");
  await visible(expand);
  const editorViewport = stage.locator('[data-slot="composer-scroll-area"] [data-slot="scroll-area-viewport"]');
  const compactHeight = (await editorViewport.boundingBox()).height;
  await activate(expand, method);
  const collapse = button(stage, "收起草稿");
  await visible(collapse);
  const expandedHeight = (await editorViewport.boundingBox()).height;
  assert.ok(expandedHeight > compactHeight, "Expanding the draft should increase usable editor space");
  assert.equal(await input.textContent(), longText);
  await activate(collapse, method);
  const edited = await readPanel();
  assert.ok(edited.contextValue > empty.contextValue, "Typing did not update context accounting");
  await input.fill("");
  assert.equal(await input.textContent(), "", "Empty editor contains text");
  assert.ok(await button(stage, "发送").isDisabled(), "Cleared draft can be sent");
  await configureTool(page, stage, "材料核对", false);
  const remove = stage.getByRole("button", { name: /取消工具.*材料核对/ });
  await activate(remove, method);
  await remove.waitFor({ state: "hidden" });
  await activate(button(stage, "工具"), method);
  const item = page.getByRole("menuitemcheckbox", { name: "材料核对", exact: true });
  await visible(item);
  assert.equal(await item.getAttribute("aria-checked"), "false");
  await page.keyboard.press("Escape");
  return { meters: empty.quotaMeters + 1, compactHeight, expandedHeight, contextChanged: true,
    removableTools: true, panelHeights: empty.panelHeights };
}

export async function verifyTeachingScenario(page, stage, { hasTouch, verifyCapabilities }) {
  const method = hasTouch ? "touch" : "keyboard";
  const input = stage.getByRole("textbox", { name: "消息", exact: true });
  const send = button(stage, "发送");
  const composer = stage.locator("[data-teaching-session]");
  const materials = stage.getByRole("list", { name: "待发送附件", exact: true });
  const conversation = stage.locator("[data-teaching-conversation]");
  const sent = conversation.locator('[data-slot="ai-message"][data-attachment-count]');
  const pending = stage.getByRole("status").filter({ hasText: /^(已交接原提交，等待回执|正在发送…|已加入待发消息)$/ });
  const ready = label(stage, "收到提交回执，发送了 1 个附件");
  const switchTo = async (name, id) => {
    await selectTeachingOption(page, stage, "会话", name, method);
    await visible(composer.and(stage.locator('[data-teaching-session="' + id + '"]')));
  };
  const checkNoHandoff = async () => {
    assert.equal(await pending.count(), 0, "Composition triggered a submission handoff");
    assert.equal(await sent.count(), 0, "Composition created a sent message");

  };

  await visible(input);
  await visible(composer.and(stage.locator('[data-teaching-session="project"]')));
  const initialSession = stage.getByRole("combobox", { name: "会话", exact: true });
  assert.equal((await initialSession.innerText()).trim(), "项目材料");
  assert.equal(await input.innerText(), "");
  assert.equal(await materials.getByRole("listitem").count(), 0);
  assert.equal(await sent.count(), 0);
  assert.ok(await send.isDisabled(), "Blank project draft can be sent");

  const usageAndEditor = await verifyUsageAndEditor(page, stage, input, method);
  if (verifyCapabilities) {
    await chooseModel(page, stage, "分析演示", "深入", "分步");
    await configureTool(page, stage, "材料核对", false);
  }
  if (hasTouch) await input.tap();
  await input.fill(draftA);
  await attachTeachingFiles(page, stage, [filePayload(keepFile), filePayload(removedFile)], method);
  await waitForMaterialStatus(materials, keepFile, "上传中");
  assert.ok(await send.isDisabled(), "Uploading materials did not block submission");
  for (const filename of [keepFile, removedFile]) await waitForReadyMaterial(materials, filename);
  assert.ok(await send.isEnabled(), "The two ready materials did not unblock submission");
  assert.equal(await materials.getByRole("listitem").count(), 2);
  assert.equal(await materials.locator('[data-slot="attachment"][data-attachment-appearance="tile"]').count(), 2);
  await above(materials, input, "Draft attachment tiles must sit above the editor");
  for (const filename of [keepFile, removedFile]) {
    const trigger = button(materials, "预览 " + filename);
    assert.equal(await trigger.count(), 1);
    await visible(label(trigger, ".txt"));
  }
  await readTeachingAttachment(page, button(materials, "预览 " + removedFile), removedFile, method);
  await changeThinking(stage, false, method);
  if (verifyCapabilities) await verifyNormalSettings(page, stage);

  await switchTo("教学备课", "teaching");
  await expectThinking(stage, true);
  assert.equal(await input.innerText(), "");
  assert.equal(await materials.getByRole("listitem").count(), 0);
  assert.equal(await sent.count(), 0);
  if (hasTouch) await input.tap();
  await input.fill(draftB);

  await switchTo("项目材料", "project");
  await expectThinking(stage, false);
  assert.equal(await input.innerText(), draftA);
  for (const filename of [keepFile, removedFile]) await waitForReadyMaterial(materials, filename);
  assert.equal(await materials.getByRole("listitem").count(), 2);
  await activate(button(materials, "移除 " + removedFile), method);
  await button(materials, "预览 " + removedFile).waitFor({ state: "hidden" });
  await button(materials, "移除 " + removedFile).waitFor({ state: "hidden" });
  await waitForReadyMaterial(materials, keepFile);
  assert.equal(await materials.getByRole("listitem").count(), 1);
  assert.equal(await input.innerText(), draftA);
  await changeThinking(stage, true, method);

  if (hasTouch) await input.tap();
  else await input.focus();
  await page.keyboard.press("End");
  const ime = await selectChineseText(page, input, checkNoHandoff);
  await visible(send.and(page.locator(":enabled")));

  if (hasTouch) await send.tap();
  else await input.press("Enter");
  await ready.waitFor({ state: "attached" });
  await visible(sent);
  assert.equal(await sent.count(), 1);
  assert.equal(await sent.getAttribute("data-attachment-count"), "1");
  assert.equal(await sent.getAttribute("data-teaching-thinking"), "on");
  const finalBody = await label(sent, draftA + selectedText).innerText();
  const original = sent.filter({ has: label(page, finalBody) });
  const sentAttachments = original.locator('[data-slot="message-attachments"]');
  const sentTile = sentAttachments.locator('[data-slot="ai-attachment"][data-attachment-appearance="tile"]');
  assert.equal(await sentTile.count(), 1);
  assert.equal(await original.locator('[data-slot="ai-attachment"]').count(), 1, "A sent attachment was rendered twice");
  await above(sentAttachments, original.locator('[data-slot="ai-message-body"]'), "Sent attachment tiles must sit above the message text");
  const sentFilename = keepFile;
  const sentPreview = button(sentTile, sentFilename);
  await visible(label(sentPreview, ".txt"));
  assert.equal(await button(conversation, removedFile).count(), 0, "Removed material appears in the sent conversation");
  assert.equal(await input.innerText(), "", "Accepted receipt left the original draft active");
  assert.equal(await materials.getByRole("listitem").count(), 0);

  await switchTo("教学备课", "teaching");
  assert.equal(await input.innerText(), draftB);
  assert.equal(await materials.getByRole("listitem").count(), 0);
  assert.equal(await sent.count(), 0);
  await switchTo("项目材料", "project");
  assert.equal(await sent.count(), 1, "Returning to the project shows a duplicate submission");
  await visible(label(sent, finalBody));
  await visible(button(sent.locator('[data-slot="message-attachments"]'), sentFilename));
  const sentCount = await sent.count();
  const capabilities = verifyCapabilities
    ? await verifyTeachingCapabilities(page, stage, { finalBody, input, send, sent, switchTo }) : undefined;
  await readTeachingAttachment(page, sentPreview, sentFilename, method);
  return { method, usageAndEditor, draftA: finalBody, draftB, initiallyAttached: [keepFile, removedFile], removedFile,
    sentMaterials: [sentFilename], sentCount, inputComposition: ime, draftClearedAfterReceipt: true,
    attachmentTiles: { draftAboveEditor: true, sentAboveMessage: true, previewBytesAndFocus: true, removal: true },
    thinking: { currentSessionPreferenceSurvivedSwitch: true, otherSessionIndependent: true, sent: "on" },
    capabilities };
}

async function addVersionedSource(page, stage, name) {
  await button(stage, "添加附件").press("Enter");
  await page.getByRole("menuitem", { name, exact: true }).click();
}

async function configureTool(page, stage, name, checked) {
  await button(stage, "工具").click();
  const item = page.getByRole("menuitemcheckbox", { name, exact: true });
  await visible(item);
  assert.equal(await item.getAttribute("aria-checked"), String(checked), "Unexpected state of " + name);
  await item.click();
  if (await item.isVisible()) await page.keyboard.press("Escape");
  await item.waitFor({ state: "hidden" });
}

async function chooseModel(page, stage, model, effort, style) {
  const { trigger, panel } = await openModelUsage(page, stage, "pointer");
  const modelTab = await selectModelUsageTab(page, panel, "模型", "pointer");
  const choices = modelTab.getByRole("radiogroup", { name: "模型", exact: true });
  const selected = choices.getByRole("radio", { name: model, exact: true });
  await selected.click();
  await visible(panel);
  assert.ok(await selected.isChecked());
  const adaptive = panel.getByRole("switch", { name: "自适应思考", exact: true });
  await visible(adaptive);
  if (await adaptive.isChecked()) await adaptive.click();
  await panel.getByRole("radiogroup", { name: "推理档位", exact: true }).getByRole("radio", { name: effort, exact: true }).click();
  await expectThinking(stage, true);
  await selectTeachingOption(page, page, "回答风格", style);
  await page.keyboard.press("Escape");
  await choices.waitFor({ state: "hidden" });
  await visible(trigger.and(page.locator(":focus")));
}

async function verifyNormalSettings(page, stage) {
  await expectThinking(stage, false);
  const { trigger, panel } = await openModelUsage(page, stage, "keyboard");
  const model = await selectModelUsageTab(page, panel, "模型", "keyboard");
  await visible(model.getByRole("radiogroup", { name: "模型", exact: true }));
  assert.equal(await model.getByRole("switch", { name: "自适应思考", exact: true }).count(), 0);
  assert.equal(await model.getByRole("radiogroup", { name: "推理档位", exact: true }).count(), 0);
  await closeModelUsage(page, trigger, panel);
  await visible(button(stage, "发送").and(page.locator(":enabled")));
}

async function verifyRequestOptions(page, message, { model, thinking, effort, tools, style, labels }) {
  const snapshot = {
    model: await message.getAttribute("data-teaching-model"),
    thinking: await message.getAttribute("data-teaching-thinking"),
    effort: await message.getAttribute("data-teaching-effort"),
    tools: await message.getAttribute("data-teaching-tools"),
    style: await message.getAttribute("data-teaching-response-style"),
  };
  assert.deepEqual(snapshot, { model, thinking, effort, tools, style });
  const details = button(message, "发送详情");
  await details.press("Enter");
  const visibleSnapshot = page.getByRole("dialog", { name: "发送详情", exact: true });
  for (const name of labels) await visible(label(visibleSnapshot, name));
  await visible(label(visibleSnapshot, "思考模式"));
  await visible(label(visibleSnapshot, thinking === "on" ? "Thinking" : "普通"));
  assert.equal(await label(visibleSnapshot, "推理档位").count(), thinking === "on" ? 1 : 0);
  await page.keyboard.press("Escape");
  await visibleSnapshot.waitFor({ state: "hidden" });
  await visible(details.and(page.locator(":focus")));
  return snapshot;
}

const domainCases = [
  {
    scene: "教学备课", tool: "课堂练习与评价", toolId: "lesson", command: "设计课堂练习",
    input: "围绕斜率比较设计一道课堂练习，并给出判断学生是否达标的依据。",
    answer: /评价依据：能分别算出 2 和 1/,
  },
  {
    scene: "教研分析", tool: "双材料证据对照", toolId: "compare-sources", command: "对比教研资料",
    input: "把两份材料的目标和任务逐项对照，标出一致、差异和仍缺的证据。",
    answer: /练习能核对结论，却收集不到推理证据/,
    references: ["单元复习提纲 · v3", "课堂练习 · v1"],
  },
  {
    scene: "教务管理", tool: "治理规则核查", toolId: "governance", command: "生成治理清单",
    input: "整理一份教育治理核查清单，列出规则版本、授权范围、证据和待复核事项。",
    answer: /研讨室 A（14:30–15:00，重叠 30 分钟）/,
    references: ["周三活动安排 · v2"],
  },
];

async function verifyTeachingDomains(page, stage, { input, send, sent }) {
  const stop = button(stage, "停止生成");
  const results = [];
  for (const domain of domainCases) {
    if (await stop.isVisible()) {
      await stop.press("Enter");
      await visible(send);
    }
    const settings = await openTeachingSettings(page, stage);
    await selectTeachingOption(page, page, "Agent 场景", domain.scene);
    await closeTeachingSettings(page, settings);
    await configureTool(page, stage, domain.tool, false);
    await button(stage, "命令").press("Enter");
    await page.getByRole("menuitem", { name: domain.command, exact: true }).click();
    assert.equal(await input.innerText(), domain.input, domain.scene + " command did not populate an editable draft");
    for (const source of domain.references ?? []) {
      await addVersionedSource(page, stage, source);
      await visible(label(input, source));
    }
    await send.press("Enter");
    const message = sent.filter({ has: label(page, domain.input) });
    await visible(message);
    assert.equal(await message.getAttribute("data-teaching-tools"), domain.toolId);
    for (const source of domain.references ?? []) await visible(label(message, source));
    const result = message.locator("..").getByText(domain.answer);
    await result.waitFor({ state: "visible", timeout: 20_000 });
    await send.waitFor({ state: "visible", timeout: 20_000 });
    results.push({ scene: domain.scene, command: domain.command, tool: domain.tool,
      input: domain.input, result: await result.innerText() });
    await configureTool(page, stage, domain.tool, true);
  }
  return results;
}

async function verifyTeachingCapabilities(page, stage, { finalBody, input, send, sent, switchTo }) {
  const cancelledText = "取消这一条项目待发消息。";
  const queuedText = "保留这一条项目待发消息。";
  const queue = stage.getByRole("list", { name: "待发消息", exact: true });
  const join = button(stage, "加入待发");
  const original = sent.filter({ has: label(page, finalBody) });

  await input.fill(cancelledText);
  await join.press("Enter");
  const cancellable = queue.getByRole("listitem").filter({ has: label(page, cancelledText) });
  await visible(cancellable);
  await button(cancellable, "取消待发").press("Enter");
  await cancellable.waitFor({ state: "hidden" });
  await button(stage, "恢复已取消稿").press("Enter");
  assert.equal(await input.innerText(), cancelledText);
  await button(stage, "返回下一稿").press("Enter");

  await chooseModel(page, stage, "基础演示", "快速", "简洁");
  await changeThinking(stage, false, "keyboard");
  await configureTool(page, stage, "材料核对", true);
  await configureTool(page, stage, "拟定提纲", false);
  await input.fill(queuedText);
  await join.press("Enter");
  const queuedNormal = queue.getByRole("listitem").filter({ has: label(page, queuedText) });
  await visible(queuedNormal);
  assert.equal(await queuedNormal.getAttribute("data-teaching-thinking"), "off");
  await changeThinking(stage, true, "keyboard");

  await switchTo("教学备课", "teaching");
  await expectThinking(stage, true);
  assert.equal(await input.innerText(), draftB);
  assert.equal(await queue.count(), 0, "Project queue leaked into the teaching session");
  assert.ok(await send.isEnabled(), "Project generation blocked a different session");
  await send.press("Enter");
  await visible(label(sent, draftB));
  assert.equal(await sent.getAttribute("data-teaching-thinking"), "on");
  assert.equal(await sent.count(), 1);
  assert.equal(await label(sent, queuedText).count(), 0);

  await switchTo("项目材料", "project");
  const stop = button(stage, "停止生成");
  if (await label(queue, queuedText).isVisible() && await stop.isVisible()) await stop.press("Enter");
  await label(sent, queuedText).waitFor({ state: "visible", timeout: 20_000 });
  assert.equal(await sent.count(), 2);
  assert.equal(await label(sent, cancelledText).count(), 0);
  const initial = await verifyRequestOptions(page, original, {
    model: "analysis", thinking: "on", effort: "deep", tools: "check-materials", style: "steps",
    labels: ["分析演示", "深入", "材料核对", "分步", "1 份"],
  });
  const queued = await verifyRequestOptions(page, sent.filter({ has: label(page, queuedText) }), {
    model: "basic", thinking: "off", effort: null, tools: "outline", style: "concise",
    labels: ["基础演示", "拟定提纲", "简洁", "0 份"],
  });
  await configureTool(page, stage, "拟定提纲", true);
  const domains = await verifyTeachingDomains(page, stage, { input, send, sent });
  return { initial, queued, cancelledDraftRecovered: true, independentTeachingSubmission: true, domains };
}

export async function verifyTeachingPersistence(page) {
  const stage = page.locator('[data-specimen-id="' + teachingScenarioId + '"] [data-stage-state="draft"]');
  const input = stage.getByRole("textbox", { name: "消息", exact: true });
  const materials = stage.getByRole("list", { name: "待发送附件", exact: true });
  const sent = stage.locator('[data-teaching-conversation] [data-slot="ai-message"][data-attachment-count]');
  const browse = (name) => selectTeachingOption(page, stage, "会话", name, "keyboard");
  const projectDraft = "刷新后继续核对项目材料。";
  const teachingDraft = "刷新后继续准备课堂提问。";
  const queuedDraft = "刷新后恢复这份待发项目稿。";
  const unsentDraft = "这是队列之后起草的内容。";
  const recovered = "M5 待发项目材料.txt";
  const recoveredReference = "单元复习提纲 · v3";
  const readyFile = "M5 原草稿附件.txt";
  const settingsField = async (name, value) => {
    const settings = await openTeachingSettings(page, stage);
    await selectTeachingOption(page, page, name, value);
    await closeTeachingSettings(page, settings);
  };

  await visible(input);
  await input.fill(projectDraft);
  await attachTeachingFiles(page, stage, [filePayload(readyFile)], "keyboard");
  await waitForReadyMaterial(materials, readyFile);
  await browse("教学备课");
  await changeThinking(stage, false, "keyboard");
  await input.fill(teachingDraft);
  await browse("项目材料");
  await page.reload({ waitUntil: "domcontentloaded" });
  await visible(input);
  assert.equal(await input.innerText(), projectDraft);
  await waitForMaterialStatus(materials, readyFile, "待核对");
  assert.ok(await button(stage, "发送").isDisabled());
  await button(stage, "重新核对附件").press("Enter");
  await waitForReadyMaterial(materials, readyFile);

  await settingsField("回执方式", "手动核对");
  await button(stage, "发送").press("Enter");
  await visible(label(stage, "已交接原提交，等待回执"));
  await button(materials, "移除 " + readyFile).press("Enter");
  await input.fill(queuedDraft);
  await attachTeachingFiles(page, stage, [filePayload(recovered)], "keyboard");
  await waitForReadyMaterial(materials, recovered);
  await addVersionedSource(page, stage, recoveredReference);
  await visible(label(input, recoveredReference));
  await chooseModel(page, stage, "分析演示", "深入", "分步");
  await configureTool(page, stage, "材料核对", false);
  await button(stage, "加入待发").press("Enter");
  const queue = stage.getByRole("list", { name: "待发消息", exact: true });
  await visible(queue.getByText(queuedDraft, { exact: false }));
  await input.fill(unsentDraft);
  await page.reload({ waitUntil: "domcontentloaded" });
  await visible(input);
  assert.equal(await input.innerText(), unsentDraft);
  assert.equal(await sent.count(), 0);
  assert.equal(await queue.count(), 0);
  const restore = button(stage, "恢复待发草稿").and(stage.getByTitle(queuedDraft, { exact: true }));
  await visible(restore);

  await browse("教学备课");
  await expectThinking(stage, false);
  assert.equal(await input.innerText(), teachingDraft);
  assert.equal(await restore.count(), 0);
  assert.equal(await materials.getByRole("listitem").count(), 0);
  assert.equal(await sent.count(), 0);
  await browse("项目材料");
  await expectThinking(stage, true);
  await restore.press("Enter");
  await expectThinking(stage, true);
  assert.ok((await input.innerText()).startsWith(queuedDraft));
  await visible(label(input, recoveredReference));
  await waitForMaterialStatus(materials, recovered, "待核对");
  await button(stage, "重新核对附件").press("Enter");
  await waitForReadyMaterial(materials, recovered);
  const { panel } = await openModelUsage(page, stage, "keyboard");
  const restoredModel = await selectModelUsageTab(page, panel, "模型", "keyboard");
  const model = restoredModel.getByRole("radiogroup", { name: "模型", exact: true });
  await visible(model);
  assert.ok(await model.getByRole("radio", { name: "分析演示", exact: true }).isChecked());
  assert.ok(await page.getByRole("radiogroup", { name: "推理档位", exact: true }).getByRole("radio", { name: "深入", exact: true }).isChecked());
  assert.equal((await page.getByRole("combobox", { name: "回答风格", exact: true }).innerText()).trim(), "分步");
  await page.keyboard.press("Escape");
  await model.waitFor({ state: "hidden" });
  await button(stage, "工具").press("Enter");
  const verifyTool = page.getByRole("menuitemcheckbox", { name: "材料核对", exact: true });
  await visible(verifyTool);
  assert.equal(await verifyTool.getAttribute("aria-checked"), "true");
  await page.keyboard.press("Escape");
  await button(stage, "返回下一稿").press("Enter");
  assert.equal(await input.innerText(), unsentDraft);
  assert.equal(await sent.count(), 0);
  assert.equal(await queue.count(), 0);
  return { materialRechecked: readyFile, recoveredQueueMaterial: recovered, recoveredReference,
    restoredQueueText: queuedDraft, restoredTeachingDraft: teachingDraft, nextDraft: unsentDraft,
    model: "分析演示", effort: "深入", tool: "材料核对", responseStyle: "分步", automaticSends: 0 };
}

export async function verifyTeachingCanvas(page, host, hasTouch) {
  const sheet = host.locator('[data-stage-scene="' + teachingScenarioId + '"]');
  const controls = host.getByRole("group", { name: "画布背景", exact: true });
  const tracks = ['[data-slot="ruler-sheet-top"]', '[data-slot="ruler-sheet-left"]'];
  const method = hasTouch ? "touch" : "keyboard";
  const clean = button(controls, "纯净");
  const ruler = button(controls, "标尺");
  const check = async (control, mode) => {
    await visible(control.and(page.locator('[aria-pressed="true"]')));
    await visible(sheet.and(page.locator('[data-stage-background="' + mode + '"]')));
    for (const track of tracks) await sheet.locator(track).waitFor({ state: mode === "clean" ? "hidden" : "visible" });
  };
  await check(clean, "clean");
  await activate(ruler, method);
  await check(ruler, "ruler");
  await visible(sheet.locator(".ole-ruler-sheet-readout"));
  await activate(clean, method);
  await check(clean, "clean");
  return { default: "clean", optInRuler: true, restored: "clean" };
}

export async function verifyTeachingStandalone(page, base, hasTouch) {
  const url = new URL("/preview/" + teachingScenarioId, base).href;
  const response = await page.goto(url, { waitUntil: "domcontentloaded" });
  assert.ok(response?.ok(), "Standalone preview returned an error");
  const settings = button(page, "预览设置");
  const method = hasTouch ? "touch" : "keyboard";
  await activate(settings, method);
  const toolbar = page.getByRole("group", { name: "预览画布工具栏", exact: true });
  await visible(toolbar.getByRole("group", { name: "场景预设", exact: true }));
  await visible(toolbar.getByRole("combobox", { name: "视口宽度", exact: true }));
  await visible(toolbar.getByRole("group", { name: "画布背景", exact: true }));
  await visible(toolbar.getByRole("group", { name: "画布局部主题", exact: true }));
  await page.keyboard.press("Escape");
  await toolbar.waitFor({ state: "hidden" });
  await visible(settings.and(page.locator(":focus")));

  const standaloneStage = page.locator("[data-teaching-session]");
  const standalonePanel = await openModelUsage(page, standaloneStage, method);
  await selectModelUsageTab(page, standalonePanel.panel, "模型", method);
  await modelUsagePanelSize(standalonePanel.panel, "Standalone model");
  await closeModelUsage(page, standalonePanel.trigger, standalonePanel.panel);

  await activate(page.getByRole("link", { name: "返回样例详情", exact: true }), method);
  await visible(page.locator('[data-specimen-id="' + teachingScenarioId + '"]'));
  const returnedTo = page.url();
  assert.equal(new URL(returnedTo).hash, "#" + teachingScenarioId);

  const sentRoute = new URL("/?view=specimen&group=agent&state=sent#" + teachingScenarioId, base).href;
  const sentResponse = await page.goto(sentRoute, { waitUntil: "domcontentloaded" });
  assert.ok(sentResponse?.ok(), "The public sent specimen returned an error");
  const sentStage = page.locator('[data-specimen-id="' + teachingScenarioId + '"] [data-stage-state="sent"]');
  await visible(sentStage.locator('[data-teaching-conversation] [data-attachment-count]'));
  const sentPanel = await openModelUsage(page, sentStage, method);
  const sentUsage = await selectModelUsageTab(page, sentPanel.panel, "用量", method);
  await visible(sentUsage.locator('[data-slot="agent-composer-usage-cost"]'));
  await collapseUsageDetails(page, sentUsage, method);
  await modelUsagePanelSize(sentPanel.panel, "Public sent usage");
  await closeModelUsage(page, sentPanel.trigger, sentPanel.panel);

  await page.goto(returnedTo, { waitUntil: "domcontentloaded" });
  await visible(page.locator('[data-specimen-id="' + teachingScenarioId + '"] [data-stage-state="draft"]'));
  return { route: url, returnedTo, sentRoute, singleModelUsageOnBothRoutes: true, settingsReturnedFocus: true };
}
