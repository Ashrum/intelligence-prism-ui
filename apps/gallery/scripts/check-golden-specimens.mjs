import assert from "node:assert/strict";
import { measureSurface } from "./measure-visual-contract.mjs";

export async function verifyRelatedDates(page, specimen, theme, density, measurePopup) {
  const dateStage = specimen.locator("[data-date-stage]");
  const rangeField = dateStage.locator("[data-stage-specimen]");
  const trigger = rangeField.locator("[data-date-picker-trigger]");
  const popup = dateStage.locator('[data-date-stage-portal] [data-slot="popover-popup"]:has([data-slot="calendar"])');
  const focused = (locator) => locator.and(page.locator(":focus")).waitFor();
  await trigger.press("ArrowDown");
  await popup.waitFor();
  await focused(popup.locator('[data-day] button[tabindex="0"]'));
  await page.waitForFunction(() => {
    const dateStage = document.querySelector("[data-date-stage]");
    const popup = dateStage?.querySelector('[data-date-stage-portal] [data-slot="popover-popup"]');
    const canvas = dateStage?.closest('[data-slot="ruler-sheet-canvas"]');
    return popup && canvas && canvas.getBoundingClientRect().bottom - popup.getBoundingClientRect().bottom >= 63.75;
  });
  const geometry = await popup.evaluate((node) => {
    const portal = node.closest("[data-date-stage-portal]");
    const stage = portal.closest("[data-date-stage]");
    const field = stage.querySelector("[data-stage-specimen]");
    const canvas = stage.closest('[data-slot="ruler-sheet-canvas"]').getBoundingClientRect();
    const trigger = field.querySelector("[data-date-picker-trigger]");
    const anchor = trigger.getBoundingClientRect();
    const popup = node.getBoundingClientRect();
    const box = (r) => ({ left: r.left, right: r.right, width: r.width });
    return {
      anchorGapPx: node.closest("[data-side]").dataset.side === "top" ? anchor.top - popup.bottom : popup.top - anchor.bottom,
      bottomClearancePx: canvas.bottom - popup.bottom,
      anchor: box(anchor), popup: box(popup),
      paperContext: node.closest("[data-ole-context]")?.dataset.oleContext,
      triggerContext: trigger.closest("[data-ole-context]")?.dataset.oleContext,
      canvasContext: stage.parentElement.closest("[data-ole-context]")?.dataset.oleContext,
      density: node.closest("[data-ole-density]")?.dataset.oleDensity,
      portalOwnedByStage: portal.parentElement === stage && !field.contains(portal),
      viewportWidth: document.documentElement.clientWidth,
      pageOverflowPx: document.documentElement.scrollWidth - document.documentElement.clientWidth,
    };
  });
  assert.equal(geometry.paperContext, "paperForcedLight");
  assert.equal(geometry.triggerContext, geometry.paperContext);
  assert.equal(geometry.canvasContext, theme);
  assert.equal(geometry.density, density);
  assert.equal(geometry.portalOwnedByStage, true);
  assert.ok(Math.abs(geometry.anchorGapPx - 6) <= 1 && geometry.bottomClearancePx >= 63.75, JSON.stringify(geometry));
  assert.ok(Math.abs(geometry.anchor.left - geometry.popup.left) <= 1
    && Math.abs(geometry.anchor.width - geometry.popup.width) <= 1, JSON.stringify(geometry));
  assert.ok(geometry.popup.left >= -1 && geometry.popup.right <= geometry.viewportWidth + 1
    && geometry.pageOverflowPx <= 1, JSON.stringify(geometry));

  const day = (iso) => popup.locator('[data-day="' + iso + '"] button');
  const contrastTargets = [
    ["confirmedLabel", dateStage.getByText("已确认日期", { exact: true })],
    ["rangeLabel", rangeField.getByText("考试日期范围", { exact: true })],
    ["rangeTrigger", trigger],
    ["calendarDay", day("2026-12-08")],
    ["rangeShortcut", popup.getByRole("button", { name: "未来一周", exact: true })],
  ];
  const contrast = {};
  for (const [key, target] of contrastTargets) {
    const sample = await target.evaluate(measureSurface, { action: "text-contrast" });
    assert.ok(sample.ratio >= 4.5, key + " text contrast: " + JSON.stringify(sample));
    contrast[key] = sample;
  }
  const popupHit = await measurePopup(popup);
  await day("2026-12-05").click();
  await page.keyboard.press("Escape");
  await popup.waitFor({ state: "hidden" });
  await focused(trigger);
  await trigger.press("Enter");
  await popup.waitFor();
  await day("2026-12-08").click();
  await popup.waitFor({ state: "hidden" });
  await focused(trigger);
  const range = await trigger.innerText();
  assert.match(range, /12月5日.*12月8日/);

  const more = dateStage.getByRole("button", { name: "更多日期选项", exact: true });
  await more.click();
  const parent = dateStage.getByRole("dialog", { name: "更多日期选项", exact: true });
  const makeup = parent.locator("[data-date-picker-trigger]");
  await makeup.press("ArrowDown");
  const nested = dateStage.getByRole("dialog", { name: "补考日期", exact: true });
  await nested.waitFor();
  assert.equal(await nested.evaluate((node) => node.closest("[data-ole-context]")?.dataset.oleContext), geometry.paperContext);
  assert.equal(await nested.evaluate((node) => node.closest("[data-date-stage-portal]")?.closest("[data-date-stage]") != null), true);
  await page.keyboard.press("Escape");
  await nested.waitFor({ state: "hidden" });
  await focused(makeup);
  assert.equal(await parent.isVisible(), true);
  await page.keyboard.press("Escape");
  await parent.waitFor({ state: "hidden" });
  await focused(more);
  return { geometry, contrast, popupHit, range, focusReturned: true, halfRangeRetained: true, nestedEscapeReturnedFocus: true };
}
