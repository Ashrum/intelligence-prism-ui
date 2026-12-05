import assert from "node:assert/strict";
import { openPresetControls } from "./preset-controls.mjs";
import { mkdirSync, readFileSync, writeFileSync } from "node:fs";
import { createRequire } from "node:module";
import { join } from "node:path";
import { after, before, test } from "node:test";

const { chromium } = createRequire(import.meta.url)("playwright-core");
const base = new URL(process.env.GALLERY_URL ?? "http://127.0.0.1:5288/");
assert.ok(["127.0.0.1", "localhost", "[::1]"].includes(base.hostname));
const lock = JSON.parse(readFileSync(new URL("../../../docs/legacy-anchors.lock.json", import.meta.url)));
const evidenceDirectory = process.env.GALLERY_EVIDENCE_DIR;
const colors = [];
let browser;

before(async () => { browser = await chromium.launch({ executablePath: process.env.GALLERY_CHROME_BIN }); });
after(async () => {
  await browser?.close();
  if (!evidenceDirectory || !colors.length) return;
  mkdirSync(evidenceDirectory, { recursive: true });
  writeFileSync(join(evidenceDirectory, "forms-paper-colors.json"), JSON.stringify(colors, null, 2) + "\n");
});

function legacy(id) {
  const entry = lock.assets.find((item) => item.canonicalId === id);
  assert.ok(entry, id);
  return entry.legacyUrl;
}

async function scenario(width, run, { clock = false, theme = "light" } = {}) {
  const page = await browser.newPage({ viewport: { width, height: width > 760 ? 900 : 844 }, colorScheme: theme, reducedMotion: "reduce" });
  const errors = [];
  page.on("pageerror", (error) => errors.push(error.message));
  page.setDefaultTimeout(6000);
  try {
    if (clock) await page.clock.install();
    await run(page);
    assert.deepEqual(errors, [], "uncaught browser errors");
  } finally {
    await page.close();
  }
}

async function open(page, route, marker) {
  const url = new URL(route, base);
  const response = await page.goto(url.href);
  assert.equal(response.status(), 200, url.href);
  await page.locator(marker).first().waitFor();
  await page.evaluate(() => document.fonts.ready);
}

async function focused(page, element) {
  await element.and(page.locator(":focus")).waitFor();
}

async function capture(locator, name) {
  if (!evidenceDirectory) return;
  mkdirSync(evidenceDirectory, { recursive: true });
  await locator.screenshot({ path: join(evidenceDirectory, name + ".png"), animations: "disabled" });
}

async function captureControlComparison(page, comparison) {
  if (!evidenceDirectory) return;
  const originalViewport = page.viewportSize();
  const topbar = page.locator('[data-slot="gallery-topbar"]');
  const naturalHeight = (await comparison.boundingBox()).height;
  const topbarHeight = (await topbar.boundingBox()).height;
  const height = Math.max(1700, Math.ceil(naturalHeight + 2 * topbarHeight));
  await page.setViewportSize({ width: originalViewport.width, height });
  try {
    await comparison.evaluate((element) => element.scrollIntoView({ block: "center" }));
    await fitsViewport(page, comparison);
    const [header, bounds] = await Promise.all([topbar.boundingBox(), comparison.boundingBox()]);
    assert.ok(bounds.y >= header.y + header.height, "the full comparison is below the sticky top bar");
    await capture(comparison, "controls-comparison-1440");
  } finally {
    await page.setViewportSize(originalViewport);
  }
}

async function frameStage(frame, sandboxCount = 1) {
  for (const slot of ["showcase-header", "stage", "meta"]) {
    assert.equal(await frame.locator(`:scope > [data-slot="${slot}"]`).count(), 1, slot);
  }
  const stage = frame.locator(':scope > [data-slot="stage"]');
  assert.equal(await stage.locator('[data-role="sandbox-control"]').count(), 0);
  const sandbox = frame.locator(':scope > [data-slot="sandbox-controls"]');
  await openPresetControls(frame);
  assert.equal(await sandbox.count(), 1);
  assert.equal(await sandbox.locator('[data-role="sandbox-control"]').count(), sandboxCount);
  assert.equal(await frame.getByRole("button", { name: "重置演示", exact: true }).count(), 1);
  assert.equal(await sandbox.getByRole("button", { name: "重置演示", exact: true }).getAttribute("data-role"), "sandbox-control");
  assert.equal(await frame.locator('details[data-slot="meta"]').evaluate((element) => element.open), false);
  return stage;
}

async function checkFieldError(control, message) {
  const error = await control.evaluate((element) => {
    const activeError = element.closest('[data-slot="field"]').querySelector('[data-slot="field-error"]');
    const references = (element.getAttribute("aria-describedby") ?? "").split(/\s+/);
    return {
      invalid: element.getAttribute("aria-invalid"),
      message: activeError?.textContent,
      associated: !!activeError?.id && references.includes(activeError.id) && document.getElementById(activeError.id) === activeError,
    };
  });
  assert.deepEqual(error, { invalid: "true", message, associated: true });
}

async function noOverflow(locator, description) {
  const geometry = await locator.evaluate((element) => ({ client: element.clientWidth, scroll: element.scrollWidth }));
  assert.ok(geometry.scroll <= geometry.client + 1, `${description}: ${JSON.stringify(geometry)}`);
}

