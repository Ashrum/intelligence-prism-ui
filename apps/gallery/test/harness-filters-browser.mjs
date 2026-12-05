import assert from "node:assert/strict";
import { mkdirSync, readFileSync } from "node:fs";
import { createRequire } from "node:module";
import { join } from "node:path";
import { after, before, test } from "node:test";

const { chromium } = createRequire(import.meta.url)("playwright-core");
const base = process.env.GALLERY_URL ?? "http://127.0.0.1:5288/";
const evidence = process.env.GALLERY_EVIDENCE_DIR;
const lock = JSON.parse(readFileSync(new URL("../../../docs/legacy-anchors.lock.json", import.meta.url), "utf8"));
const scenarios = [...new Set(lock.scenario.map(({ value }) => value))].map((value) => {
  const matching = lock.scenario.filter((option) => option.value === value);
  return { value, labels: matching.map(({ label }) => label), hits: [...new Set(matching.flatMap(({ hits }) => hits))] };
});
let browser;

before(async () => { browser = await chromium.launch({ executablePath: process.env.GALLERY_CHROME_BIN }); });
after(async () => { await browser?.close(); });

async function inGallery(width, run) {
  const page = await browser.newPage({ viewport: { width, height: width <= 390 ? 844 : 900 }, reducedMotion: "reduce" });
  page.setDefaultTimeout(8000);
  try {
    await page.addInitScript(() => {
      window.galleryHistoryCalls = [];
      for (const name of ["pushState", "replaceState"]) {
        const original = window.history[name];
        window.history[name] = function (...args) {
          const result = Reflect.apply(original, this, args);
          window.galleryHistoryCalls.push({ name, href: window.location.href });
          return result;
        };
      }
    });
    await run(page);
    assert.equal(await page.evaluate(() => document.documentElement.scrollWidth > innerWidth), false);
  } finally {
    await page.close();
  }
}

async function open(page, href) {
  await page.goto(new URL(href, base).href);
  await page.getByRole("heading", { level: 1 }).first().waitFor();
}

async function capture(page, name) {
  if (!evidence) return;
  mkdirSync(evidence, { recursive: true });
  await page.evaluate(() => document.fonts.ready.then(() => undefined));
  await page.screenshot({ path: join(evidence, `g5-${name}.png`), animations: "disabled" });
}

function location(page) { return new URL(page.url()); }
function reportHistory(page) { return page.evaluate(() => window.galleryHistoryCalls); }
function directory(page) { return page.getByRole("navigation", { name: "组件目录", exact: true }); }
function mountedCards(page) { return page.locator('[data-showcase-in-stream]'); }

async function resultIds(locator, attribute) {
  return locator.evaluateAll((nodes, name) => nodes.map((node) => node.getAttribute(name)), attribute);
}

async function expectFocus(page, id) {
  await page.waitForFunction((id) => document.activeElement?.id === id, id);
}

test("locked query variants drive the same ordered directory and rendered results", () => inGallery(1440, async (page) => {
  await open(page, "/components?client=keep");
  const rail = directory(page);
  const groups = rail.locator("[data-gallery-directory-group]");
  const search = rail.getByRole("searchbox");
  const links = await resultIds(rail.locator("[data-gallery-directory-result]"), "data-gallery-directory-result");
  assert.deepEqual(links.sort(), lock.assets.map(({ canonicalId }) => canonicalId).sort());
  assert.deepEqual(await groups.locator("[data-gallery-group-count]").allTextContents(), lock.groups.map(({ count }) => String(count)));
  const cases = [...lock.searches, { query: "fixture-overlays", hits: ["fixture-overlays"] }];
  for (const { query, hits } of cases) {
    await search.fill(query);
    assert.deepEqual(await resultIds(groups, "data-gallery-directory-group"), lock.groups.map(({ id }) => id));
    assert.deepEqual(await resultIds(rail.locator("[data-gallery-directory-result]"), "data-gallery-directory-result"), hits, query);
    assert.deepEqual(await resultIds(mountedCards(page), "data-showcase-id"), hits, query);
    assert.equal(await rail.getByRole("status").textContent(), `${hits.length} 个样例`);
    const hitGroups = new Set(lock.assets.filter(({ canonicalId }) => hits.includes(canonicalId)).map(({ group }) => group));
    for (const [index, group] of lock.groups.entries()) {
      const row = groups.nth(index);
      const hitsInGroup = lock.assets.filter(({ canonicalId, group: key }) => key === group.id && hits.includes(canonicalId)).length;
      assert.equal(await row.locator("button:disabled").count(), hitGroups.has(group.id) ? 0 : 1, group.id);
      assert.equal(await row.locator("li").count(), hitsInGroup);
      assert.equal(await row.locator("[data-gallery-group-count]").textContent(), `${hitsInGroup} / ${group.count}`);
    }
  }
  await search.fill("Button icon-xs");
  await rail.getByRole("link", { name: "按钮与表单控件" }).press("Enter");
  await expectFocus(page, "controls");
  assert.equal(location(page).searchParams.get("controls"), "buttons");
  assert.equal(location(page).searchParams.get("query"), "Button icon-xs");
  assert.equal(location(page).searchParams.get("client"), "keep");
  await page.getByRole("tab", { name: "Buttons", selected: true }).waitFor();
  await page.getByRole("button", { name: "Add · icon-xs" }).waitFor();
}));

