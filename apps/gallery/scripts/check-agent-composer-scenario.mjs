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

function thinkingSwitch(panel) {
  return panel.getByRole("switch", { name: "深度思考", exact: true });
}

async function expectPanelThinking(page, panel, pressed) {
  await visible(thinkingSwitch(panel).and(page.locator('[aria-checked="' + pressed + '"]')));
}

async function expectThinking(page, stage, pressed, method = "keyboard") {
  const { trigger, panel } = await openComposerPanel(page, stage, modelThinkingTitle, method);
  await expectPanelThinking(page, panel, pressed);
  await closeComposerPanel(page, trigger, panel, method);
}

async function changeThinking(page, stage, pressed, method) {
  const { trigger, panel } = await openComposerPanel(page, stage, modelThinkingTitle, method);
  await expectPanelThinking(page, panel, !pressed);
  if (method === "keyboard") await thinkingSwitch(panel).press("Space");
  else await activate(thinkingSwitch(panel), method);
  await expectPanelThinking(page, panel, pressed);
  await closeComposerPanel(page, trigger, panel, method);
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
  const combined = button(stage, "添加");
  const attach = await combined.count() === 1 ? combined : button(stage, "添加附件");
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

const modelThinkingTitle = "模型与思考";
const modelPicker = (panel) => panel.getByRole("radiogroup", { name: "模型", exact: true });
const usageTitle = "用量与额度";
const quotaTitle = "模型额度";
const effortTitle = "推理档位";
const usageContent = '[data-slot="agent-composer-usage-content"]';
const limitsContent = '[data-slot="agent-composer-limits-content"]';

async function verifyTeachingToolbar(stage) {
  const model = button(stage, modelThinkingTitle);
  await visible(model);
  assert.equal(await model.count(), 1);
  assert.match((await model.innerText()).trim(), /^(基础演示|分析演示)(\s*·\s*(自适应|均衡|深度))?$/u);
  assert.equal(await model.locator("svg.lucide-lightbulb, svg.lucide-message-square-text").count(), 0);
  assert.equal(await modelPicker(stage).count(), 0, "Models must be selected from their shared popover");
  assert.equal(await thinkingSwitch(stage).count(), 0);
  for (const oldName of ["模型与用量", "模型与回复设置", "用量与费用", "额度", "Thinking", effortTitle, "回答风格", "工具", "添加附件"]) {
    assert.equal(await button(stage, oldName).count(), 0, "A superseded toolbar entry is still present: " + oldName);
  }
  assert.equal(await stage.getByRole("combobox", { name: "回答风格", exact: true }).count(), 0);
  for (const name of [usageTitle, "添加", "命令"]) {
    const iconButton = button(stage, name);
    await visible(iconButton);
    assert.equal(await iconButton.count(), 1);
    await visible(iconButton.locator("svg"));
    assert.equal((await iconButton.innerText()).trim(), "", name + " must display only its icon");
  }
  const ring = button(stage, usageTitle).locator('[data-slot="agent-composer-usage-ring"]');
  await visible(ring);
  assert.equal(await ring.locator("circle[stroke-dashoffset]").count(), 1, "The usage marker must draw the reported share");
  const marker = await ring.boundingBox();
  assert.ok(marker && marker.width <= 24 && marker.height <= 24, "The usage ring is too large for the icon");
}

async function chooseModelOption(page, trigger, panel, name, method) {
  const model = modelPicker(panel);
  assert.equal(await model.getByRole("radio").count(), 2);
  const option = model.getByRole("radio", { name, exact: true });
  await visible(option);
  if (method === "keyboard") await option.press("Space");
  else await activate(option, method);
  await panel.waitFor({ state: "hidden" });
  assert.equal(await trigger.getAttribute("aria-expanded"), "false");
  await visible(trigger.and(page.locator(":focus")));
  await activate(trigger, method);
  await visible(option.and(page.locator('[aria-checked="true"]')));
  await visible(panel);
  assert.equal(await panel.locator(usageContent + "," + limitsContent).count(), 0);
}

async function openComposerPanel(page, stage, title, method) {
  const trigger = button(stage, title);
  await activate(trigger, method);
  const panel = page.getByRole("dialog", { name: title, exact: true });
  await visible(panel);
  assert.equal(await panel.count(), 1);
  return { trigger, panel };
}

async function closeComposerPanel(page, trigger, panel, method = "keyboard") {
  if (method === "touch") await trigger.tap();
  else await page.keyboard.press("Escape");
  await panel.waitFor({ state: "hidden" });
  if (method !== "touch") await visible(trigger.and(page.locator(":focus")));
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
        availableHeight: Number.parseFloat(getComputedStyle(positioner).getPropertyValue("--available-height")),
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
  if (!expanded) assert.ok(height <= heightLimit, message);
  else {
    // Expanded detail uses the real collision budget. Never clip or introduce
    // a nested scrollbar when the entire disclosure fits on the chosen side.
    assert.ok(height <= Math.min(windowHeight, geometry.availableHeight + 2), message);
    assert.ok(scrollHeight <= clientHeight + 1 || scrollHeight > geometry.availableHeight - 2, message);
  }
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
  async function readUsage(verifyDetails = false) {
    const { trigger, panel } = await openComposerPanel(page, stage, usageTitle, method);
    const usage = panel.locator(usageContent);
    await visible(usage);
    assert.equal(await panel.locator(limitsContent).count(), 0);
    assert.equal(await panel.getByRole("option").count(), 0);
    const context = usage.getByRole("meter", { name: "上下文已用", exact: true });
    await visible(context);
    assert.equal(await usage.getByRole("meter").count(), 1);
    for (const title of ["输入", "输出", "合计"]) await visible(label(usage, title));
    const cost = usage.locator('[data-slot="agent-composer-usage-cost"]');
    await visible(cost);
    assert.equal(await cost.count(), 1, "Usage reference cost is repeated");
    const { details, content: detailsContent } = await collapseUsageDetails(page, usage, method, { firstOpen: verifyDetails });
    const height = await modelUsagePanelSize(panel, "Usage");
    const contextValue = Number(await context.getAttribute("aria-valuenow"));
    let quotaMeters;
    let quotaHeight;
    let usageAfterQuota;
    if (verifyDetails) {
      await activate(details, method);
      await visible(details.and(page.locator('[aria-expanded="true"]')));
      await visible(label(detailsContent, "草稿"));
      await visible(label(detailsContent, "材料与引用"));
      for (const missing of ["缓存读取", "缓存写入", "未上报"]) assert.equal(await label(detailsContent, missing).count(), 0);
      await modelUsagePanelSize(panel, "Expanded usage", { expanded: true });
      await collapseUsageDetails(page, usage, method);
      const billing = cost.locator("summary");
      const explanation = cost.locator('[data-slot="agent-composer-billing"]');
      assert.equal(await explanation.isVisible(), false);
      await activate(billing, method);
      assert.deepEqual(await explanation.locator("p").allTextContents(), [
        "计价基准：Qwen3.8-Flash (北京区)",
        "单价 / 百万 Token：输入 ¥0.8 · 输出 ¥2.7 · 缓存命中 ¥0.1",
        "演示环境按文本及附件名估算，仅供参考",
      ]);
      assert.equal(await usage.getByText("已用部分构成", { exact: true }).count(), 0);
      const capacityMarker = await context.locator('[data-slot="meter-track"]').evaluate((node) => {
        const width = node.querySelector('[data-slot="meter-indicator"]').getBoundingClientRect().width;
        return { width, track: node.getBoundingClientRect().width };
      });
      assert.ok(capacityMarker.width >= 3 && capacityMarker.width <= 4 && capacityMarker.width < capacityMarker.track);
      await activate(billing, method);
      await explanation.waitFor({ state: "hidden" });

      const quotaTrigger = button(panel, quotaTitle);
      assert.equal(await quotaTrigger.getAttribute("aria-expanded"), "false");
      await activate(quotaTrigger, method);
      const quota = panel.locator(limitsContent);
      await visible(quota);
      assert.equal(await page.getByRole("dialog", { name: quotaTitle, exact: true }).count(), 0);
      quotaMeters = await quota.getByRole("meter").count();
      assert.equal(quotaMeters, 4, "Expected 5-hour and weekly windows for both model groups");
      const resetTimes = await quota.locator("time").evaluateAll((times) => times.map((time) => time.dateTime));
      assert.equal(resetTimes.length, quotaMeters);
      assert.ok(resetTimes.every((time) => Number.isFinite(Date.parse(time))), "The quota resets omit valid timestamps");
      await visible(context);
      quotaHeight = await modelUsagePanelSize(panel, "Quota", { expanded: true });
      await activate(quotaTrigger, method);
      await quota.waitFor({ state: "hidden" });
      assert.equal(Number(await context.getAttribute("aria-valuenow")), contextValue);
      usageAfterQuota = await modelUsagePanelSize(panel, "Usage after quota");
    }
    await closeComposerPanel(page, trigger, panel, verifyDetails ? "keyboard" : method);
    return { contextValue, height, quotaMeters, quotaHeight, usageAfterQuota };
  }

  await verifyTeachingToolbar(stage);
  const empty = await readUsage(true);

  const longText = "请核对材料的版本，列出需要进一步查证的教学目标。".repeat(100);
  await input.fill(longText);
  const expand = button(stage, "展开输入区");
  await visible(expand);
  const editorViewport = stage.locator('[data-slot="composer-scroll-area"] [data-slot="scroll-area-viewport"]');
  const compactHeight = (await editorViewport.boundingBox()).height;
  await activate(expand, method);
  const collapse = button(stage, "收起输入区");
  await visible(collapse);
  const expandedHeight = (await editorViewport.boundingBox()).height;
  assert.ok(expandedHeight > compactHeight, "Expanding the draft should increase usable editor space");
  assert.equal(await input.textContent(), longText);
  await activate(collapse, method);
  const edited = await readUsage();
  const { trigger: usageTrigger, panel: usagePanel } = await openComposerPanel(page, stage, usageTitle, method);
  await activate(button(usagePanel, "用量明细"), method);
  const draftUsage = usagePanel.locator('[data-slot="agent-composer-usage-details"] dl > div').filter({ has: label(page, "草稿") });
  await visible(draftUsage);
  assert.ok(Number((await draftUsage.locator("dd").innerText()).replaceAll(",", "").replace(" Tokens", "")) > 0);
  await closeComposerPanel(page, usageTrigger, usagePanel, method);
  assert.ok(edited.contextValue > empty.contextValue, "Typing did not update context accounting");
  await input.fill("");
  assert.equal(await input.textContent(), "", "Empty editor contains text");
  assert.ok(await button(stage, "发送").isDisabled(), "Cleared draft can be sent");
  const { trigger: addTrigger, menu: addMenu } = await openTeachingAdd(page, stage, method);
  await visible(addMenu.getByRole("menuitem", { name: "从设备选择", exact: true }));
  await visible(label(addMenu, "添加附件"));
  await visible(label(addMenu, "引用材料"));
  await visible(label(addMenu, "工具"));
  assert.equal(await addMenu.getByRole("menuitemcheckbox").count(), 4, "Teaching tools must match the four implemented demos");
  for (const name of ["材料核对", "课堂练习与评价", "双材料证据对照", "治理规则核查"]) {
    await visible(addMenu.getByRole("menuitemcheckbox", { name, exact: true }));
  }
  for (const name of ["联网搜索", "深度研究", "委派多步任务"]) {
    assert.equal(await addMenu.getByRole("menuitemcheckbox", { name, exact: true }).count(), 0);
  }
  const materials = addMenu.getByRole("menuitemcheckbox", { name: "材料核对", exact: true });
  const lessons = addMenu.getByRole("menuitemcheckbox", { name: "课堂练习与评价", exact: true });
  await toggleTeachingTool(page, materials, false, method);
  await toggleTeachingTool(page, lessons, false, method);
  await toggleTeachingTool(page, lessons, true, method);
  await closeTeachingAdd(page, addTrigger, addMenu);

  const remove = button(stage, "取消工具：材料核对");
  await activate(remove, method);
  await remove.waitFor({ state: "hidden" });
  const reopened = await openTeachingAdd(page, stage, method);
  const item = reopened.menu.getByRole("menuitemcheckbox", { name: "材料核对", exact: true });
  await visible(item);
  assert.equal(await item.getAttribute("aria-checked"), "false");
  await closeTeachingAdd(page, reopened.trigger, reopened.menu);
  return { meters: empty.quotaMeters + 1, compactHeight, expandedHeight, contextChanged: true,
    removableTools: true, panelHeights: { usage: empty.height, quota: empty.quotaHeight, usageAfterQuota: empty.usageAfterQuota } };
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

  const surface = await verifyTeachingSurface(page, stage, input, method);
  const usageAndEditor = await verifyUsageAndEditor(page, stage, input, method);
  if (verifyCapabilities) {
    await chooseModel(page, stage, "分析演示", "深度");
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
  await changeThinking(page, stage, false, method);
  if (verifyCapabilities) await verifyNormalSettings(page, stage);

  await switchTo("教学备课", "teaching");
  await expectThinking(page, stage, true, method);
  assert.equal(await input.innerText(), "");
  assert.equal(await materials.getByRole("listitem").count(), 0);
  assert.equal(await sent.count(), 0);
  if (hasTouch) await input.tap();
  await input.fill(draftB);

  await switchTo("项目材料", "project");
  await expectThinking(page, stage, false, method);
  assert.equal(await input.innerText(), draftA);
  for (const filename of [keepFile, removedFile]) await waitForReadyMaterial(materials, filename);
  assert.equal(await materials.getByRole("listitem").count(), 2);
  await activate(button(materials, "移除 " + removedFile), method);
  await button(materials, "预览 " + removedFile).waitFor({ state: "hidden" });
  await button(materials, "移除 " + removedFile).waitFor({ state: "detached" });
  await waitForReadyMaterial(materials, keepFile);
  assert.equal(await materials.getByRole("listitem").count(), 1);
  assert.equal(await input.innerText(), draftA);
  await changeThinking(page, stage, true, method);

  if (hasTouch) await input.tap();
  else await input.focus();
  await page.keyboard.press("End");
  const ime = await selectChineseText(page, input, checkNoHandoff);
  await visible(send.and(page.locator(":enabled")));

  const primary = stage.locator('[data-slot="composer-submit"]');
  const beforeSend = await primary.elementHandle();
  try {
    if (hasTouch) await send.tap();
    else await input.press("Enter");
    await ready.waitFor({ state: "attached" });
    await visible(primary.and(button(stage, "停止生成")));
    assert.equal(await primary.evaluate((node, before) => node === before, beforeSend), true);
  } finally {
    await beforeSend?.dispose();
  }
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
  return { method, surface, usageAndEditor, draftA: finalBody, draftB, initiallyAttached: [keepFile, removedFile], removedFile,
    sentMaterials: [sentFilename], sentCount, inputComposition: ime, draftClearedAfterReceipt: true,
    attachmentTiles: { draftAboveEditor: true, sentAboveMessage: true, previewBytesAndFocus: true, removal: true },
    thinking: { currentSessionPreferenceSurvivedSwitch: true, otherSessionIndependent: true, sent: "on" },
    capabilities };
}

async function openTeachingAdd(page, stage, method = "keyboard") {
  const trigger = button(stage, "添加");
  await activate(trigger, method);
  const menu = page.getByRole("menu").filter({ has: page.getByRole("menuitem", { name: "从设备选择", exact: true }) });
  await visible(menu);
  return { trigger, menu };
}

async function closeTeachingAdd(page, trigger, menu) {
  await page.keyboard.press("Escape");
  await menu.waitFor({ state: "hidden" });
  await visible(trigger.and(page.locator(":focus")));
}

async function addVersionedSource(page, stage, name) {
  const { menu } = await openTeachingAdd(page, stage);
  await menu.getByRole("menuitem", { name, exact: true }).click();
  await menu.waitFor({ state: "hidden" });
}

async function toggleTeachingTool(page, item, checked, method) {
  await visible(item);
  assert.equal(await item.getAttribute("aria-checked"), String(checked), "Unexpected state of a teaching tool");
  await activate(item, method);
  await visible(item.and(page.locator('[aria-checked="' + !checked + '"]')));
}

async function configureTool(page, stage, name, checked) {
  const { trigger, menu } = await openTeachingAdd(page, stage, "pointer");
  const item = menu.getByRole("menuitemcheckbox", { name, exact: true });
  await toggleTeachingTool(page, item, checked, "pointer");
  await closeTeachingAdd(page, trigger, menu);
}

async function chooseModel(page, stage, model, effort, { thinking = true, method = "pointer", inspect = false } = {}) {
  const { trigger, panel } = await openComposerPanel(page, stage, modelThinkingTitle, method);
  await chooseModelOption(page, trigger, panel, model, method);
  if (effort) {
    if (!await thinkingSwitch(panel).isChecked()) await activate(thinkingSwitch(panel), method);
    await expectPanelThinking(page, panel, true);
    const fixed = panel.getByRole("radiogroup", { name: effortTitle, exact: true }).getByRole("radio", { name: effort, exact: true });
    if (method === "keyboard") await fixed.press("Space");
    else await activate(fixed, method);
    assert.ok(await fixed.isChecked());
    assert.equal(await page.getByRole("dialog", { name: effortTitle, exact: true }).count(), 0);
    if (inspect) await modelUsagePanelSize(panel, modelThinkingTitle, { expanded: true });
  }
  if (await thinkingSwitch(panel).isChecked() !== thinking) await activate(thinkingSwitch(panel), method);
  await expectPanelThinking(page, panel, thinking);
  await closeComposerPanel(page, trigger, panel, method);
  const activeEffort = thinking ? effort ?? "自适应" : undefined;
  assert.equal((await trigger.innerText()).replace(/\s+/gu, "").trim(), activeEffort ? `${model}·${activeEffort}` : model);
}

async function verifyNormalSettings(page, stage) {
  await verifyTeachingToolbar(stage);
  const { trigger, panel } = await openComposerPanel(page, stage, modelThinkingTitle, "keyboard");
  await expectPanelThinking(page, panel, false);
  await visible(modelPicker(panel).getByRole("radio", { name: "分析演示", exact: true }));
  assert.equal(await button(panel, effortTitle).count(), 0);
  assert.equal(await panel.getByRole("switch", { name: "自适应思考", exact: true }).count(), 0);
  assert.equal(await panel.getByRole("radiogroup", { name: effortTitle, exact: true }).count(), 0);
  await closeComposerPanel(page, trigger, panel);
  await visible(button(stage, "发送").and(page.locator(":enabled")));
}

async function verifyRequestOptions(page, message, { model, thinking, effort, tools, labels }) {
  const snapshot = {
    model: await message.getAttribute("data-teaching-model"),
    thinking: await message.getAttribute("data-teaching-thinking"),
    effort: await message.getAttribute("data-teaching-effort"),
    tools: await message.getAttribute("data-teaching-tools"),
  };
  assert.deepEqual(snapshot, { model, thinking, effort, tools });
  const details = button(message, "发送详情");
  await details.press("Enter");
  const visibleSnapshot = page.getByRole("dialog", { name: "发送详情", exact: true });
  for (const name of labels) await visible(label(visibleSnapshot, name));
  assert.equal(await label(visibleSnapshot, "回复风格").count(), 0);
  await visible(label(visibleSnapshot, "思考模式"));
  await visible(label(visibleSnapshot, thinking === "on" ? "深度思考" : "普通"));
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
  await visible(join.and(stage.locator('[data-slot="composer-queue"]')));
  await input.press("Enter");
  const cancellable = queue.getByRole("listitem").filter({ has: label(page, cancelledText) });
  await visible(cancellable);
  await button(cancellable, "删除待发消息").press("Enter");
  await cancellable.waitFor({ state: "hidden" });
  await button(stage, "恢复已取消稿").press("Enter");
  assert.equal(await input.innerText(), cancelledText);
  await button(stage, "返回下一稿").press("Enter");

  await chooseModel(page, stage, "基础演示", "均衡", { thinking: false });
  await configureTool(page, stage, "材料核对", true);
  await configureTool(page, stage, "课堂练习与评价", false);
  await input.fill(queuedText);
  await join.and(stage.locator('[data-slot="composer-queue"]')).press("Enter");
  const queuedNormal = queue.getByRole("listitem").filter({ has: label(page, queuedText) });
  await visible(queuedNormal);
  await changeThinking(page, stage, true, "keyboard");

  await switchTo("教学备课", "teaching");
  await expectThinking(page, stage, true);
  assert.equal(await input.innerText(), draftB);
  assert.equal(await queue.count(), 0, "Project queue leaked into the teaching session");
  assert.ok(await send.isEnabled(), "Project generation blocked a different session");
  await send.press("Enter");
  await visible(label(sent, draftB));
  assert.equal(await sent.getAttribute("data-teaching-thinking"), "on");
  assert.equal(await sent.count(), 1);
  assert.equal(await label(sent, queuedText).count(), 0);

  await switchTo("项目材料", "project");
  if (await queuedNormal.isVisible()) await button(queuedNormal, "立即发送").press("Enter");
  await label(sent, queuedText).waitFor({ state: "visible", timeout: 20_000 });
  assert.equal(await sent.count(), 2);
  assert.equal(await label(sent, cancelledText).count(), 0);
  const initial = await verifyRequestOptions(page, original, {
    model: "analysis", thinking: "on", effort: "deep", tools: "check-materials",
    labels: ["分析演示", "深度", "材料核对", "1 份"],
  });
  const queued = await verifyRequestOptions(page, sent.filter({ has: label(page, queuedText) }), {
    model: "basic", thinking: "off", effort: null, tools: "lesson",
    labels: ["基础演示", "课堂练习与评价", "0 份"],
  });
  await configureTool(page, stage, "课堂练习与评价", true);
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
  await changeThinking(page, stage, false, "keyboard");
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
  await chooseModel(page, stage, "分析演示", "深度");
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
  await expectThinking(page, stage, false);
  assert.equal(await input.innerText(), teachingDraft);
  assert.equal(await restore.count(), 0);
  assert.equal(await materials.getByRole("listitem").count(), 0);
  assert.equal(await sent.count(), 0);
  await browse("项目材料");
  await expectThinking(page, stage, true);
  await restore.press("Enter");
  assert.ok((await input.innerText()).startsWith(queuedDraft));
  await visible(label(input, recoveredReference));
  await waitForMaterialStatus(materials, recovered, "待核对");
  await button(stage, "重新核对附件").press("Enter");
  await waitForReadyMaterial(materials, recovered);
  assert.equal(await stage.getByRole("combobox", { name: "回答风格", exact: true }).count(), 0);
  const { trigger: restoredTrigger, panel: restoredPanel } = await openComposerPanel(page, stage, modelThinkingTitle, "keyboard");
  const restoredModel = modelPicker(restoredPanel).getByRole("radio", { name: "分析演示", exact: true });
  assert.ok(await restoredModel.isChecked());
  await expectPanelThinking(page, restoredPanel, true);
  assert.ok(await restoredPanel.getByRole("radiogroup", { name: effortTitle, exact: true })
    .getByRole("radio", { name: "深度", exact: true }).isChecked());
  await closeComposerPanel(page, restoredTrigger, restoredPanel);
  const restoredAdd = await openTeachingAdd(page, stage);
  const verifyTool = restoredAdd.menu.getByRole("menuitemcheckbox", { name: "材料核对", exact: true });
  await visible(verifyTool);
  assert.equal(await verifyTool.getAttribute("aria-checked"), "true");
  await closeTeachingAdd(page, restoredAdd.trigger, restoredAdd.menu);
  await button(stage, "返回下一稿").press("Enter");
  assert.equal(await input.innerText(), unsentDraft);
  assert.equal(await sent.count(), 0);
  assert.equal(await queue.count(), 0);
  return { materialRechecked: readyFile, recoveredQueueMaterial: recovered, recoveredReference,
    restoredQueueText: queuedDraft, restoredTeachingDraft: teachingDraft, nextDraft: unsentDraft,
    model: "分析演示", effort: "深度", tool: "材料核对", automaticSends: 0 };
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

async function verifyTeachingSurface(page, stage, input, method) {
  const composer = stage.locator('[data-slot="composer"][data-composer-appearance="conversation"]');
  await visible(composer);
  const readSurface = () => composer.evaluate(async (node) => {
    await new Promise((resolve) => requestAnimationFrame(resolve));
    await Promise.allSettled(node.getAnimations().map((animation) => animation.finished));
    const sample = document.createElement("span");
    node.append(sample);
    sample.style.color = "var(--ole-border-subtle)";
    const subtleBorder = getComputedStyle(sample).color;
    sample.style.color = "var(--ole-border-control)";
    const controlBorder = getComputedStyle(sample).color;
    sample.style.color = "var(--ole-focus-ring)";
    const focusColor = getComputedStyle(sample).color;
    sample.remove();
    const style = getComputedStyle(node);
    return {
      outline: style.outlineStyle,
      outlineColor: style.outlineColor,
      outlineWidth: parseFloat(style.outlineWidth),
      outlineOffset: parseFloat(style.outlineOffset),
      shadow: style.boxShadow,
      background: style.backgroundColor,
      radius: parseFloat(style.borderTopLeftRadius),
      border: style.borderTopColor,
      borderWidth: parseFloat(style.borderTopWidth),
      subtleBorder,
      controlBorder,
      focusColor,
      focusWidth: parseFloat(style.getPropertyValue("--ole-border-focus-ring-width")),
      focusOffset: parseFloat(style.getPropertyValue("--ole-border-focus-ring-offset")),
    };
  });
  const leadingBorderWidth = () => input.evaluate((node) => parseFloat(getComputedStyle(node).borderInlineStartWidth));

  const resting = await readSurface();
  assert.equal(resting.outline, "none");
  assert.notEqual(resting.shadow, "none");
  assert.equal(resting.border, resting.subtleBorder);
  assert.ok(resting.borderWidth <= 1.5, JSON.stringify(resting));
  assert.equal(resting.radius, 14);
  if (method === "keyboard") {
    await input.hover();
    const hovered = await readSurface();
    assert.equal(hovered.border, resting.controlBorder);
    assert.equal(hovered.background, resting.background);
    assert.equal(hovered.shadow, resting.shadow);
    await button(stage, "添加").hover();
    assert.equal((await readSurface()).border, resting.subtleBorder);
  }
  await activate(input, method === "touch" ? "touch" : "pointer");
  await visible(input.and(page.locator(":focus")));
  assert.equal(await leadingBorderWidth(), 0);
  const pointer = await readSurface();
  assert.equal(pointer.outline, "none");
  assert.equal(pointer.border, resting.focusColor);
  assert.equal(pointer.outlineOffset, 0);
  assert.notEqual(pointer.shadow, resting.shadow);

  if (method === "keyboard") {
    await button(stage, "会话设置").focus();
    await page.keyboard.press("Tab");
    await visible(input.and(page.locator(":focus")));
    assert.equal(await leadingBorderWidth(), 0);
    const focus = await readSurface();
    assert.equal(focus.outline, "none", "No external outline may stack above the frame");
    assert.equal(focus.outlineOffset, 0);
    assert.equal(focus.border, focus.focusColor, "Keyboard focus must remain visible on the frame itself");
    assert.equal(focus.borderWidth, resting.borderWidth);
  }
  return { subtleBorder: true, elevatedFocus: true, noEditorLeadingBorder: true, keyboardBorder: method === "keyboard" };
}

async function verifyTeachingPrimaryAction(page, stage, method) {
  const input = stage.getByRole("textbox", { name: "消息", exact: true });
  const primary = stage.locator('[data-slot="composer-submit"]');
  const send = primary.and(button(stage, "发送"));
  const stop = primary.and(button(stage, "停止生成"));
  const staged = "等待停止回执后保留这份下一稿。";
  await input.fill("请先整理这份项目材料。");
  await visible(send.locator("svg.lucide-arrow-up"));
  const original = await primary.elementHandle();
  try {
    await activate(send, method);
    await visible(stop.locator("svg.lucide-square"));
    assert.equal(await primary.evaluate((node, before) => node === before, original), true);
    await input.fill(staged);
    const queue = button(stage, "加入待发").and(stage.locator('[data-slot="composer-queue"]'));
    await visible(queue.and(page.locator(":enabled")));
    await visible(stop.and(page.locator(":enabled")));
    const stopState = await primary.evaluateHandle((node) => {
      const states = [];
      const record = () => states.push({
        label: node.getAttribute("aria-label"),
        disabled: node.matches(":disabled") || node.getAttribute("aria-disabled") === "true",
      });
      record();
      const observer = new MutationObserver(record);
      observer.observe(node, { attributes: true, attributeFilter: ["disabled", "aria-disabled", "aria-label"] });
      return { states, disconnect: () => observer.disconnect() };
    });
    try {
      await activate(stop, method);
      await visible(label(stage, "收到停止回执"));
      const states = await stopState.evaluate((trace) => trace.states);
      assert.ok(states.some(({ label, disabled }) => label === "停止生成" && disabled),
        "The primary stop action stayed enabled while the receipt was pending: " + JSON.stringify(states));
    } finally {
      await stopState.evaluate((trace) => trace.disconnect());
      await stopState.dispose();
    }
    await visible(send.locator("svg.lucide-arrow-up"));
    assert.equal(await primary.evaluate((node, before) => node === before, original), true);
    assert.equal(await input.textContent(), staged);
    assert.equal(await stage.locator('[data-teaching-conversation] [data-attachment-count]').count(), 1);
    assert.equal(await queue.count(), 0);
  } finally {
    await original?.dispose();
  }
}

function readComposerFocus(form) {
  return form.evaluate(async (node) => {
    await Promise.allSettled(node.getAnimations().map((animation) => animation.finished));
    const styles = getComputedStyle(node);
    const input = node.querySelector('[data-slot="composer-input"]');
    const viewport = node.querySelector('[data-slot="scroll-area-viewport"]');
    const sample = document.createElement("span");
    node.append(sample);
    sample.style.color = "var(--ole-focus-ring)";
    const ring = getComputedStyle(sample).color;
    sample.remove();
    const context = document.createElement("canvas").getContext("2d");
    const luminance = (value) => {
      context.fillStyle = value;
      context.fillRect(0, 0, 1, 1);
      const [r, g, b] = context.getImageData(0, 0, 1, 1).data;
      const linear = (c) => c / 255 <= 0.04045 ? c / 255 / 12.92 : ((c / 255 + 0.055) / 1.055) ** 2.4;
      return 0.2126 * linear(r) + 0.7152 * linear(g) + 0.0722 * linear(b);
    };
    const [fg, bg] = [luminance(styles.borderTopColor), luminance(styles.backgroundColor)].sort((x, y) => y - x);
    return { border: styles.borderTopColor, ring, borderWidth: styles.borderTopWidth, outline: styles.outlineStyle,
      outlineOffset: styles.outlineOffset, editorOutline: getComputedStyle(input).outlineStyle,
      editorShadow: getComputedStyle(input).boxShadow, viewportShadow: getComputedStyle(viewport).boxShadow,
      contrast: (fg + 0.05) / (bg + 0.05) };
  });
}

async function verifyComposerFocusModes(page, form, input, hasTouch) {
  await input[hasTouch ? "tap" : "click"]({ position: { x: 8, y: 12 } });
  const pointer = await readComposerFocus(form);
  await page.keyboard.press("Tab");
  await page.keyboard.press("Shift+Tab");
  await visible(input.and(page.locator(":focus")));
  const keyboard = await readComposerFocus(form);
  await input.evaluate((node) => { node.blur(); node.focus(); });
  const programmatic = await readComposerFocus(form);
  for (const style of [pointer, keyboard, programmatic]) {
    assert.equal(style.outline, "none");
    assert.equal(style.outlineOffset, "0px");
    assert.equal(style.border, style.ring);
    assert.equal(style.borderWidth, "1px");
    assert.equal(style.editorOutline, "none");
    assert.equal(style.editorShadow, "none");
    assert.equal(style.viewportShadow, "none");
    assert.ok(style.contrast >= 3, "The single semantic focus border must contrast with the card: " + style.contrast);
  }
  return { keyboard, pointer, programmatic };
}

export async function verifyTeachingDockRecovery(page, base, hasTouch) {
  const url = new URL("/preview/" + teachingScenarioId + "?state=dock", base);
  const theme = await page.evaluate(() => document.querySelector("[data-ole-context]")?.getAttribute("data-ole-context") ?? "light");
  url.searchParams.set("canvas-theme", theme);
  const stage = page.getByRole("region", { name: "公共输入坞", exact: true });
  const form = stage.locator('form[data-composer-appearance="dock"]');
  const input = stage.getByRole("textbox", { name: "消息", exact: true });
  const send = button(stage, "发送");
  const stale = stage.locator('[data-slot="composer-token"]').filter({ hasText: "引用不可用" });
  const method = hasTouch ? "touch" : "pointer";
  const footer = stage.locator('[data-slot="composer-footer-status"]');
  const invalidText = "评分依据版本无法读取，移除后可发送";
  const guardText = "提交受阻，请核对评分依据";
  const enabled = () => visible(send.and(page.locator(":enabled")));

  async function reset() {
    assert.ok((await page.goto(url.href))?.ok());
    await visible(input);
    assert.equal(await input.getAttribute("contenteditable"), "true");
    assert.equal(await input.getAttribute("aria-readonly"), null);
  }

  async function assertFooter(text, hasRemove) {
    await visible(footer);
    assert.equal(await footer.count(), 1);
    assert.equal(await footer.getByRole("status").count(), 1);
    assert.equal(await footer.getByRole("status").innerText(), text);
    assert.equal(await footer.getByRole("button", { name: "移除无效引用", exact: true }).count(), Number(hasRemove));
    if (hasRemove) assert.equal(await button(footer, "移除无效引用").innerText(), "移除");
    const geometry = await footer.evaluate((node) => {
      const line = node.querySelector("p");
      const send = node.parentElement.querySelector('[data-slot="composer-submit"]');
      const [labelBox, sendBox] = [line, send].map((item) => item.getBoundingClientRect());
      return { centered: Math.abs((labelBox.y + labelBox.height / 2) - (sendBox.y + sendBox.height / 2)) <= 1,
        nonoverlap: node.getBoundingClientRect().right <= sendBox.left, nowrap: getComputedStyle(line).whiteSpace,
        font: getComputedStyle(line).fontSize, background: getComputedStyle(node).backgroundColor,
        keepsFullText: line.title === line.textContent };
    });
    assert.deepEqual(geometry, { centered: true, nonoverlap: true, nowrap: "nowrap", font: "12px",
      background: "rgba(0, 0, 0, 0)", keepsFullText: true });
    return geometry;
  }

  async function makeStale() {
    // A previously focused draft retains a DOM selection. Toggling reference status may not return focus to that selection.
    await input.focus();
    await page.keyboard.press("End");
    await activate(button(stage, "模拟引用失效"), method);
    await visible(button(stage, "恢复引用").and(page.locator(":focus")));
    await visible(stale);
    await visible(send.and(page.locator(":disabled")));
    await assertFooter(invalidText, true);
  }

  async function writeAndMoveCaret() {
    // Input and key commands go through the browser, not a direct value replacement that would erase tokens.
    await input.evaluate((node) => {
      node.focus();
      const selection = node.ownerDocument.getSelection();
      selection.selectAllChildren(node);
      selection.collapseToEnd();
    });
    await page.keyboard.insertText("修订A");
    await page.keyboard.press("Enter");
    await page.keyboard.insertText("稿BC");
    await page.keyboard.press("ArrowLeft");
    await page.keyboard.press("Backspace");
    assert.match(await input.innerText(), /整理本次讲评范围[\s\S]*修订A\n稿C$/u);
  }

  // Stale tokens block sending, but ordinary editing and native atomic Backspace still work.
  await reset();
  await makeStale();
  await writeAndMoveCaret();
  await visible(send.and(page.locator(":disabled")));
  await stale.evaluate((label) => {
    const host = label.closest("[data-composer-token]");
    const range = host.ownerDocument.createRange();
    range.setStartAfter(host);
    range.collapse(true);
    const selection = host.ownerDocument.getSelection();
    selection.removeAllRanges();
    selection.addRange(range);
  });
  await page.keyboard.press("Backspace");
  await stale.waitFor({ state: "detached" });
  await enabled();
  assert.equal(await input.innerText(), "整理本次讲评范围修订A\n稿C");

  // Both recovery controls preserve draft text, return focus to editing and never submit implicitly.
  for (const name of ["移除此失效引用", "移除无效引用"]) {
    await reset();
    await makeStale();
    await writeAndMoveCaret();
    const remove = button(stage, name);
    await activate(remove, name === "移除此失效引用" && !hasTouch ? "keyboard" : method);
    await stale.waitFor({ state: "detached" });
    await enabled();
    await visible(input.and(page.locator(":focus")));
    assert.equal(await input.innerText(), "整理本次讲评范围修订A\n稿C");
    assert.equal(await stage.getByText(/已接收第/u).count(), 0);
    await page.keyboard.press("End");
    await page.keyboard.press("ArrowLeft");
    await page.keyboard.insertText("续");
    assert.match(await input.innerText(), /稿续C$/u);
  }

  // Host restoration is still supported; only a valid explicit submission reaches the host.
  await reset();
  await makeStale();
  await activate(button(stage, "恢复引用"), method);
  await visible(button(stage, "模拟引用失效").and(page.locator(":focus")));
  await enabled();
  await visible(stage.locator('[data-slot="composer-token"]').filter({ hasText: "评分依据" }));

  await reset();
  await activate(button(stage, "模拟教师提交守卫"), method);
  await activate(send, method);
  await assertFooter(guardText, false);
  await visible(send.and(page.locator(":focus")));
  await writeAndMoveCaret();
  await activate(send, method);
  await assertFooter(guardText, false);
  assert.equal(await stage.getByText(/已接收第/u).count(), 0);
  assert.equal(await input.innerText(), "整理本次讲评范围修订A\n稿C");

  // With no draft edit, a guard notice may coexist with reference invalidation; the invalid reason wins.
  await reset();
  await makeStale();
  await activate(button(stage, "恢复引用"), method);
  await activate(button(stage, "模拟教师提交守卫"), method);
  await activate(send, method);
  await assertFooter(guardText, false);
  await makeStale();
  assert.equal(await label(stage, guardText).count(), 0);
  await activate(button(stage, "恢复引用"), method);
  await assertFooter(guardText, false);
  await makeStale();
  await activate(button(footer, "移除无效引用"), method);
  await footer.waitFor({ state: "hidden" });
  await enabled();
  await activate(send, method);
  await assertFooter(guardText, false);
  assert.equal(await stage.getByText(/已接收第/u).count(), 0);

  const focusByState = {};
  for (const state of ["normal", "guarded", "invalid"]) {
    await reset();
    if (state === "invalid") await makeStale();
    if (state === "guarded") {
      await activate(button(stage, "模拟教师提交守卫"), method);
      await activate(send, method);
      await assertFooter(guardText, false);
    }

    focusByState[state] = await verifyComposerFocusModes(page, form, input, hasTouch);
  }
  const statusFooter = await assertFooter(invalidText, true);
  return { typing: true, newline: true, caret: true, backspace: true, inlineRemoval: true, noticeRemoval: true,
    restored: true, guard: true, priority: true, focusByState, statusFooter };
}

export async function verifyTeachingComposerParity(page, base, hasTouch, dockFocus) {
  const theme = await page.evaluate(() => document.querySelector("[data-ole-context]")?.getAttribute("data-ole-context") ?? "light");
  const navigate = async (state) => {
    const url = new URL("/preview/" + teachingScenarioId, base);
    url.searchParams.set("state", state);
    url.searchParams.set("canvas-theme", theme);
    assert.ok((await page.goto(url.href))?.ok());
  };
  const isWideScope = async (scope) => button(scope, "查看其余 2 项范围").isVisible();
  const method = hasTouch ? "touch" : "pointer";
  const panelAppearance = (panel) => panel.evaluate(async (node) => {
    await new Promise((resolve) => requestAnimationFrame(resolve));
    await Promise.allSettled(node.getAnimations().map((animation) => animation.finished));
    const styles = getComputedStyle(node);
    const viewport = node.querySelector('[data-slot="popover-viewport"]');
    const p = getComputedStyle(viewport);
    // offsetWidth measures the finished layout contract, independent of the popover's entry scale.
    return { radius: styles.borderTopLeftRadius, shadow: styles.boxShadow, width: node.offsetWidth,
      padding: [p.paddingTop, p.paddingRight, p.paddingBottom, p.paddingLeft].map(parseFloat) };
  });

  await navigate("dock");
  const scope = page.getByRole("group", { name: "本次范围", exact: true });
  await visible(scope);
  const wideScope = await isWideScope(scope);
  const trigger = button(scope, wideScope ? "查看其余 2 项范围" : "本次范围");
  await activate(trigger, method);
  const scopePanel = page.getByRole("dialog", { name: "本次范围", exact: true });
  await visible(scopePanel);
  const scopeAppearance = await panelAppearance(scopePanel);
  assert.ok(scopeAppearance.width >= 220 && scopeAppearance.width <= 240);
  assert.ok(scopeAppearance.padding.every((padding) => padding === 12));
  const title = await scopePanel.locator('[data-slot="popover-title"]').evaluate((n) => {
    const s = getComputedStyle(n);
    return { size: parseFloat(s.fontSize), weight: s.fontWeight, color: s.color };
  });
  assert.ok(title.size >= 11 && title.size <= 12);
  assert.equal(title.weight, "500");
  const items = await scopePanel.getByRole("listitem").evaluateAll((entries) => entries.map((n) => {
    const s = getComputedStyle(n);
    return { label: n.textContent, size: parseFloat(s.fontSize), weight: s.fontWeight,
      color: s.color, wraps: s.overflowWrap === "anywhere", fits: n.scrollWidth <= n.clientWidth };
  }));
  const expected = ["方程与不等式", "随堂诊断与授课范围说明"];
  assert.deepEqual(items.map(({ label }) => label),
    wideScope ? expected : ["七年级二班", "本周讲评", ...expected]);
  for (const item of items) {
    assert.ok(item.size >= 12 && item.size <= 13);
    assert.equal(item.weight, "400");
    assert.notEqual(item.color, title.color);
    assert.ok(item.wraps && item.fits);
  }
  await page.keyboard.press("Escape");
  await scopePanel.waitFor({ state: "hidden" });
  await visible(trigger.and(page.locator(":focus")));

  const main = {};
  const details = {};
  async function inspectInfo(panel) {
    await visible(panel);
    const appearance = await panelAppearance(panel);
    assert.ok(appearance.width >= 220 && appearance.width <= 240, JSON.stringify(appearance));
    assert.deepEqual(appearance.padding, [12, 12, 12, 12]);
    assert.equal(appearance.radius, scopeAppearance.radius);
    assert.equal(appearance.shadow, scopeAppearance.shadow);
    const title = await panel.locator('[data-slot="popover-title"]').evaluate((node) => {
      const s = getComputedStyle(node);
      return { size: parseFloat(s.fontSize), weight: s.fontWeight, color: s.color };
    });
    assert.equal(title.size, 12);
    assert.equal(title.weight, "500");
    const wraps = await panel.locator('[data-slot="popover-viewport"]').evaluate((node) => node.scrollWidth <= node.clientWidth);
    assert.ok(wraps);
    return { ...appearance, title };
  }
  for (const state of ["draft", "attachment-error", "streaming", "sent"]) {
    await navigate(state);
    const stage = page.locator('[data-stage-state="' + state + '"]');
    const form = stage.locator('form[data-composer-appearance="conversation"]');
    const input = stage.getByRole("textbox", { name: "消息", exact: true });
    await visible(input);
    const focus = await verifyComposerFocusModes(page, form, input, hasTouch);
    for (const dockState of ["normal", "guarded", "invalid"]) {
      assert.deepEqual(dockFocus[dockState], focus, "Shared Composer focus differs: " + dockState + " / " + state);
    }
    main[state] = focus;
    if (state === "draft") {
      await chooseModel(page, stage, "分析演示", "深度", { method });
      // A repeated model click closes too; the controlled host remains on the latest selection.
      await chooseModel(page, stage, "分析演示", "均衡", { method: hasTouch ? method : "keyboard", thinking: false });
    }
    if (state === "attachment-error") {
      await activate(stage.getByRole("button", { name: /查看上传失败详情/u }), method);
      const panel = page.getByRole("dialog", { name: "课堂练习.pdf", exact: true });
      details[state] = await inspectInfo(panel);
      const failure = label(panel, "上传超时");
      await visible(failure);
      assert.equal(await failure.evaluate((node) => getComputedStyle(node).fontSize), "12px");
      await page.keyboard.press("Escape");
      await panel.waitFor({ state: "hidden" });
    }
    if (state === "streaming" || state === "sent") {
      await activate(button(stage, "发送详情"), method);
      const panel = page.getByRole("dialog", { name: "发送详情", exact: true });
      details[state] = await inspectInfo(panel);
      const rows = await panel.locator("dl").evaluate((node) => {
        const step = (el) => {
          const s = getComputedStyle(el);
          return { font: s.fontSize, weight: s.fontWeight, color: s.color, numbers: s.fontVariantNumeric };
        };
        return { keys: [...node.querySelectorAll("dt")].map(step), values: [...node.querySelectorAll("dd")].map(step),
          gap: parseFloat(getComputedStyle(node).rowGap) };
      });
      assert.ok(rows.keys.length >= 6 && rows.keys.length === rows.values.length);
      assert.ok(rows.gap <= 6);
      assert.ok(rows.keys.every(({ font, color }) => font === "12px" && color === details[state].title.color));
      assert.ok(rows.values.every(({ font, weight, numbers, color }) =>
        font === "12px" && weight === "500" && numbers === "tabular-nums" && color !== details[state].title.color));
      await page.keyboard.press("Escape");
      await panel.waitFor({ state: "hidden" });
    }
  }
  const triggerUsage = button(page, "用量与额度");
  await activate(triggerUsage, method);
  const usage = page.getByRole("dialog", { name: "用量与额度", exact: true });
  await visible(usage);
  const usageAppearance = await panelAppearance(usage);
  assert.ok(scopeAppearance.width < usageAppearance.width);
  assert.equal(scopeAppearance.radius, usageAppearance.radius);
  assert.equal(scopeAppearance.shadow, usageAppearance.shadow);
  return { scopeAppearance, usageAppearance, title, items, main, details, modelCloses: true };
}

export async function verifyTeachingStandalone(page, base, hasTouch) {
  const dockRecovery = await verifyTeachingDockRecovery(page, base, hasTouch);
  const composerParity = await verifyTeachingComposerParity(page, base, hasTouch, dockRecovery.focusByState);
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
  await verifyTeachingToolbar(standaloneStage);
  await chooseModel(page, standaloneStage, "分析演示", "深度", { method, inspect: true });
  await verifyTeachingPrimaryAction(page, standaloneStage, method);

  await activate(page.getByRole("link", { name: "返回样例详情", exact: true }), method);
  await visible(page.locator('[data-specimen-id="' + teachingScenarioId + '"]'));
  const returnedTo = page.url();
  assert.equal(new URL(returnedTo).hash, "#" + teachingScenarioId);

  const sentRoute = new URL("/?view=specimen&group=agent&state=sent#" + teachingScenarioId, base).href;
  const sentResponse = await page.goto(sentRoute, { waitUntil: "domcontentloaded" });
  assert.ok(sentResponse?.ok(), "The public sent specimen returned an error");
  const sentStage = page.locator('[data-specimen-id="' + teachingScenarioId + '"] [data-stage-state="sent"]');
  await visible(sentStage.locator('[data-teaching-conversation] [data-attachment-count]'));
  await verifyTeachingToolbar(sentStage);
  const sentPanel = await openComposerPanel(page, sentStage, usageTitle, method);
  const sentUsage = sentPanel.panel.locator(usageContent);
  await visible(sentUsage.locator('[data-slot="agent-composer-usage-cost"]'));
  await collapseUsageDetails(page, sentUsage, method);
  await modelUsagePanelSize(sentPanel.panel, "Public sent usage");
  await closeComposerPanel(page, sentPanel.trigger, sentPanel.panel);

  await page.goto(returnedTo, { waitUntil: "domcontentloaded" });
  await visible(page.locator('[data-specimen-id="' + teachingScenarioId + '"] [data-stage-state="draft"]'));
  return { dockRecovery, composerParity, route: url, returnedTo, sentRoute, modelAndUsagePanelsOnBothRoutes: true, settingsReturnedFocus: true };
}