function assertVerticalReadingOrder(parent, boxes, label) {
  const subpixel = 1 / 64;
  let previous = parent;
  let nextTop = parent.top;
  for (const box of boxes) {
    assert.ok(box.top + subpixel >= nextTop, `${label}: ${box.name} starts at ${box.top}, before ${previous.name} ends at ${nextTop}`);
    assert.ok(box.bottom <= parent.bottom + subpixel, `${label}: ${box.name} extends past ${parent.name}`);
    nextTop = box.bottom;
    previous = box;
  }
}

async function checkControlsLayout(comparison, width) {
  const { outline, panels } = await comparison.evaluate((matrix) => {
    function box(element) {
      const { left, top, bottom, width, height } = element.getBoundingClientRect();
      return { name: element.textContent.trim() || element.getAttribute("data-slot") || element.localName, left, top, bottom, width, height };
    }
    function visibleBoxes(elements) {
      return [...elements].filter((element) =>
        !element.matches('[hidden], [aria-hidden="true"], input[type="hidden"]') && getComputedStyle(element).visibility === "visible")
        .map(box).filter((part) => part.width > 0 && part.height > 0);
    }
    function radioLayout(group) {
      const radios = [...group.querySelectorAll('[role="radio"]')];
      const labels = radios.flatMap((radio) => (radio.getAttribute("aria-labelledby") ?? "").split(/\s+/)
        .map((id) => document.getElementById(id))
        .filter((label) => label instanceof HTMLLabelElement && group.contains(label) &&
          label.control instanceof HTMLInputElement && label.control.type === "radio" && group.contains(label.control)));
      return { box: box(group), controls: visibleBoxes(radios), options: visibleBoxes(labels) };
    }
    return {
      outline: box(matrix),
      panels: [...matrix.querySelectorAll(":scope > [data-control-state]")].map((panel) => ({
        ...box(panel),
        name: panel.dataset.controlState,
        heading: box(panel.querySelector("h3")),
        cells: [...panel.querySelectorAll(":scope > .control-sample")].map((cell) => {
          const radioGroup = cell.querySelector('[role="radiogroup"]');
          return {
            ...box(cell),
            parts: visibleBoxes(cell.children),
            radio: radioGroup ? radioLayout(radioGroup) : null,
            errors: visibleBoxes(cell.querySelectorAll('[data-slot="field-error"]')).length,
          };
        }),
      })),
    };
  });
  assert.deepEqual(panels.map((panel) => panel.name), ["default", "disabled", "invalid"]);
  for (const panel of panels) {
    assert.equal(panel.cells.length, 9, panel.name);
    assert.equal(panel.cells.filter((cell) => cell.radio).length, 1, panel.name);
    assertVerticalReadingOrder(panel, [panel.heading, ...panel.cells], panel.name);
    assert.equal(panel.cells.reduce((errors, cell) => errors + cell.errors, 0), panel.name === "invalid" ? 7 : 0);
    for (const cell of panel.cells) {
      assert.ok(cell.parts.length > 0, cell.name);
      assertVerticalReadingOrder(cell, cell.parts, panel.name);
      if (cell.radio) {
        assert.equal(cell.radio.controls.length, 2, panel.name);
        assert.deepEqual(cell.radio.options.map(({ name }) => name), ["Draft", "Ready to review"], panel.name);
        assertVerticalReadingOrder(cell.radio.box, cell.radio.controls, panel.name);
        assertVerticalReadingOrder(cell.radio.box, cell.radio.options, panel.name);
      }
    }
  }
  if (width > 760) {
    assert.ok(panels[0].left < panels[1].left && panels[1].left < panels[2].left);
    const rows = panels.map(({ heading, cells }) => [heading, ...cells].map(({ top, bottom }) => [top, bottom]));
    assert.deepEqual(rows, Array(3).fill(rows[0]), "the start and end edges of every field row align across states");
  } else {
    assert.equal(new Set(panels.map((panel) => panel.left)).size, 1);
    assertVerticalReadingOrder(outline, panels, "stacked states");
  }
}

