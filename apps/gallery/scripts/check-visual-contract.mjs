import { createHash } from "node:crypto";
import { galleryNumbers } from "../src/gallery-numbering.ts";
import { createInventory, inspectInventory } from "./visual-contract-inventory.mjs";
import { execFileSync } from "node:child_process";
import { mkdir, readFile, readdir, writeFile } from "node:fs/promises";
import { createRequire } from "node:module";
import path from "node:path";
import { fileURLToPath } from "node:url";
import { parseArgs } from "node:util";
import { measureSpecimenSandwich, measureLayoutBalance, measureSurface } from "./measure-visual-contract.mjs";
import { artifactId, verifyArtifact, verifyRelatedDates } from "./check-golden-specimens.mjs";
import { citationScenarioId, verifyCitationCanvas, verifyCitationScenario } from "./check-agent-citation-scenario.mjs";
import {
  attachTeachingFiles, closeTeachingSettings, openTeachingSettings, selectTeachingOption, teachingScenarioId,
  verifyTeachingCanvas, verifyTeachingPersistence, verifyTeachingScenario, verifyTeachingStandalone, waitForReadyMaterial,
} from "./check-agent-composer-scenario.mjs";

const cli = parseArgs({ options: {
  "out-dir": { type: "string", default: "visual-contract-reports" },
  "audit-only": { type: "boolean" },
  "golden-only": { type: "boolean" },
  "agent-77-only": { type: "boolean" },
  "agent-1-only": { type: "boolean" },
  "source-only": { type: "boolean" },
} }).values;
const galleryDir = fileURLToPath(new URL("../", import.meta.url));
const repoDir = path.resolve(galleryDir, "../..");
const json = async (file) => JSON.parse(await readFile(file, "utf8"));
const contract = await json(path.join(galleryDir, "visual-contract.json"));
const manifest = await json(path.join(repoDir, "docs/legacy-anchors.lock.json"));
const base = new URL(process.env.GALLERY_URL ?? "http://127.0.0.1:5190/");
if (!["127.0.0.1", "localhost", "[::1]"].includes(base.hostname)) throw new Error("Local Gallery URL required");
const rules = Object.fromEntries(contract.rules.map((rule) => [rule.id.split("-")[1], rule]));
const { threshold: seam } = rules.SEAM;
const { threshold: hit } = rules.HIT;
const { threshold: typo } = rules.TYPO;
const { threshold: balance } = rules.BALANCE;
const hash = (body) => createHash("sha256").update(body).digest("hex");
const git = (...args) => execFileSync("git", args, { cwd: repoDir, encoding: "utf8" }).trim();
const quote = (value) => JSON.stringify(value);
const expected = createInventory(galleryNumbers, manifest.assets);
const expectedById = new Map(expected.map((asset) => [asset.canonicalId, asset]));
const auditFrames = expected.filter(({ kind }) => kind !== "home");
const overviewCellsPerRow = 3;
const stageSelector = '[data-slot="stage"]';
const topbar = '[data-slot="gallery-topbar"]';
const footer = "[data-gallery-status]";
const rail = ".gallery-document-rail";
const auditRoute = new URL("?view=audit", base).href;
const goldenId = teachingScenarioId;
const publicStageIds = new Set([goldenId, "date-picker", "exam-stepper"]);
const publicComponent = (id) => '[data-stage-id=' + quote(id) + '] > [data-stage-state]';
const goldenRoute = new URL("?view=specimen#" + goldenId, base).href;
const overviewRoute = new URL("?view=overview", base).href;
const expectedSha = process.env.GALLERY_EXPECTED_SHA;
const expectedArtifacts = process.env.GALLERY_EXPECTED_ARTIFACTS === "1";
const referenceViewport = { width: 1440, height: 900 };
const viewports = [referenceViewport, balance.standardViewport, { width: 1280, height: 800 }, { width: 390, height: 844 }];
const balanceViewports = [...viewports, { width: 2560, height: 1440 }];
const balanceTargets = [
  { view: "library" },
  { view: "overview" },
  { view: "specimen", layout: "wide", id: goldenId },
  { view: "specimen", layout: "reading", id: "ai-external-link" },
  { view: "specimen", layout: "wide", id: "reui-data-table" },
  { view: "specimen", layout: "full-stage", id: "ai-work-surface" },
];
const debugLabels = {
  "ai-streamed-answer": ["恢复可读并重新开始"],
  "ai-external-link": ["模拟权限变更"],
  foundations: ["显示结构标尺"],
  controls: ["Control states", "Buttons"],
  "exam-stepper": ["重置考试样例"],
  "scoped-overlays": ["Dark theme", "Compact density"],
  indicators: ["Review next assignment"],
  "paper-sortable": ["恢复初始题序"],
  "grading-timeline": ["时间线方向"],
  "virtual-list": ["Append row"],
  "resizable-panels": ["50/50", "65/35", "35/65"],
  "ai-message-scroller": ["查看当前锚点"],
  "ai-state-chip": ["生成合成 AI 建议", "运行样例规则校验", "确认样例人工核验"],
  "split-review-pane": ["恢复偏好比例"],
  "ai-input-recovery": ["选择完整引用", "选择部分引用标签", "选择消息框混合内容", "选择跨编辑器边界内容", "剪贴板检查框"],
};
const round = (value) => Number(value.toFixed(2));

async function sourceFiles(directory) {
  const files = await readdir(directory, { withFileTypes: true });
  const groups = await Promise.all(files.map((item) => {
    const name = path.join(directory, item.name);
    if (item.isDirectory()) return sourceFiles(name);
    return /\.(?:[cm]?[jt]sx?|css|html)$/.test(name) ? [name] : [];
  }));
  return groups.flat().sort();
}

