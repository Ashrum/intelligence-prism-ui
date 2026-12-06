import assert from "node:assert/strict";
import { createHash } from "node:crypto";
import { readFile } from "node:fs/promises";
import { measureSurface } from "./measure-visual-contract.mjs";

export const artifactId = "ai-stage-artifact-shell";

async function artifactGeometry(shell, panelId) {
  return shell.evaluate((root, id) => {
    const panel = root.ownerDocument.getElementById(id);
    if (!panel || !root.contains(panel)) throw new Error("Selected tab panel is outside the artifact");
    const nodes = [
      ...root.querySelectorAll('[data-slot="ai-stage-artifact-header"] h3, [role="tab"], [data-slot="ai-stage-artifact-footer"] button'),
      ...panel.querySelectorAll("p, li, [data-slot=badge]"),
    ];
    const clipping = /^(clip|hidden|auto|scroll)$/;
    const issues = [];
    let fragments = 0;
    for (const node of nodes) {
      const range = root.ownerDocument.createRange();
      range.selectNodeContents(node);
      const rects = Array.from(range.getClientRects());
      if (node.matches("li")) {
        const box = node.getBoundingClientRect();
        // Ordered-list markers are outside the text range.
        rects.push({ left: box.left - 14, right: box.left, top: box.top, bottom: box.top });
      }
      if (!rects.length) issues.push("Missing text bounds: " + node.textContent.trim());
      fragments += rects.length;
      const visible = { left: 0, right: document.documentElement.clientWidth, top: -Infinity, bottom: Infinity };
      for (let parent = node; parent && parent !== document.body; parent = parent.parentElement) {
        const css = getComputedStyle(parent);
        if (css.display === "inline" || css.display === "contents") continue;
        const box = parent.getBoundingClientRect();
        if (clipping.test(css.overflowX)) {
          visible.left = Math.max(visible.left, box.left + parent.clientLeft);
          visible.right = Math.min(visible.right, box.left + parent.clientLeft + parent.clientWidth);
          if (Math.abs(parent.scrollLeft) > 1) issues.push("Horizontal scroll: " + (parent.dataset.slot ?? parent.className));
        }
        if (clipping.test(css.overflowY)) {
          visible.top = Math.max(visible.top, box.top + parent.clientTop);
          visible.bottom = Math.min(visible.bottom, box.top + parent.clientTop + parent.clientHeight);
        }
      }
      if (rects.some((box) => box.left < visible.left - 1 || box.right > visible.right + 1
        || box.top < visible.top - 1 || box.bottom > visible.bottom + 1)) {
        issues.push("Clipped text: " + node.textContent.trim());
      }
    }
    const { left, right, width } = root.getBoundingClientRect();
    const body = root.querySelector('[data-slot="ai-stage-artifact-body"]');
    return { left, right, width, viewportWidth: document.documentElement.clientWidth,
      pageOverflowPx: document.documentElement.scrollWidth - document.documentElement.clientWidth,
      internalOverflowPx: { horizontal: body.scrollWidth - body.clientWidth, vertical: body.scrollHeight - body.clientHeight },
      textTargets: nodes.length, textFragments: fragments, issues };
  }, panelId);
}

async function probePanelHitOwnership(page, panel) {
  const samples = {};
  for (const kind of ["outsideOverlay", "nestedButton"]) {
    try {
      const probeIsTopmost = await panel.evaluate((node, kind) => {
        const doc = node.ownerDocument;
        const { left, top, width, height } = node.getBoundingClientRect();
        const center = { x: left + width / 2, y: top + height / 2 };
        const nested = kind === "nestedButton";
        const probe = doc.createElement(nested ? "button" : "div");
        probe.dataset.m5FocusOwnershipProbe = kind;
        if (nested) probe.textContent = "Hit test";
        Object.assign(probe.style, {
          position: "fixed", left: (center.x - 5) + "px", top: (center.y - 5) + "px",
          width: "10px", height: "10px", margin: "0", padding: "0",
          zIndex: "2147483647", pointerEvents: "auto",
        });
        (nested ? node : doc.body).append(probe);
        return doc.elementFromPoint(center.x, center.y) === probe;
      }, kind);
      assert.equal(probeIsTopmost, true, kind + " did not intercept the focus target's center");
      const blocked = await panel.evaluate(measureSurface, { action: "focus" });
      assert.equal(blocked.actual, true, kind + " changed keyboard focus during the probe");
      assert.equal(blocked.targetHit, false, kind + " was incorrectly attributed to the focused panel");
      samples[kind] = blocked.targetHit;
    } finally {
      await page.locator("[data-m5-focus-ownership-probe]").evaluateAll((nodes) => nodes.forEach((node) => node.remove()));
    }
  }
  const restored = await panel.evaluate(measureSurface, { action: "focus" });
  assert.ok(restored.actual && restored.targetHit, "The panel hit was not restored after removing both probes");
  return { ...samples, restored: restored.targetHit };
}