for (const width of [1440, 760, 480, 390]) {
  test(`G3 Controls field comparison, actionable Invalid and readonly at ${width}px`, () => scenario(width, async (page) => {
    await open(page, legacy("controls"), "#controls");
    const frame = page.locator("#controls");
    const stage = await frameStage(frame);
    const normal = stage.getByRole("region", { name: "Default", exact: true });
    const disabled = stage.getByRole("region", { name: "Disabled", exact: true });
    const invalid = stage.getByRole("region", { name: "Invalid", exact: true });
    const readOnly = stage.getByRole("region", { name: "只读", exact: true });

    const comparison = stage.locator(".controls-comparison");
    await checkControlsLayout(comparison, width);

    const disabledControls = disabled.locator(':is(button, input:not([type="hidden"]), textarea, [role="checkbox"], [role="radio"], [role="switch"]):visible');
    assert.ok(await disabledControls.count() >= 9);
    for (const control of await disabledControls.all()) {
      assert.equal(await control.isDisabled(), true, await control.evaluate((element) => element.outerHTML.slice(0, 180)));
    }
    for (const [selector, message] of [
      ['[placeholder="Assignment title"]', "Enter a title."],
      ['button[role="combobox"]', "This subject is unavailable for the class."],
      ['[placeholder="Find a subject"]', "Choose a subject from the list."],
      ["textarea", "Enter review instructions."],
      ['[role="checkbox"]', "Include at least one practice activity."],
      ['[role="radiogroup"]', "Choose a submission mode."],
      ['[role="switch"]', "Enable revisions for peer review."],
    ]) await checkFieldError(invalid.locator(selector), message);

    const [normalMode, disabledMode, invalidMode] = [normal, disabled, invalid].map((panel) =>
      panel.getByRole("radiogroup", { name: "Submission mode", exact: true }));
    const draft = normalMode.getByRole("radio", { name: "Draft", exact: true });
    const ready = normalMode.getByRole("radio", { name: "Ready to review", exact: true });
    assert.equal(await draft.getAttribute("aria-checked"), "true");
    assert.equal(await ready.getAttribute("aria-checked"), "false");
    for (const name of ["Draft", "Ready to review"]) {
      assert.equal(await disabledMode.getByRole("radio", { name, exact: true }).isDisabled(), true);
      const option = invalidMode.getByRole("radio", { name, exact: true });
      assert.equal(await option.isEnabled(), true);
      assert.equal(await option.getAttribute("aria-checked"), "false");
    }
    assert.equal(await readOnly.getByRole("radiogroup").count(), 0);
    assert.equal(await readOnly.getByRole("textbox").count(), 2);

    await normalMode.getByText("Ready to review", { exact: true }).click();
    assert.equal(await ready.getAttribute("aria-checked"), "true");
    assert.equal(await draft.getAttribute("aria-checked"), "false");
    await ready.press("ArrowUp");
    await focused(page, draft);
    assert.equal(await draft.getAttribute("aria-checked"), "true");
    await draft.press("ArrowDown");
    await focused(page, ready);
    assert.equal(await ready.getAttribute("aria-checked"), "true");
    assert.equal(await draft.getAttribute("aria-checked"), "false");

    const invalidSave = invalid.getByRole("button", { name: "Save assignment", exact: true });
    assert.equal(await invalidSave.isEnabled(), true);
    await invalidSave.click();
    await focused(page, invalid.getByRole("textbox", { name: "Assignment title" }));
    await invalid.getByText("Review the highlighted fields before saving.").waitFor();
    for (const control of await readOnly.getByRole("textbox").all()) {
      assert.equal(await control.evaluate((element) => element.readOnly && !element.disabled), true);
    }
    const normalTitle = normal.getByRole("textbox", { name: "Assignment title" });
    await normalTitle.fill("A new assignment");
    await normal.getByRole("button", { name: "Save assignment", exact: true }).click();
    await normal.getByText("Saved A new assignment.", { exact: true }).waitFor();
    await checkControlsLayout(comparison, width);
    assert.equal(await normal.getByRole("button", { name: "Show hints", exact: true }).getAttribute("aria-pressed"), "true");
    await normal.getByRole("button", { name: "Show hints", exact: true }).press("Space");
    assert.equal(await normal.getByRole("button", { name: "Show hints", exact: true }).getAttribute("aria-pressed"), "false");
    await frame.getByRole("button", { name: "重置演示", exact: true }).click();
    await focused(page, stage.getByRole("tab", { name: "Control states", selected: true }));
    assert.equal(await draft.getAttribute("aria-checked"), "true");
    assert.equal(await ready.getAttribute("aria-checked"), "false");
    assert.equal(await normalTitle.inputValue(), "Linear equations");
    assert.equal(await normal.getByRole("button", { name: "Show hints", exact: true }).getAttribute("aria-pressed"), "true");
    assert.equal(await normal.getByText("Saved A new assignment.", { exact: true }).count(), 0);
    await noOverflow(frame, "Controls frame");
    await noOverflow(stage, "Controls stage");
    if (width === 1440 || width === 390) {
      await open(page, "/preview/controls", "#controls");
      const previewStage = await frameStage(page.locator("#controls"));
      const previewComparison = previewStage.locator(".controls-comparison");
      await checkControlsLayout(previewComparison, width);
      await noOverflow(previewStage, "Controls preview stage");
      if (width === 1440) await captureControlComparison(page, previewComparison);
    }
  }));
}

for (const route of ["?controls=buttons#controls", "/preview/controls?controls=buttons"]) {
  test(`G3 Buttons entry resets duplicate runs and scoped feedback on ${route}`, () => scenario(390, async (page) => {
    await open(page, route, "#controls");
    const frame = page.locator("#controls");
    const stage = await frameStage(frame);
    const buttonTab = stage.getByRole("tab", { name: "Buttons", selected: true });
    await buttonTab.waitFor();
    const run = stage.getByRole("button", { name: "Run AI", exact: true });
    const reset = frame.getByRole("button", { name: "重置演示", exact: true });
    const readout = stage.getByText(/AI submissions:/);
    const neighbor = page.locator("#inline-submission").getByRole("textbox", { name: "作业标题" });
    if (await neighbor.count()) await neighbor.fill("另一张卡的草稿");

    for (let repetition = 0; repetition < 2; repetition++) {
      await run.press("Enter");
      await run.press("Enter");
      assert.equal(await readout.innerText(), "AI submissions: 1");
      assert.equal(await run.getAttribute("aria-busy"), "true");
      await reset.press("Enter");
      await focused(page, buttonTab);
      assert.equal(await run.getAttribute("aria-busy"), null);
      await page.clock.runFor(900);
      assert.equal(await readout.innerText(), "AI submissions: 0");
      if (await neighbor.count()) assert.equal(await neighbor.inputValue(), "另一张卡的草稿");
    }
    await stage.getByRole("button", { name: "Add · icon-xs", exact: true }).waitFor();
    await stage.getByRole("button", { name: "Save draft", exact: true }).press("Enter");
    await page.getByText("Draft saved", { exact: true }).waitFor();
    await reset.press("Enter");
    await page.getByText("Draft saved", { exact: true }).waitFor({ state: "hidden" });
  }, { clock: true }));
}

