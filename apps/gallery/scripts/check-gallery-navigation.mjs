import assert from "node:assert/strict";
import { join } from "node:path";
import { readFile } from "node:fs/promises";
import { galleryNumbers } from "../src/gallery-numbering.ts";
import { cases, verifyPrimaryCards, recordCompatibility } from "./check-gallery-aliases.mjs";
import { createInventory, inspectInventory } from "./visual-contract-inventory.mjs";
import { base, out, button, read, run, scene, settle, visit } from "./gallery-browser.mjs";

const manifest = JSON.parse(await readFile(new URL("../../../docs/legacy-anchors.lock.json", import.meta.url)));
const inventory = createInventory(galleryNumbers, manifest.assets);
const primary = inventory.filter(item => item.level === "primary");
const href = path => new URL(path, base).href;

async function directory({ ctx, page, width, theme, shot }) {
  const cards = await verifyPrimaryCards(ctx, base, primary);
  const category = {};
  for (const [group, count] of [["agent",14],["component",47],["education",7],["analytics",13]]) {
    await page.goto(href("?view=library&group=" + group));
    await page.locator("[data-library-card]").first().waitFor();
    await settle(page);
    const ids = await page.locator("[data-library-card]").evaluateAll(els => els.map(el => +el.dataset.galleryNumber));
    assert.equal(ids.length, count);
    const sections = await page.locator("[data-library-section]").evaluateAll(els => Object.fromEntries(els.map(el =>
      [el.dataset.librarySection, [...el.querySelectorAll("[data-library-card]")].map(card => +card.dataset.galleryNumber)])));
    if (group === "agent") assert.deepEqual(sections, {
      输入与配置: [1,80,81,86], 对话与消息: [48,49,88], 执行与反馈: [45,50,51,52,84], 证据与成果: [53,82],
    });
    if (group === "component") {
      assert.ok(sections["布局与容器"].includes(54));
      assert.ok(sections["媒体与预览"].includes(87));
    }
    // Let the off-screen Canvas renderer paint before taking the long directory capture.
    if (group === "agent") {
      const motion = page.locator('[data-library-card="agent-loading"]');
      await motion.evaluate(el => el.scrollIntoView({ block: "center", behavior: "instant" }));
      await settle(page);
      await page.waitForFunction(() => {
        const nodes = [...document.querySelectorAll('[data-library-card="agent-loading"] canvas')];
        return nodes.length === 6 && nodes.every(el =>
          el.getContext("2d").getImageData(0,0,el.width,el.height).data.some(value => value > 0));
      });
      await page.evaluate(() => scrollTo({ top: 0, behavior: "instant" }));
      await settle(page);
    }
    category[group] = { ids, sections, screenshot: await shot(group) };
  }
  const ids = Object.values(category).flatMap(item => item.ids);
  assert.deepEqual(ids.sort((a,b) => a-b), primary.map(item => item.number));
  await page.goto(href("?view=overview"));
  await page.locator("[data-specimen-id]").first().waitFor();
  const index = await page.locator("[data-specimen-id]").evaluateAll(els => els.map(el => el.dataset.specimenId));
  assert.deepEqual(index.sort(), primary.map(item => item.canonicalId).sort());
  await page.goto(href("?view=audit"));
  const entries = page.locator("[data-audit] [data-showcase-id]");
  await entries.first().waitFor();
  const records = await entries.evaluateAll(els => els.map(el => ({
    id: el.dataset.showcaseId, number: el.dataset.showcaseNumber, anchor: el.id,
  })));
  const audit = inspectInventory(inventory, records);
  assert.ok(audit.valid, JSON.stringify(audit));
  for (const { canonicalId, auditAnchor } of inventory) assert.equal(records.find(it => it.id === canonicalId).anchor, auditAnchor);
  const legacy = inventory.filter(i => i.legacyUrl).length;
  assert.equal(legacy, 31);
  for (const [id, label] of [["ai-branch", "#83 · 归入 #49 ai-message"], ["ai-task", "#85 · 归入 #84 ai-plan"]]) {
    const item = page.locator(`[data-showcase-id="${id}"]`);
    await page.goto(href("?view=audit#" + id));
    await item.evaluate(el => el.scrollIntoView({ block: "center" }));
    await settle(page);
    await item.locator("[data-nested-parent]").waitFor();
    await page.waitForFunction(id => {
      const el = document.querySelector(`[data-showcase-id="${id}"] [data-nested-parent]`);
      return el?.innerText && el.getBoundingClientRect().width > 0;
    }, id);
    assert.equal(await item.locator("[data-nested-parent]").innerText(), label);
    const state = id === "ai-branch" ? "versions" : "task-running";
    const mounted = item.locator(`[data-requested-id="${id}"][data-stage-state="${state}"] [data-stage-specimen]`);
    await mounted.waitFor();
    assert.equal(await mounted.count(), 1);
    await item.screenshot({ path: join(out, "directory", `${id}-audit-${width}-${theme}.png`), animations: "disabled" });
  }
  await page.goto(href("?view=review"));
  const review = page.locator("[data-review-id]");
  await review.first().waitFor();
  const registry = await review.evaluateAll(els => els.map(el => el.dataset.reviewId).sort());
  assert.deepEqual(registry, inventory.map(item => item.canonicalId).sort());
  assert.deepEqual((await review.locator("[data-nested-parent]").allInnerTexts()).sort(),
    ["#83 · 归入 #49 ai-message", "#85 · 归入 #84 ai-plan"]);
  return [{ theme, width, cards, category, index, audit, records, legacy, registry }];
}

