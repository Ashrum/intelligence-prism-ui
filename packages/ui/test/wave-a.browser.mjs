// Run after building @ole/ui with the existing Gallery playwright-core and Chrome.
// Vite bundles the public dist entry in memory. No npm pack or preview server.
import assert from "node:assert/strict";
import { createRequire } from "node:module";
import { fileURLToPath } from "node:url";
import { before, after, test } from "node:test";
import tailwind from "@tailwindcss/vite";
import { build } from "vite";

const { chromium } = createRequire(import.meta.url)("playwright-core");
let browser, bundle;
before(async () => {
  const root = fileURLToPath(new URL("../", import.meta.url));
  const result = await build({ root, configFile: false, publicDir: false, define: { "process.env.NODE_ENV": JSON.stringify("production") }, logLevel: "error",
    plugins: [tailwind()], build: { write: false, cssCodeSplit: false,
      lib: { entry: root + "test/wave-a.fixture.jsx", formats: ["es"] } } });
  bundle = (Array.isArray(result) ? result[0] : result).output;
  browser = await chromium.launch({ channel: "chrome", executablePath: process.env.GALLERY_CHROME_BIN });
});
after(async () => browser?.close());

async function scene(t, name, options = {}, color = "light", width = 1600, hasTouch = false) {
  const page = await browser.newPage({ viewport: { width, height: 800 }, colorScheme: color, reducedMotion: "reduce", hasTouch });
  const errors = [];
  page.on("pageerror", e => errors.push(e.message));
  page.on("console", msg => { if (msg.type() === "error") errors.push(msg.text()); });
  t.after(async () => { await page.close(); assert.deepEqual(errors, []); });
  page.setDefaultTimeout(2500);
  await page.setContent('<html data-ole-context="' + color + '"><body class="bg-background text-foreground"><input id="draft" value="untouched"><main></main><button id="after">后续操作</button></body></html>');
  await page.addStyleTag({ content: bundle.find(x => x.fileName.endsWith(".css")).source });
  await page.addScriptTag({ type: "module", content: bundle.find(x => x.type === "chunk").code });
  if (errors.length) assert.fail(errors.join(", "));
  await page.waitForFunction(() => !!window.show);
  const show = props => page.evaluate(args => window.show(...args), [name, props]);
  await show(options);
  const slot = id => page.locator('[data-slot="' + id + '"]');
  const button = text => page.getByRole("button", { name: text, exact: true });
  const events = () => page.evaluate(() => window.events);
  return { page, show, slot, button, events, press: key => page.keyboard.press(key) };
}

const focused = locator => locator.evaluate(node => document.activeElement === node);
async function select(locator) {
  return locator.evaluate(node => {
    const range = document.createRange();
    range.selectNodeContents(node);
    getSelection().removeAllRanges();
    getSelection().addRange(range);
    return getSelection().toString();
  });
}
async function exportsAllowed(locator) {
  return locator.evaluate(target => ["copy", "cut", "dragstart"].map(type =>
    target.dispatchEvent(new Event(type, { bubbles: true, cancelable: true }))));
}

for (const controlled of [false, true]) test("S1/S2 trace siblings, keys, retention and immediate unmount, controlled=" + controlled, async t => {
  const props = { controlled, access: "public" };
  const { show, page, button, slot, events, press } = await scene(t, "trace", { ...props, empty: true });
  const trigger = slot("ai-trace-trigger");
  assert.equal(await trigger.count(), 0);
  await show(props);
  assert.equal(await trigger.locator("button,a,input,[tabindex]").count(), 0);
  assert.equal(await slot("ai-trace-header").locator(":scope > [data-slot=ai-trace-actions]").count(), 1);
  await trigger.focus();
  await press("Enter");
  await page.locator("#detail").fill("retained");
  await button("menu").click();
  await button("inside-menu").click();
  await press("Escape");
  await trigger.focus();
  await press("Space");
  assert.equal(await focused(trigger), true);
  assert.deepEqual(await events(), [true, false]);
  assert.equal(await page.locator("#detail").inputValue(), "retained");
  await show({ controlled, access: "sensitive" });
  assert.equal(await page.locator("#detail").count(), 0);
  await trigger.click();
  await button("source").click();
  await button("inside-source").focus();
  await select(button("inside-source"));
  await show({ controlled, access: "revoked" });
  assert.equal(await page.evaluate(() => getSelection().toString()), "");
  assert.equal(await slot("ai-evidence-popover").count(), 0);
  assert.equal(await page.locator("#detail").count(), 0);
  assert.doesNotMatch(await page.locator("body").textContent(), /source|summary|heading/);
  await show({ ...props, scope: "new", version: "one" });
  assert.doesNotMatch(await page.locator("body").ariaSnapshot(), /source|summary|heading/);
  await show({ ...props, scope: "new", version: "new" });
  assert.equal(await page.locator("#detail").inputValue(), "");
  await page.setViewportSize({ width: 390, height: 844 });
  assert.equal(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth), true);
});

