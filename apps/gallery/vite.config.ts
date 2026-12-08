import tailwindcss from "@tailwindcss/vite";
import react from "@vitejs/plugin-react";
import { defineConfig } from "vite";
import legacyLock from "../../docs/legacy-anchors.lock.json" with { type: "json" };
import { gallerySceneSource } from "./scene-source.mjs";
import { questionPracticePreview } from "./question-practice-preview.mjs";
import { retiredAgentAliases } from "./src/gallery-retired-routes.ts";

const galleryManifest = {
  groups: legacyLock.groups.map(({ id, order, label, anchor, collection, originalEnglishLabel, aliases }) =>
    ({ id, order, label, anchor, collection, originalEnglishLabel, aliases })),
  assets: legacyLock.assets.filter(({ canonicalId }) => !retiredAgentAliases.has(canonicalId)).map(({ canonicalId, bareId, kind, group, legacyUrl, host, aliases, scenario }) =>
    ({ canonicalId, bareId, kind, group, legacyUrl, host, aliases, scenario })),
  compatibility: legacyLock.compatibility.flatMap(({ target, parameter }) => parameter && !retiredAgentAliases.has(target) ? [{ target, parameter }] : []),
  scenarios: legacyLock.scenario.filter(({ value }) => !retiredAgentAliases.has(value)).map(({ value, label, hits }) => ({ value, label, hits })),
};

export default defineConfig({
  base: "/",
  define: { __GALLERY_MANIFEST__: JSON.stringify(galleryManifest) },
  plugins: [gallerySceneSource(), questionPracticePreview(), react(), tailwindcss()],
});