async function submissionSnapshot(stage) {
  return stage.evaluate((node) => {
    const receipt = node.querySelector("[data-submission-receipts]");
    return {
      inputs: [...node.querySelectorAll('input:not([type="hidden"])')].map((input) => input.value),
      status: receipt.textContent,
      receipts: Number(receipt.getAttribute("data-submission-receipts")),
      errors: node.querySelectorAll('[data-slot="field-error"]').length,
      busy: node.querySelector('button[type="submit"]').getAttribute("aria-busy"),
    };
  });
}

const forms = [
  { id: "inline-submission", title: "作业标题", button: "保存草稿", error: "请输入作业标题。", receipt: "草稿已保存。", marker: "#inline-submission" },
  { id: "form", title: "规则名称", button: "校验并提交", error: "请输入规则名称。", receipt: "已提交", marker: '.layout-fixture[data-fixture="form"]' },
];

for (const item of forms) {
  for (const [route, width] of [[legacy(item.id), 1440], [`/preview/${item.id}`, 390]]) {
    test(`G3 shared form validates, prevents duplicates and cancels stale work on ${route}`, () => scenario(width, async (page) => {
      await open(page, route, item.marker);
      const host = page.locator(item.marker);
      const stage = item.id === "form" ? host.locator('[data-slot="stage"]') : await frameStage(host);
      assert.equal(await stage.locator('[data-role="sandbox-control"]').count(), 0);
      const form = item.id === "form" ? stage : stage.locator("form");
      const title = stage.getByRole("textbox", { name: item.title });
      const submit = stage.getByRole("button", { name: item.button, exact: true });
      const reset = host.getByRole("button", { name: "重置演示", exact: true });
      const live = stage.locator("[data-submission-receipts]");
      const sandbox = host.locator('[data-slot="sandbox-controls"]');
      assert.equal(await sandbox.locator('[data-role="sandbox-control"]').count(), 1);
      assert.equal(await sandbox.getByRole("button", { name: "重置演示", exact: true }).count(), 1);
      assert.equal(await submit.getAttribute("type"), "submit");
      assert.equal(await reset.getAttribute("type"), "button");
      const initial = await submissionSnapshot(stage);
      await title.fill("");
      await submit.click();
      await stage.getByRole("alert").filter({ hasText: item.error }).waitFor();
      await checkFieldError(title, item.error);
      await focused(page, title);

      await title.fill("修正后的标题");
      await form.evaluate((node) => { node.requestSubmit(); node.requestSubmit(); });
      assert.equal(await stage.locator('button[type="submit"]').getAttribute("aria-busy"), "true");
      await page.clock.runFor(1000);
      assert.equal(await live.innerText(), item.receipt);
      assert.equal(await live.getAttribute("data-submission-receipts"), "1");
      assert.equal(await stage.getByRole("alert").count(), 0);

      for (let repetition = 0; repetition < 2; repetition++) {
        if (item.id === "form") await stage.getByRole("spinbutton", { name: "评分参数 1", exact: true }).fill("99");
        await title.fill(`编辑中 ${repetition}`);
        await submit.click();
        await page.clock.runFor(250);
        await reset.click();
        await focused(page, title);
        await page.clock.runFor(1250);
        assert.deepEqual(await submissionSnapshot(stage), initial);
        await focused(page, title);
      }

      await title.fill("较早提交");
      // Keep the first callback after its timer is cancelled to model a response already in transit.
      await form.evaluate((node) => {
        const setTimeout = window.setTimeout;
        window.setTimeout = (callback, delay, ...args) => {
          if (delay !== 1000 || typeof callback !== "function") return setTimeout(callback, delay, ...args);
          window.galleryHeldReceipt = () => callback(...args);
          return setTimeout(() => {}, delay);
        };
        try { node.requestSubmit(); } finally { window.setTimeout = setTimeout; }
      });
      assert.equal(await page.evaluate(() => typeof window.galleryHeldReceipt), "function");
      await reset.click();
      await title.fill("先回来的新提交");
      await submit.click();
      await page.clock.runFor(1100);
      const accepted = await submissionSnapshot(stage);
      assert.equal(accepted.receipts, 1);
      assert.equal(accepted.status, item.receipt);
      await focused(page, submit);
      await live.evaluate((node) => {
        window.galleryLateMutations = 0;
        new MutationObserver((records) => { window.galleryLateMutations += records.length; })
          .observe(node, { characterData: true, childList: true, subtree: true });
        window.galleryHeldReceipt();
      });
      await page.clock.runFor(32);
      assert.deepEqual(await submissionSnapshot(stage), accepted);
      assert.equal(await page.evaluate(() => window.galleryLateMutations), 0);
      await focused(page, submit);
      if (item.id === "form") {
        for (const [label, receipt] of [["保存", "已保存"], ["提交", "已提交"], ["下一步", "已进入下一步"]]) {
          await stage.getByRole("button", { name: label, exact: true }).click();
          await page.clock.runFor(1000);
          assert.equal(await live.innerText(), receipt);
        }
        assert.equal(await live.getAttribute("data-submission-receipts"), "4");
      }
      await noOverflow(stage, "Submission stage");
    }, { clock: true }));
  }
}

const appearanceTokens = [
  "--ole-surface-layer-0", "--ole-surface-layer-1", "--ole-surface-layer-2",
  "--ole-surface-overlay", "--ole-text-primary", "--ole-control-height-sm", "--ole-panel-padding",
];

