import assert from "node:assert/strict";
import { stageStates } from "../src/b-stage-routes.ts";
import { assertPresets, assertSelection, measurePresets } from "./teaching-presets.mjs";
import { button, read, run, scene, slot, visit } from "./gallery-browser.mjs";

async function clarify(page, action) {
  const root = scene(page), panel = slot(root, "ai-questionnaire"), input = slot(root, "composer-input");
  assert.equal(await panel.count(), 1);
  assert.equal(await input.count(), 0);
  assert.equal(await button(panel, "确认").count(), 1);
  assert.equal(await root.locator('[contenteditable=true], input:visible:not([type=radio])').count(), 1);
  if (action === "确认") {
    await panel.getByRole("radio").first().click();
    await panel.getByRole("textbox").press("Enter");
    assert.ok(await panel.isVisible());
  }
  await button(panel, action).click();
  await input.waitFor();
  await input.and(page.locator(":focus")).waitFor();
  assert.equal(await panel.count(), 0);
  const restored = (await input.innerText()).trim();
  assert.equal(restored, action === "另起话题" ? "" : "再列出需要复习的知识点。");
  if (action === "确认") assert.match(await root.innerText(), /已确认 七年级一班/);
  return { action, restored, focused: true };
}

async function golden({ page, width, shot }) {
  const id = "ai-teaching-input", rows = [];
  await visit(page, id);
  const bar = page.locator('[aria-label="场景预设"]');
  const measure = () => bar.evaluate(measurePresets);
  const presets = assertPresets(await measure(), stageStates[id], width);
  // Exercise a transition for each click, including the initially active draft.
  for (const preset of [...presets.slice(1), presets[0]]) {
    await bar.locator(`button[data-preset="${preset}"]`).click();
    await page.locator(`[data-stage-state="${preset}"] [data-stage-specimen]`).waitFor();
    const row = await read(page);
    assert.equal(row.actual, preset);
    assertSelection(preset, new URL(row.url).searchParams.get("state"), row.pressed);
    const measured = await measure();
    assertPresets(measured, stageStates[id], width);
    rows.push({ ...row, measured, clicked: preset, screenshot: await shot("1-" + preset) });
  }
  const clarification = rows.find(r => r.actual === "clarify");
  clarification.actions = [];
  for (const action of ["确认", "取消", "另起话题"]) {
    await visit(page, id, "clarify");
    clarification.actions.push(await clarify(page, action));
  }
  return rows;
}

async function questionnaire({ page, shot }) {
  const root = scene(page), panel = slot(root, "ai-questionnaire"), rows = [];
  const click = name => button(root, name).click();
  const radio = panel.getByRole("radio"), check = panel.getByRole("checkbox");
  const text = panel.getByRole("textbox");
  const restart = button(root, "重新填写");
  const extra = "先展示学生的两种思路";
  for (const preset of ["single", "steps", "multiple", "text"]) {
    const row = await visit(page, "ai-questionnaire", preset);
    const expected = ["理解通分", "已跳过", extra];
    if (preset === "single") {
      await radio.nth(1).click();
      assert.ok(await radio.nth(1).isChecked());
      await text.fill(extra);
      assert.equal(await panel.locator('[role=radio][aria-checked=true]').count(), 0);
      expected.splice(0, 3, extra);
    } else {
      if (preset === "steps") {
        await radio.first().click();
        await click("下一题");
      }
      if (preset !== "text") {
        await check.first().click();
        await check.nth(1).click();
        assert.equal(await panel.locator('[role=checkbox][aria-checked=true]').count(), 2);
        if (preset === "multiple") await click("跳过");
        else {
          await click("下一题");
          await click("上一题");
          assert.equal(await panel.locator('[role=checkbox][aria-checked=true]').count(), 2);
          expected[1] = "纸带示意图、板书提纲";
          await click("下一题");
        }
      }
      await text.fill(extra);
    }
    await text.press("Enter");
    assert.ok(await panel.isVisible());
    const screenshot = await shot("81-" + preset);
    await click("确认");
    await restart.and(page.locator(":focus")).waitFor();
    const answers = await root.locator("dd").allInnerTexts();
    assert.deepEqual(answers, expected);
    const confirmed = await shot("81-" + preset + "-confirmed");
    await restart.click();
    await click("取消");
    await restart.and(page.locator(":focus")).waitFor();
    assert.equal(await root.getByRole("status").innerText(), "已取消");
    rows.push({ ...row, screenshot, confirmed, answers, cancel: true, restoredFocus: ["确认", "取消"] });
  }
  return rows;
}

if (process.argv[3] !== "quiz") await run("golden", [1920, 1440, 1280, 390], golden);
if (process.argv[3] !== "golden") await run("quiz", [1440, 390], questionnaire);
