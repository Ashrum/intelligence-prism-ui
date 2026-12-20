import assert from "node:assert/strict";
import { read, run, scene, settle, slot, visit } from "./gallery-browser.mjs";

function controls(page) {
  const index = slot(page, "ai-thread-outline"), ticks = index.locator("button");
  const card = slot(page, "ai-thread-preview"), mark = slot(card, "ai-thread-bookmark");
  const viewport = slot(page, "message-scroller-viewport"), content = slot(page, "message-scroller-content");
  const current = index.locator("[aria-current=location]");
  const widths = () => slot(index, "ai-thread-tick").evaluateAll(nodes => nodes.map(el => el.getBoundingClientRect().width));
  const counters = () => page.locator("[data-outline-session]").evaluate(el => {
    const { navigations, bookmarkRequests, saved } = el.dataset;
    return [+navigations, +bookmarkRequests, +saved];
  });
  const mode = async name => {
    await scene(page).getByRole("combobox", { name: "预览条件" }).click();
    await page.getByRole("option", { name, exact: true }).click();
    await settle(page);
  };
  const center = async () => {
    await viewport.evaluate(el => el.scrollIntoView({ block: "center", behavior: "instant" }));
    await settle(page);
  };
  return { index, ticks, current, widths, card, mark, viewport, content, counters, mode, center };
}
const focused = el => el.evaluate(node => node.matches(":focus"));
const press = (page, key) => page.keyboard.press(key);
function assertWave(widths, peak) {
  for (const [index, actual] of widths.entries()) {
    const expected = 6 + 22 * Math.exp(-0.5 * ((index - peak) / 2.4) ** 2);
    assert.ok(Math.abs(actual - expected) <= 1 / 64, JSON.stringify({ index, actual, expected, peak }));
  }
}

async function measure(card, viewport) {
  const rect = await card.boundingBox();
  const root = await viewport.boundingBox();
  const { width, height } = card.page().viewportSize();
  assert.ok(rect.x >= Math.max(0, root.x)-1 && rect.y >= Math.max(0, root.y)-1 &&
    rect.x + rect.width <= Math.min(width, root.x + root.width)+1 &&
    rect.y + rect.height <= Math.min(height, root.y + root.height)+1, JSON.stringify({ rect, root, width, height }));
  const typography = await card.evaluate(node => {
    const question = node.querySelector("[data-slot=ai-thread-question]"), reply = node.querySelector("[data-slot=ai-thread-reply]");
    const title = getComputedStyle(question), answer = getComputedStyle(reply);
    return { lines: reply.getBoundingClientRect().height / parseFloat(answer.lineHeight), limit: +answer.webkitLineClamp,
      clipped: reply.scrollHeight > reply.clientHeight, titleSingle: title.whiteSpace === "nowrap" && title.textOverflow === "ellipsis",
      titleClipped: question.scrollWidth > question.clientWidth, overflow: node.scrollWidth-node.clientWidth };
  });
  assert.ok(typography.titleSingle && [2,3].includes(typography.limit) && typography.lines <= typography.limit &&
    Number.isInteger(typography.lines) && typography.overflow === 0, JSON.stringify(typography));
  return { rect, root, typography };
}