async function appearance(locator) {
  return locator.evaluate((node, tokens) => {
    const style = getComputedStyle(node);
    return {
      context: node.closest("[data-ole-context]")?.getAttribute("data-ole-context"),
      density: node.closest("[data-ole-density]")?.getAttribute("data-ole-density"),
      scheme: style.colorScheme,
      foreground: style.color,
      background: style.backgroundColor,
      border: style.borderBlockStartColor,
      minHeight: style.minHeight,
      tokens: Object.fromEntries(tokens.map((token) => [token, style.getPropertyValue(token).trim()])),
    };
  }, appearanceTokens);
}

function srgb(color) {
  const cssColor = /^color\(srgb (.*)\)$/.exec(color);
  if (cssColor) {
    const [components, alpha = "1"] = cssColor[1].split("/");
    return [...components.trim().split(/\s+/).map(Number), Number(alpha)];
  }
  const rgbColor = /^rgba?\((.*)\)$/.exec(color);
  assert.ok(rgbColor, color);
  const [red, green, blue, alpha = 1] = rgbColor[1].split(/[,\s\/]+/).map(Number);
  return [red / 255, green / 255, blue / 255, alpha];
}

function sameColor(actual, expected) {
  const actualComponents = srgb(actual);
  const expectedComponents = srgb(expected);
  assert.ok(actualComponents.every((value, index) => Math.abs(value - expectedComponents[index]) < 0.000001),
    `${actual} versus ${expected}`);
}

function composite(top, bottom) {
  const alpha = top[3] + bottom[3] * (1 - top[3]);
  if (alpha === 0) return [0, 0, 0, 0];
  return [...top.slice(0, 3).map((channel, index) =>
    (channel * top[3] + bottom[index] * bottom[3] * (1 - top[3])) / alpha), alpha];
}

function relativeLuminance(color) {
  const [red, green, blue] = color.slice(0, 3).map((channel) => channel <= 0.04045
    ? channel / 12.92 : ((channel + 0.055) / 1.055) ** 2.4);
  return red * 0.2126 + green * 0.7152 + blue * 0.0722;
}

async function paint(locator) {
  const raw = await locator.evaluate((node) => {
    function layer(element, pseudoElement) {
      const style = getComputedStyle(element, pseudoElement);
      return {
        background: style.backgroundColor,
        image: style.backgroundImage,
        border: style.borderBlockStartColor,
        opacity: Number(style.opacity),
        blend: style.mixBlendMode,
        content: style.content,
      };
    }
    const stack = [];
    for (let parent = node; parent; parent = parent.parentElement) {
      stack.unshift({
        element: parent.localName,
        id: parent.id,
        className: parent.className,
        slot: parent.getAttribute("data-slot"),
        fill: layer(parent),
        before: layer(parent, "::before"),
        after: layer(parent, "::after"),
      });
    }
    return { foreground: getComputedStyle(node).color, stack };
  });
  const stack = raw.stack.map((node) => {
    const parts = Object.fromEntries(["fill", "before", "after"].map((part) => [
      part, { ...node[part], alpha: srgb(node[part].background)[3] },
    ]));
    assert.equal(parts.fill.image, "none", node.className);
    assert.equal(parts.fill.opacity, 1, node.className);
    assert.equal(parts.fill.blend, "normal", node.className);
    for (const generated of [parts.before, parts.after]) {
      if (generated.content !== "none" && generated.content !== "normal") {
        assert.equal(generated.alpha, 0, `generated background for ${node.className}`);
        assert.equal(generated.image, "none", `generated image for ${node.className}`);
      }
    }
    return { ...node, ...parts };
  });
  const background = stack.reduce((below, current) => composite(srgb(current.fill.background), below), [0, 0, 0, 0]);
  assert.equal(background[3], 1, "the sampled surface must resolve to an opaque final color");
  const foreground = composite(srgb(raw.foreground), background);
  const bgLuminance = relativeLuminance(background);
  const fgLuminance = relativeLuminance(foreground);
  return {
    foreground: raw.foreground, foregroundAlpha: srgb(raw.foreground)[3], stack,
    compositeBackground: background, compositeForeground: foreground,
    backgroundLuminance: bgLuminance, foregroundLuminance: fgLuminance,
    contrast: (Math.max(bgLuminance, fgLuminance) + 0.05) / (Math.min(bgLuminance, fgLuminance) + 0.05),
  };
}

async function paperColors(page, backdrop, instance, label) {
  const paper = backdrop.locator("[data-paper-body]");
  const text = paper.locator("p.text-read-body").first();
  const outer = await appearance(backdrop);
  const inner = await appearance(paper);
  assert.equal(outer.context, "dark");
  assert.equal(inner.context, "paperForcedLight");
  sameColor(outer.background, outer.tokens["--ole-surface-layer-0"]);
  sameColor(inner.background, inner.tokens["--ole-surface-layer-1"]);
  assert.notEqual(outer.tokens["--ole-text-primary"], inner.tokens["--ole-text-primary"]);
  const backPaint = await paint(backdrop);
  const paperPaint = await paint(text);
  assert.ok(backPaint.backgroundLuminance < 0.20, `backdrop ${backPaint.backgroundLuminance}`);
  assert.ok(paperPaint.contrast >= 18, `paper contrast ${paperPaint.contrast}`);
  colors.push({ instance, label, viewport: page.viewportSize(), backdrop: backPaint, paper: paperPaint, tokens: { outer, inner } });
}

