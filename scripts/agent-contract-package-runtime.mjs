import assert from "node:assert/strict";
import { existsSync, realpathSync } from "node:fs";
import { join } from "node:path";
import { fileURLToPath } from "node:url";

// Copy this script to the root of the independently installed consumer before executing it.
const packageRoot = realpathSync(fileURLToPath(new URL("./node_modules/@ole/ui", import.meta.url)));
const expectedEntries = {
  "@ole/ui": "dist/index.js",
  "@ole/ui/ai": "dist/ai/index.js",
  "@ole/ui/scoped-overlays": "dist/scoped-overlays.js",
  "@ole/ui/styles/theme.css": "styles/theme.css",
  "@ole/ui/styles/tokens.css": "styles/tokens.css",
  "@ole/ui/styles/theme-workbench.css": "styles/theme-workbench.css",
  "@ole/ui/styles/ruler.css": "styles/ruler.css",
  "@ole/ui/styles/ai-task-state-chip.css": "styles/ai-task-state-chip.css",
};

const resolutions = {};
for (const [specifier, entry] of Object.entries(expectedEntries)) {
  const path = fileURLToPath(import.meta.resolve(specifier));
  assert.equal(path, join(packageRoot, entry));
  assert(existsSync(path), `Export resolves to a missing file: ${specifier}`);
  resolutions[specifier] = path;
}

const root = await import("@ole/ui");
const ai = await import("@ole/ui/ai");
const scopedOverlays = await import("@ole/ui/scoped-overlays");
const oldValues = [
  "AiStateChip", "Attachment", "CodeBlock", "Composer", "Confirmation", "InlineCitation", "Message", "MessageScroller",
  "Tool", "Trace", "captureComposerSubmission", "clearAcceptedComposerDraft",
];
const newValues = ["AiTaskStateChip", "GenerationControls", "MessageActions", "Reasoning"];
const scopedValues = [
  "AnchoredToastProvider", "AutocompletePopup", "ComboboxPopup", "CommandDialogPopup", "DialogPopup", "DrawerPopup",
  "MenuPopup", "MenuSubPopup", "PopoverPopup", "PortalScope", "SelectPopup", "SheetPopup", "ToastProvider",
  "TooltipPopup", "useOlePortalAttributes", "usePortalProps",
];
const privateValues = [
  "resolveFixedReference", "hasAvailableComposerReferences", "prepareComposerClipboard", "projectAgentRun",
  "CandidateAgentProjectionInput", "CossComposer", "TaskStateRenderer", "taskStateClock",
];
assert.deepEqual(Object.keys(ai), [...oldValues, ...newValues].sort());
for (const name of [...oldValues, ...newValues]) assert(["function", "object"].includes(typeof ai[name]), `Unexpected AI export type: ${name}`);
for (const name of scopedValues) assert(Object.hasOwn(scopedOverlays, name), `Missing scoped overlay export: ${name}`);
assert.equal(root.PortalScope, scopedOverlays.PortalScope);
for (const name of privateValues) assert(!Object.hasOwn(ai, name) && !Object.hasOwn(root, name), `Leaked private symbol: ${name}`);

const forbiddenPaths = [
  "@ole/ui/dist/ai/draft.js", "@ole/ui/dist/src/ai/draft.js", "@ole/ui/src/ai/draft.ts", "@ole/ui/styles/private.css",
];
for (const path of forbiddenPaths) {
  await assert.rejects(import(path), { code: "ERR_PACKAGE_PATH_NOT_EXPORTED" });
}

const forbiddenNamed = ["resolveFixedReference", "projectAgentRun", "TaskStateRenderer"];
for (const name of forbiddenNamed) {
  const module = `import { ${name} } from ${JSON.stringify(import.meta.resolve("@ole/ui/ai"))}; void ${name};`;
  await assert.rejects(import(`data:text/javascript,${encodeURIComponent(module)}`), /does not provide an export named/);
}

console.log(JSON.stringify({ resolutions, oldValues, newValues, scopedValues, privateValues, forbiddenPaths, forbiddenNamed }, null, 2));
