import assert from "node:assert/strict";
import { cases as aliasCases } from "./check-gallery-aliases.mjs";
import { button, focusKey, run, scene, settle, slot, visit } from "./gallery-browser.mjs";

const targets = {
  1: "ai-teaching-input", 80: "ai-queue", 81: "ai-questionnaire", 86: "ai-model-selector",
  48: "ai-message-scroller", 49: "ai-message", 88: "ai-thread-outline",
  45: "agent-loading", 50: "ai-trace", 51: "ai-tool", 52: "ai-confirmation", 84: "ai-plan",
  53: "ai-inline-citation", 82: "ai-artifact", 54: "split-review-pane", 87: "image-preview",
};

async function exercise(page, n, width) {
  const root = scene(page);
  const enter = async name => {
    const el = button(root, name).first();
    await focusKey(page, el);
    await settle(page);
    return el;
  };
  switch (n) {
    case 1: {
      const input = slot(root, "composer-input");
      await input.focus();
      await page.keyboard.type("OLE");
      assert.match(await input.innerText(), /OLE/);
      return "键盘输入并回读草稿";
    }
    case 80: {
      await focusKey(page, button(root, "编辑待发消息").and(page.locator(":enabled:not([aria-disabled=true])")).first());
      await root.getByLabel("待发内容").fill("补充一张图表");
      await enter("保存修改");
      assert.match(await root.innerText(), /补充一张图表/);
      return "键盘编辑待发项并保存";
    }
    case 81: {
      const radio = root.getByRole("radio").first();
      await focusKey(page, radio, "Space");
      assert.ok(await radio.isChecked());
      return "空格选择讲评重点";
    }
    case 86: {
      const trigger = await enter("模型与思考");
      assert.equal(await trigger.getAttribute("aria-expanded"), "true");
      await page.keyboard.press("Escape");
      await trigger.and(page.locator('[aria-expanded="false"]:focus')).waitFor();
      return "打开模型设置后 Esc 关闭并回焦";
    }
    case 48: {
      const messages = root.locator("[data-stream-text]");
      const count = await messages.count();
      await enter("追加消息");
      assert.equal(await messages.count(), count + 1);
      return "追加消息并点算新增行";
    }
    case 49:
      await enter("编辑原消息");
      await root.getByRole("textbox").first().waitFor();
      return "键盘进入原消息编辑";
    case 88: {
      const rail = slot(root, "ai-thread-outline");
      if (width === 390) {
        assert.ok(!await rail.isVisible());
        await enter("切换分支");
        assert.match(await root.innerText(), /复习第 1 轮/);
        return "窄屏隐藏刻度，键盘切换分支";
      }
      await focusKey(page, rail.getByRole("button").first(), "ArrowDown");
      await slot(page, "ai-thread-preview").waitFor();
      await page.keyboard.press("Escape");
      await slot(page, "ai-thread-preview").waitFor({ state: "hidden" });
      return "方向键开预览并 Esc 关闭";
    }
    case 45:
      assert.equal(await (await enter("静态降级")).getAttribute("aria-pressed"), "true");
      return "切换静态降级";
    case 50:
      await enter("推进一步");
      await enter("完成分析");
      await button(root, "重新运行").waitFor();
      return "推进步骤并完成分析";
    case 51:
      await enter("接收剩余输入");
      await enter("接收完整输出");
      assert.equal(await button(root, "接收完整输出").count(), 0);
      return "补齐工具输入并接收输出";
    case 52:
      assert.equal(await (await enter("查看变更与影响范围")).getAttribute("aria-expanded"), "true");
      await enter("模拟撤回审批权限");
      assert.equal(await button(root, "批准追加").count(), 0);
      return "展开影响范围并撤回审批权限";
    case 53:
      await enter("查看第 3 页证据");
      await button(page, "关闭引用预览").waitFor();
      await page.keyboard.press("Escape");
      await button(page, "关闭引用预览").waitFor({ state: "hidden" });
      return "键盘查看第 3 页证据并退出";
    case 82:
      await enter("保存");
      assert.match(await root.innerText(), /已保存/);
      return "保存成果并回读状态";
    case 84:
      assert.equal(await (await enter("准备分数加法讲评")).getAttribute("aria-expanded"), "false");
      return "折叠四步讲评计划";
    case 54:
      assert.equal(await (await enter("仅对话")).getAttribute("aria-pressed"), "true");
      return "切换到仅对话";
    case 87:
      await enter(/^预览光的折射/);
      await page.getByRole("dialog").waitFor();
      await page.keyboard.press("Escape");
      await page.getByRole("dialog").waitFor({ state: "hidden" });
      return "打开图片预览并退出";
    default: throw Error(String(n));
  }
}

async function focused({ page, width, shot }) {
  const rows = [], failures = [];
  for (const [number, id] of Object.entries(targets)) {
    try {
      const row = await visit(page, id);
      assert.equal(row.number, Number(number));
      const category = page.locator('[aria-label="样例所在位置"] a').last();
      assert.equal((await category.innerText()).trim(), ["54", "87"].includes(number) ? "基础组件" : "通用 Agent");
      const screenshot = await shot(number + "-" + id);
      const action = await exercise(page, row.number, width);
      rows.push({ ...row, screenshot, action });
    } catch (err) {
      console.error(width, id, err.message);
      failures.push(id);
    }
  }
  assert.deepEqual(failures, []);
  return rows;
}

async function stress({ page, width, shot }) {
  const rows = [];
  const cases = width === 320
    ? [[1, "clarify"], [1, "dock"], [1, "queue"], [81, "multiple"], [50], [80], [86], [54], [87]]
    : [[1, "dock"], [48], [49, "versions"], [50], [54], [54, "secondary"], [87], [88]];
  for (const [number, state] of cases) {
    const row = await visit(page, targets[number], state);
    const layout = await page.locator("[data-stage-state]").evaluate(el => ({
      width: el.clientWidth, overflow: el.scrollWidth - el.clientWidth,
      clipped: [...el.querySelectorAll("button")].filter(b => {
        const r = b.getBoundingClientRect();
        return b.checkVisibility() && (r.x < -1 || r.right > innerWidth + 1);
      }).map(b => b.innerText),
    }));
    assert.ok(layout.overflow <= 1 && !layout.clipped.length, JSON.stringify({ row, layout }));
    if (number === 54 && width === 1920 && !state) assert.ok(await scene(page).getByRole("separator").first().isVisible());
    rows.push({ ...row, layout, screenshot: await shot(number + "-" + row.actual) });
  }
  for (const [id, number, original, target, actual, text] of aliasCases) {
    const row = await visit(page, id, original, target, actual);
    assert.ok((await scene(page).innerText()).includes(text));
    const overflow = await page.locator("[data-stage-state]").evaluate(el => el.scrollWidth - el.clientWidth);
    assert.ok(overflow <= 1);
    rows.push({ ...row, requestedId: id, number, original, screenshot: await shot(number + "-" + original) });
  }
  return rows;
}

if (process.argv[3] !== "stress") await run("focused", [1440, 390], focused);
if (process.argv[3] !== "focused") await run("stress", [320, 1920], stress);