async function fitsViewport(page, locator) {
  const rectangle = await locator.boundingBox();
  const viewport = page.viewportSize();
  assert.ok(rectangle && rectangle.x >= -1 && rectangle.y >= -1, JSON.stringify(rectangle));
  assert.ok(rectangle.x + rectangle.width <= viewport.width + 1, JSON.stringify(rectangle));
  assert.ok(rectangle.y + rectangle.height <= viewport.height + 1, JSON.stringify(rectangle));
}

async function paperPortal(page, backdrop, side, label, expectedDensity) {
  const kind = await backdrop.getAttribute("data-paper-backdrop");
  const context = side === "inside" ? "paperForcedLight" : "dark";
  const scheme = side === "inside" ? "light" : "dark";
  const trigger = backdrop.getByRole("button", { name: label, exact: true });
  const triggerAppearance = await appearance(trigger);
  assert.equal(triggerAppearance.context, context);
  const host = page.locator(`[data-paper-owner="${kind}"][data-paper-portals="${side}"]`);
  const popup = host.locator('[data-slot="popover-popup"]');
  const child = popup.getByRole("combobox", { name: "阅读方式", exact: true });
  const close = popup.getByRole("button", { name: "关闭阅读选项", exact: true });
  await trigger.press("Enter");
  await popup.waitFor();
  await focused(page, child);
  await fitsViewport(page, popup);
  for (const [subject, name] of [[trigger, "trigger"], [popup, "portal popover"], [child, "nested trigger"], [close, "child button"]]) {
    const style = await appearance(subject);
    assert.equal(style.context, context, name);
    assert.equal(style.density, expectedDensity, name);
    assert.equal(style.scheme, scheme, name);
    assert.deepEqual(style.tokens, triggerAppearance.tokens, name);
  }
  const popupStyle = await appearance(popup);
  sameColor(popupStyle.background, popupStyle.tokens["--ole-surface-overlay"]);
  const closeStyle = await appearance(close);
  assert.equal(closeStyle.minHeight, closeStyle.tokens["--ole-control-height-sm"]);

  const nested = host.locator('[data-slot="select-popup"]');
  await child.press("Enter");
  await nested.waitFor();
  await fitsViewport(page, nested);
  const nestedStyle = await appearance(nested);
  assert.equal(nestedStyle.context, context);
  assert.equal(nestedStyle.density, expectedDensity);
  assert.equal(nestedStyle.scheme, scheme);
  assert.deepEqual(nestedStyle.tokens, triggerAppearance.tokens);
  await page.keyboard.press("Escape");
  await nested.waitFor({ state: "hidden" });
  await popup.waitFor();
  await focused(page, child);
  await child.press("Enter");
  await nested.getByRole("option", { name: "逐项阅读", exact: true }).click();
  await nested.waitFor({ state: "hidden" });
  await popup.getByText("按标尺顺序定位题干与作答，再查看对应批注。").waitFor();
  await focused(page, child);
  await page.keyboard.press("Escape");
  await popup.waitFor({ state: "hidden" });
  await focused(page, trigger);
}

async function setGalleryPreference(page, name, value) {
  const compactTrigger = page.getByRole("button", { name: "主题与密度", exact: true });
  const hasCompactTrigger = await compactTrigger.isVisible();
  if (hasCompactTrigger) await compactTrigger.press("Enter");
  const trigger = page.getByRole("combobox", { name, exact: true });
  await trigger.press("Enter");
  await page.getByRole("option", { name: value, exact: true }).click();
  if (hasCompactTrigger && await compactTrigger.getAttribute("aria-expanded") === "true") {
    await page.keyboard.press("Escape");
    await focused(page, compactTrigger);
  }
}

async function surfaceLayers(stage) {
  const levels = stage.locator('[data-surface-layer="0"] > [data-surface-layer="1"] > [data-surface-layer="2"]');
  assert.equal(await levels.count(), 1, "surface layers form one nested example");
  const appearances = await Promise.all([0, 1, 2].map((index) => appearance(stage.locator(`[data-surface-layer="${index}"]`))));
  appearances.forEach((style, index) => sameColor(style.background, style.tokens[`--ole-surface-layer-${index}`]));
  assert.equal(new Set(appearances.map((style) => style.background)).size, 3);
  return appearances.map((style) => style.background);
}