async function search({ page, width, theme, shot }) {
  const results = [];
  for (const [terms, parent, preset] of [
    [["83", "Branch", "ai-branch"],"ai-message","versions"],
    [["85", "Task", "ai-task"],"ai-plan","task-running"],
    [["SplitReviewPane"],"split-review-pane","split"],
    [["ImagePreview"],"image-preview","gallery"],
    [["ThreadOutline"],"ai-thread-outline","conversation"],
  ]) for (const term of terms) {
    await page.goto(href("?view=library&group=agent"));
    await button(page, "搜索组件、API 或场景").first().click();
    await page.getByLabel("搜索名称、ID、分类或关联组件").fill(term);
    await settle(page);
    const choices = page.getByRole("option");
    await choices.first().waitFor();
    const labels = await choices.allInnerTexts();
    if (terms.length > 1) assert.equal(labels.length, 1, JSON.stringify(labels));
    const screenshot = await shot("search-" + term);
    await choices.first().click();
    const row = await read(page);
    assert.equal(row.id, parent, term);
    assert.equal(row.actual, preset);
    const link = page.locator('[aria-label="样例所在位置"] a').last();
    const expected = [54,87].includes(row.number) ? "component" : "agent";
    assert.equal(new URL(await link.getAttribute("href"), base).searchParams.get("group"), expected);
    await link.click();
    await page.locator(`[data-library-card="${parent}"]`).waitFor();
    assert.equal(await page.locator("[data-library-card]").count(), expected === "component" ? 47 : 14);
    results.push({ term, labels, screenshot, ...row, returned: page.url(), width, theme });
  }
  return results;
}

const all = [...cases, ["ai-branch",83,"","ai-message","versions","图示版"], ["ai-task",85,"","ai-plan","task-running","核对答案和解析"]];
async function historyStack({ ctx, width, theme, tag }) {
  const rows = [];
  await ctx.addInitScript(() => {
    window.writes = [];
    for (const name of ["pushState", "replaceState"]) {
      const original = history[name];
      history[name] = function (...args) { window.writes.push(name); return original.apply(this, args); };
    }
    Object.defineProperty(navigator, "clipboard", { value: { writeText: async value => { window.copied = value; } } });
  });
  for (const [id,number,state,parent,actual,text] of all) {
    const page = await ctx.newPage();
    const start = href("?view=library&group=agent");
    const original = href("?view=specimen" + (state ? "&state=" + state : "") + "#" + id);
    const length = () => page.evaluate(() => history.length);
    await page.goto(start);
    await page.locator("[data-library-card]").first().waitFor();
    const initial = await length(), trace = [];
    async function checkOld(step, expected) {
      const row = await read(page);
      assert.equal(row.url, original);
      assert.equal(row.id, parent);
      assert.equal(row.actual, actual);
      assert.ok((await scene(page).innerText()).includes(text));
      const observed = await length();
      assert.equal(observed, expected);
      const writes = await page.evaluate(() => window.writes);
      assert.equal(writes.filter(name => name === "pushState").length, 0);
      assert.ok(writes.length <= 1);
      trace.push({ step, observed, writes, ...row });
    }
    await page.goto(original);
    await checkOld("open", initial+1);
    await page.reload();
    await checkOld("reload", initial+1);
    await button(page, "复制预设链接").click();
    const share = new URL(await page.evaluate(() => window.copied));
    assert.equal(share.hash, "#" + parent);
    assert.equal(share.searchParams.get("state"), actual);
    const other = href("?view=overview");
    await page.goto(other);
    await page.locator("[data-specimen-id]").first().waitFor();
    assert.equal(await length(), initial+2);
    await page.goBack();
    await checkOld("back", initial+2);
    await page.goBack();
    await page.locator("[data-library-card]").first().waitFor();
    assert.equal(page.url(), start);
    assert.equal(await length(), initial+2);
    await page.goForward();
    await checkOld("forward", initial+2);
    await page.close();
    console.log("history", tag, id, state, actual);
    rows.push({ width, theme, id, number, state, parent, actual, initial, start, other, trace, share: share.href });
  }
  return rows;
}