test("desktop scenario capsules intersect with query and only remove filter keys on clear", () => inGallery(1440, async (page) => {
  await open(page, "/components?query=FileUpload&client=one&client=two#gallery-main");
  const main = page.getByRole("main");
  const chip = (value) => main.locator(`[data-gallery-scenario="${value}"]`);
  assert.equal(await chip("").getAttribute("aria-description"), "1 个样例");
  assert.equal(await chip("focus").getAttribute("aria-description"), "0 个样例");
  await chip("focus").click();
  assert.equal(await chip("focus").getAttribute("aria-pressed"), "true");
  assert.equal(location(page).hash, "#gallery-main");
  assert.equal(location(page).searchParams.get("query"), "FileUpload");
  assert.equal(location(page).searchParams.get("scenario"), "focus");
  await main.getByText("没有匹配的样例。", { exact: true }).waitFor();
  assert.equal(await page.getByText("没有匹配的样例。", { exact: true }).count(), 1);
  assert.equal(await mountedCards(page).count(), 0);
  await capture(page, "1440-scenario-query-empty");
  await main.getByRole("button", { name: "清除筛选" }).click();
  assert.equal(location(page).hash, "#gallery-main");
  assert.deepEqual([...location(page).searchParams], [["client", "one"], ["client", "two"]]);
  assert.equal(await mountedCards(page).count(), lock.assets.length);
  assert.deepEqual((await reportHistory(page)).map(({ name }) => name), ["pushState", "pushState"]);

  await main.getByRole("combobox", { name: "更多场景" }).click();
  await page.locator('[data-gallery-scenario-option="overlays"]').click();
  assert.equal(location(page).searchParams.get("scenario"), "overlays");
  assert.deepEqual(await resultIds(mountedCards(page), "data-showcase-id"), ["fixture-overlays"]);
  await chip("").click();
  assert.equal(location(page).searchParams.has("scenario"), false);

  await directory(page).getByRole("searchbox").fill("PaperStage");
  await chip("focus").click();
  assert.equal(location(page).searchParams.get("query"), "PaperStage");
  assert.equal(location(page).searchParams.get("scenario"), "focus");
  assert.deepEqual(await resultIds(mountedCards(page), "data-showcase-id"), ["focus"]);
  await capture(page, "1440-scenario-query-hit");
  const before = (await reportHistory(page)).length;
  await main.getByRole("button", { name: "清除筛选" }).click();
  assert.deepEqual([...location(page).searchParams], [["client", "one"], ["client", "two"]]);
  assert.deepEqual((await reportHistory(page)).slice(before).map(({ name }) => name), ["pushState"]);
  assert.equal(await main.getByRole("button", { name: "清除筛选" }).count(), 0);
}));

test("mobile scenario picker retains every locked value, alias and canonical hit", () => inGallery(390, async (page) => {
  await open(page, "/components");
  const picker = page.getByRole("combobox", { name: "场景", exact: true });
  for (const { value, labels, hits } of scenarios) {
    await picker.click();
    const option = page.getByRole("option").and(page.locator(`[data-gallery-scenario-option="${value}"]`));
    const text = await option.textContent();
    for (const label of labels) assert.ok(text.includes(label), `${value}: ${label}`);
    await option.click();
    await page.locator(".gallery-scenario-options").waitFor({ state: "hidden" });
    assert.equal(location(page).searchParams.get("scenario"), value);
    assert.deepEqual(await resultIds(mountedCards(page), "data-showcase-id"), hits, value);
  }
  const shared = page.url();
  await page.reload();
  assert.equal(page.url(), shared);
  await mountedCards(page).first().waitFor();
  assert.deepEqual(await resultIds(mountedCards(page), "data-showcase-id"), scenarios.at(-1).hits);
}));

test("text editing owns one history entry until Enter or blur and restores focus on Back and Forward", () => inGallery(1440, async (page) => {
  await open(page, "/components?client=alpha&client=beta#chapter-tree");
  await expectFocus(page, "chapter-tree");
  const original = page.url();
  const search = directory(page).getByRole("searchbox");
  await search.pressSequentially("Button ghost");
  const first = page.url();
  const calls = await reportHistory(page);
  assert.equal(calls[0]?.name, "pushState");
  assert.ok(calls.slice(1).every(({ name }) => name === "replaceState"));
  assert.ok(calls.length > 3);
  assert.equal(location(page).hash, "");
  assert.deepEqual(location(page).searchParams.getAll("client"), ["alpha", "beta"]);
  await search.press("Enter");
  await search.fill("FileUpload");
  const second = page.url();
  await search.press("Tab");
  await search.fill("章节树");
  const third = page.url();
  assert.equal((await reportHistory(page)).filter(({ name }) => name === "pushState").length, 3);
  for (const href of [second, first, original]) {
    await page.goBack();
    await page.waitForURL(href);
  }
  await expectFocus(page, "chapter-tree");
  assert.equal(await search.inputValue(), "");
  for (const href of [first, second, third]) {
    await page.goForward();
    await page.waitForURL(href);
    await page.waitForFunction((query) => document.getElementById("component-directory-search")?.value === query,
      new URL(href).searchParams.get("query"));
  }
}));