for (const width of [1440, 390]) {
  test(`G6 Foundations local backdrop, nested portals, surfaces, rulers and neighbor isolation at ${width}px`, () => scenario(width, async (page) => {
    await open(page, legacy("foundations"), "#foundations");
    const frame = page.locator("#foundations");
    const stage = await frameStage(frame, 2);
    const sandbox = frame.locator('[data-slot="sandbox-controls"]');
    const dark = sandbox.getByRole("switch", { name: "暗色纸面背板", exact: true });
    const ruler = stage.getByRole("switch", { name: "显示结构标尺", exact: true });
    const backdrop = stage.locator('[data-paper-backdrop="foundations"]');
    const neighbor = page.locator("#inline-submission").getByRole("textbox", { name: "作业标题" });
    const initialLightLayers = await surfaceLayers(stage);
    const initialRoot = await appearance(page.locator("html"));
    assert.equal(initialRoot.context, "light");
    assert.equal(initialRoot.density, "default");

    await neighbor.fill("另一张卡的纸面检查草稿");
    await dark.press("Space");
    assert.equal(await dark.getAttribute("aria-checked"), "true");
    await paperColors(page, backdrop, "foundations", "light root, dark local backdrop");
    await capture(backdrop, `foundations-dark-backdrop-${width}`);
    await paperPortal(page, backdrop, "outside", "纸外阅读选项", "default");
    await paperPortal(page, backdrop, "inside", "Paper formula guide", "default");
    assert.deepEqual(await appearance(page.locator("html")), initialRoot);
    assert.equal((await appearance(neighbor)).context, "light");
    assert.equal(await neighbor.inputValue(), "另一张卡的纸面检查草稿");

    const structuralReadout = stage.locator("[data-structural-reading]");
    await stage.getByRole("button", { name: /Q1 · Rubric/ }).hover();
    assert.equal(await structuralReadout.innerText(), "Row Q1, Column Rubric");
    const selected = stage.getByRole("button", { name: /Q2 · Rubric/ });
    await selected.focus();
    await focused(page, selected);
    await selected.and(page.locator('[aria-current="true"]')).waitFor();
    assert.equal(await structuralReadout.innerText(), "Row Q2, Column Rubric");
    assert.equal(await selected.getAttribute("aria-current"), "true");
    await ruler.press("Space");
    await focused(page, ruler);
    assert.equal(await stage.locator(".prism-paper-frame").count(), 0);
    assert.equal(await structuralReadout.innerText(), "Row Q2, Column Rubric");
    await ruler.press("Space");
    await focused(page, ruler);
    assert.equal(await stage.locator(".prism-paper-frame").count(), 1);
    assert.equal(await selected.getAttribute("aria-current"), "true");

    await setGalleryPreference(page, "Density", "Compact");
    await setGalleryPreference(page, "Theme", "Dark");
    const globalDark = await appearance(page.locator("html"));
    assert.equal(globalDark.context, "dark");
    assert.equal(globalDark.density, "compact");
    assert.notDeepEqual(await surfaceLayers(stage), initialLightLayers);
    await paperPortal(page, backdrop, "outside", "纸外阅读选项", "compact");
    await paperPortal(page, backdrop, "inside", "Paper formula guide", "compact");
    assert.equal((await appearance(neighbor)).density, "compact");
    const reset = frame.getByRole("button", { name: "重置演示", exact: true });
    for (let repetition = 0; repetition < 2; repetition++) {
      await reset.press("Enter");
      await focused(page, dark);
      assert.equal(await dark.getAttribute("aria-checked"), "false");
      assert.equal(await ruler.getAttribute("aria-checked"), "true");
      assert.equal(await structuralReadout.innerText(), "Row Q1, Column Stem");
      assert.equal(await backdrop.count(), 1);
      assert.equal(await stage.locator(".prism-paper-frame").count(), 1);
      assert.deepEqual(await appearance(page.locator("html")), globalDark);
      assert.equal(await neighbor.inputValue(), "另一张卡的纸面检查草稿");
      await dark.press("Space");
      await selected.focus();
    }
    assert.equal(await stage.getByRole("link", { name: "纸面标尺夹具", exact: true }).getAttribute("href"), "/?view=specimen#focus");
    assert.equal(await stage.getByRole("link", { name: "进度与柱状图", exact: true }).getAttribute("href"), "/?view=specimen#data-textures");
    assert.equal(await page.locator('#data-textures > [data-slot="stage"]').count(), 1);
    await noOverflow(frame, "Foundations frame");
    await noOverflow(stage, "Foundations stage");
  }));
}

test("Foundations opens the formula guide in place and links to interactive specimen canvases", () => scenario(1440, async (page) => {
  const origin = new URL("?view=specimen&state=examples#foundations", base);
  await page.goto(origin.href);
  const guide = page.getByRole("button", { name: "Paper formula guide", exact: true });
  await guide.scrollIntoViewIfNeeded();
  const scroll = await page.evaluate(() => window.scrollY);
  await guide.click();
  const mode = page.getByRole("combobox", { name: "阅读方式", exact: true });
  await focused(page, mode);
  assert.equal(await page.evaluate(() => window.scrollY), scroll);
  await page.keyboard.press("Escape");
  await focused(page, guide);

  for (const [name, id, content] of [
    ["纸面标尺夹具", "focus", "[data-paper-body]"],
    ["进度与柱状图", "data-textures", ".foundation-retest-bars [data-series]"],
  ]) {
    await page.getByRole("link", { name, exact: true }).click();
    const canvas = page.locator(`[data-stage-scene="${id}"]`);
    await canvas.locator(content).first().waitFor();
    assert.equal(page.frames().length, 1);
    await page.goBack();
    await guide.waitFor();
    assert.equal(page.url(), origin.href);
  }
}));