async function geometry({ page, width, shot }) {
  const { index, ticks, current, widths, card, mark, viewport, content, center, counters } = controls(page);
  const row = await visit(page, "ai-thread-outline", "conversation");
  await center();
  if (width === 390) {
    assert.ok(!await index.isVisible());
    assert.equal(await card.count(), 0);
    return [{ ...row, scenario: "窄屏无空间", screenshot: await shot("narrow") }];
  }
  await ticks.first().waitFor();
  const results = [];
  const motion = width === 1920;
  if (motion) await page.emulateMedia({ reducedMotion: "no-preference" });
  const stationary = await widths();
  assert.equal(stationary.length, 9);
  assert.deepEqual(stationary, Array(9).fill(6));
  const transition = await slot(index, "ai-thread-tick").first().evaluate(el => getComputedStyle(el).transitionDuration);
  assert.equal(transition === "0s", !motion);
  const before = await current.getAttribute("aria-label"), body = await content.boundingBox();
  for (const method of ["pointer","key"]) {
    for (const i of [0,4,8]) {
      const tick = ticks.nth(i), initial = await tick.boundingBox();
      assert.deepEqual([initial.width,initial.height], [40,10]);
      if (method === "pointer") {
        await page.mouse.move(initial.x + initial.width / 2, initial.y + initial.height / 2);
      }
      else {
        if (i === 0) {
          await ticks.nth(4).focus();
          await press(page, "Home");
          await press(page, "ArrowUp");
        } else if (i === 8) {
          await press(page, "End");
          await press(page, "ArrowDown");
        } else for (let j=0; j<4; j++) await press(page, "ArrowDown");
        assert.ok(await focused(tick));
      }
      await mark.waitFor();
      await settle(page);
      if (motion) await page.waitForTimeout(260);
      const wave = await widths();
      assertWave(wave, i);
      assert.equal(await current.getAttribute("aria-label"), before);
      assert.deepEqual(await content.boundingBox(), body);
      assert.deepEqual(await tick.boundingBox(), initial);
      assert.equal(await tick.getAttribute("aria-controls"), await card.getAttribute("id"));
      const metrics = await measure(card, viewport);
      const popup = metrics.rect, right = popup.x >= initial.x + initial.width;
      assert.ok(right && Math.abs(popup.x - initial.x - initial.width - 4) <= 1);
      if (method === "pointer") {
        // Cross the gap diagonally in small steps, then move inside the preview to its button.
        const x = popup.x + 5;
        const y = initial.y + 5 + (i === 8 ? -12 : 12);
        const startX = initial.x + initial.width - 1;
        await page.mouse.move(startX, initial.y + 5, { steps: 5 });
        for (let step=1; step<=12; step++) {
          await page.mouse.move(startX + (x-startX)*step/12, initial.y+5+(y-initial.y-5)*step/12);
          await page.waitForTimeout(18);
          assert.ok(await card.isVisible());
        }
        const b = await mark.boundingBox();
        await page.mouse.move(b.x + b.width / 2, b.y + b.height / 2, { steps: 12 });
        await page.waitForTimeout(160);
        assert.ok(await mark.evaluate(node => node.matches(":hover")));
        assert.deepEqual(await widths(), wave);
      }
      const screenshot = await shot(method + "-" + i);
      results.push({ ...row, scenario: method, peak: i+1, side: right ? "right" : "left", stationary, wave, initial, transition, ...metrics, screenshot });
      if (method === "pointer") {
        await page.mouse.move(5, 5);
        await card.waitFor({ state: "detached" });
        if (motion) await page.waitForTimeout(250);
        assert.deepEqual(await widths(), stationary);
      }
    }
  }
  assert.deepEqual(await counters(), [0,0,0]);
  return results;
}