test("T1 switching versions clears the Portal and selection, then rechecks native exports", async t => {
  const { page, slot, button, show, events } = await scene(t, "branch");
  const body = slot("ai-message-body");
  await button("menu-A").click();
  await button("inside-menu-A").focus();
  assert.equal(await select(body), "body-A");
  assert.deepEqual(await exportsAllowed(body), [true, true, true]);
  await button("下一版本").evaluate(el => el.click());
  assert.deepEqual(await events(), ["B"]);
  await show({ value: "B" });
  assert.equal(await page.evaluate(() => getSelection().toString()), "");
  assert.equal(await slot("ai-evidence-popover").count(), 0);
  assert.doesNotMatch(await page.locator("main").textContent(), /-[ABC]/);
  await show({ value: "B", access: "sensitive" });
  await select(body);
  assert.deepEqual(await exportsAllowed(body), [false, false, false]);
  await show({ value: "C", scope: "two", version: "one" });
  assert.doesNotMatch(await page.locator("main").textContent(), /-[ABC]/);
  await show({ value: "C", scope: "two" });
  assert.match(await page.locator("main").textContent(), /file-C.*body-C.*menu-C.*meta-C.*ask-C/);
  await select(slot("ai-version-boundary"));
  assert.deepEqual(await exportsAllowed(body), [false, false, false]);
  const prev = button("上一版本");
  await prev.focus();
  await show({ value: "B", scope: "two" });
  assert.equal(await focused(prev), true);
  await show({ value: "C", scope: "two" });
  assert.equal(await select(body), "body-C");
  assert.deepEqual(await exportsAllowed(body), [true, true, true]);
});

for (const mode of ["keep", "remove", "all"]) test("T2 source revocation with focus fallback: " + mode, async t => {
  const { page, show, button, press, slot } = await scene(t, "sources", { keep: mode === "keep" });
  await button("secret").click();
  await button("inside-secret").focus();
  await select(button("inside-secret"));
  await show({ access: "revoked", all: mode === "all" });
  assert.equal(await slot("ai-evidence-popover").count(), 0);
  assert.equal(await page.evaluate(() => getSelection().toString()), "");
  const target = mode === "all" ? page.locator("#draft") : mode === "keep" ? page.locator("#survivor") : slot("ai-sources-bar");
  assert.equal(await focused(target), true);
  await press("Tab");
  assert.equal(await page.evaluate(() => document.activeElement === document.body), false);
  await show({ scope: "two", version: "one" });
  assert.doesNotMatch(await page.locator("body").textContent(), /secret/);
  assert.equal(await page.locator("#draft").inputValue(), "untouched");
});

test("T2 retain the same authorized trigger when only its preview expires", async t => {
  const { page, button, slot, press, show } = await scene(t, "linked", { version: "one" });
  const trigger = button("目录项");
  const node = await trigger.elementHandle();
  await trigger.click();
  const text = button("已核实片段");
  await text.focus();
  await select(text);
  await show({ access: "revoked" });
  assert.equal(await slot("ai-evidence-popover").count(), 0);
  assert.equal(await node.evaluate(el => el.isConnected && el === document.activeElement), true);
  assert.equal(await page.evaluate(() => getSelection().toString()), "");
  await press("Tab");
  assert.equal(await focused(page.locator("#continue")), true);
  await show({ scope: "two", version: "one" });
  assert.doesNotMatch(await page.locator("body").ariaSnapshot(), /已核实片段/);
});

test("S3 independent approval actions, failed and uncertain receipts", async t => {
  const { show, button, slot, page, events } = await scene(t, "approval", { state: "pending" });
  for (const name of ["批准", "拒绝"]) {
    await show({ state: "pending" });
    const action = button(name);
    assert.equal(await action.evaluate(el => !!el.closest("[data-slot=ai-trace-trigger]")), false);
    await action.click();
    await show({ state: "approved" });
    assert.doesNotMatch(await page.locator("main").textContent(), /已完成/);
  }
  await show({ state: "failed" });
  await button("重试").click();
  await show({ state: "uncertain" });
  await button("核对回执").click();
  assert.deepEqual(await events(), ["yes", "no", "retry", "check"]);
  await show({ state: "approved", tool: true });
  assert.equal(await slot("ai-tool").count(), 1);
  await show({ state: "pending", access: "revoked" });
  assert.equal(await page.locator("main button").count(), 0);
});