for (const [route, width] of [[legacy("focus"), 1440], ["/preview/focus", 390]]) {
  test(`G6 Focus backdrop, coordinates, inspector, nested paper portals and resets on ${route}`, () => scenario(width, async (page) => {
    await open(page, "/components", ".gallery-shell");
    await setGalleryPreference(page, "Density", "Compact");
    await open(page, route, '[data-paper-backdrop="focus"]');
    const fixture = page.locator('.layout-fixture[data-fixture="focus"]');
    const stage = fixture.locator('[data-slot="stage"]');
    const backdrop = fixture.locator('[data-paper-backdrop="focus"]');
    assert.equal(await stage.locator('[data-role="sandbox-control"]').count(), 0);
    const sandbox = backdrop.locator('[data-slot="sandbox-controls"]');
    assert.equal(await sandbox.locator('[data-role="sandbox-control"]').count(), 1);
    assert.equal(await sandbox.getByRole("button", { name: "重置演示", exact: true }).count(), 1);
    const initialRoot = await appearance(page.locator("html"));
    assert.equal(initialRoot.context, "light");
    assert.equal(initialRoot.density, "compact");
    await paperColors(page, backdrop, "focus", "light root, persistent dark local backdrop");
    await paperPortal(page, backdrop, "outside", "纸外阅读选项", "compact");
    await paperPortal(page, backdrop, "inside", "纸内阅读选项", "compact");
    assert.deepEqual(await appearance(page.locator("html")), initialRoot);
    assert.equal(await fixture.locator('[data-slot="workbench-main"] [data-paper-portals]').count(), 0);

    const readout = backdrop.locator(".fixture-focus-sheet").getByText("第 6 题 · 作答记录", { exact: true });
    const answer = backdrop.getByRole("region", { name: "作答记录", exact: true });
    await answer.focus();
    assert.equal(await answer.getAttribute("aria-current"), "true");
    assert.equal(await readout.count(), 1);
    if (width === 390) await readout.waitFor();
    const printPitch = await backdrop.locator(".prism-paper-frame").evaluate((surface) => {
      const top = [...surface.querySelectorAll(".prism-paper-top > span")].slice(0, 2);
      const left = [...surface.querySelectorAll(".prism-paper-left > span")].slice(0, 2);
      return {
        horizontal: top[1].getBoundingClientRect().x - top[0].getBoundingClientRect().x,
        vertical: left[1].getBoundingClientRect().y - left[0].getBoundingClientRect().y,
        text: [top[0].textContent, left[0].textContent].join("/"),
        tickImages: [getComputedStyle(top[0].parentElement).backgroundImage, getComputedStyle(left[0].parentElement).backgroundImage],
      };
    });
    for (const distance of [printPitch.horizontal, printPitch.vertical]) {
      // Chromium lays out each grid coordinate on a 1/64 CSS pixel boundary.
      assert.ok(Math.abs(distance - 160) <= 1 / 64, `160px coordinate pitch, measured ${distance}`);
    }
    assert.equal(printPitch.text, "00/A");
    assert.ok(printPitch.tickImages.every((image) => image.includes("repeating-linear-gradient")));
    const edge = backdrop.getByRole("button", { name: "贴边", exact: true });
    await edge.click();
    assert.equal(await backdrop.locator(".fixture-focus-sheet").getAttribute("data-fixture-edge"), "true");
    await backdrop.getByRole("button", { name: "标准留白", exact: true }).click();
    assert.equal(await backdrop.locator(".fixture-focus-sheet").getAttribute("data-fixture-edge"), "false");

    const theme = backdrop.getByRole("combobox", { name: "主题", exact: true });
    await theme.press("Enter");
    await page.getByRole("option", { name: "Dark", exact: true }).click();
    const globalDark = await appearance(page.locator("html"));
    assert.equal(globalDark.context, "dark");
    assert.equal(globalDark.density, "compact");
    await paperColors(page, backdrop, "focus", "dark root");
    await paperPortal(page, backdrop, "inside", "纸内阅读选项", "compact");

    const openAuxiliary = page.getByRole("button", { name: "辅助", exact: true });
    const grading = page.getByRole("region", { name: "评分检查器", exact: true });
    const agent = page.getByRole("region", { name: "复核 Agent", exact: true });
    const score = grading.getByRole("textbox", { name: "当前答案评分", exact: true });
    const storedNote = backdrop.getByRole("textbox", { name: "原卷批注", exact: true });
    for (let repetition = 0; repetition < 2; repetition++) {
      if (width === 390) await openAuxiliary.press("Enter");
      await grading.getByRole("button", { name: "保存评分", exact: true }).click();
      await checkFieldError(score, "请输入分数。");
      await focused(page, score);
      await score.fill("7");
      await grading.getByRole("button", { name: "保存评分", exact: true }).click();
      await grading.getByText("已保存 7 分", { exact: true }).waitFor();
      await grading.getByRole("button", { name: "Agent", exact: true }).click();
      await agent.getByRole("textbox", { name: "Agent 草稿", exact: true }).fill("复核工作单");
      await agent.getByRole("button", { name: "检查器", exact: true }).click();
      assert.equal(await score.inputValue(), "7");
      if (width === 390) {
        await page.keyboard.press("Escape");
        await grading.waitFor({ state: "hidden" });
        await focused(page, openAuxiliary);
      }
      await storedNote.fill("纸上的批注");
      await backdrop.getByRole("button", { name: "重置演示", exact: true }).press("Enter");
      await focused(page, backdrop.getByRole("button", { name: "纸外阅读选项", exact: true }));
      assert.equal(await storedNote.inputValue(), "");
      assert.equal(await backdrop.getByRole("region", { name: "题干", exact: true }).getAttribute("aria-current"), "true");
      assert.deepEqual(await appearance(page.locator("html")), globalDark);
      if (width === 390) await openAuxiliary.press("Enter");
      assert.equal(await score.inputValue(), "");
      await grading.getByRole("button", { name: "Agent", exact: true }).click();
      assert.equal(await agent.getByRole("textbox", { name: "Agent 草稿", exact: true }).inputValue(), "");
      await agent.getByRole("button", { name: "检查器", exact: true }).click();
      if (width === 390) await page.keyboard.press("Escape");
    }
    await noOverflow(backdrop, "Focus backdrop");
    await noOverflow(fixture.locator('[data-slot="workbench-focus-stage"]'), "Focus paper scroller");
  }));
}