async function paths({ page, width, theme }) {
  const rows = [];
  const requested = theme === "dark" ? "light" : "dark";
  await page.addInitScript(() => {
    Object.defineProperty(navigator, "clipboard", { value: { writeText: async value => { window.copied = value; } } });
  });
  for (const [id,number,state,parent,actual,text] of [...all, ["ai-branch",83,"actions","ai-message","versions","图示版"],
    ["ai-task",85,"task-done","ai-plan","task-running","核对答案和解析"]]) {
    const options = "width=720&background=grid&canvas-theme=" + theme + "&density=compact&theme=" + requested + (state ? "&state=" + state : "");
    for (const route of ["#" + id + "?" + options, "#browse?sample=" + id + "&" + options,
      "?view=components&" + options + "#" + id, "preview/" + id + "?" + options, "embedded/" + id + "?gallery-host=flow&" + options]) {
      const url = href(route);
      await page.goto(url);
      const target = page.locator(`[data-stage-id="${parent}"] [data-stage-state="${actual}"] [data-stage-specimen]`);
      await target.waitFor();
      assert.ok((await target.innerText()).includes(text));
      assert.equal(await scene(page).count(), 1);
      assert.equal(page.url(), url);
      assert.equal(await page.locator("[data-stage-id]").getAttribute("data-stage-width"), "720");
      const sheet = page.locator("[data-stage-scene]");
      assert.equal(await sheet.getAttribute("data-stage-background"), "grid");
      assert.equal(await sheet.getAttribute("data-ole-context"), theme);
      const display = await page.evaluate(() => {
        const { oleContext, oleDensity } = document.documentElement.dataset;
        return [oleContext, oleDensity];
      });
      assert.deepEqual(display, [requested, "compact"]);
      let shared;
      if (route.startsWith("#" + id + "?") || route.startsWith("?view=components")) {
        await button(page, "复制预设链接").click();
        shared = await page.evaluate(() => window.copied);
        const link = new URL(shared);
        assert.equal(link.hash, "#" + parent);
        for (const [key, value] of Object.entries({ state: actual, theme: requested, density: "compact", width: "720", background: "grid", "canvas-theme": theme })) {
          assert.equal(link.searchParams.get(key), value);
        }
      }
      rows.push({ width, theme, display, shared, id, number, state, parent, url, actual: await page.locator("[data-stage-state]").getAttribute("data-stage-state") });
    }
  }
  for (const key of ["component","fixture"]) for (const id of ["ai-task","ai-branch"]) {
    const url = href("?" + key + "=" + id);
    await page.goto(url);
    await page.locator("#root > *").first().waitFor();
    assert.equal(await scene(page).count(), 0);
    rows.push({ width, theme, id, url, missing: true });
  }
  for (const [id,states] of [["split-review-pane",["split","primary","secondary","revoked"]],["image-preview",["gallery","single"]],["ai-thread-outline",["conversation","short","restricted"]]]) {
    for (const state of states) {
      const row = await visit(page, id, state);
      const link = page.locator('[aria-label="样例所在位置"] a').last();
      assert.equal((await link.innerText()).trim(), id === "ai-thread-outline" ? "通用 Agent" : "基础组件");
      rows.push(row);
    }
  }
  return rows;
}