test("S4 controlled drafts, Enter isolation, pending lock, failure, back, cancel and stale completion", async t => {
  const { page, button, events, show, press } = await scene(t, "quiz");
  const input = page.locator("main input:not([type=radio]):visible");
  assert.equal(await focused(page.locator("h3")), true);
  await page.getByRole("radio").click();
  await input.fill("补充班级");
  await press("Enter");
  await button("下一题").click();
  await input.fill("数学");
  await button("上一题").click();
  assert.equal(await input.inputValue(), "补充班级");
  await button("下一题").click();
  assert.equal(await input.inputValue(), "数学");
  assert.deepEqual(await events(), []);
  const confirm = button("确认");
  await confirm.evaluate(el => { el.click(); el.click(); });
  assert.equal(await confirm.isDisabled(), true);
  assert.equal((await events()).length, 1);
  await page.evaluate(() => window.finish(false));
  await page.getByRole("alert").waitFor();
  assert.equal(await focused(input), true);
  assert.equal(await input.inputValue(), "数学");
  await confirm.click();
  await show({ scope: "second" });
  await page.evaluate(() => window.finish(true));
  assert.equal(await input.inputValue(), "");
  await input.fill("临时");
  await button("取消").click();
  assert.equal(await input.inputValue(), "");
  await input.fill("清除");
  await button("另起话题").click();
  assert.equal(await input.inputValue(), "");
  await input.fill("二班");
  await button("下一题").click();
  await input.fill("物理");
  await confirm.click();
  await page.evaluate(() => window.finish(true));
  await show({ access: "revoked", scope: "second" });
  assert.equal(await input.count(), 0);
  assert.equal(await focused(page.locator("#draft")), true);
  assert.deepEqual((await events()).map(x => typeof x === "string" ? x : x[0]),
    ["send", "error", "send", "cancel", "new", "send", "confirmed-second"]);
});

test("S5 tabs, changing stages, speech deduplication, terminal watermark and a new attempt", async t => {
  const { page, slot, show } = await scene(t, "steps", { motionState: "thinking", revision: 1 });
  const live = page.locator('[aria-live="polite"]');
  assert.equal(await live.count(), 1);
  assert.equal(await slot("ai-motion-matrix").count(), 1);
  assert.equal(await page.getByRole("status").count(), 0);
  assert.equal(await page.getByRole("tab").count(), 2);
  await page.getByRole("tab", { name: "执行计划" }).click();
  await page.getByText("已登记步骤").waitFor();
  await live.evaluate(node => {
    window.speech = [];
    new MutationObserver(() => window.speech.push(node.textContent)).observe(node, { childList: true, characterData: true, subtree: true });
  });
  for (const [i, motionState] of ["thinking", "retrieving", "analyzing", "generating"].entries()) {
    await show({ motionState, revision: i + 2 });
    await show({ motionState, duration: "1.2 s", revision: i + 2 });
  }
  await show({ state: "idle", awaitingHuman: "input", revision: 6 });
  await show({ state: "running", motionState: "generating", revision: 5 });
  assert.equal(await live.innerText(), "等待补充");
  await show({ state: "completed", motionState: "generating", revision: 7 });
  await show({ state: "running", motionState: "generating", revision: 5 });
  assert.equal(await live.innerText(), "已完成");
  assert.equal(await slot("ai-motion-matrix").getAttribute("data-state"), "completed");
  assert.deepEqual(await page.evaluate(() => window.speech), ["检索中", "分析中", "生成中", "等待补充", "已完成"]);
  await show({ scope: "next", motionState: "retrieving", announcement: "off" });
  assert.equal(await live.count(), 0);
  assert.equal(await slot("ai-motion-matrix").getAttribute("data-state"), "retrieving");
});

test("Input keeps one focus ring, a distinct error border and a disabled field out of focus", async t => {
  const { page, slot, show, press } = await scene(t, "input");
  const input = slot("input");
  const control = slot("input-control");
  await page.locator("#draft").focus();
  await press("Tab");
  assert.ok(await focused(input));
  await control.evaluate(el => Promise.all(el.getAnimations().map(animation => animation.finished)));
  const normal = await control.evaluate(el => {
    const css = getComputedStyle(el);
    return { border: css.borderColor, shadows: css.boxShadow, width: css.getPropertyValue("--ole-border-focus-ring-width").trim() };
  });
  assert.equal(normal.border, "rgba(0, 0, 0, 0)");
  assert.deepEqual(normal.shadows.match(/0px 0px 0px [1-9]\d*px/g), ["0px 0px 0px " + normal.width]);
  assert.equal(await input.evaluate(el => getComputedStyle(el).boxShadow), "none");
  await show({ invalid: true });
  const errorBorder = await control.evaluate(el => getComputedStyle(el).borderColor);
  assert.notEqual(errorBorder, normal.border);
  await press("Tab");
  assert.equal(await control.evaluate(el => getComputedStyle(el).borderColor), errorBorder);
  await show({ disabled: true });
  await press("Shift+Tab");
  assert.ok(await focused(page.locator("#draft")));
});