async function scanGallerySources() {
  const files = [path.join(galleryDir, "index.html"), ...await sourceFiles(path.join(galleryDir, "src"))];
  const findings = [];
  const semanticReferences = new Set();
  const candidatesSkipped = [];
  const digest = createHash("sha256");
  for (const file of files) {
    const relative = path.relative(galleryDir, file);
    const contents = await readFile(file, "utf8");
    digest.update(relative).update("\0").update(hash(contents)).update("\0");
    for (const [index, line] of contents.split("\n").entries()) {
      for (const match of line.matchAll(/--ole-(?:focus|border|text|action|status|state)[\w-]*/g)) semanticReferences.add(match[0]);
      for (const match of line.matchAll(/#(?:[a-f\d]{8}|[a-f\d]{6}|[a-f\d]{4}|[a-f\d]{3})(?![a-f\d\w-])/gi)) {
        const value = match[0];
        const before = line.slice(0, match.index);
        const after = line.slice(Number(match.index) + value.length);
        const legacyBlue = value.toLowerCase() === "#4eb1d9";
        const cssSelector = relative.endsWith(".css") && !before.includes(":") && /^[^{]*\{/.test(after);
        const explicitAnchor = /(?:href|hash|url)\s*[=:]\s*["'`]\s*$/.test(before) || /^\s*\)/.test(after) && /url\([^)]*$/.test(before);
        if (!legacyBlue && (cssSelector || explicitAnchor)) {
          candidatesSkipped.push({ file: relative, line: index + 1, value, reason: "CSS selector, media fragment or route hash" });
          continue;
        }
        findings.push({ file: relative, line: index + 1, column: Number(match.index) + 1, value, legacyBlue });
      }
      for (const match of line.matchAll(/rgba?\(\s*78[ ,]+177[ ,]+217(?:\s*[,/][^)]*)?\)/gi)) {
        findings.push({ file: relative, line: index + 1, column: Number(match.index) + 1, value: match[0], legacyBlue: true });
      }
    }
  }
  return {
    included: "apps/gallery/src authored TS/JS/CSS/HTML and index.html, including inline CSS and historical fixtures",
    excluded: "Binary/static assets, generated bundles, reports, tests, the checker and contract, external @ole/ui styles. Anchor-shaped matches are itemized. Semantic CSS variable references are public identifiers.",
    files: files.length, sourceSha256: digest.digest("hex"), findings, semanticReferences: [...semanticReferences].sort(), candidatesSkipped,
    status: findings.length ? "warn" : "pass",
  };
}

const sourceScan = await scanGallerySources();
if (cli["source-only"]) {
  console.log(JSON.stringify(sourceScan, null, 2));
  process.exit(0);
}
const { chromium } = createRequire(import.meta.url)("playwright-core");
const launch = { executablePath: process.env.GALLERY_CHROME_BIN };
const browser = await chromium.launch(launch);

const baseBinding = {
  repoHead: git("rev-parse", "HEAD"),
  repoDirty: git("status", "--porcelain") !== "",
  expectedSourceRevision: expectedSha ?? null,
  gallerySourceSha256: sourceScan.sourceSha256,
  contractSha256: hash(await readFile(path.join(galleryDir, "visual-contract.json"))),
  checkerSha256: hash(await readFile(fileURLToPath(import.meta.url))),
  evaluatorSha256: hash(await readFile(new URL("./measure-visual-contract.mjs", import.meta.url))),
  manifestSha256: hash(await readFile(path.join(repoDir, "docs/legacy-anchors.lock.json"))),
  numberingSha256: hash(await readFile(new URL("../src/gallery-numbering.ts", import.meta.url))),
  inventoryCheckerSha256: hash(await readFile(new URL("./visual-contract-inventory.mjs", import.meta.url))),
  installedPublicTokensSha256: hash(await readFile(path.join(repoDir, "node_modules/@ole/ui/styles/tokens.css"))),
  packageVersion: (await json(path.join(galleryDir, "package.json"))).dependencies["@ole/ui"],
  playwrightChromium: browser.version(),
};

async function createScenario(viewport, theme, route, { hasTouch = false, density } = {}) {
  const context = await browser.newContext({ viewport, colorScheme: theme, reducedMotion: "reduce", hasTouch });
  const page = await context.newPage();
  page.setDefaultTimeout(3800);
  const runtimeErrors = [];
  const loadedScripts = new Map();
  page.on("pageerror", (error) => runtimeErrors.push(error.message));
  page.on("console", (message) => { if (message.type() === "error") runtimeErrors.push(message.text()); });
  await page.addInitScript(({ theme, density }) => {
    localStorage.setItem("ole-gallery-theme", theme);
    if (density) localStorage.setItem("ole-gallery-density", density);
  }, { theme, density });
  const response = await page.goto(route, { waitUntil: "domcontentloaded", timeout: 15000 });
  if (!response?.ok()) throw new Error("Gallery route unavailable: " + route);
  const scripts = await page.locator('script[type="module"][src]').evaluateAll((nodes) => nodes.map((node) => node.src));
  await Promise.all(scripts.map(async (url) => {
    const script = await context.request.get(url);
    if (script.ok()) loadedScripts.set(new URL(url).pathname, hash(await script.body()));
  }));
  await page.evaluate(() => document.fonts.ready);
  return {
    page, context, runtimeErrors, binding: {
      servedDocumentSha256: hash(await response.body()),
      servedModuleSha256: Object.fromEntries(loadedScripts),
    },
  };
}

const params = (id) => ({
  id, seam, hit,
  typoTokens: [typo.metadataSizeToken, typo.sectionTitleSizeToken, typo.pageTitleSizeToken],
  debugLabels: debugLabels[id] ?? [],
});
const surface = (target, id, extra = {}) => target.evaluate(measureSurface, { ...params(id), ...extra });
const button = (scope, name) => scope.getByRole("button", { name, exact: true });
async function parentBox(locator) {
  if (!await locator.count() || !await locator.isVisible()) return null;
  return locator.evaluate((node) => {
    const r = node.getBoundingClientRect();
    return { left: r.left, right: r.right, width: r.width, height: r.height, top: r.top, bottom: r.bottom, position: getComputedStyle(node).position,
      revision: node.getAttribute("data-gallery-revision"), revisionKind: node.getAttribute("data-gallery-revision-kind"),
      packageProvenance: JSON.parse(node.getAttribute("data-gallery-package-provenance") ?? "null"),
      theme: node.getAttribute("data-gallery-theme"), text: node.textContent.trim() };
  });
}

async function captureStatus(page) {
  const status = await parentBox(page.locator(".gallery-shell[data-gallery-revision]"));
  if (expectedSha && (status?.revision !== expectedSha || status?.revisionKind !== "source")) {
    throw new Error("Served Gallery status revision mismatch: " + JSON.stringify({
      revision: status?.revision, revisionKind: status?.revisionKind, packageProvenance: status?.packageProvenance,
    }));
  }
  if (expectedArtifacts && !["@ole/ui", "@ole/subject-tools"].every((name) => status?.packageProvenance?.some((entry) =>
    entry.name === name && entry.mode === "artifact" && entry.verified === true
    && entry.fileCount > 0 && /^[a-f0-9]{64}$/.test(entry.filesSha256)))) {
    throw new Error("Served Gallery lacks verified artifact provenance: " + JSON.stringify(status?.packageProvenance));
  }
  return status;
}

async function captureChrome(page) {
  const [bar, status, directory, main, viewport] = await Promise.all([
    parentBox(page.locator(topbar)),
    parentBox(page.locator(footer + ":visible")),
    parentBox(page.locator(rail)),
    parentBox(page.locator("#gallery-main")),
    page.evaluate(() => ({
      width: innerWidth, height: innerHeight, horizontalOverflowPx: document.documentElement.scrollWidth - document.documentElement.clientWidth,
      coarsePointer: matchMedia("(pointer: coarse)").matches, touchPoints: navigator.maxTouchPoints,
      theme: document.documentElement.getAttribute("data-ole-context") || document.querySelector("[data-ole-context]")?.getAttribute("data-ole-context"),
    })),
  ]);
  const source = await captureStatus(page);
  if (!bar || !main) throw new Error("Missing Gallery chrome top bar or main");
  const chromeSurfaces = await Promise.all([
    surface(page.locator(topbar), "chrome"),
    status ? surface(page.locator(footer + ":visible"), "chrome") : null,
    directory ? surface(page.locator(rail), "chrome") : null,
  ]);
  return { bar, status, source, directory, main, viewport,
    measuredSurfaces: chromeSurfaces.filter(Boolean),
    hits: Object.fromEntries(chromeSurfaces.map((sample, index) => [["topbar", "directoryRevision", "directory"][index], sample?.hit ?? null])),
  };
}

async function settle(locator) {
  await locator.waitFor({ state: "visible" });
  await locator.evaluate(async (node) => {
    await node.ownerDocument.fonts.ready;
    await new Promise((resolve) => requestAnimationFrame(() => requestAnimationFrame(resolve)));
  });
}

async function viewportHits(locator, id) {
  await locator.scrollIntoViewIfNeeded();
  await settle(locator);
  return (await surface(locator, id, { flagViewportClipping: true })).hit;
}

async function getFrame(host, id) {
  const iframe = host.locator("iframe[data-gallery-embedded-stage=" + quote(id) + "]");
  await iframe.waitFor({ state: "visible" });
  const frame = iframe.contentFrame();
  const frameRoot = frame.locator("[data-gallery-embedded=" + quote(id) + "]");
  await settle(frameRoot);
  const target = frameRoot.locator(publicStageIds.has(id) ? stageSelector + ", " + publicComponent(id) : stageSelector).first();
  await settle(target);
  return { iframe, frame, frameRoot, target };
}

function frameSeam(stage, component, frameBox) {
  if (!frameBox || !stage) return { maxLayers: 0, pairs: [] };
  const left = frameBox.x - stage.bounds.x;
  const top = frameBox.y - stage.bounds.y;
  const componentX = component.bounds.x + left;
  const componentY = component.bounds.y + top;
  const pairs = stage.seam.boundary.flatMap((a) => component.seam.boundary.flatMap((b) => {
    if (a.axis !== b.axis) return [];
    const translated = b.position + (a.axis === "h" ? componentY : componentX);
    const shift = a.axis === "h" ? componentX : componentY;
    const shared = Math.min(a.end, b.end + shift) - Math.max(a.start, b.start + shift);
    return Math.abs(a.position - translated) <= seam.maxAdjacentDistancePx && shared >= seam.minSharedRunPx
      ? [{ outer: a, inner: b, sharedPx: round(shared) }] : [];
  }));
  return { maxLayers: pairs.length ? 2 : 0, pairs: pairs.slice(0, 10) };
}

async function frameProbes(iframe, candidates) {
  if (!iframe || !candidates.length) return null;
  return iframe.evaluate((node, points) => {
    const rect = node.getBoundingClientRect();
    return points.map(({ x, y, side }) => ({ side, visibleThroughHost: node.ownerDocument.elementFromPoint(rect.left + node.clientLeft + x, rect.top + node.clientTop + y) === node }));
  }, candidates.flatMap((candidate) => candidate.available));
}

async function focusTabs(page, scope, { iframe, maxTabs = 4, root, seed = root, stop } = {}) {
  const samples = [];
  const focusArgs = { action: "focus" };
  const focused = scope.locator(":focus").first();
  const temporarySeed = seed && await seed.evaluate((node) => {
    // Inline specimen containers need a programmatic start without adding a Tab stop.
    const temporary = node.matches("[data-stage-state]") && !node.hasAttribute("tabindex");
    if (temporary) node.tabIndex = -1;
    node.focus({ preventScroll: true });
    return temporary;
  });
  let previous = null;
  for (let tab = 1; tab <= maxTabs; tab++) {
    await page.keyboard.press("Tab");
    if (tab === 1 && temporarySeed) await seed.evaluate((node) => node.removeAttribute("tabindex"));
    if (previous) {
      const rest = await previous.handle.evaluate(measureSurface, focusArgs);
      const painted = previous.record.candidates.filter((candidate) =>
        !rest.candidates.some((baseline) => baseline.layer === candidate.layer && baseline.indicator === candidate.indicator)
        && candidate.contrastRatio >= rules.FOCUS.threshold.minVisibleContrastRatio
        && candidate.available.length >= 2);
      previous.record.passed = previous.record.actual && previous.record.focusVisible && previous.record.targetHit
        && painted.length > 0 && (!previous.record.hostProbes || previous.record.hostProbes.filter((probe) => probe.visibleThroughHost).length >= 2);
      previous.record.afterTab = { actual: rest.actual, selected: rest.selected, outline: rest.outline, boxShadow: rest.boxShadow };
      await previous.handle.dispose();
      previous = null;
    }
    if (stop && stop(samples)) return samples;
    if (!await focused.count() || (root && !await root.locator(":focus").count())) continue;
    if (await focused.evaluate((node) => node.matches("iframe,body,html") || node.tabIndex === -1)) continue;
    const handle = await focused.elementHandle();
    const record = await handle.evaluate(measureSurface, focusArgs);
    record.tab = tab;
    record.hostProbes = await frameProbes(iframe, record.candidates);
    samples.push(record);
    previous = { record, handle };
  }
  if (previous) {
    await page.keyboard.press("Tab");
    const rest = await previous.handle.evaluate(measureSurface, focusArgs);
    previous.record.afterTab = { actual: rest.actual, selected: rest.selected, outline: rest.outline, boxShadow: rest.boxShadow };
    const painted = previous.record.candidates.filter((candidate) => !rest.candidates.some((baseline) => baseline.layer === candidate.layer && baseline.indicator === candidate.indicator)
      && candidate.contrastRatio >= rules.FOCUS.threshold.minVisibleContrastRatio && candidate.available.length >= 2);
    previous.record.passed = previous.record.actual && previous.record.focusVisible && previous.record.targetHit
      && painted.length > 0 && (!previous.record.hostProbes || previous.record.hostProbes.filter((probe) => probe.visibleThroughHost).length >= 2);
    await previous.handle.dispose();
  }
  return samples;
}

function outcome(rule, findings, value, reason) {
  return { status: reason ? "not-applicable" : findings.length ? "warn" : "pass", ...reason && { reason }, value, findings, severity: rule.severity };
}

function auditBalanceResult() {
  return outcome(rules.BALANCE, [], null, "Audit 旧流没有具名居中主内容宿主");
}

function boxContains(outer, inner, tolerance = 1) {
  return inner.left >= outer.left - tolerance && inner.right <= outer.right + tolerance
    && inner.top >= outer.top - tolerance && inner.bottom <= outer.bottom + tolerance;
}

function grayLevel(paint) {
  return paint.split(",").map(Number).reduce((sum, channel) => sum + channel, 0) / 3;
}

function evaluateRules({ id, asset, outer, stage, component, crossing, focus, chrome, variant, mode, integratedFrame, docs, debugVariants = [] }) {
  const pattern = rules.CHROME.threshold;
  const design = rules.PAPER.threshold;
  const audit = variant === "audit";
  const surfaces = [...new Set([outer, stage, component].filter(Boolean))];
  const structuralSurfaces = audit ? surfaces : [...surfaces, ...chrome.measuredSurfaces];
  const headingBaseline = outer?.specimenTitles[0] || outer?.headings[0];
  const titleCandidates = component.headings.filter((heading) => !headingBaseline || heading.label !== headingBaseline.label);
  const maxInnerTitle = titleCandidates.reduce((max, h) => Math.max(max, h.fontPx), 0);
  const maxMetadata = Math.max(0, ...surfaces.flatMap((area) => area.metadata.map((h) => h.fontPx)));
  const metadataMaxToken = component.typographyTokens[typo.metadataSizeToken];
  const observedToolbars = [...(outer?.toolbarRows ?? []), ...component.toolbarRows].filter((row, index, rows) =>
    rows.findIndex((candidate) => JSON.stringify(candidate) === JSON.stringify(row)) === index);
  const shellToolbars = observedToolbars.filter((row) => row.shell);
  const actionToolbars = observedToolbars.filter((row) => row.shellActions);
  const toolbarForDistribution = observedToolbars.filter((row) =>
    row.shell || row.shellActions || row.auditHeader || row.role === "toolbar" || row.target.startsWith("workbench-"));
  const maxToolbar = toolbarForDistribution.length ? Math.max(...toolbarForDistribution.map((row) => row.heightPx)) : null;
  const hits = component.hit;
  const measuredFocus = focus.filter((record) => record.afterTab);
  const noFocusControls = hits.candidates === 0;
  const minHit = hits.minPx;
  const focusFailures = measuredFocus.filter((record) => !record.passed);
  const focusInfra = measuredFocus.length === 0 && !noFocusControls;
  const rulers = component.paper;
  const paperAllowed = ["focus", "foundations"].includes(id) || mode === "paper";
  const coordinateStage = id === "focus" || id === "foundations" || Boolean(component.paper.rulerSets && mode === "paper" && id === "focus");
  const debugEvidence = [...component.debug, ...debugVariants.flatMap((state) => state.controls ?? [])];
  const componentSeamDepth = component.seam.maxClosedDepth;
  const outerDepth = outer?.seam.maxClosedDepth ?? 0;
  const frameChain = outer?.seam.frameChains.find((frame) => frame.id === id)?.chain ?? [];
  const alignedDepth = frameChain.length + componentSeamDepth;
  const maxDepth = Math.max(outerDepth, alignedDepth, ...structuralSurfaces.map((item) => item.seam.maxClosedDepth));
  const maxSeams = Math.max(...structuralSurfaces.map((item) => item.seam.maxLayers), crossing?.maxLayers ?? 0);
  const selectedFill = component.fillAreas.filter((area) => area.type === "root" || area.contentFragments > 0);
  const branchFill = debugVariants.flatMap((state) => state.fill ?? []);
  const fillMinimum = selectedFill.length ? Math.min(...selectedFill.map((area) => area.ratioPct)) : null;
  const roleTokens = component.typographyTokens;
  const spaceExceptions = mode === "centered-atom" || (mode === "paper" && !["ai-paper-versions"].includes(id));
  const shadowWarnings = structuralSurfaces.flatMap((area) => area.shadows.filter(({ overlay, layers }) =>
    layers.length > (overlay ? rules.SHADOW.threshold.maxOverlayLayers : rules.SHADOW.threshold.maxStaticStructuralLayers)));
  const chromeIssues = [];
  if (!audit) {
    if (Math.abs(chrome.bar.height - pattern.topBarPx) > pattern.heightTolerancePx) chromeIssues.push("顶栏高度偏离 showcase 档");
    if (shellToolbars.length !== 1) chromeIssues.push("标本视图应有一条独立工具栏");
    if (chrome.sidebar && (!boxContains(chrome.sidebar.bounds, chrome.sidebar.revision)
      || Math.abs(chrome.sidebar.revision.bottom - chrome.sidebar.bounds.bottom) > 2)) {
      chromeIssues.push("版本信息未停靠在目录栏底部");
    }
    if (chrome.viewport.width >= contract.profiles.showcase.drawerBreakpointPx && (!chrome.directory || Math.abs(chrome.directory.width - pattern.railPx) > pattern.heightTolerancePx)) chromeIssues.push("桌面目录栏缺失或宽度偏离 showcase 档");
    if (chrome.viewport.width < contract.profiles.showcase.drawerBreakpointPx && chrome.directory) chromeIssues.push("窄屏首态仍显示固定目录");
    if (chrome.viewport.horizontalOverflowPx > 0) chromeIssues.push("存在页面级横向溢出");
  }
  if (shellToolbars.length > pattern.maxImmediateToolbars) chromeIssues.push("单品工具栏超过一行");
  const floatingToolbars = actionToolbars.length ? actionToolbars : shellToolbars.filter((row) => !row.canvasToolbar);
  if (floatingToolbars.some((row) => row.heightPx > pattern.toolbarMaxPx)) chromeIssues.push("标本悬浮操作组过高");
  const desktop = chrome.viewport.width >= contract.profiles.showcase.drawerBreakpointPx;
  if (desktop && shellToolbars.some((row) => row.canvasToolbar
    && (Math.abs(row.heightPx - pattern.previewCanvasDesktopHeightPx) > pattern.heightTolerancePx || row.controlRows !== 1))) {
    chromeIssues.push("桌面预览画布工具栏偏离 GAL-02.2 的 48px 单行");
  }
  if (floatingToolbars.some((row) => row.controls > pattern.maxToolbarActions)) {
    chromeIssues.push("单品工具栏操作数超出上限");
  }
  const frameIssues = [];
  if (integratedFrame?.type === "inline-ruler") {
    const { borders, bounds, backgrounds } = integratedFrame;
    const { group, stage: sheet, body, content, canvas, controlRow, tools, presets, top, left, topProjection, leftProjection } = bounds;
    if ([borders.stage, borders.body].some((box) => Object.values(box).some((px) => px !== seam.surfaceBorderPx))
      || Object.values(borders.content).some(Boolean)) frameIssues.push("标尺、试样框或内嵌内容闭合边界不符");
    if (backgrounds.stage === backgrounds.page || backgrounds.stage === backgrounds.body) frameIssues.push("尺盘与页面或试样同色");
    if (chrome.viewport.theme === "dark") {
      const steps = [backgrounds.page, backgrounds.sidebar, backgrounds.stage, backgrounds.body].map(grayLevel);
      if (steps.slice(1).some((level, i) => level - steps[i] < seam.minDarkLayerStep)) frameIssues.push("暗色页面、侧栏、尺盘和试样未依次提亮");
    }
    const margins = [body.left - canvas.left, canvas.right - body.right];
    const mobile = chrome.viewport.width < contract.profiles.showcase.drawerBreakpointPx;
    if (!boxContains(group, sheet) || !boxContains(canvas, body) || !boxContains(body, content)
      || Math.min(...margins) < (mobile ? seam.mobileMinBodyGutterPx : seam.minBodyGutterPx)
      || Math.abs(margins[0] - margins[1]) > seam.maxBodyMarginDeltaPx) frameIssues.push("真实试样未居中、留白不足或超出尺盘");
    const separateControls = presets.bottom <= tools.top + 1 || presets.right <= tools.left + 1 || tools.right <= presets.left + 1;
    if (!boxContains(group, controlRow) || !boxContains(controlRow, tools) || !boxContains(controlRow, presets) || !separateControls
      || controlRow.bottom > sheet.top + 1
      || (mobile && sheet.top - controlRow.bottom < seam.mobileMinVerticalGutterPx)) frameIssues.push("样例工具、场景或尺盘的位置与留白不符");
    const rulerDeltas = [top.height - 24, left.width - 24, top.width - canvas.width, left.height - canvas.height,
      topProjection.left - body.left, topProjection.width - body.width, leftProjection.top - body.top, leftProjection.height - body.height];
    if (rulerDeltas.some((delta) => Math.abs(delta) > 1)) frameIssues.push("24px 双尺、量程或试样投影未与实际外接矩形对齐");
  } else if (integratedFrame) {
    const { borders, bounds, backgrounds } = integratedFrame;
    if ([borders.stage, borders.body].some((box) => Object.values(box).some((px) => px !== seam.surfaceBorderPx))
      || Object.values(borders.iframe).some(Boolean)) frameIssues.push("舞台或组件卡片边框不完整，或 iframe 增加了第三层边框");
    if (backgrounds.stage === backgrounds.page || backgrounds.stage === backgrounds.body) frameIssues.push("舞台与页面或组件同色");
    if (backgrounds.body !== backgrounds.embedded || backgrounds.body !== backgrounds.fixture) frameIssues.push("标本本体和 iframe 实际填色不一致");
    if (chrome.viewport.theme === "dark") {
      const levels = [backgrounds.page, backgrounds.sidebar, backgrounds.stage, backgrounds.body, backgrounds.presets].map(grayLevel);
      if (levels.slice(1).some((level, i) => level - levels[i] < seam.minDarkLayerStep)) frameIssues.push("暗色页面、侧栏、舞台、本体与胶囊未依次提亮");
    }
    const { stage: outerBox, body, iframe, tools, presets } = bounds;
    const left = body.left - outerBox.left, right = outerBox.right - body.right;
    const isMobile = chrome.viewport.width < contract.profiles.showcase.drawerBreakpointPx;
    const minBodyGutter = isMobile ? seam.mobileMinBodyGutterPx : seam.minBodyGutterPx;
    if (!boxContains(outerBox, body) || !boxContains(body, iframe)
      || Math.min(left, right) < minBodyGutter || Math.abs(left - right) > seam.maxBodyMarginDeltaPx) {
      frameIssues.push("组件卡片留白不足、未居中或嵌入内容超出卡片");
    }
    if (!boxContains(outerBox, tools) || !boxContains(outerBox, presets)
      || outerBox.right - tools.right > seam.maxToolInsetPx || tools.top - outerBox.top > seam.maxToolInsetPx
      || tools.bottom > body.top + 1 || presets.top < body.bottom - 1
      || Math.abs(presets.left + presets.right - outerBox.left - outerBox.right) / 2 > seam.maxPresetCenterDeltaPx) {
      frameIssues.push("悬浮工具、组件或场景条位置不符合展台布局");
    }
    if (isMobile && Math.min(body.top - tools.bottom, presets.top - body.bottom, outerBox.bottom - presets.bottom) < seam.mobileMinVerticalGutterPx) {
      frameIssues.push("窄屏工具、组件与场景条的纵向留白不足");
    }
  }
  const documentationChecks = docs && [
    ...(!docs.pageTitleTokens ? [[docs.title, typo.captionTitlePx, typo.mediumWeight]] : []),
    [docs.description, typo.docsTextPx, typo.regularWeight],
    [docs.titles, typo.docsTextPx, typo.mediumWeight], [docs.bodies, typo.docsTextPx, typo.regularWeight],
    [docs.tabs, typo.docsTextPx, typo.mediumWeight], [docs.code, typo.docsCodePx, typo.regularWeight],
  ];
  const docsTypographyOff = documentationChecks?.some(([samples, fontPx, weight]) =>
    !samples.length || samples.some((sample) => sample.fontPx !== fontPx || sample.weight !== weight));
  const engineeringTitleOff = docs?.pageTitleTokens && (!docs.title.length || docs.title.some((sample) =>
    sample.fontPx !== docs.pageTitleTokens.fontPx || sample.weight !== docs.pageTitleTokens.weight
    || sample.lineHeightPx !== docs.pageTitleTokens.lineHeightPx));
  return {
    rules: {
      [rules.SEAM.id]: outcome(rules.SEAM, [
        ...(maxDepth > (integratedFrame ? seam.sandwichDepth : seam.maxClosedBorderDepth) ? ["祖先链闭合结构边框重叠"] : []),
        ...(maxSeams > seam.maxLayers ? ["同一接缝有叠线"] : []),
        ...frameIssues,
      ], { maxDepth, maxAdjacentSeamLayers: maxSeams, frameChain, componentSeamDepth, crossing, integratedFrame: integratedFrame ?? null, surfaces: structuralSurfaces.map((area) => area.seam) }),
      [rules.SHADOW.id]: outcome(rules.SHADOW, shadowWarnings, { surfaces: structuralSurfaces.map((area) => area.shadows), beyondThreshold: shadowWarnings.length }),
      [rules.SPACE.id]: outcome(rules.SPACE, !spaceExceptions && [...selectedFill, ...branchFill].some((area) => area.ratioPct < rules.SPACE.threshold.minInitialVerticalFillPct) ? ["内容末缘占用比例过低"] : [],
        { initialMinPct: fillMinimum, mode, exception: spaceExceptions ? "已声明的居中原子或卷面" : null, regions: selectedFill, interactionRegions: branchFill, stageRegions: stage?.fillAreas ?? [], variant }),
      ...audit && { [rules.BALANCE.id]: auditBalanceResult() },
      [rules.TYPO.id]: outcome(rules.TYPO, [
        ...(headingBaseline && maxInnerTitle > headingBaseline.fontPx / typo.minOuterToInnerHeadingRatio && asset?.host !== "LayoutFixtures" ? ["显示标题层级倒置"] : []),
        ...(metadataMaxToken && maxMetadata > metadataMaxToken ? ["元数据字号超过公开 token"] : []),
        ...(docsTypographyOff ? ["标本标题、说明或文档分节的字号与字重偏离展台约定"] : []),
        ...(engineeringTitleOff ? ["工程舞台页面标题的字号、行高或字重偏离 M2 页面标题"] : []),
      ], { outerTitle: headingBaseline ?? null, headings: titleCandidates, metadata: surfaces.flatMap((area) => area.metadata), computedRoleTokensPx: roleTokens, ...docs && { documentation: docs } }),
      [rules.CHROME.id]: outcome(rules.CHROME, chromeIssues, { maxToolbarPx: maxToolbar, toolbars: observedToolbars, heightThresholdPx: pattern.toolbarMaxPx, previewCanvasDesktopHeightPx: pattern.previewCanvasDesktopHeightPx,
        cellPaddingBlockPx: component.cellPadding, ...!audit && { topBar: chrome.bar, directoryRevision: chrome.status, directory: chrome.directory } }),
      [rules.DEBUG.id]: outcome(rules.DEBUG, debugEvidence.length ? debugEvidence : [], {
        stageControls: component.debug, checkedInteractions: debugVariants,
        phase0KnownLabels: debugLabels[id] ?? [],
        unobservedPhase0Labels: (debugLabels[id] ?? []).filter((name) => !debugEvidence.some((entry) => entry.label === name)),
      }),
      [rules.HIT.id]: outcome(rules.HIT, hits.warningCount || hits.overlapPairs ? ["有小于 24px、边缘未命中或相交的目标"] : [], hits, hits.candidates === 0 ? "此状态无启用的独立控件" : undefined),
      [rules.FOCUS.id]: outcome(rules.FOCUS, focusFailures, { sampled: measuredFocus.length, passing: measuredFocus.length - focusFailures.length, samples: measuredFocus, phase: audit ? "Light 真实 Tab 采样" : "当前主题真实 Tab" }, noFocusControls && !measuredFocus.length ? "此状态无启用的独立控件" : undefined),
      [rules.PAPER.id]: outcome(rules.PAPER, [
        ...(rulers.rulerSets > design.maxRulerSets || !coordinateStage && rulers.rulerSets > design.maxRulersOutsideDeclaredCanvas ? ["标尺集合数或宿主不符合登记"] : []),
        ...(rulers.surfaces.some(({ luminance }) => luminance < design.minPaperLuminance) ? ["强制亮色纸面实测偏暗"] : []),
        ...(chrome.viewport.theme === "dark" && rulers.tools.some(({ luminance }) => luminance > design.maxDarkToolRegionLuminance) ? ["暗色纸面外工具区实测偏亮"] : []),
      ], { ...rulers, coordinateStage, paperAllowed, shellTheme: chrome.viewport.theme }),
    },
    distribution: {
      "border-nesting-depth": maxDepth,
      "content-fill-ratio": fillMinimum,
      "toolbar-height": maxToolbar,
      "hit-target": minHit,
    },
    missing: [...(!selectedFill.length ? ["可见舞台未取得填充测量"] : []), ...(focusInfra ? ["有启用控件的舞台未取得实际 Tab 焦点样本"] : [])],
  };
}

async function loadAuditCard(card, { canonicalId: id }) {
  const load = button(card, "加载演示");
  if (await load.count()) await load.click();
  const iframe = card.locator("iframe[data-gallery-embedded-stage=" + quote(id) + "]");
  await iframe.waitFor({ state: "visible" });
}

async function observeKnownVariants(scope, root, id) {
  const evidence = [];
  const branch = (name, controls) => ({ name, controls, basis: "实际打开交互态，测量对应文档的可见控件" });
  if (id === "ai-external-link") {
    await button(root, "查看站外资料").click();
    const dialog = scope.getByRole("dialog", { name: "打开站外链接？" });
    await settle(dialog);
    evidence.push(branch("站外资料确认", (await surface(dialog, id)).debug));
    await dialog.press("Escape");
  }
  if (id === "scoped-overlays") {
    const trigger = root.getByRole("button", { name: /审阅|review/i }).first();
    await trigger.click();
    const dialog = scope.getByRole("dialog").first();
    await settle(dialog);
    const options = button(dialog, "Review options");
    await options.click();
    const popup = scope.getByRole("dialog", { name: "Local appearance" }).first();
    const controls = await popup.count() ? (await surface(popup, id)).debug : (await surface(dialog, id)).debug;
    evidence.push(branch("审阅 Dialog 选项", controls));
    await dialog.press("Escape");
  }
  if (id === "ai-streamed-answer") {
    await button(root, "开始流式回答").click();
    const afterFirst = await surface(root, id);
    evidence.push({ name: "实际点击开始流式回答后的首个绘制帧", controls: afterFirst.debug, fill: afterFirst.fillAreas });
    const preset = scope.getByText("场景预置", { exact: true }).first();
    if (await preset.count()) {
      await preset.click();
      const revoke = button(scope, "撤销读取权限");
      if (await revoke.count()) {
        await revoke.click();
        evidence.push(branch("撤销读取权限后", (await surface(root, id)).debug));
      }
    }
  }
  if (id === "exam-stepper") {
    await root.getByRole("textbox", { name: "考试名称" }).fill("M5 样例");
    await button(root, "下一步").click();
    await root.getByRole("checkbox").first().click();
    await button(root, "下一步").click();
    await button(root, "创建考试").click();
    await button(root, "重置考试样例").waitFor();
    evidence.push(branch("考试创建样例回执后", (await surface(root, id)).debug));
  }
  return evidence;
}

async function auditCard(page, card, asset, chrome) {
  const { canonicalId: id, number, auditAnchor, legacyUrl } = asset;
  const stageLocator = card.locator(":scope > " + stageSelector);
  await settle(stageLocator);
  await stageLocator.evaluate((node) => node.scrollIntoView({ block: "center", inline: "nearest" }));
  const embedded = asset.kind !== "home" ? await getFrame(card, id) : null;
  const target = embedded?.target ?? stageLocator;
  await target.locator("[data-gallery-loading]:visible").waitFor({ state: "hidden" });
  await settle(target);
  const component = await surface(target, id);
  const stage = embedded ? await surface(stageLocator, id) : component;
  const outer = await surface(card, id);
  if (!component.nonempty || !stage.nonempty) throw new Error("Stage is present but mounted component content/geometry is empty");
  const localFrameBounds = embedded ? await embedded.iframe.evaluate((node) => {
    const box = node.getBoundingClientRect();
    return { x: box.x + node.clientLeft, y: box.y + node.clientTop, width: box.width, height: box.height, src: node.src };
  }) : null;
  const scope = embedded?.frame ?? page;
  const focus = await focusTabs(page, scope, { iframe: embedded?.iframe, root: target });
  let debugVariants = [];
  const missing = [];
  try {
    debugVariants = await observeKnownVariants(scope, target, id);
  } catch (error) {
    missing.push("交互扩展采样未完成 " + error.message.split("\n")[0]);
  }
  const mode = stage.mode || (embedded ? await embedded.frameRoot.getAttribute("data-stage-mode") : null) || "auto";
  const evaluated = evaluateRules({ id, asset, outer, stage, component, crossing: frameSeam(stage, component, localFrameBounds), focus, chrome, variant: "audit", mode, debugVariants });
  return {
    id, number, auditAnchor, legacyUrl, route: auditRoute, frameUrl: localFrameBounds?.src ?? null,
    mounting: embedded ? "on-demand-contentFrame" : "synchronous-inline",
    mode, componentBounds: component.bounds, stageBounds: stage.bounds, frameBounds: localFrameBounds,
    visibleTheme: component.visibleTheme, ...evaluated, missing: [...evaluated.missing, ...missing],
  };
}

function distribution(records) {
  const dimensions = {
    "border-nesting-depth": { unit: "count", order: "high", applicable: "所有测得结构框的样例；无闭合结构框实测为 0" },
    "content-fill-ratio": { unit: "%", order: "low", applicable: "样例本体首态和实测内部区，取每样例最小纵向填充；保留布局例外的数值" },
    "toolbar-height": { unit: "CSS px", order: "high", applicable: "标本操作栏、Audit 旧样例的操作组与可见语义工具栏；逐样例取最高值" },
    "hit-target": { unit: "CSS px", order: "low", applicable: "每个样例本体内有效热区的最短边；当前视口外仅记录几何，指针样点和遮挡详见逐样例" },
  };
  return Object.fromEntries(Object.entries(dimensions).map(([id, config]) => {
    const rawValues = records.map((record) => ({ id: record.id, value: record.distribution?.[id] ?? null, infrastructureMissing: Boolean(record.infrastructureError) }));
    const samples = rawValues.filter(({ value }) => Number.isFinite(value)).sort((a, b) => a.value - b.value || a.id.localeCompare(b.id));
    const percentile = (p) => samples.length ? samples[Math.max(0, Math.ceil(samples.length * p) - 1)].value : null;
    const tail = config.order === "low" ? samples : [...samples].reverse();
    return [id, {
      ...config, sampleCount: samples.length, missingCount: rawValues.filter((row) => row.infrastructureMissing).length, notApplicableCount: rawValues.filter((row) => !row.infrastructureMissing && row.value === null).length,
      P50: percentile(0.5), P90: percentile(0.9), Max: percentile(1),
      ...config.order === "low" && { P10: percentile(0.1), Min: percentile(0) },
      top10: tail.slice(0, 10), rawValues,
    }];
  }));
}

function counts(rows) {
  return Object.fromEntries(contract.rules.map(({ id }) => [id, Object.fromEntries(["pass", "warn", "not-applicable", "infra-failed"].map((status) =>
    [status, rows.filter((row) => (row.rules?.[id]?.status ?? "infra-failed") === status).length]))]));
}

async function recordAudit() {
  const scenario = await createScenario(viewports[0], "light", auditRoute);
  const { page, context, runtimeErrors } = scenario;
  const infrastructureFailures = [];
  const records = [];
  try {
    const audit = page.locator("[data-audit]");
    await settle(audit);
    const cardFor = (id) => audit.locator("[data-showcase-id=" + quote(id) + "]");
    const observed = await audit.locator("[data-showcase-id]").evaluateAll((nodes) => nodes.map((node) => ({
      id: node.getAttribute("data-showcase-id"), number: node.getAttribute("data-showcase-number"), anchor: node.id,
    })));
    const inventory = inspectInventory(expected, observed);
    const wrongAnchors = observed.flatMap(({ id, anchor }) => {
      const asset = expectedById.get(id);
      return asset && asset.auditAnchor !== anchor ? [{ id, expected: asset.auditAnchor, observed: anchor }] : [];
    });
    if (!inventory.valid || wrongAnchors.length) infrastructureFailures.push({ phase: "inventory", ...inventory, wrongAnchors });
    const chrome = await captureChrome(page);
    const invalidCards = new Set([...inventory.missing, ...inventory.duplicates.map(({ id }) => id)]);
    const loadErrors = new Map();
    for (const asset of auditFrames) {
      const { canonicalId: id } = asset;
      if (invalidCards.has(id)) continue;
      try {
        await loadAuditCard(cardFor(id), asset);
      } catch (error) {
        loadErrors.set(id, error.message.split("\n")[0]);
      }
    }
    const observedFrames = await audit.locator("iframe[data-gallery-embedded-stage]").evaluateAll((nodes) => nodes.map((node) => {
      const owner = node.closest("[data-showcase-id]");
      return { id: node.getAttribute("data-gallery-embedded-stage"), owner: owner?.getAttribute("data-showcase-id") ?? null,
        number: owner?.getAttribute("data-showcase-number") ?? null };
    }));
    const frameInventory = inspectInventory(auditFrames, observedFrames);
    const wrongFrameOwners = observedFrames.filter(({ id, owner }) => id !== owner);
    if (!frameInventory.valid || wrongFrameOwners.length) infrastructureFailures.push({ phase: "iframe-loading", ...frameInventory, wrongFrameOwners });
    for (const asset of expected) {
      const { canonicalId: id, number, auditAnchor, legacyUrl } = asset;
      try {
        if (invalidCards.has(id)) throw new Error("Expected exactly one Audit card for " + id);
        if (loadErrors.has(id)) throw new Error(loadErrors.get(id));
        const item = await auditCard(page, cardFor(id), asset, chrome);
        if (item.missing.length) {
          if (item.missing.some((reason) => reason.includes("Tab"))) item.rules[rules.FOCUS.id].status = "infra-failed";
          if (item.missing.some((reason) => reason.includes("填充"))) item.rules[rules.SPACE.id].status = "infra-failed";
          if (item.missing.some((reason) => reason.includes("交互"))) item.rules[rules.DEBUG.id].status = "infra-failed";
          infrastructureFailures.push({ id, phase: "sampling", causes: item.missing });
        }
        records.push(item);
      } catch (error) {
        const message = error.message.split("\n")[0];
        infrastructureFailures.push({ id, phase: "measurement", cause: message });
        const missingRules = Object.fromEntries(contract.rules.map((rule) => [rule.id, { status: "infra-failed", severity: rule.severity, value: null }]));
        missingRules[rules.BALANCE.id] = auditBalanceResult();
        records.push({ id, number, auditAnchor, legacyUrl, route: auditRoute,
          mounting: asset.kind === "home" ? "synchronous-inline" : "on-demand-contentFrame",
          infrastructureError: message, rules: missingRules });
      }
    }
    return {
      title: "Gallery M5 97 样例分布",
      inventory: { ...inventory, valid: inventory.valid && wrongAnchors.length === 0,
        legacy: expected.filter(({ legacyUrl }) => legacyUrl !== null).length, wrongAnchors,
        frames: { ...frameInventory, valid: frameInventory.valid && wrongFrameOwners.length === 0, wrongOwners: wrongFrameOwners } },
      binding: { ...baseBinding, ...scenario.binding, statusRevision: chrome.source?.revision ?? null, packageProvenance: chrome.source?.packageProvenance },
      route: auditRoute, viewport: viewports[0], theme: "light", sampling: "默认密度。先启用全部按需 iframe，逐卡等真实 frame stage 渲染后进入 contentFrame()。少数已知条件态另记录，分位数仅用初态。",
      limits: "Audit 对全部 97 个样例测量原有 9 项。M5-BALANCE-01 在 Overview 与 Specimen 测量。键盘按最初数个实际焦点抽样。未展开的样例分支和视口外点击位置仍需人工复验，重复接缝与标题角色仍需人工判断。",
      samples: {
        expected: expected.length, measured: records.filter((record) => !record.infrastructureError).length,
        synchronous: records.filter((record) => !record.infrastructureError && record.mounting === "synchronous-inline").length,
        onDemand: records.filter((record) => !record.infrastructureError && record.mounting === "on-demand-contentFrame").length,
      },
      sourceScan, chrome, distributions: distribution(records), statusByRule: counts(records), specimens: records,
      infrastructureFailures: [...infrastructureFailures, ...runtimeErrors.map((cause) => ({ phase: "pageerror", cause }))],
    };
  } finally {
    await context.close();
  }
}

async function probeNestedFrame(target, originalDepth) {
  const insertedDepth = Math.max(originalDepth, seam.maxClosedBorderDepth) + 1;
  await target.evaluate((node, depth) => {
    const makeProbe = () => {
      const box = node.ownerDocument.createElement("div");
      box.className = "m5-probe-card";
      box.style.cssText = "display:block; inline-size:max-content; min-inline-size:64px; min-block-size:64px; padding:4px; border:1px solid currentColor";
      return box;
    };
    const outer = makeProbe();
    outer.dataset.m5SeamProbe = "";
    let parent = outer;
    for (let index = 1; index < depth; index++) {
      const child = makeProbe();
      parent.append(child);
      parent = child;
    }
    node.append(outer);
  }, insertedDepth);
  let measuredDepth;
  try {
    measuredDepth = (await surface(target, goldenId)).seam.maxClosedDepth;
  } finally {
    await target.locator("[data-m5-seam-probe]").evaluate((node) => node.remove());
  }
  const restoredDepth = (await surface(target, goldenId)).seam.maxClosedDepth;
  return { originalDepth, insertedDepth, measuredDepth, restoredDepth,
    passed: measuredDepth >= insertedDepth && restoredDepth === originalDepth };
}

async function goldenOne(viewport, theme) {
  const requiresDrawer = viewport.width < contract.profiles.showcase.drawerBreakpointPx;
  const scenario = await createScenario(viewport, theme, goldenRoute, { hasTouch: requiresDrawer });
  const { page, context, runtimeErrors } = scenario;
  try {
    const host = page.locator("[data-specimen-id=" + quote(goldenId) + "]");
    const stageLocator = host.locator("[data-specimen-stage]");
    const specimen = stageLocator.locator("[data-stage-id=" + quote(goldenId) + "]");
    const target = stageLocator.locator(publicComponent(goldenId));
    const editor = target.getByRole("textbox", { name: "消息", exact: true });
    await settle(editor);
    if (await target.getAttribute("data-visual-scope") !== "component") throw new Error("Missing declared inline component scope");
    const chrome = await captureChrome(page);
    if (chrome.viewport.theme !== theme) throw new Error("Rendered chrome theme does not match requested theme " + theme + " (" + chrome.viewport.theme + ")");
    if (requiresDrawer && (!chrome.viewport.coarsePointer || chrome.viewport.touchPoints < 1)) throw new Error("Mobile Chromium touch mode unavailable");
    const stageToolbar = stageLocator.getByRole("group", { name: "预览画布工具栏", exact: true });
    const canvas = stageLocator.locator('[data-stage-scene="' + goldenId + '"]');
    await settle(canvas.and(stageLocator.locator('[data-stage-background="clean"]')));
    await button(stageToolbar.getByRole("group", { name: "画布背景", exact: true }), "标尺").click();
    await settle(canvas.and(stageLocator.locator('[data-stage-background="ruler"]')));
    const initial = await surface(target, goldenId);
    const toolbarHit = await viewportHits(stageToolbar, goldenId);
    const previews = host.locator(`a[href^="/preview/${goldenId}"]`);
    const toolbarPreview = stageToolbar.getByRole("link", { name: "独立预览", exact: true });
    if (await previews.count() !== 1 || await toolbarPreview.getAttribute("target") !== "_blank") {
      throw new Error("Specimen must expose one standalone preview in the stage toolbar");
    }
    const presetBar = stageLocator.getByRole("group", { name: "场景预设", exact: true });
    const presetHit = await viewportHits(presetBar, goldenId);
    const presetButtons = presetBar.getByRole("button");
    const quickScenes = await presetButtons.evaluateAll((nodes) => ({
      labels: nodes.map((node) => node.textContent.trim()),
      rows: new Set(nodes.map((node) => node.getBoundingClientRect().top)).size,
      icons: nodes.some((node) => node.querySelector("svg")),
    }));
    if (quickScenes.labels.join("/") !== "草稿/附件失败/生成中/已发送" || quickScenes.rows !== 1 || quickScenes.icons) {
      throw new Error("Teaching presets must offer all four text-only choices in one row");
    }
    const seamProbe = viewport.width === balance.standardViewport.width && theme === "light"
      ? await probeNestedFrame(target, initial.seam.maxClosedDepth) : null;
    const viewportSelect = stageToolbar.getByRole("combobox", { name: "视口宽度" });
    const adaptive = {};
    const autoWidth = (await specimen.boundingBox())?.width;
    if (!autoWidth) throw new Error("Missing real specimen auto width");
    for (const [mode, name] of [["720", "720 px"], ["960", "960 px"], ["auto", "跟随画布"]]) {
      await viewportSelect.click();
      await page.getByRole("option", { name, exact: true }).click();
      const actualMode = await specimen.getAttribute("data-stage-width");
      const box = await specimen.boundingBox();
      const expectedWidth = mode === "auto" ? autoWidth : Math.min(Number(mode), autoWidth);
      adaptive[mode] = { mode: actualMode, frameWidthPx: box?.width ?? null, expectedWidthPx: expectedWidth };
      if (actualMode !== mode || !box?.width || Math.abs(box.width - expectedWidth) > 1) {
        throw new Error("Unexpected preset size/mode: " + mode + " " + JSON.stringify(adaptive[mode]));
      }
    }
    const drawer = { required: requiresDrawer };
    const directoryTrigger = button(page, "组件目录");
    const sheet = page.getByRole("dialog", { name: "组件目录", exact: true });
    if (drawer.required) {
      await directoryTrigger.click();
      await settle(sheet);
      drawer.opened = true;
    }
    const searchTrigger = button(page, "搜索组件、API 或场景");
    const revision = page.locator(footer + ":visible");
    const revisionHit = await viewportHits(revision, "chrome");
    const sidebarRevision = await parentBox(revision);
    const sidebar = drawer.required ? sheet : page.locator(rail);
    const sidebarBounds = await parentBox(sidebar);
    const sidebarPaint = await sidebar.evaluate(measureSurface, { action: "paint" });
    if (!sidebarRevision || !sidebarBounds) throw new Error("Missing sidebar revision or its open container");
    chrome.sidebar = { bounds: sidebarBounds, revision: sidebarRevision };
    await button(revision, "复制完整提交 SHA").focus();
    if (drawer.required) {
      await page.keyboard.press("Escape");
      await sheet.waitFor({ state: "hidden" });
      await directoryTrigger.and(page.locator(":focus")).waitFor();
      drawer.returnedFocus = true;
    }
    const commandFocusRest = await searchTrigger.evaluate(measureSurface, { action: "focus" });
    await searchTrigger.press("Enter");
    const dialog = page.getByRole("dialog", { name: "搜索组件", exact: true });
    await settle(dialog);
    const commandBox = await parentBox(dialog);
    const commandInputFocused = await dialog.getByRole("combobox").and(page.locator(":focus")).count() === 1;
    await page.keyboard.press("Escape");
    await dialog.waitFor({ state: "hidden" });
    await searchTrigger.and(page.locator(":focus")).waitFor();
    const commandFocus = await searchTrigger.evaluate(measureSurface, { action: "focus" });

    const message = "请提供一条关于一次函数的课堂建议。";
    const business = { quickScenes };
    const viewportPickerHit = await viewportHits(viewportSelect, goldenId);
    const widthOptions = page.getByRole("listbox", { name: "视口宽度" }).or(page.getByRole("option", { name: "720 px", exact: true }));
    await viewportSelect.press("Enter");
    await widthOptions.first().waitFor({ state: "visible" });
    await page.keyboard.press("Escape");
    await widthOptions.first().waitFor({ state: "hidden" });
    await viewportSelect.and(page.locator(":focus")).waitFor();
    const viewportReturnFocus = await viewportSelect.evaluate(measureSurface, { action: "focus" });
    business.controlsOutsideStage = await viewportSelect.count() === 1 && await target.getByRole("combobox", { name: "视口宽度" }).count() === 0;
    const attachmentName = "项目材料.pdf";
    const materials = target.getByRole("list", { name: "待发送附件", exact: true });
    const attachment = materials.getByText(attachmentName, { exact: true });
    await attachTeachingFiles(page, target, [{ name: attachmentName, mimeType: "application/pdf", buffer: Buffer.from("%PDF-1.4\n%%EOF\n") }]);
    await waitForReadyMaterial(materials, attachmentName);
    await button(target, "移除 " + attachmentName).click();
    await attachment.waitFor({ state: "hidden" });
    business.initialAttachmentRemoved = true;
    let settings = await openTeachingSettings(page, target);
    await selectTeachingOption(page, page, "回执方式", "手动核对");
    await closeTeachingSettings(page, settings);
    await editor.fill(message);
    await button(target, "发送").click();
    await target.getByText("已交接原提交，等待回执", { exact: true }).waitFor();
    if (!(await editor.innerText()).includes(message)) throw new Error("Host handoff changed the draft before receipt");
    business.pendingReceiptVisible = true;
    const pending = await surface(target, goldenId, { flagViewportClipping: true });
    settings = await openTeachingSettings(page, target);
    await button(page, "接收原提交回执").click();
    await closeTeachingSettings(page, settings);
    await target.getByText("收到提交回执，发送了 0 个附件", { exact: true }).waitFor();
    const originalMessage = target.locator('[data-attachment-count="0"]').filter({ hasText: message });
    await originalMessage.waitFor({ state: "visible" });
    if ((await editor.innerText()).trim()) throw new Error("Accepted receipt did not clear the original draft");
    business.acceptedReceiptVisible = true;
    business.receiptMessage = await originalMessage.innerText();
    await settle(target);
    const [outer, stage, accepted, integratedFrame] = await Promise.all([
      surface(host, goldenId), surface(stageLocator, goldenId), surface(target, goldenId, { flagViewportClipping: true }),
      stageLocator.evaluate(measureSpecimenSandwich),
    ]);
    Object.assign(integratedFrame.backgrounds, {
      sidebar: sidebarPaint,
    });
    const componentFocus = await focusTabs(page, page, { root: target, maxTabs: 28,
      stop: (samples) => samples.filter((sample) => sample.afterTab).length >= 8 && samples.some((sample) => sample.selected && sample.afterTab) });
    const chromeFocus = await focusTabs(page, page, {
      root: host, maxTabs: 7,
    });
    const topbarFocus = await focusTabs(page, page, {
      root: page.locator(topbar), seed: page.locator(".skip-link"), maxTabs: 8,
    });
    const focus = [...topbarFocus, ...chromeFocus, ...componentFocus];
    const mode = await specimen.getAttribute("data-stage-width");
    const inspectorButton = button(stageToolbar, "检定面板");
    await inspectorButton.press("Enter");
    const inspector = stageLocator.getByRole("complementary", { name: "检定面板", exact: true });
    await settle(inspector);
    await inspector.getByRole("tab", { name: "公开 API 与来源", exact: true }).click();
    const docs = await host.evaluate((node) => {
      const measure = (selector) => [...node.querySelectorAll(selector)]
        .filter((item) => item.checkVisibility({ visibilityProperty: true, opacityProperty: true }))
        .map((item) => {
          const style = getComputedStyle(item);
          return { text: item.textContent.trim(), fontPx: parseFloat(style.fontSize), weight: Number(style.fontWeight),
            lineHeightPx: parseFloat(style.lineHeight) };
        });
      const result = {
        title: measure(".specimen-title"), description: measure(".specimen-purpose"),
        titles: measure("[data-specimen-docs] h2, [data-specimen-docs] dt"), bodies: measure("[data-specimen-docs] dd"),
        tabs: measure("[data-specimen-docs] [role=tab]"), code: measure(".specimen-code-text, .specimen-metadata code"),
      };
      if (node.hasAttribute("data-engineering-stage")) {
        const css = getComputedStyle(node);
        result.pageTitleTokens = {
          fontPx: parseFloat(css.getPropertyValue("--ole-typography-scale-page-title-font-size")),
          lineHeightPx: parseFloat(css.getPropertyValue("--ole-typography-scale-page-title-line-height")),
          weight: parseFloat(css.getPropertyValue("--ole-typography-scale-page-title-font-weight")),
        };
      }
      return result;
    });
    const docsTabs = await viewportHits(inspector.getByRole("tablist", { name: "单品资料", exact: true }), goldenId);
    const docsCopy = await viewportHits(button(inspector, "复制代码"), goldenId);
    await button(inspector, "收起检定面板").press("Enter");
    await inspector.waitFor({ state: "hidden" });
    await inspectorButton.and(page.locator(":focus")).waitFor();
    business.inspectorReturnedFocus = true;
    const value = evaluateRules({ id: goldenId, outer, stage, component: accepted, focus, chrome, variant: "pilot-receipt", mode, integratedFrame, docs });
    if (!business.controlsOutsideStage) {
      value.rules[rules.DEBUG.id].status = "warn";
      value.rules[rules.DEBUG.id].findings.push("样例视口选择没有与组件内交互隔离");
    }
    const hitResult = value.rules[rules.HIT.id];
    const hitScopes = { ...chrome.hits, directoryRevision: revisionHit, specimenToolbar: toolbarHit, sceneBar: presetHit,
      docsTabs, docsCopy, viewportPicker: viewportPickerHit, componentPending: pending.hit, componentAccepted: accepted.hit };
    hitResult.value = { thresholdsPx: [hit.minWidthPx, hit.minHeightPx], scopes: hitScopes };
    for (const [scope, measurement] of Object.entries(hitScopes)) {
      if (measurement?.warningCount || measurement?.overlapPairs) {
        hitResult.status = "warn";
        hitResult.findings.push({ scope, warningCount: measurement.warningCount, overlapPairs: measurement.overlapPairs });
      }
    }
    const unprobed = ["topbar", "directoryRevision", "specimenToolbar", "sceneBar", "docsTabs", "docsCopy", "viewportPicker", "componentPending", "componentAccepted"]
      .filter((scope) => !hitScopes[scope]?.viewportProbed);
    if (unprobed.length) {
      value.missing.push("黄金样例缺少视口内热区探测 " + unprobed.join(", "));
      hitResult.status = "infra-failed";
    }
    value.rules[rules.FOCUS.id].value = {
      ...value.rules[rules.FOCUS.id].value, chromeSamples: topbarFocus.length + chromeFocus.length, topbarSamples: topbarFocus.length, componentSamples: componentFocus.length,
      selectedTabSamples: focus.filter((entry) => entry.selected).length,
      sourceFindingCount: sourceScan.findings.length, legacyBlueFindingCount: sourceScan.findings.filter(({ legacyBlue }) => legacyBlue).length,
    };
    const focusRule = value.rules[rules.FOCUS.id];
    focusRule.value.viewportPicker = viewportReturnFocus;
    if (!viewportReturnFocus.actual || !viewportReturnFocus.targetHit || !viewportReturnFocus.focusVisible) {
      focusRule.status = "warn";
      focusRule.findings.push("视口选择浮层关闭后没有可见回焦");
    }
    focusRule.value.command = { bounds: commandBox, inputFocused: commandInputFocused, returnFocus: commandFocus };
    const centeredCommand = commandBox && boxContains({ left: 0, top: 0, right: viewport.width, bottom: viewport.height }, commandBox)
      && Math.abs(commandBox.left + commandBox.right - viewport.width) <= 2
      && Math.abs(commandBox.top + commandBox.bottom - viewport.height) <= 2;
    const returnedRing = commandFocus.candidates.some((candidate) => candidate.available.length >= 2
      && candidate.contrastRatio >= rules.FOCUS.threshold.minVisibleContrastRatio
      && !commandFocusRest.candidates.some((ring) => ring.layer === candidate.layer && ring.indicator === candidate.indicator));
    if (!centeredCommand || !commandInputFocused || !commandFocus.actual || !commandFocus.targetHit || !returnedRing) {
      focusRule.status = "warn";
      focusRule.findings.push("Command 越界、未居中、未聚焦搜索框，或关闭后触发器缺少可见回焦");
    }
    if (sidebarRevision.revision !== chrome.source.revision) throw new Error("Directory SHA differs from served source revision");
    if (sourceScan.findings.length) {
      value.rules[rules.FOCUS.id].status = "warn";
      value.rules[rules.FOCUS.id].findings.push("Gallery 一方源码有十六进制颜色或旧蓝命中，见 sourceScan");
    }
    if (seamProbe && !seamProbe.passed) value.missing.push("内插闭合框的计量自检失败");
    if (!componentFocus.length || !chromeFocus.length || !topbarFocus.length) value.missing.push("黄金样例缺少真实 Tab 外壳或组件样本");
    if (drawer.required && (!drawer.opened || !drawer.returnedFocus)) value.rules[rules.FOCUS.id].findings.push("窄屏目录抽屉不可见或未回焦");
    if (drawer.required && (!drawer.opened || !drawer.returnedFocus)) value.rules[rules.FOCUS.id].status = "warn";
    return {
      viewport, theme, route: goldenRoute, frameUrl: null, mounting: "synchronous-inline", binding: {
        ...scenario.binding, statusRevision: chrome.source?.revision ?? null, packageProvenance: chrome.source?.packageProvenance,
      },
      chrome, drawer, adaptive, business, seamProbe, mode, layout: await host.getAttribute("data-specimen-layout"),
      states: { initial: { headings: initial.headings, fill: initial.fillAreas }, pending: { headings: pending.headings, fill: pending.fillAreas }, accepted: { headings: accepted.headings, fill: accepted.fillAreas } },
      ...value, infrastructureFailures: [...value.missing, ...runtimeErrors],
    };
  } finally {
    await context.close();
  }
}

async function paperDarkControl() {
  const theme = "dark";
  const route = new URL("?view=audit#focus", base).href;
  const scenario = await createScenario(viewports[0], theme, route);
  try {
    const card = scenario.page.locator('[data-audit] [data-showcase-id="focus"]');
    if (await button(card, "加载演示").count()) await button(card, "加载演示").click();
    const { target } = await getFrame(card, "focus");
    const measurement = await surface(target, "focus");
    const chrome = await captureChrome(scenario.page);
    return {
      route, theme, frame: "focus", measured: measurement.paper, shellTheme: chrome.viewport.theme, effectiveFrameTheme: measurement.visibleTheme,
      result: evaluateRules({ id: "focus", stage: measurement, component: measurement, focus: [], chrome, variant: "audit", mode: "paper" }).rules[rules.PAPER.id],
    };
  } finally {
    await scenario.context.close();
  }
}

async function assertOverviewInventory(index) {
  const observed = await index.locator("tbody > tr").evaluateAll((rows) => rows.map((row) => {
    const number = row.querySelector(":scope > .gallery-overview-number");
    return {
      id: row.getAttribute("data-specimen-id"),
      number: number?.getClientRects().length && getComputedStyle(number).visibility === "visible" ? number.textContent.trim() : null,
      cells: row.querySelectorAll(':scope > [data-slot="table-cell"]').length,
      rowHeaders: row.querySelectorAll(':scope > th[scope="row"]').length, totalCells: row.cells.length,
    };
  }));
  const inventory = inspectInventory(expected, observed);
  const invalidCells = observed.filter(({ cells, rowHeaders, totalCells }) =>
    cells !== overviewCellsPerRow || rowHeaders !== 1 || totalCells !== overviewCellsPerRow + 1);
  if (!inventory.valid || invalidCells.length) {
    throw new Error("Unexpected Overview inventory: " + JSON.stringify({ ...inventory, invalidCells }));
  }
  return inventory;
}

async function overviewDensity() {
  const scenario = await createScenario(viewports[0], "light", overviewRoute);
  try {
    const { page } = scenario;
    const overview = page.locator("[data-specimen-index]");
    await settle(overview);
    const inventory = await assertOverviewInventory(overview);
    const rows = inventory.observed;
    const cells = await overview.locator('[data-specimen-id] > [data-slot="table-cell"]').evaluateAll((nodes) => {
      const histogram = {};
      for (const node of nodes) {
        const css = getComputedStyle(node);
        const key = css.paddingBlockStart + " / " + css.paddingBlockEnd;
        histogram[key] = (histogram[key] ?? 0) + 1;
      }
      return { count: nodes.length, histogram };
    });
    const chrome = await captureChrome(page);
    if (cells.count !== expected.length * overviewCellsPerRow) {
      throw new Error("Unexpected Overview table-cell coverage: " + JSON.stringify({ rows, cells }));
    }
    const { cellPaddingBlockPx: padding, cellPaddingToken } = contract.profiles.overview;
    const measuredValue = padding + "px / " + padding + "px";
    return {
      route: overviewRoute, viewport: viewports[0], theme: "light", rows, inventory, cells, expectedPaddingPx: padding, cellPaddingToken,
      status: cells.histogram[measuredValue] === cells.count ? "pass" : "warn", binding: { ...scenario.binding, statusRevision: chrome.source?.revision ?? null },
    };
  } finally {
    await scenario.context.close();
  }
}

function evaluateBalance(geometry, layout, view) {
  const { main, rail: directory, primary, content, viewport } = geometry;
  const mobile = viewport.width < contract.profiles.showcase.drawerBreakpointPx;
  if (![main, primary, content, ...(mobile ? [] : [directory])].every((box) => box && Number.isFinite(box.width) && box.width > 0)) {
    throw new Error("Missing visible main, expanded directory, primary host or primary content geometry");
  }
  const capPx = layout ? contract.specimenLayouts[layout].maxWidthPx : view === "library" ? balance.libraryMaxWidthPx : balance.overviewMaxWidthPx;
  const gutter = mobile ? balance.mobileGutterPx : viewport.width < 1440 ? geometry.canvasGutterPx : balance.minGutterPx;
  const availableWidthPx = main.width - 2 * gutter;
  const expectedWidthPx = capPx === null ? availableWidthPx : Math.min(availableWidthPx, capPx);
  const leftMargin = primary.left - main.left;
  const rightMargin = main.right - primary.right;
  const difference = Math.abs(leftMargin - rightMargin);
  const widthError = Math.abs(primary.width - expectedWidthPx);
  const tolerance = balance.widthTolerancePx;
  const findings = [];
  if (Math.abs(main.left - (mobile ? 0 : directory.right)) > tolerance || Math.abs(main.right - viewport.width) > tolerance) {
    findings.push("主视口没有贴合目录右边缘及页面可用右边缘");
  }
  if (difference > balance.maxMarginDeltaPx) findings.push("左右留白差超出阈值");
  if (Math.min(leftMargin, rightMargin) < gutter - tolerance) findings.push("内容侵入主视口最小留白");
  if (widthError > tolerance) findings.push("主内容宽度偏离该布局档位");
  if (Math.abs(content.left - primary.left) > tolerance || Math.abs(content.right - primary.right) > tolerance) {
    findings.push("实际内容边缘与主布局宿主偏离");
  }
  if (viewport.overflow > 0) findings.push("页面出现横向溢出");
  return outcome(rules.BALANCE, findings, {
    ...geometry, capPx, availableWidthPx, expectedWidthPx,
    leftMarginPx: round(leftMargin), rightMarginPx: round(rightMargin), marginDeltaPx: round(difference),
    widthErrorPx: round(widthError),
  });
}

async function probeBalance(primary, measure, baseline) {
  const offsetPx = Math.ceil(balance.maxMarginDeltaPx / 2) + 8;
  const previousStyle = await primary.getAttribute("style");
  await primary.evaluate((node, shift) => node.style.setProperty("translate", shift + "px", "important"), offsetPx);
  let perturbed;
  try {
    perturbed = await measure();
  } finally {
    await primary.evaluate((node, attribute) => {
      if (attribute === null) node.removeAttribute("style");
      else node.setAttribute("style", attribute);
    }, previousStyle);
  }
  const restored = await measure();
  const detected = perturbed.status === "warn" && perturbed.value.marginDeltaPx > balance.maxMarginDeltaPx;
  return { offsetPx, detected, restored: JSON.stringify(baseline) === JSON.stringify(restored), perturbed, afterRestore: restored };
}

async function balanceOne(viewport, theme, target) {
  const { view, layout, id } = target;
  const route = id ? new URL("?view=specimen#" + id, base).href : new URL("?view=" + view, base).href;
  const scenario = await createScenario(viewport, theme, route);
  const { page, context, runtimeErrors } = scenario;
  try {
    const main = page.locator('main[data-gallery-view=' + quote(view) + ']');
    const primarySelector = id ? '[data-specimen-id=' + quote(id) + '][data-specimen-layout=' + quote(layout) + ']' : view === "library" ? "[data-gallery-library]" : ".gallery-overview";
    const contentSelector = id ? publicStageIds.has(id) ? "[data-specimen-stage]" : '[data-specimen-stage][data-specimen-viewport="auto"]'
      : view === "library" ? "[data-library-grid]" : "[data-specimen-index]";
    const primary = main.locator(primarySelector);
    const content = primary.locator(contentSelector);
    await settle(content);
    if (id) {
      const asset = expectedById.get(id);
      if (!asset) throw new Error("Specimen is missing from the Gallery inventory: " + id);
      if (publicStageIds.has(id)) await settle(content.locator(publicComponent(id)));
      else if (asset.kind === "home") await settle(content.locator(stageSelector).first());
      else await getFrame(primary, id);
    } else if (view === "overview") {
      await assertOverviewInventory(content);
    }
    const rendered = await page.evaluate(() => ({ width: innerWidth, height: innerHeight,
      theme: document.querySelector(".gallery-shell")?.getAttribute("data-ole-context") }));
    if (rendered.theme !== theme || rendered.width !== viewport.width || rendered.height !== viewport.height) {
      throw new Error("Unexpected rendered theme or viewport: " + JSON.stringify(rendered));
    }
    const status = await captureStatus(page);
    const measure = async () => evaluateBalance(await main.evaluate(measureLayoutBalance, { railSelector: rail, primarySelector, contentSelector }), layout, view);
    const result = await measure();
    const regressionProbe = viewport.width === balance.standardViewport.width && theme === "light" && view === "overview"
      ? await probeBalance(primary, measure, result) : null;
    const failures = [...runtimeErrors];
    if (regressionProbe && (!regressionProbe.detected || !regressionProbe.restored)) failures.push("横向位移自检未检出偏移或还原后的几何不一致");
    if (failures.length) result.status = "infra-failed";
    return { viewport, theme, ...target, route, binding: { ...scenario.binding, statusRevision: status?.revision ?? null,
      statusRevisionKind: status?.revisionKind ?? null }, regressionProbe, rules: { [rules.BALANCE.id]: result }, infrastructureFailures: failures };
  } finally {
    await context.close();
  }
}

async function recordBalance() {
  const runs = [];
  for (const viewport of balanceViewports) for (const theme of ["light", "dark"]) for (const target of balanceTargets) {
    try {
      runs.push(await balanceOne(viewport, theme, target));
    } catch (error) {
      const cause = error.message.split("\n")[0];
      runs.push({ viewport, theme, ...target, rules: { [rules.BALANCE.id]: { status: "infra-failed", severity: rules.BALANCE.severity, value: null } }, infrastructureFailures: [cause] });
    }
  }
  return {
    thresholds: balance,
    statusByRule: { [rules.BALANCE.id]: counts(runs)[rules.BALANCE.id] },
    runs,
  };
}

async function publicStageOne(id, viewport, theme) {
  const datePicker = id === "date-picker";
  const initialState = datePicker ? "ready" : "draft";
  const state = datePicker ? "related" : initialState;
  const density = datePicker ? "compact" : undefined;
  const route = new URL("?view=specimen&state=" + initialState + "&width=720#" + id, base).href;
  const hasTouch = viewport.width < contract.profiles.showcase.drawerBreakpointPx;
  const scenario = await createScenario(viewport, theme, route, { hasTouch, density });
  const { page, context, runtimeErrors } = scenario;
  try {
    const stage = page.locator("[data-specimen-id=" + quote(id) + "] [data-specimen-stage]");
    const specimen = stage.locator("[data-stage-id=" + quote(id) + "]");
    const target = stage.locator(publicComponent(id));
    await settle(target);
    if (await target.getAttribute("data-stage-state") !== initialState || await specimen.getAttribute("data-stage-width") !== "720") {
      throw new Error("Public specimen did not restore the declared initial state and width");
    }
    let initialDate = null;
    if (datePicker) {
      const initialTrigger = target.locator("[data-stage-specimen] [data-date-picker-trigger]");
      await settle(initialTrigger);
      initialDate = await initialTrigger.innerText();
      if (!/12月10日/.test(initialDate) || await initialTrigger.getAttribute("aria-expanded") !== "false") {
        throw new Error("Date default scene did not show the configured date with the popup closed");
      }
      const related = button(stage.getByRole("group", { name: "场景预设", exact: true }), "表单联动");
      await related.press("Enter");
      await related.and(stage.locator('[aria-pressed="true"]')).waitFor();
      await settle(target.and(specimen.locator('[data-stage-state="related"]')));
      if (await specimen.getAttribute("data-stage-width") !== "720") throw new Error("Date preset switch did not retain canvas width");
    }
    const focus = await focusTabs(page, page, { root: target, maxTabs: 8 });
    if (!focus.some((sample) => sample.afterTab)) throw new Error("No real Tab sample in public specimen");
    const component = await surface(target, id);
    const outer = await stage.evaluate(measureSpecimenSandwich);
    let interaction;
    if (datePicker) {
      const notesFocus = focus.find((sample) => sample.target === "input" && sample.label === "备注");
      if (!notesFocus?.passed || !notesFocus.candidates.some(({ matchesPublicToken }) => matchesPublicToken)) {
        throw new Error("Date notes input has no visible semantic focus ring: " + JSON.stringify(notesFocus ?? null));
      }
      const relatedDates = await verifyRelatedDates(page, target, theme, density,
        async (popup) => (await surface(popup, id, { flagViewportClipping: true })).hit);
      interaction = { initialDate, switchedPresetUsingKeyboard: true, ...relatedDates };
    } else {
      const exam = target.getByRole("region", { name: "创建考试示例", exact: true });
      const form = exam.locator('[data-slot="form-wizard"]');
      const name = form.getByRole("textbox", { name: "考试名称" });
      const advance = form.locator('button[type="submit"]');
      const save = button(form, "保存草稿");
      await name.fill("");
      await advance.click();
      await form.getByRole("alert").filter({ hasText: "请输入考试名称" }).waitFor();
      await name.and(page.locator(":focus")).waitFor();
      await name.fill("M5 考试样例");
      await save.evaluate((node) => { node.click(); node.click(); });
      const savedDraft = exam.getByRole("status").and(exam.locator('[data-draft-saved="true"]'));
      await savedDraft.filter({ hasText: /^草稿已保存$/ }).waitFor();
      await advance.click();
      await form.locator('[data-step="scope"]').waitFor();
      await advance.click();
      await form.locator('[data-step="confirm"]').waitFor();
      const confirmation = await surface(form, id, { flagViewportClipping: true });
      await advance.evaluate((node) => { node.click(); node.click(); });
      const receipt = target.locator('[data-slot="exam-wizard-receipt"]');
      await receipt.getByText("回执单号 EX-202612-084", { exact: true }).waitFor();
      await exam.getByRole("definition").filter({ hasText: /^M5 考试样例$/ }).waitFor();
      const operations = await exam.evaluate((node) => ({
        creates: Number(node.dataset.examCreateCount), drafts: Number(node.dataset.examSaveCount),
      }));
      if (operations.creates !== 1 || operations.drafts !== 1) throw new Error("Wizard accepted duplicate actions");
      interaction = { operations, confirmationHit: confirmation.hit, receiptHit: (await surface(receipt, id)).hit, firstErrorFocused: true };
    }
    const status = await captureStatus(page);
    return { id, viewport, theme, route, initialPreset: initialState, preset: state, density: density ?? "default",
      binding: { ...scenario.binding, statusRevision: status?.revision ?? null, statusRevisionKind: status?.revisionKind ?? null },
      focus, component, outer, interaction, infrastructureFailures: runtimeErrors };
  } finally {
    await context.close();
  }
}

async function artifactOne(viewport, theme) {
  const route = new URL("?view=specimen&group=agent&state=versions#" + artifactId, base).href;
  const hasTouch = viewport.width < contract.profiles.showcase.drawerBreakpointPx;
  const scenario = await createScenario(viewport, theme, route, { hasTouch });
  const { page, context, runtimeErrors } = scenario;
  try {
    const specimen = page.locator('[data-specimen-id=' + quote(artifactId) + '] [data-stage-state="versions"]');
    const interaction = await verifyArtifact(page, specimen, {
      minFocusContrast: rules.FOCUS.threshold.minVisibleContrastRatio,
      checkOwnership: viewport.width === referenceViewport.width && viewport.height === referenceViewport.height && theme === "light",
    });
    const chrome = await captureChrome(page);
    if (chrome.viewport.theme !== theme) throw new Error("Artifact shell did not render in " + theme);
    return { id: artifactId, viewport, theme, route, preset: "versions",
      binding: { ...scenario.binding, statusRevision: chrome.source?.revision ?? null, statusRevisionKind: chrome.source?.revisionKind ?? null },
      interaction, infrastructureFailures: runtimeErrors };
  } finally {
    await context.close();
  }
}

async function recordCitationScenario() {
  const id = citationScenarioId;
  const number = galleryNumbers[id];
  if (number !== 77 || galleryNumbers[artifactId] !== 94) {
    throw new Error("The Agent application scenario requires Gallery specimen #77 and artifact #94");
  }
  const route = new URL("?view=specimen&group=agent&demo=agent#" + id, base).href;
  const runs = [];
  const infrastructureFailures = [];
  for (const viewport of [referenceViewport, { width: 390, height: 844 }, { width: 320, height: 844 }]) {
    for (const theme of ["light", "dark"]) {
      const run = { id, number, viewport, theme, route, status: "infra-failed" };
      let scenario;
      try {
        const hasTouch = viewport.width < contract.profiles.showcase.drawerBreakpointPx;
        scenario = await createScenario(viewport, theme, route, { hasTouch });
        const { page } = scenario;
        const host = page.locator('[data-specimen-id=' + quote(id) + ']');
        const stage = host.locator(publicComponent(id));
        await settle(stage.and(host.locator('[data-stage-state="readable"]')));
        const presets = host.getByRole("group", { name: "场景预设", exact: true });
        const source = await captureStatus(page);
        run.binding = { ...scenario.binding, statusRevision: source?.revision ?? null,
          statusRevisionKind: source?.revisionKind ?? null, packageProvenance: source?.packageProvenance ?? null };
        run.rendered = await stage.evaluate((node) => ({
          width: innerWidth, height: innerHeight,
          theme: node.closest("[data-ole-context]")?.getAttribute("data-ole-context") ?? null,
        }));
        if (run.rendered.width !== viewport.width || run.rendered.height !== viewport.height || run.rendered.theme !== theme) {
          throw new Error("Agent scenario rendered in an unexpected viewport or theme: " + JSON.stringify(run.rendered));
        }
        run.canvas = await verifyCitationCanvas(page, host, hasTouch);
        run.interaction = await verifyCitationScenario(page, stage, presets, { hasTouch });
      } catch (error) {
        run.infrastructureError = error.message.split("\n").filter((line) => line.trim()).slice(0, 4).join(" ");
      } finally {
        await scenario?.context.close();
      }
      run.infrastructureFailures = [
        ...(run.infrastructureError ? [run.infrastructureError] : []),
        ...(scenario?.runtimeErrors ?? []),
      ];
      run.status = run.infrastructureFailures.length ? "infra-failed" : "pass";
      runs.push(run);
      infrastructureFailures.push(...run.infrastructureFailures.map((cause) => ({ id, number, viewport, theme, cause })));
    }
  }
  return {
    title: "Gallery M5 · #77 行内引用应用场景",
    id, number, relatedArtifact: { id: artifactId, number: galleryNumbers[artifactId] }, route,
    binding: baseBinding,
    checkerSha256: hash(await readFile(new URL("./check-agent-citation-scenario.mjs", import.meta.url))),
    sampling: "1440px、390px、320px 各实跑明暗主题。核对默认纯净画布与标尺开关。实测键盘引用预览、桌面悬停后短暂停留及超过 600 毫秒再点击进入原文、窄屏轻触。从正文、来源页码和来源文件进入原文，核对文件、材料版本、页码、制品版本和草稿。关闭回焦，并在关闭、引用浮层打开及工作面打开三种状态模拟撤权。",
    limits: "样例使用合成材料与模拟权限变更。本项检查浏览器交互和渲染结果。",
    runs, infrastructureFailures,
  };
}

async function recordTeachingScenario() {
  const id = teachingScenarioId;
  const number = galleryNumbers[id];
  if (number !== 1) throw new Error("The Agent draft scenario requires Gallery specimen #1");
  const route = new URL("?view=specimen&group=agent#" + id, base).href;
  const runs = [];
  const infrastructureFailures = [];
  for (const viewport of [referenceViewport, { width: 390, height: 844 }, { width: 320, height: 844 }]) {
    for (const theme of ["light", "dark"]) {
      const run = { id, number, viewport, theme, route, status: "infra-failed" };
      let scenario;
      try {
        const hasTouch = viewport.width < contract.profiles.showcase.drawerBreakpointPx;
        scenario = await createScenario(viewport, theme, route, { hasTouch });
        const { page } = scenario;
        const host = page.locator('[data-specimen-id=' + quote(id) + ']');
        const stage = host.locator(publicComponent(id));
        await settle(stage.and(host.locator('[data-stage-state="draft"]')));
        const source = await captureStatus(page);
        run.binding = { ...scenario.binding, statusRevision: source?.revision ?? null,
          statusRevisionKind: source?.revisionKind ?? null, packageProvenance: source?.packageProvenance ?? null };
        run.rendered = await stage.evaluate((node) => ({
          width: innerWidth, height: innerHeight,
          theme: node.closest("[data-ole-context]")?.getAttribute("data-ole-context") ?? null,
          coarsePointer: matchMedia("(pointer: coarse)").matches, touchPoints: navigator.maxTouchPoints,
        }));
        if (run.rendered.width !== viewport.width || run.rendered.height !== viewport.height || run.rendered.theme !== theme
          || (hasTouch && (!run.rendered.coarsePointer || run.rendered.touchPoints < 1))) {
          throw new Error("Agent draft scenario viewport, theme or touch mismatch: " + JSON.stringify(run.rendered));
        }
        run.canvas = await verifyTeachingCanvas(page, host, hasTouch);
        run.interaction = await verifyTeachingScenario(page, stage, { hasTouch,
          verifyCapabilities: viewport === referenceViewport && theme === "light" });
        run.standalone = await verifyTeachingStandalone(page, base, hasTouch);
        if (viewport === referenceViewport && theme === "light") run.persistence = await verifyTeachingPersistence(page);
      } catch (error) {
        run.infrastructureError = error.message.split("\n").filter((line) => line.trim()).slice(0, 4).join(" ");
      } finally {
        await scenario?.context.close();
      }
      run.infrastructureFailures = [
        ...(run.infrastructureError ? [run.infrastructureError] : []),
        ...(scenario?.runtimeErrors ?? []),
      ];
      run.status = run.infrastructureFailures.length ? "infra-failed" : "pass";
      runs.push(run);
      infrastructureFailures.push(...run.infrastructureFailures.map((cause) => ({ id, number, viewport, theme, cause })));
    }
  }
  return {
    title: "Gallery M5 · #1 Agent 输入与草稿",
    id, number, route, binding: baseBinding,
    checkerSha256: hash(await readFile(new URL("./check-agent-composer-scenario.mjs", import.meta.url))),
    sampling: "1440px、390px、320px 明暗主题验证真实文件选择、会话草稿隔离、中文组字、精确附件快照与自动回执。桌面使用键盘，窄屏使用触屏。组字通过 Chromium 输入协议发出浏览器原生事件。桌面浅色另验证设置快照、待发取消与会话归属、三种教育动作、刷新后的草稿和附件恢复。",
    runs, infrastructureFailures,
  };
}

async function recordGolden() {
  const runs = [];
  const wideScreenBalance = await recordBalance();
  const infrastructureFailures = wideScreenBalance.runs.flatMap(({ viewport, theme, view, layout, infrastructureFailures: failures }) =>
    failures.map((cause) => ({ control: rules.BALANCE.id, viewport, theme, view, layout, cause })));
  for (const viewport of viewports) for (const theme of ["light", "dark"]) {
    const layoutResult = wideScreenBalance.runs.find((entry) => entry.viewport === viewport && entry.theme === theme && entry.id === goldenId).rules[rules.BALANCE.id];
    try {
      const row = await goldenOne(viewport, theme);
      row.rules[rules.BALANCE.id] = layoutResult;
      runs.push(row);
      infrastructureFailures.push(...row.infrastructureFailures.map((cause) => ({ viewport, theme, cause })));
    } catch (error) {
      const cause = error.message.split("\n").filter((line) => line.trim()).slice(0, 4).join(" ");
      const missingRules = Object.fromEntries(contract.rules.map((rule) => [rule.id, { status: "infra-failed", value: null, severity: rule.severity }]));
      missingRules[rules.BALANCE.id] = layoutResult;
      runs.push({ viewport, theme, route: goldenRoute, infrastructureError: cause, rules: missingRules });
      infrastructureFailures.push({ viewport, theme, cause });
    }
  }
  let overviewCellPadding = null;
  try {
    overviewCellPadding = await overviewDensity();
  } catch (error) {
    infrastructureFailures.push({ control: "Overview cell padding", cause: error.message.split("\n")[0] });
  }
  let darkPaperControl = null;
  try {
    darkPaperControl = await paperDarkControl();
  } catch (error) {
    infrastructureFailures.push({ control: "dark paper", cause: error.message.split("\n")[0] });
  }
  const publicStages = [];
  const narrow = viewports.at(-1);
  const desktopAndNarrow = [[referenceViewport, "light"], [referenceViewport, "dark"], [narrow, "light"], [narrow, "dark"]];
  const extraNarrow = [{ width: 320, height: 844 }, "dark"];
  const publicCases = [
    ...[...desktopAndNarrow, extraNarrow].flatMap(([viewport, theme]) => [[artifactId, viewport, theme], ["date-picker", viewport, theme]]),
    ["exam-stepper", referenceViewport, "light"],
    ["exam-stepper", narrow, "dark"],
  ];
  for (const [id, viewport, theme] of publicCases) {
    try {
      const specimen = id === artifactId ? await artifactOne(viewport, theme) : await publicStageOne(id, viewport, theme);
      publicStages.push(specimen);
      infrastructureFailures.push(...specimen.infrastructureFailures.map((cause) => ({ id, viewport, theme, cause })));
    } catch (error) {
      const cause = error.message.split("\n").filter((line) => line.trim()).slice(0, 4).join(" ");
      publicStages.push({ id, viewport, theme, infrastructureError: cause });
      infrastructureFailures.push({ id, viewport, theme, cause });
    }
  }
  const agentApplicationScenarios = await recordCitationScenario();
  infrastructureFailures.push(...agentApplicationScenarios.infrastructureFailures);
  const agentDraftScenario = await recordTeachingScenario();
  infrastructureFailures.push(...agentDraftScenario.infrastructureFailures);
  return { title: "Gallery Phase 1A-DesignMe · M5 Draft", binding: baseBinding, route: goldenRoute, sourceScan,
    goldenSpecimensCheckerSha256: hash(await readFile(new URL("./check-golden-specimens.mjs", import.meta.url))),
    sampling: "四种窗口尺寸、两主题实跑内嵌教学回执、尺规和键盘焦点。居中几何覆盖两主题的 Library、Overview 与三类 Specimen。亮纸标尺在暗色 Audit 对照测量。制品工作面 #94 与日期表单联动另覆盖桌面与窄屏的明暗状态，以及 320px 暗色。行内引用应用场景 #77 及 Agent 输入与草稿 #1 在桌面、390px 与 320px 的两种主题独立实测。",
    limits: "Draft v" + contract.version + " 提示级审计。回执取自本地样例状态机。对比度与热区以浏览器计算样式、轴向探针和实际焦点为据。仅覆盖报告列出的样例状态。",
    runs, statusByRule: counts(runs), wideScreenBalance, darkPaperControl, overviewCellPadding, publicStages, agentApplicationScenarios, agentDraftScenario, infrastructureFailures };
}

async function save(relative, report, aliases = []) {
  const file = path.resolve(cli["out-dir"], relative);
  const bytes = JSON.stringify({ measuredAt: new Date().toISOString(), ...report }, null, 2) + "\n";
  for (const destination of [file, ...aliases.map((alias) => path.resolve(cli["out-dir"], alias))]) {
    await mkdir(path.dirname(destination), { recursive: true });
    await writeFile(destination, bytes);
  }
  const warnings = report.statusByRule && Object.values(report.statusByRule).reduce((total, group) => total + group.warn, 0);
  console.log(JSON.stringify({ file, samples: report.samples ?? report.runs.length, warnings,
    wideScreenBalance: report.wideScreenBalance?.statusByRule, infrastructureFailures: report.infrastructureFailures }));
  if (report.infrastructureFailures.length) process.exitCode = 2;
}

try {
  if (expectedSha && (expectedSha !== baseBinding.repoHead || baseBinding.repoDirty)) {
    throw new Error("Expected a clean worktree at " + expectedSha + ", got " + baseBinding.repoHead + " (dirty=" + baseBinding.repoDirty + ")");
  }
  const filters = ["audit-only", "golden-only", "agent-77-only", "agent-1-only"];
  if (filters.filter((filter) => cli[filter]).length > 1) throw new Error("Choose at most one report filter");
  if (cli["agent-77-only"]) {
    await save("agent-77-pilot/m5-report.json", await recordCitationScenario());
  } else if (cli["agent-1-only"]) {
    await save("agent-1-pilot/m5-report.json", await recordTeachingScenario());
  } else {
    if (!cli["golden-only"]) {
      // Preserve the existing report path for consumers of earlier M5 receipts.
      await save("m5-97-distribution.json", await recordAudit(), ["m5-65-distribution.json"]);
    }
    if (!cli["audit-only"]) await save("teaching-input-pilot/m5-report.json", await recordGolden());
  }
} finally {
  await browser.close();
}
