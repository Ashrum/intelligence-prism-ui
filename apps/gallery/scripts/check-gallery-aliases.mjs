import assert from "node:assert/strict";
import { mkdir } from "node:fs/promises";
import { join } from "node:path";
import { inspectInventory } from "./visual-contract-inventory.mjs";

// Keep the acceptance targets independent of the production mapping.
export const cases = [
  ["ai-branch", 83, "versions", "ai-message", "versions", "图示版"],
  ["ai-branch", 83, "single", "ai-message", "single-version", "初稿"],
  ["ai-task", 85, "running", "ai-plan", "task-running", "核对答案和解析"],
  ["ai-task", 85, "error", "ai-plan", "task-error", "第 2 题缺少配图"],
  ["ai-task", 85, "done", "ai-plan", "task-done", "导出讲义"],
];

export function verifyTarget(row, sample) {
  const [id, number, original, target, state, text] = sample;
  const url = new URL(row.url);
  assert.equal(row.requestedId, id);
  assert.equal(row.number, number);
  assert.equal(row.navigation, row.url, "Expected a fresh document for the requested alias");
  assert.equal(url.hash, "#" + id);
  assert.equal(url.searchParams.get("state"), original);
  assert.equal(row.targetId, target);
  assert.equal(row.actual, state);
  assert.equal(row.pressed, state);
  assert.equal(row.mounts, 1);
  assert.ok(row.text.includes(text), "Incorrect rendered scenario for " + id + "/" + original);
  if (id === "ai-task") assert.equal(row.status, original);
  else assert.equal(row.versions, original === "single" ? 0 : 1);
}

export async function verifyPrimaryCards(context, base, primary) {
  const page = await context.newPage();
  try {
    await page.goto(new URL("?view=library", base).href);
    await page.locator("[data-library-card]").first().waitFor();
    const cards = await page.locator("[data-library-card]").evaluateAll(nodes => nodes.map(node => ({
      id: node.dataset.libraryCard, number: node.querySelector("kbd")?.textContent.trim(),
      target: new URL(node.href).hash.slice(1), visible: node.checkVisibility({ visibilityProperty: true, opacityProperty: true }),
    })));
    assert.equal(cards.length, 81);
    assert.ok(cards.every(card => card.id === card.target && card.visible));
    const result = inspectInventory(primary, cards);
    assert.ok(result.valid, JSON.stringify(result));
    return result;
  } finally { await page.close(); }
}

export async function recordCompatibility(context, base, out, theme) {
  const page = await context.newPage();
  const rows = [];
  const errors = [];
  page.on("pageerror", e => errors.push(e.message));
  await mkdir(join(out, "aliases"), { recursive: true });
  try {
    for (const sample of cases) {
      const [id, number, original, parent, state] = sample;
      const pair = [];
      for (const [requestedId, n, preset] of [[parent, number === 83 ? 49 : 84, state], [id, number, original]]) {
        const url = new URL("?view=specimen&state=" + preset + "#" + requestedId, base).href;
        // #49 and #83 can differ only by fragment. Force a new document for both.
        await page.goto("about:blank");
        const response = await page.goto(url);
        assert.ok(response?.ok() && response.request().isNavigationRequest());
        const scene = page.locator("[data-stage-state] [data-stage-specimen]");
        await scene.waitFor();
        await page.evaluate(async () => {
          await document.fonts.ready;
          await new Promise(resolve => requestAnimationFrame(() => requestAnimationFrame(() => resolve())));
        });
        const navigation = await page.evaluate(() => document.URL);
        assert.equal(navigation, url);
        assert.equal(page.url(), url);
        const result = await page.evaluate(() => {
          const get = selector => document.querySelector(selector);
          const selected = document.querySelectorAll('[data-preset][aria-pressed="true"]');
          return {
            targetId: get("[data-specimen-id]")?.dataset.specimenId, actual: get("[data-stage-state]")?.dataset.stageState,
            mounts: document.querySelectorAll("[data-stage-specimen]").length,
            pressed: selected.length === 1 ? selected[0].dataset.preset : null,
            text: get("[data-stage-specimen]").innerText, status: get('[data-slot="ai-task"]')?.dataset.status,
            versions: document.querySelectorAll('[data-slot="ai-branch-page"]').length,
            theme: document.documentElement.dataset.oleContext, width: innerWidth,
          };
        });
        assert.equal(result.theme, theme);
        const screenshot = `aliases/${n}-${preset}-${result.width}-${theme}.png`;
        await page.screenshot({ path: join(out, screenshot), animations: "disabled", fullPage: true });
        pair.push({ requestedId, number: n, url, navigation, targetState: state, screenshot, ...result });
      }
      const [primary, alias] = pair;
      verifyTarget(alias, sample);
      const semantics = ({ targetId, actual, mounts, pressed, text, status, versions }) => ({ targetId, actual, mounts, pressed, text, status, versions });
      assert.deepEqual(semantics(alias), semantics(primary));
      assert.notEqual(alias.screenshot, primary.screenshot);
      rows.push({ ...alias, primary });
    }
    assert.deepEqual(errors, []);
    return rows;
  } finally { await page.close(); }
}