test("Checkpoint changes only its action label and keeps the original turn", async t => {
  const { button, events, show } = await scene(t, "checkpoint");
  await button("恢复到此处").waitFor();
  await show({ actionLabel: "从这里新开对话" });
  assert.equal(await button("恢复到此处").count(), 0);
  await button("从这里新开对话").click();
  assert.deepEqual(await events(), ["t2"]);
});

test("Context discards a preview across controlled panel and disabled transitions", async t => {
  const { page, button, show, slot, events } = await scene(t, "context");
  const trigger = button("用量与额度");
  const preview = slot("ai-context");
  for (const change of [{ panelOpen: true }, { disabled: true }]) {
    await trigger.hover();
    await preview.waitFor();
    await show(change);
    await preview.waitFor({ state: "detached" });
    if (change.panelOpen) await slot("agent-composer-usage-content").waitFor();
    else assert.ok(await trigger.isDisabled());
    // Let Chrome update hit testing while the pointer stays over the button.
    await page.evaluate(() => new Promise(done => requestAnimationFrame(() => requestAnimationFrame(done))));
    await show({});
    await slot("agent-composer-usage-content").waitFor({ state: "hidden" });
    await page.waitForTimeout(250);
    assert.equal(await preview.count(), 0);
    await page.mouse.move(0, 0);
  }
  await show({ readOnly: true });
  await page.keyboard.press("Tab");
  await trigger.focus();
  await preview.waitFor();
  await trigger.click();
  await preview.waitFor({ state: "detached" });
  assert.deepEqual(await events(), [true]);
});

test("#88 touch selects exactly turns 2 and 4 on a dense rail", async t => {
  const { page, events } = await scene(t, "rail", { count: 45 }, "light", 1600, true);
  const ticks = page.locator("nav button");
  await ticks.first().waitFor();
  assert.ok(await page.evaluate(() => matchMedia("(pointer: coarse)").matches));
  for (const index of [1, 3]) {
    const box = await ticks.nth(index).boundingBox();
    assert.equal(box.height, 10);
    await page.touchscreen.tap(box.x + box.width / 2, box.y + box.height / 2);
    assert.equal(await ticks.nth(index).getAttribute("aria-current"), "location");
  }
  assert.deepEqual(await events(), [["navigate", "1"], ["navigate", "3"]]);
});

async function rail(t, theme, width, side) {
  const handles = await scene(t, "rail", { side }, theme, width);
  const { page, slot } = handles;
  await page.setViewportSize({ width, height: 800 });
  const ticks = page.locator("nav button");
  await ticks.first().waitFor();
  await page.waitForFunction(() => document.querySelector("nav button:last-of-type")?.getAttribute("aria-current") === "location");
  const widths = () => slot("ai-thread-tick").evaluateAll(nodes => nodes.map(node => Math.round(node.getBoundingClientRect().width)));
  return { ...handles, show: props => handles.show({ side, ...props }), ticks, widths, card: slot("ai-thread-preview"), mark: slot("ai-thread-bookmark") };
}

