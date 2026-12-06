import assert from "node:assert/strict";
import { test } from "node:test";
import { fileURLToPath } from "node:url";
import { compareArtifactFiles, verifyGalleryArtifacts } from "../apps/gallery/artifact-source.mjs";

test("Gallery package verification rejects changed, missing and extra public files", () => {
  const expected = new Map([
    ["dist/index.js", "same"], ["dist/index.d.ts", "expected"], ["styles.css", "missing"],
  ]);
  const actual = new Map([
    ["dist/index.js", "same"], ["dist/index.d.ts", "modified"], ["source.ts", "extra"],
  ]);
  assert.deepEqual(compareArtifactFiles(expected, actual), ["dist/index.d.ts", "source.ts", "styles.css"]);
  assert.deepEqual(compareArtifactFiles(expected, new Map([...expected].reverse())), []);
});

test("Gallery package verification rejects mismatched versions before reading installed files", () => {
  const provenance = { version: "0.0.0", mode: "artifact", verified: null };
  const workspaceRoot = fileURLToPath(new URL("../packages/ui/", import.meta.url));
  assert.match(verifyGalleryArtifacts([{ name: "@ole/ui", workspaceRoot, provenance }]), /版本与检出不一致/);
  assert.equal(provenance.verified, false);
});