test("cold and live hash navigation keeps the target, clears only conflicting dimensions and preserves view", () => inGallery(1440, async (page) => {
  for (const { href, active, query, scenario, view } of [
    { href: "/components?query=FileUpload&scenario=focus&client=kept#focus", active: "focus", scenario: "focus" },
    { href: "/components?query=FileUpload&scenario=focus&client=kept#file-upload", active: "file-upload", query: "FileUpload" },
    { href: "/components?query=FileUpload&scenario=focus&client=kept#prism-colors", active: "prism-colors" },
    { href: "/?view=review&query=missing&scenario=overlays&client=kept#chapter-tree", active: "chapter-tree", view: "review" },
    { href: "/?view=agent&query=missing&client=kept#review-category-2", active: "review-category-2", view: "agent" },
  ]) {
    await open(page, href);
    await expectFocus(page, active);
    const before = new URL(href, base);
    const after = location(page);
    assert.equal(after.hash, before.hash);
    assert.equal(after.searchParams.get("query"), query ?? null);
    assert.equal(after.searchParams.get("scenario"), scenario ?? null);
    assert.equal(after.searchParams.get("view"), view ?? null);
    assert.equal(after.searchParams.get("client"), "kept");
    assert.deepEqual((await reportHistory(page)).map(({ name }) => name), ["replaceState"]);
  }

  await open(page, "/components?query=FileUpload&scenario=Focus&client=kept#future-anchor");
  assert.equal(location(page).hash, "#future-anchor");
  assert.equal(location(page).searchParams.get("scenario"), null);
  await page.evaluate(() => { location.hash = "#top-bar"; });
  await expectFocus(page, "teacher-topbar");
  assert.equal(location(page).searchParams.get("query"), null);
  assert.equal(location(page).searchParams.get("client"), "kept");
  await page.reload();
  await expectFocus(page, "teacher-topbar");
  assert.equal(location(page).hash, "#top-bar");
}));

test("390px directory hash keeps filters, Escape returns to the trigger, and keyboard selection focuses the sample", () => inGallery(390, async (page) => {
  const href = "/components?query=Badge+ai-suggested&scenario=overlays&client=keep#component-directory-search";
  await page.goto(new URL(href, base).href);
  const trigger = page.getByRole("button", { name: "组件目录", exact: true });
  const drawer = page.getByRole("dialog", { name: "组件目录", exact: true });
  await drawer.getByRole("searchbox").waitFor();
  await expectFocus(page, "component-directory-search");
  assert.equal(location(page).searchParams.get("scenario"), "overlays");
  await page.keyboard.press("Escape");
  await drawer.waitFor({ state: "hidden" });
  await trigger.and(page.locator(":focus")).waitFor();
  await trigger.press("Enter");
  await expectFocus(page, "component-directory-search");
  await drawer.getByRole("button", { name: "关闭组件目录" }).click();
  await drawer.waitFor({ state: "hidden" });
  await trigger.and(page.locator(":focus")).waitFor();
  await trigger.press("Enter");
  await expectFocus(page, "component-directory-search");
  await drawer.getByRole("button", { name: "清除筛选" }).click();
  assert.deepEqual([...location(page).searchParams], [["client", "keep"]]);
  assert.equal(location(page).hash, "#component-directory-search");
  const search = drawer.getByRole("searchbox");
  await search.fill("Badge ai-suggested");
  await drawer.getByRole("link", { name: "状态标签", exact: true }).waitFor();
  await capture(page, "390-directory-query");
  await search.press("Tab");
  await drawer.getByRole("link", { name: "状态标签", exact: true }).and(page.locator(":focus")).waitFor();
  await page.keyboard.press("Enter");
  await drawer.waitFor({ state: "hidden" });
  await expectFocus(page, "status-labels");
  assert.equal(location(page).hash, "#status-labels");
  assert.equal(location(page).searchParams.get("query"), "Badge ai-suggested");
  assert.equal(location(page).searchParams.get("client"), "keep");
  await page.goBack();
  await expectFocus(page, "component-directory-search");
  assert.equal(await search.inputValue(), "Badge ai-suggested");
  await page.goForward();
  await drawer.waitFor({ state: "hidden" });
  await expectFocus(page, "status-labels");
}));