async function contentChecks({ page, width, shot }) {
  const row = await visit(page, "ai-thread-outline", "conversation");
  const { ticks, card, mark, viewport, center, current, mode, content } = controls(page);
  const results = [];
  await mode("加载预览");
  await center();
  await ticks.nth(1).focus();
  await press(page, "Home");
  await card.waitFor();
  await settle(page);
  const skeleton = slot(card, "skeleton");
  assert.equal(await skeleton.count(), 4);
  assert.ok(await skeleton.evaluateAll(nodes => nodes.every(el => getComputedStyle(el).animationName === "none")));
  assert.equal(await mark.count(), 0);
  const bounds = async () => Promise.all([card, content, current, viewport].map(el => el.boundingBox()));
  const loading = await bounds();
  const placeholder = await shot("skeleton");
  await mark.waitFor();
  await settle(page);
  const hydrated = await bounds();
  assert.deepEqual(hydrated, loading);
  results.push({ ...row, scenario: "骨架水合", loading, hydrated, placeholder, screenshot: await shot("hydrated") });
  await press(page, "Escape");
  await mode("公式与长文本");
  const short = width === 1280;
  if (short) await page.setViewportSize({ width, height: 500 });
  else await page.evaluate(() => { document.documentElement.style.fontSize = "19px"; });
  await center();
  await ticks.nth(1).focus();
  await press(page, "Home");
  for (const i of [0,4,8]) {
    if (i) await ticks.nth(i).focus();
    await mark.waitFor();
    await settle(page);
    const metrics = await measure(card, viewport);
    const heading = await slot(card, "ai-thread-question").innerText();
    const reply = await slot(card, "ai-thread-reply").textContent();
    const label = await ticks.nth(i).getAttribute("aria-label");
    assert.match(heading, /求变化率 · 两份记录/);
    assert.doesNotMatch(heading + label + reply.replace("$$a * b = c$$", ""), /[#`$]|https:|\*\*|\[回看\]/);
    assert.ok(reply.includes("C:\\work\\_temp\\a.txt") && reply.includes("$$a * b = c$$") && reply.includes("a<b 且 c>d"), reply);
    assert.ok(!reply.includes("\\\\\\") && reply.includes("要点 回看"));
    assert.equal(await card.locator("a,code,img,script").count(), 0);
    assert.ok(metrics.typography.clipped && metrics.typography.titleClipped && metrics.typography.limit === metrics.typography.lines);
    results.push({ ...row, ...page.viewportSize(), scenario: short ? "小高度" : "放大字体", peak: i+1, heading, reply, ...metrics, screenshot: await shot("text-" + i) });
  }
  if (short) {
    await page.setViewportSize({ width, height: 138 });
    await center();
    await ticks.nth(4).evaluate(el => el.focus({ preventScroll: true }));
    await settle(page);
    const metrics = await measure(card, viewport);
    assert.equal(metrics.typography.lines, 2);
    assert.equal(metrics.typography.limit, 2);
    results.push({ ...row, ...page.viewportSize(), scenario: "两行下限", ...metrics, screenshot: await shot("two-lines") });
  }
  return results;
}

async function interaction({ page, width, shot }) {
  const row = await visit(page, "ai-thread-outline");
  const { index, ticks, card, mark, viewport, center, mode, counters } = controls(page);
  const results = [];
  const open = async () => {
    await center();
    await ticks.nth(1).focus();
    await press(page, "Home");
    await card.waitFor();
  };
  const tab = async () => {
    await press(page, "Tab");
    assert.ok(await focused(mark));
    assert.ok(await mark.evaluate(el => el.matches(":focus-visible")));
    assert.equal(await mark.getAttribute("aria-label"), "收藏此轮");
  };
  const state = async (nav, requests, saved) => assert.deepEqual(await counters(), [nav,requests,saved]);
  const waitSaved = count => page.locator(`[data-saved="${count}"]`).waitFor();
  const log = async scenario => results.push({ ...row, scenario, counters: await counters(), screenshot: await shot(scenario) });
  await open();
  await tab();
  await press(page, "Enter");
  await press(page, "Space");
  await press(page, "Enter");
  await state(0,1,0);
  assert.equal(await mark.getAttribute("aria-pressed"), "false");
  assert.equal(await mark.getAttribute("aria-disabled"), "true");
  await log("pending");
  await waitSaved(1);
  assert.ok(await mark.isVisible(), "Focus moved to " + await page.evaluate(() => document.activeElement.outerHTML.slice(0,130)));
  assert.equal(await mark.getAttribute("aria-pressed"), "true");
  await log("saved");
  await press(page, "Shift+Tab");
  assert.ok(await focused(ticks.first()));
  await tab();
  await press(page, "Space");
  await state(0,2,1);
  await waitSaved(0);
  await state(0,2,0);
  await press(page, "Escape");
  await card.waitFor({ state: "detached" });
  await page.waitForTimeout(240);
  assert.ok(await focused(ticks.first()));
  assert.equal(await card.count(), 0);
  await log("escape");
  await press(page, "ArrowDown");
  await mark.waitFor();
  await tab();
  await press(page, "Tab");
  await card.waitFor({ state: "detached" });
  assert.ok(!await index.evaluate(el => el.contains(document.activeElement)));
  await mode("收藏失败");
  await open();
  await mark.dblclick({ delay: 35 });
  await state(0,1,0);
  await scene(page).getByText("收藏未保存，请重试。").waitFor();
  await state(0,1,0);
  assert.equal(await mark.getAttribute("aria-pressed"), "false");
  await log("failure");
  await mode("只读预览");
  await open();
  assert.equal(await mark.count(), 0);
  await state(0,0,0);
  await log("no-callback");
  await mode("常规预览");
  if (width === 1440) await page.emulateMedia({ reducedMotion: "no-preference" });
  await open();
  await press(page, "End");
  await press(page, "Enter");
  await page.waitForTimeout(420);
  await state(1,0,0);
  assert.equal(await ticks.last().getAttribute("aria-current"), "location");
  const both = await viewport.evaluate(el => {
    const box = el.getBoundingClientRect();
    return ["怎么把两种解法联系起来", "留一道可以带回家观察"].every(text =>
      [...el.querySelectorAll("*")].some(n => {
        const r = n.getBoundingClientRect();
        return n.textContent.startsWith(text) && r.top >= box.top && r.bottom <= box.bottom;
      }));
  });
  assert.ok(both);
  await ticks.nth(7).click();
  await page.waitForTimeout(430);
  await state(2,0,0);
  assert.equal(await ticks.nth(7).getAttribute("aria-current"), "location");
  await log("penultimate");
  await viewport.hover({ position: { x: 150, y: 120 } });
  await page.mouse.wheel(0, 40);
  await ticks.last().and(page.locator("[aria-current=location]")).waitFor();
  await state(2,0,0);
  // A wheel gesture may still be in flight after ownership changes. Verify
  // the Home focus and its portaled preview before issuing the next command.
  await ticks.nth(7).focus();
  await press(page, "Home");
  await mark.waitFor();
  await settle(page);
  assert.ok(await focused(ticks.first()));
  assert.equal(await ticks.first().getAttribute("aria-controls"), await card.getAttribute("id"));
  assert.equal(await ticks.last().getAttribute("aria-current"), "location");
  await press(page, "Space");
  await page.waitForTimeout(420);
  await state(3,0,0);
  assert.equal(await ticks.first().getAttribute("aria-current"), "location");
  const inset = await viewport.evaluate(el =>
    el.querySelector('[data-message-id="ask-0"]').getBoundingClientRect().top - el.getBoundingClientRect().top);
  assert.ok(Math.abs(inset - 16) <= 1, "first row inset " + inset);
  await log("manual-and-space");
  return results;
}

// Keep copies of already queued callbacks for replay after React unmounts a session.
function watchTimers() {
  const schedule = window.setTimeout.bind(window), cancel = window.clearTimeout.bind(window);
  const events = [];
  window.setTimeout = (fn, ms, ...args) => {
    const id = schedule(fn, ms, ...args);
    if ([680,2600].includes(ms)) events.push({ id, ms, run: () => fn(...args), cleared: false });
    return id;
  };
  window.clearTimeout = id => {
    for (const event of events) if (event.id === id) event.cleared = true;
    cancel(id);
  };
  window.replay = ms => {
    const event = events.find(event => event.ms === ms);
    event?.run();
    return event?.cleared;
  };
}

async function isolation({ page, shot }) {
  const row = await visit(page, "ai-thread-outline");
  const { ticks, card, mark, viewport, center, mode, counters, index } = controls(page);
  const root = scene(page);
  const results = [];
  const open = async () => {
    await center();
    await ticks.nth(1).focus();
    await press(page, "Home");
    await card.waitFor();
  };
  const change = async name => {
    // Simulate host revocation without moving focus out of the preview first.
    await root.getByRole("button", { name }).evaluate(el => el.click());
    await settle(page);
    assert.equal(await card.count(), 0);
    assert.equal(await mark.count(), 0);
    assert.equal(await page.evaluate(() => getSelection().toString()), "");
    assert.ok(await focused(viewport), await page.evaluate(() => document.activeElement.tagName));
    assert.deepEqual(await counters(), [0,0,0]);
  };
  const absent = async pattern => {
    assert.doesNotMatch(await page.locator("body").textContent(), pattern);
    assert.doesNotMatch(await page.locator("body").ariaSnapshot(), pattern);
  };
  const evidence = async (scenario, details = {}) => results.push({
    ...row, ...await read(page), scenario, ...details, screenshot: await shot(scenario),
  });
  await page.evaluate(watchTimers);
  await open();
  await press(page, "Tab");
  await press(page, "Enter");
  await slot(card, "ai-thread-reply").evaluate(el => getSelection().selectAllChildren(el));
  assert.ok(await page.evaluate(() => getSelection().toString().length > 0));
  await change("撤回权限");
  await absent(/收藏此轮/);
  const forbidden = /水箱|生活里的例子|每分钟|初始量|追问|正在保存/;
  await absent(forbidden);
  assert.equal(await slot(root, "skeleton").count(), 0);
  await ticks.first().hover();
  assert.equal(await card.count(), 0);
  await evidence("revoked");
  await root.getByRole("button", { name: "切换分支" }).click();
  await root.getByRole("button", { name: "重新授权" }).click();
  await settle(page);
  assert.equal(await page.evaluate(() => window.replay(680)), true);
  await settle(page);
  await absent(forbidden);
  await open();
  assert.match(await card.innerText(), /复习第 1 轮/);
  assert.equal(await mark.getAttribute("aria-pressed"), "false");
  assert.deepEqual(await counters(), [0,0,0]);
  await evidence("late-save", { replay: 680, cancelled: true });
  await press(page, "Tab");
  await change("切换分支");
  await absent(/复习第 1 轮|比较相同时间内/);
  await mode("加载预览");
  await open();
  assert.equal(await slot(card, "skeleton").count(), 4);
  await change("撤回权限");
  await absent(/收藏此轮/);
  await absent(forbidden);
  await root.getByRole("button", { name: "切换分支" }).click();
  await root.getByRole("button", { name: "重新授权" }).click();
  assert.equal(await page.evaluate(() => window.replay(2600)), true);
  await open();
  assert.equal(await slot(card, "skeleton").count(), 4);
  await mark.waitFor();
  assert.match(await card.innerText(), /复习第 1 轮/);
  await absent(forbidden);
  await evidence("late-hydration", { replay: 2600, cancelled: true });
  await mode("重验历史");
  assert.ok(!await index.isVisible());
  assert.equal(await card.count(), 0);
  await absent(/水箱|复习第|比较相同时间内|已收藏|收藏此轮|正在保存/);
  await evidence("checking");
  await visit(page, "ai-thread-outline", "conversation");
  await mode("回复受限");
  for (const state of ["paired","restricted"]) {
    if (state === "restricted") await visit(page, "ai-thread-outline", state);
    await center();
    await ticks.nth(2).hover();
    assert.equal(await card.count(), 0);
    assert.equal(await ticks.nth(2).getAttribute("aria-label"), "第 3 轮（内容受限）");
    await absent(/写成函数表达式|3x \+ 10|注水时间/);
    assert.deepEqual(await counters(), [0,0,0]);
    await evidence(state);
  }
  await visit(page, "ai-thread-outline", "short");
  assert.equal(await ticks.count(), 0);
  assert.equal(await card.count(), 0);
  await evidence("short");
  return results;
}

// Check computed values on every painted frame, including the handoff between two ticks.
function observeInk(nav) {
  const probe = nav.appendChild(document.createElement("span"));
  probe.style.position = "absolute";
  probe.style.backgroundColor = "var(--ole-text-primary)";
  const primary = getComputedStyle(probe).backgroundColor;
  probe.style.backgroundColor = "var(--outline-rest)";
  const rest = getComputedStyle(probe).backgroundColor;
  probe.style.backgroundColor = "var(--outline-current)";
  const current = getComputedStyle(probe).backgroundColor;
  probe.remove();
  const lines = [...nav.querySelectorAll("[data-slot=ai-thread-tick]")];
  let frames = 0, failure, frame;
  function sample() {
    const lit = [];
    const expanded = nav.hasAttribute("data-wave");
    const target = expanded ? primary : current;
    const thickness = expanded ? "2.5px" : "2px";
    for (const [i, line] of lines.entries()) {
      const css = getComputedStyle(line);
      const color = css.backgroundColor, height = css.height;
      if (color === target) lit.push(i);
      if (color === target ? height !== thickness : color !== rest || height !== "2px") {
        failure ??= { frames, i, color, height, primary, rest };
      }
    }
    if (lit.length !== 1) failure ??= { frames, lit, primary, rest };
    return lit[0];
  }
  function next() {
    frames++;
    sample();
    frame = requestAnimationFrame(next);
  }
  next();
  return { sample, stop() { cancelAnimationFrame(frame); return { frames, failure }; } };
}

async function dense({ page, width }) {
  const row = await visit(page, "ai-thread-outline", "dense");
  const { index, ticks, current, widths, card, mark, viewport, center, counters } = controls(page);
  await center();
  assert.equal(await ticks.count(), 45);
  assert.equal(await ticks.and(page.locator("[tabindex='0']")).count(), 1);
  const rail = await index.boundingBox();
  assert.equal(rail.height, 450);
  const resting = await widths();
  assert.deepEqual(resting, Array(45).fill(6));
  const lines = slot(index, "ai-thread-tick");
  const geometry = await lines.evaluateAll(nodes => nodes.map(el => {
    const { x, y, width, height } = el.getBoundingClientRect();
    return { x, y, width, height, color: getComputedStyle(el).backgroundColor };
  }));
  assert.ok(geometry.every(line => line.height === 2 && line.width === 6));
  assert.equal(await lines.first().evaluate(el => getComputedStyle(el).borderRadius), "0px");
  assert.equal(new Set(geometry.map(tick => tick.x)).size, 1);
  assert.equal(geometry[0].x, rail.x);
  assert.equal(rail.x - await index.evaluate(el => el.parentElement.getBoundingClientRect().left), 16);
  assert.equal(new Set(geometry.slice(1).map(tick => tick.color)).size, 1);
  assert.notEqual(geometry[0].color, geometry[1].color);
  const ink = await index.evaluateHandle(observeInk);
  const lit = () => ink.evaluate(tracker => tracker.sample());
  assert.equal(await lit(), 0);
  const results = [];
  const x = rail.x + rail.width / 2;
  for (const i of [0, 22, 44]) {
    const target = await ticks.nth(i).boundingBox();
    assert.equal(target.y - rail.y, 10 * i);
    const y = target.y + 5;
    await page.mouse.move(x, y);
    await mark.waitFor();
    await settle(page);
    assert.equal(await lines.nth(i).evaluate(el => el.getBoundingClientRect().height), 2.5);
    const metrics = await measure(card, viewport);
    assert.ok(metrics.rect.x >= rail.x + rail.width && metrics.rect.x - rail.x - rail.width <= 5);
    assert.equal(metrics.typography.limit, 2);
    const heading = slot(card, "ai-thread-reply-title");
    const style = await heading.evaluate(el => {
      const css = getComputedStyle(el), box = getComputedStyle(el.closest("[role=dialog]"));
      return [css.fontWeight, css.fontSize, box.borderRadius, box.borderTopWidth];
    });
    assert.deepEqual(style, ["700", "18px", "14px", "1px"]);
    const text = await heading.textContent();
    for (const delta of (i === 44 ? [-2, -4, 0] : [2, 4, 0])) {
      await page.mouse.move(x, y + delta);
      await settle(page);
      assertWave(await widths(), i + delta / 10);
      assert.equal(await lit(), Math.round(i + delta / 10));
      assert.equal(await heading.textContent(), text);
    }
    assert.equal(await current.getAttribute("aria-label"), await ticks.first().getAttribute("aria-label"));
    results.push({ ...row, scenario: "连续鱼眼", peak: i + 1, text, ...metrics });
  }
  await page.mouse.move(5, 5);
  await card.waitFor({ state: "detached" });
  assert.deepEqual(await widths(), resting);
  assert.deepEqual(await counters(), [0, 0, 0]);
  await page.emulateMedia({ reducedMotion: "no-preference" });
  for (const offset of [224, 229, 231, 236, 229, 12, 440]) {
    await page.mouse.move(x, rail.y + offset);
    await settle(page);
    assert.equal(await lit(), Math.round(offset / 10 - 0.5));
  }
  await page.mouse.move(5, 5);
  await card.waitFor({ state: "detached" });
  assert.equal(await lit(), 0);
  await page.emulateMedia({ reducedMotion: "reduce" });
  await ticks.first().focus();
  await press(page, "ArrowDown");
  assert.equal(await lit(), 1);
  await press(page, "End");
  assert.equal(await lit(), 44);
  await press(page, "Escape");
  await viewport.focus();
  await settle(page);
  assert.equal(await lit(), 0);
  await ticks.nth(43).click();
  await page.mouse.move(5, 5);
  await card.waitFor({ state: "detached" });
  await settle(page);
  assert.equal(await ticks.nth(43).getAttribute("aria-current"), "location");
  assert.deepEqual(await widths(), resting);
  assert.equal(await lit(), 43);
  const trace = await ink.evaluate(tracker => tracker.stop());
  await ink.dispose();
  assert.ok(trace.frames > 10);
  assert.equal(trace.failure, undefined, JSON.stringify(trace));
  results[0].singleHighlightFrames = trace.frames;
  assert.deepEqual(await counters(), [1, 0, 0]);
  return results;
}

const suites = { dense: [[1280,1440],dense], interaction: [[1440,1280],interaction], isolation: [[1440],isolation], wave: [[1440,1280,1920,390],geometry], content: [[1440,1280],contentChecks] };
for (const [id, [widths, task]] of Object.entries(suites)) {
  if (!process.argv[3] || process.argv[3] === id) await run(id, widths, task);
}