async function detail({ page, width, theme, shot }) {
  const root = scene(page);
  const rows = [];
  const result = async name => rows.push({ ...await read(page), action: name, screenshot: await shot(name) });
  await visit(page, "ai-message", "versions");
  await button(root, "查看设计意图").click();
  assert.match(await root.innerText(), /图示版希望学生先关注/);
  await button(root, "上一版本").click();
  assert.match(await root.innerText(), /09:10/);
  assert.doesNotMatch(await root.textContent(), /图示版希望学生先关注|统一分数单位/);
  await result("version");
  await button(root, "撤回阅读权限").click();
  assert.doesNotMatch(await root.textContent(), /09:10|09:18|纸带|查看设计意图/);
  await result("version-revoked");
  await visit(page, "ai-tool", "failed");
  await button(root, "重试").click();
  await root.getByText("已读取 28 份作答。", { exact: true }).waitFor();
  const trigger = root.locator("[data-slot=ai-trace-trigger]");
  if (await trigger.getAttribute("aria-expanded") === "false") await trigger.click();
  await root.getByText("已评分", { exact: true }).waitFor();
  assert.equal(await button(root, "重试").count(), 0);
  await result("tool-retry");
  await visit(page, "ai-confirmation", "revoked");
  assert.equal(await button(root, "批准追加").count(), 0);
  await result("approval-revoked");
  await visit(page, "ai-inline-citation", "readable");
  await button(root, "查看第 3 页证据").click();
  await button(page, "查看原文").click();
  await page.locator('[aria-label="原文页码"]').waitFor();
  await result("citation");
  for (const [id, group] of [["split-review-pane","component"],["image-preview","component"],["ai-message","agent"],["ai-plan","agent"]]) {
    const url = href("?view=library&group=" + group + "&theme=" + theme + "&density=compact");
    await page.goto(url);
    const card = page.locator(`[data-library-card="${id}"]`);
    await card.waitFor();
    await card.evaluate(el => el.scrollIntoView({ block: "center", behavior: "instant" }));
    await settle(page);
    const start = await page.evaluate(() => scrollY);
    await card.click();
    const row = await read(page);
    assert.equal(row.id, id);
    const crumbs = await page.locator('[aria-label="样例所在位置"] a').evaluateAll(els => els.map(el => el.href));
    assert.equal(crumbs.length, 2);
    for (const link of crumbs) {
      const params = new URL(link).searchParams;
      assert.deepEqual([params.get("group"),params.get("theme"),params.get("density")], [group,theme,"compact"]);
    }
    await page.goBack();
    await card.and(page.locator(":focus")).waitFor();
    await settle(page);
    assert.equal(page.url(), url);
    const end = await page.evaluate(() => scrollY);
    assert.ok(Math.abs(start-end) <= 1, JSON.stringify({ id, start, end }));
    rows.push({ ...row, action: "return", group, url, start, end, crumbs });
  }
  return rows;
}

async function hashAndFilter({ page, width, theme }) {
  const rows = [];
  await page.goto(href("#ai-branch"));
  let steps = await page.evaluate(() => history.length);
  for (const [id,number,state,target,actual] of cases) {
    const density = steps % 2 === 0 ? "default" : "compact";
    const hash = "#" + id + "?state=" + state + "&density=" + density + "&theme=" + theme;
    const previous = page.url();
    await page.evaluate(value => { location.hash = value; }, hash);
    await page.locator(`[data-stage-state="${actual}"] [data-stage-specimen]`).waitFor();
    const row = await read(page);
    assert.equal(row.id, target);
    assert.equal(row.actual, actual);
    assert.equal(row.url, href(hash));
    assert.equal(await page.evaluate(() => document.documentElement.dataset.oleDensity), density);
    assert.equal(await page.evaluate(() => history.length), ++steps);
    rows.push({ ...row, previous, number, steps, hash });
  }
  for (const [term,id,state] of [["83","ai-message","versions"],["Task","ai-plan","task-running"],["ai-branch","ai-message","versions"],["ai-task","ai-plan","task-running"]]) {
    await page.goto(href("?view=library&query=" + term));
    const results = page.locator(".gallery-library-results a[href*='view=specimen']");
    await results.first().waitFor();
    assert.equal(await results.count(), 1);
    await results.first().click();
    const row = await read(page);
    assert.equal(row.id, id);
    assert.equal(row.actual, state);
    const path = await page.locator('[aria-label="样例所在位置"] a').last().getAttribute("href");
    assert.equal(new URL(path,base).searchParams.get("query"), term);
    rows.push({ ...row, width, theme, term, path });
  }
  return rows;
}

const checks = { detail, hash: hashAndFilter, directory, aliases: ({ ctx, theme }) => recordCompatibility(ctx, base, out, theme), search, history: historyStack, paths };
for (const [name, check] of Object.entries(checks)) {
  if (!process.argv[3] || process.argv[3] === name) await run(name, ["directory","aliases","history","detail"].includes(name) ? [1440,390] : [1440], check);
}