export async function verifyArtifact(page, specimen, { minFocusContrast, checkOwnership }) {
  const shell = specimen.locator('[data-slot="ai-stage-artifact"]');
  await shell.getByRole("heading", { name: "项目核对清单", exact: true }).waitFor();
  const tabs = shell.getByRole("tablist", { name: "清单版本", exact: true });
  const reviewed = tabs.getByRole("tab", { name: /^V2 已确认/ });
  const draft = tabs.getByRole("tab", { name: /^V1 草稿/ });
  const focused = (locator) => locator.and(page.locator(":focus")).waitFor();
  const versions = [];

  for (const [tab, version, state, label, count, pendingCount] of [
    [reviewed, "V2", "synced", "V2 已确认", 3, 1],
    [draft, "V1", "unsynced", "V1 草稿", 2, 2],
  ]) {
    if (version === "V1") {
      await reviewed.press("ArrowLeft");
      await focused(draft);
      await page.keyboard.press("Enter");
    }
    await tab.and(tabs.locator('[aria-selected="true"]')).waitFor();
    assert.equal(await shell.getAttribute("data-state"), state);
    const panelId = await tab.getAttribute("aria-controls");
    assert.ok(panelId);
    // Base UI can keep the exiting panel mounted while the new version becomes active.
    const panel = shell.getByRole("tabpanel").and(shell.locator("[id=" + JSON.stringify(panelId) + "]:not([inert])"));
    await panel.waitFor();
    const source = await panel.locator("p").innerText();
    assert.equal(source, "项目材料.pdf · 第 3–4 页");
    const items = await panel.locator("ol > li").evaluateAll((nodes) => nodes.map((node) => {
      const pending = node.querySelector('[data-slot="badge"]')?.textContent.trim() === "待确认";
      const text = Array.from(node.childNodes).filter((part) => part.nodeType === Node.TEXT_NODE)
        .map((part) => part.textContent).join("").trim();
      return { text, pending };
    }));
    assert.equal(items.length, count);
    assert.equal(items.filter(({ pending }) => pending).length, pendingCount);
    assert.ok(items.every(({ text }) => text.length > 0));
    const recovery = version === "V2" ? "附件上传失败后保留草稿，并支持就地重试。" : "请确认附件失败后是否继续保留编辑草稿。";
    assert.ok(items.some(({ text }) => text === recovery));
    await page.evaluate(() => document.fonts.ready);
    const geometry = await artifactGeometry(shell, panelId);
    assert.ok(geometry.textTargets >= count + 5 && geometry.textFragments >= geometry.textTargets);
    assert.ok(geometry.left >= -1 && geometry.right <= geometry.viewportWidth + 1 && geometry.pageOverflowPx <= 1,
      JSON.stringify(geometry));
    assert.ok(geometry.internalOverflowPx.horizontal <= 1 && geometry.internalOverflowPx.vertical <= 1, JSON.stringify(geometry));
    assert.deepEqual(geometry.issues, []);

    const downloadButton = shell.getByRole("button", { name: "导出 " + version + " 文本", exact: true });
    await tab.focus();
    await page.keyboard.press("Tab");
    await focused(panel);
    const panelFocus = await panel.evaluate(measureSurface, { action: "focus" });
    const hitOwnership = checkOwnership && version === "V2" ? await probePanelHitOwnership(page, panel) : null;
    await page.keyboard.press("Tab");
    await focused(downloadButton);
    const rested = await panel.evaluate(measureSurface, { action: "focus" });
    assert.equal(rested.actual, false);
    assert.ok(panelFocus.actual && panelFocus.targetHit && panelFocus.focusVisible && panelFocus.candidates.some((candidate) =>
      candidate.matchesPublicToken && candidate.contrastRatio >= minFocusContrast && candidate.available.length >= 2
      && !rested.candidates.some((baseline) => baseline.layer === candidate.layer)), "Active version panel focus: " + JSON.stringify(panelFocus));
    const [download] = await Promise.all([page.waitForEvent("download"),
      version === "V1" ? downloadButton.press("Enter") : downloadButton.click()]);
    const filename = "项目核对清单-" + version + ".txt";
    const bytes = await readFile(await download.path());
    assert.equal(download.suggestedFilename(), filename);
    assert.equal(bytes.toString("utf8"), ["项目核对清单", label, source, "",
      ...items.map(({ text, pending }) => pending ? "[待确认] " + text : text), ""].join("\n"));
    const downloadReceipt = shell.getByText("已请求下载 " + filename, { exact: true });
    await downloadReceipt.and(shell.getByRole("status")).waitFor();
    versions.push({ version, state, items, geometry, panelFocus, ...hitOwnership && { hitOwnership }, filename, downloadBytes: bytes.length,
      downloadSha256: createHash("sha256").update(bytes).digest("hex") });
  }
  await draft.press("ArrowRight");
  await focused(reviewed);
  await page.keyboard.press("Space");
  await reviewed.and(tabs.locator('[aria-selected="true"]')).waitFor();
  assert.equal(await shell.getAttribute("data-state"), "synced");
  return { versions, keyboardReturnedToV2: true };
}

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
