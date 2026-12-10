import tailwindcss from "@tailwindcss/vite";
import react from "@vitejs/plugin-react";
import { defineConfig } from "vite";
import legacyLock from "../../docs/legacy-anchors.lock.json" with { type: "json" };
import { gallerySceneSource } from "./scene-source.mjs";
import { questionPracticePreview } from "./question-practice-preview.mjs";

const galleryManifest = {
  groups: legacyLock.groups.map(({ id, order, label, anchor, collection, originalEnglishLabel, aliases }) =>
    ({ id, order, label, anchor, collection, originalEnglishLabel, aliases })),
  assets: legacyLock.assets.map(({ canonicalId, bareId, kind, group, legacyUrl, host, aliases, scenario }) =>
    ({ canonicalId, bareId, kind, group, legacyUrl, host, aliases, scenario })),
  compatibility: legacyLock.compatibility.flatMap(({ target, parameter }) => parameter && parameter !== "view" ? [{ target, parameter }] : []),
  scenarios: legacyLock.scenario.map(({ value, label, hits }) => ({ value, label, hits })),
};

export default defineConfig({
  base: "/",
  define: { __GALLERY_MANIFEST__: JSON.stringify(galleryManifest) },
  plugins: [gallerySceneSource(), questionPracticePreview(), react(), tailwindcss()],
});