for (const [theme, width, side] of [
  ["light", 1600], ["light", 1600, "right"], ["dark", 1200], ["dark", 1200, "right"],
]) {
  test("#88 " + (side ?? "default left") + " rail, mirrored bridge, full lines and bookmark revocation in " + theme, async t => {
    const { page, slot, show, events, widths, ticks, card, mark } = await rail(t, theme, width, side);
    const current = page.locator('[aria-current=location]');
    assert.equal(await current.count(), 1);
    const before = await current.getAttribute("aria-label");
    const mid = ticks.nth(5);
    assert.deepEqual(await widths(), Array(11).fill(6));
    assert.equal(await current.locator("[data-lit]").count(), 1);
    assert.equal(await current.locator("[data-lit]").evaluate(el => el.getBoundingClientRect().height), 2);
    const original = await mid.boundingBox();
    await mid.hover();
    await mark.waitFor();
    assert.deepEqual(await widths(), [9, 11, 16, 22, 26, 28, 26, 22, 16, 11, 9]);
    assert.equal(await ticks.locator("[data-lit]").count(), 1);
    assert.equal(await mid.locator("[data-lit]").count(), 1);
    assert.equal(await current.getAttribute("aria-label"), before);
    assert.deepEqual(await mid.boundingBox(), original);
    assert.equal(original.width, 40);
    assert.equal(original.height, 10);
    assert.doesNotMatch(await card.textContent(), /\*\*|invalid|\\|#/);
    assert.equal(await slot("ai-thread-tick").first().evaluate(el => getComputedStyle(el).transitionDuration), "0s");
    assert.equal(await mid.getAttribute("aria-controls"), await card.getAttribute("id"));
    assert.equal(await card.getAttribute("role"), "dialog");
    const popup = await card.boundingBox();
    assert.ok(Math.abs(popup.y + popup.height / 2 - original.y - original.height / 2) <= 1,
      JSON.stringify({ popup, original }));
    const left = side !== "right";
    const host = await slot("ai-thread-outline").evaluate(nav => nav.parentElement.getBoundingClientRect().toJSON());
    assert.equal(left ? original.x - host.left : host.right - original.x - original.width, 16);
    const edge = left ? "left" : "right";
    const ends = await slot("ai-thread-tick").evaluateAll(nodes => nodes.map(el => el.getBoundingClientRect().toJSON()));
    assert.ok(ends.every(rect => rect[edge] === (left ? original.x : original.x + original.width)), edge);
    assert.equal(left ? popup.x - original.x - original.width : original.x - popup.x - popup.width, 4);
    assert.equal(await slot("ai-thread-reply").evaluate(el => el.clientHeight / parseFloat(getComputedStyle(el).lineHeight)), 3);
    await page.mouse.move(left ? popup.x + 6 : popup.x + popup.width - 6, popup.y + popup.height * .66, { steps: 14 });
    await page.waitForTimeout(160);
    assert.equal(await card.isVisible(), true);
    assert.equal(await mid.getAttribute("aria-controls"), await card.getAttribute("id"));
    await mark.click();
    assert.deepEqual(await events(), [["bookmark", "5", true]]);
    assert.equal(await mark.getAttribute("aria-pressed"), "false");
    await show({ pending: true });
    await mark.evaluate(el => el.click());
    assert.deepEqual(await events(), [["bookmark", "5", true]]);
    await show({ pressed: true });
    assert.equal(await mark.getAttribute("aria-pressed"), "true");
    if (process.env.OLE_WAVE_A_EVIDENCE) await page.screenshot({ path: process.env.OLE_WAVE_A_EVIDENCE + "/outline-" + theme + ".png" });
    await mark.focus();
    await select(slot("ai-thread-reply"));
    await show({ restricted: 5 });
    assert.equal(await page.evaluate(() => getSelection().toString()), "");
    assert.equal(await card.count(), 0);
    assert.equal(await focused(mid), true);
    assert.doesNotMatch(await mid.getAttribute("aria-label"), /提问/);
    await show({ stale: 5, loading: true });
    assert.equal(await mark.count(), 0);
    assert.equal(await card.count(), 0);
    await show({ bookmark: false });
    await ticks.nth(2).hover();
    await card.waitFor();
    assert.equal(await mark.count(), 0);
    await page.setViewportSize({ width: 390, height: 844 });
    await page.locator("nav").waitFor({ state: "hidden" });
    assert.equal(await card.count(), 0);
    await show({ count: 2 });
    assert.equal(await ticks.count(), 0);
  });
}

for (const side of ["left", "right"]) {
  test("#88 RTL host and outer-edge entry then vertical sweep on the " + side, async t => {
    const { page, slot, ticks, card } = await rail(t, "dark", 1440, side);
    const nav = slot("ai-thread-outline");
    const host = await nav.evaluate(el => {
      el.parentElement.dir = "rtl";
      return el.parentElement.getBoundingClientRect().toJSON();
    });
    const box = await nav.boundingBox();
    const left = side === "left";
    assert.equal(left ? box.x - host.left : host.right - box.x - box.width, 16);
    const x = offset => box.x + (left ? offset : box.width - offset);
    const y = box.y + 55;
    await page.mouse.move(x(2), y);
    await card.waitFor();
    const popup = await card.boundingBox();
    assert.equal(left ? popup.x - x(40) : x(40) - popup.x - popup.width, 4);
    await page.mouse.move(x(30), y);
    for (const i of [6, 7, 6, 5, 4]) {
      await page.mouse.move(x(30), box.y + 10 * i + 5);
      const row = ticks.nth(i);
      assert.equal(await row.locator("[data-lit]").count(), 1);
      assert.equal(await row.getAttribute("aria-controls"), await card.getAttribute("id"));
    }
  });
}

for (const [state, escape] of [["restricted", false], ["stale", false], ["restricted", true], ["readable", true]]) {
  test("#88 keyboard focus after hover " + (escape ? "Escape" : "exit") + " on " + state, async t => {
    const { page, show, ticks, press, card, widths } = await rail(t, "light", 1440);
    if (state !== "readable") await show({ [state]: 2 });
    const key = ticks.nth(2);
    await ticks.nth(1).focus();
    await press("ArrowDown");
    assert.ok(await focused(key));
    if (state !== "readable") assert.equal(await card.count(), 0);
    await ticks.nth(5).hover();
    await ticks.nth(5).and(page.locator("[aria-expanded=true]")).waitFor();
    if (escape) await press("Escape");
    else await page.mouse.move(5, 5);
    await card.waitFor({ state: "detached" });
    await page.evaluate(() => new Promise(done => requestAnimationFrame(() => requestAnimationFrame(done))));
    assert.ok(await focused(key));
    assert.equal(await key.locator("[data-lit]").count(), 1);
    assert.equal((await widths())[2], 28);
    assert.equal(await card.count(), 0);
    await page.mouse.move(5, 5);
    await press("ArrowDown");
    await ticks.nth(3).and(page.locator("[aria-expanded=true]")).waitFor();
  });
}

test("#88 keyboard, skeleton hydration, focus return and short penultimate intent", async t => {
  const { page, slot, events, show, ticks, widths, mark, card, press } = await rail(t, "light", 1600);
  await show({ loading: true });
  await ticks.nth(5).focus();
  await press("Home");
  await card.waitFor();
  assert.deepEqual((await widths()).slice(0, 5), [28, 26, 22, 16, 11]);
  assert.equal(await card.locator("[data-slot=skeleton]").count(), 4);
  assert.ok(await card.locator("[data-slot=skeleton]").evaluateAll(nodes =>
    nodes.every(el => getComputedStyle(el).animationName === "none")));
  const loading = await card.boundingBox();
  await show({});
  await mark.waitFor();
  assert.deepEqual(await card.boundingBox(), loading);
  await press("Tab");
  assert.equal(await focused(mark), true);
  await press("Space");
  await press("Shift+Tab");
  assert.equal(await focused(ticks.first()), true);
  await press("End");
  await mark.waitFor();
  assert.deepEqual((await widths()).slice(-5), [11, 16, 22, 26, 28]);
  await press("Tab");
  await press("Escape");
  await card.waitFor({ state: "detached" });
  assert.equal(await focused(ticks.last()), true);
  await press("ArrowUp");
  await press("Enter");
  await page.waitForTimeout(380);
  assert.equal(await ticks.nth(9).getAttribute("aria-current"), "location");
  assert.deepEqual(await events(), [["bookmark", "0", true], ["navigate", "9"]]);
  await slot("message-scroller-viewport").dispatchEvent("wheel");
  await page.waitForFunction(() => document.querySelector("nav button:last-of-type[aria-current]")?.getAttribute("aria-label").startsWith("第 11 轮"));
});

test("#88 pointer departure, normal motion, viewport clamp and keyboard exit", async t => {
  const { page, slot, show, ticks, widths, card, mark, press } = await rail(t, "light", 1440);
  await page.emulateMedia({ reducedMotion: "no-preference" });
  await ticks.first().hover();
  await card.waitFor();
  const tick = slot("ai-thread-tick").first();
  assert.notEqual(await tick.evaluate(el => getComputedStyle(el).transitionDuration), "0s");
  await page.waitForFunction(() => document.querySelector("[data-slot=ai-thread-tick]").offsetWidth === 28);
  await page.mouse.move(10, 10);
  await card.waitFor({ state: "detached" });
  await page.waitForFunction(() => [...document.querySelectorAll("[data-slot=ai-thread-tick]")]
    .every(el => el.getBoundingClientRect().width === 6 && el.getBoundingClientRect().height === 2));
  assert.deepEqual(await widths(), Array(11).fill(6));
  assert.equal(await ticks.last().locator("[data-lit]").count(), 1);
  await page.emulateMedia({ reducedMotion: "reduce" });
  await show({ height: 160 });
  await page.setViewportSize({ width: 1440, height: 156 });
  await ticks.last().evaluate(el => el.focus({ preventScroll: true }));
  await press("Home");
  await card.waitFor();
  const reply = slot("ai-thread-reply");
  assert.equal(await reply.evaluate(el => el.clientHeight / parseFloat(getComputedStyle(el).lineHeight)), 2);
  const bounds = await card.boundingBox();
  assert.ok(bounds.y >= 0 && bounds.y + bounds.height <= 156);
  await page.setViewportSize({ width: 1440, height: 800 });
  await press("Tab");
  assert.equal(await focused(mark), true);
  await press("Tab");
  assert.equal(await focused(page.locator("#after")), true);
  await card.waitFor({ state: "detached" });
});

test("T1 external editor, mixed ranges in both directions, attachments and Portal", async t => {
  const { page, show, slot, button } = await scene(t, "branch");
  const draft = page.locator("#draft");
  await draft.evaluate(el => { el.focus(); el.setSelectionRange(1, 4); });
  await show({ value: "B" });
  assert.deepEqual(await draft.evaluate(el => [document.activeElement === el, el.selectionStart, el.selectionEnd]), [true, 1, 4]);
  assert.deepEqual(await exportsAllowed(draft), [true, true, true]);
  await page.evaluate(() => {
    const el = document.createElement("div");
    el.contentEditable = "true"; el.id = "editor"; el.textContent = "outside";
    document.body.prepend(el);
  });
  const editor = page.locator("#editor");
  await select(editor);
  await show({ value: "C" });
  assert.equal(await page.evaluate(() => getSelection().toString()), "outside");
  const body = slot("ai-message-body");
  for (const reverse of [true, false]) {
    await body.evaluate((el, backwards) => {
      const a = document.getElementById("editor").firstChild, b = el.firstChild;
      getSelection().setBaseAndExtent(...(backwards ? [b, 2, a, 1] : [a, 1, b, 2]));
    }, reverse);
    assert.deepEqual(await exportsAllowed(editor), [false, false, false]);
    assert.deepEqual(await exportsAllowed(body), [false, false, false]);
  }
  await select(body);
  assert.deepEqual(await exportsAllowed(button("ask-C")), [false, false, false]);
  await show({ value: "B", access: "sensitive" });
  await button("menu-B").click();
  const inside = button("inside-menu-B");
  await inside.focus();
  await select(inside);
  assert.deepEqual(await exportsAllowed(inside), [false, false, false]);
  assert.deepEqual(await exportsAllowed(page.locator("body")), [false, false, false]);
  await show({ value: "A" });
  assert.equal(await page.evaluate(() => getSelection().toString()), "");
  assert.equal(await focused(button("下一版本")), true);
});

test("T1 standalone metadata is protected and version controls retain focus", async t => {
  const { page, button, show } = await scene(t, "standalone");
  const info = page.locator("#meta");
  await select(info);
  assert.deepEqual(await exportsAllowed(info), [false, false, false]);
  await button("上一版本").focus();
  await show({ value: "B" });
  assert.ok(await focused(button("上一版本")));
});

test("T2 external handle and its trigger disappear together, clearing the cross-Portal range", async t => {
  const { page, button, slot, show } = await scene(t, "linked");
  await button("目录项").click();
  const inside = button("已核实片段");
  await inside.focus();
  await inside.evaluate(el => getSelection().setBaseAndExtent(document.querySelector("#continue").firstChild, 0, el.firstChild, 2));
  assert.ok(await page.evaluate(() => getSelection().toString().length));
  await show({ access: "revoked", removed: true });
  assert.equal(await slot("ai-evidence-popover").count(), 0);
  assert.equal(await page.evaluate(() => getSelection().toString()), "");
  assert.ok(await focused(page.locator("#draft")));
  await show({ scope: "new" });
  assert.equal(await slot("ai-evidence-popover").count(), 0);
});

test("T2 only the preview expires, keeping the authorized inline trigger", async t => {
  const { page, button, show } = await scene(t, "citation");
  const trigger = button("索引");
  const node = await trigger.elementHandle();
  await trigger.click();
  await button("打开引用").focus();
  await show({ expired: true });
  assert.ok(await node.evaluate(el => document.activeElement === el && el.isConnected));
  assert.equal(await page.getByText("片段").count(), 0);
  await show({});
  assert.equal(await page.getByText("片段").count(), 0);
});

test("T2 scoped array moves focus locally, then returns to the host on whole-bar revocation", async t => {
  const { page, button, slot, show } = await scene(t, "array");
  await button("来源甲").focus();
  await show({ first: "revoked" });
  assert.ok(await focused(slot("ai-sources-bar")));
  await button("来源乙").focus();
  await show({ access: "revoked" });
  assert.ok(await focused(page.locator("#draft")));
});

test("S4 repeated synchronous failures refocus an editable field without stealing on inactive cleanup", async t => {
  const { page, button, show, events } = await scene(t, "retry");
  await show({ access: "revoked" });
  assert.ok(await focused(page.locator("body")));
  await show({});
  for (let i = 0; i < 2; i++) {
    await button("确认").click();
    assert.ok(await focused(page.locator("main input:visible")));
  }
  assert.deepEqual(await events(), ["try", "try"]);
});

test("S5 stale frames preserve the controlled view, revocation drops details but not the terminal watermark", async t => {
  const { show, slot, page } = await scene(t, "steps", { state: "completed", open: true, revision: 7 });
  const trigger = slot("ai-trace-trigger").first();
  await trigger.focus();
  await show({ state: "running", revision: 5 });
  assert.equal(await trigger.getAttribute("aria-expanded"), "true");
  assert.ok(await focused(trigger));
  await show({ state: "running", access: "unavailable", revision: 5 });
  assert.equal(await page.locator("[aria-live]").count(), 0);
  await show({ state: "running", revision: 6 });
  assert.equal(await slot("ai-motion-matrix").count(), 0);
  await show({ state: "error", revision: 8 });
  assert.equal(await slot("ai-execution-trace").getAttribute("data-state"), "error");
  await show({ state: "running", scope: "retry", revision: 1 });
  assert.equal(await slot("ai-execution-trace").getAttribute("data-state"), "running");
});

test("#88 keyboard focus survives bookmark removal and a stationary pointer cannot reopen after scope change", async t => {
  const { page, show, ticks, press, card, mark } = await rail(t, "dark", 1200);
  const tick = ticks.nth(4);
  await tick.hover();
  await mark.waitFor();
  await tick.focus();
  await press("Tab");
  assert.ok(await focused(mark));
  await show({ bookmark: false });
  assert.ok(await focused(tick));
  assert.equal(await mark.count(), 0);
  await press("ArrowDown");
  await show({});
  await mark.waitFor();
  await press("Tab");
  assert.ok(await focused(mark));
  await page.evaluate(() => { window.show("rail", { restricted: 5 }); window.show("rail", { scope: "new", stale: 5 }); });
  await page.waitForTimeout(400);
  assert.equal(await card.count(), 0);
  assert.doesNotMatch(await ticks.nth(5).getAttribute("aria-label"), /提问 5/);
});

test("S2 retained public input survives collapse but an open source Portal cannot survive it", async t => {
  const { button, slot, page } = await scene(t, "trace", { access: "public" });
  await slot("ai-trace-trigger").click();
  await page.locator("#detail").fill("draft");
  await button("source").click();
  await button("inside-source").focus();
  await slot("ai-trace-trigger").evaluate(el => el.click());
  assert.equal(await slot("ai-evidence-popover").count(), 0);
  assert.equal(await page.locator("#detail").inputValue(), "draft");
  await slot("ai-trace-trigger").click();
  assert.equal(await slot("ai-evidence-popover").count(), 0);
});

test("#88 hover-only Escape leaves the composer selection intact, reordered anchors resolve by ID", async t => {
  const { page, ticks, mark, card, press, show } = await rail(t, "light", 1600);
  const draft = page.locator("#draft");
  await draft.evaluate(el => { el.focus(); el.setSelectionRange(1, 4); });
  await ticks.nth(3).hover();
  await card.waitFor();
  await press("Escape");
  await card.waitFor({ state: "detached" });
  assert.deepEqual(await draft.evaluate(el => [document.activeElement === el, el.selectionStart, el.selectionEnd]), [true, 1, 4]);
  await ticks.nth(4).focus();
  await press("ArrowUp");
  await mark.waitFor();
  await press("Tab");
  assert.ok(await focused(mark));
  await show({ reverse: true });
  await press("Shift+Tab");
  assert.ok(await focused(ticks.nth(7)));
  assert.equal(await ticks.nth(7).locator("[data-lit]").count(), 1);
  await press("Tab");
  await press("Escape");
  assert.ok(await focused(ticks.nth(7)));
  await card.waitFor({ state: "detached" });
});

test("S5 a late frame cannot replace a custom live label or announce it again", async t => {
  const { page, show } = await scene(t, "steps", { state: "running", revision: 7, status: "准备素材" });
  const live = page.locator('[aria-live="polite"]');
  await live.evaluate(node => {
    window.speech = [];
    new MutationObserver(() => window.speech.push(node.textContent)).observe(node, { childList: true, subtree: true, characterData: true });
  });
  await show({ state: "running", status: "旧阶段", revision: 5 });
  assert.equal(await live.innerText(), "准备素材");
  assert.deepEqual(await page.evaluate(() => window.speech), []);
});

test("T2 an unmounted hover delay cannot reopen a source after projection turnover", async t => {
  const { button, show, slot, page } = await scene(t, "sources", { hover: true });
  await button("secret").hover();
  await show({ access: "revoked", hover: true });
  await page.mouse.move(1, 1);
  await show({ scope: "two", version: "one", hover: true });
  await page.waitForTimeout(280);
  assert.equal(await slot("ai-evidence-popover").count(), 0);
  await show({ scope: "two", hover: true });
  await page.waitForTimeout(220);
  assert.equal(await slot("ai-evidence-popover").count(), 0);
  await button("secret").hover();
  await button("inside-secret").waitFor();
});

test("S5 host controls remain live while the incoming payload is stale", async t => {
  const { page, show, slot, events } = await scene(t, "steps", { state: "completed", open: true, revision: 9 });
  const current = { state: "running", motionState: "generating", revision: 4, open: false, announcement: "off" };
  await show(current);
  const toggle = slot("ai-trace-trigger").first();
  assert.equal(await toggle.getAttribute("aria-expanded"), "false");
  assert.equal(await slot("ai-execution-trace").getAttribute("data-state"), "completed");
  assert.equal(await page.locator('[aria-live="polite"]').count(), 0);
  await toggle.click();
  assert.deepEqual(await events(), [[4, true]]);
  await show({ ...current, open: true });
  assert.equal(await toggle.getAttribute("aria-expanded"), "true");
  assert.equal(await slot("ai-motion-matrix").getAttribute("data-state"), "completed");
});

test("T2 standalone inline disabled while the preview owns focus returns to the host", async t => {
  const { page, show, button } = await scene(t, "citation");
  await button("索引").click();
  await button("打开引用").focus();
  await show({ disabled: true });
  assert.equal(await page.getByText("片段").count(), 0);
  assert.ok(await focused(page.locator("#draft")));
});
