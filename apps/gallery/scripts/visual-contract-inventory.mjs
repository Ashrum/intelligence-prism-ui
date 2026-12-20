import { createHash } from "node:crypto";
import { nestedSpecimens } from "../src/gallery-presentation.ts";

// 0.12.0 (95631128), JSON of [canonicalId, number] pairs sorted by number.
// Keep an independent identity check without maintaining a second production registry.
const stableIdentities = "4e54e84cf9b8e677884d0df46a4ce3929ec0403f14711f7449fb55389c1d3718";

export function createInventory(registry, manifestAssets, aliases = nestedSpecimens) {
  const numbered = Object.entries(registry).sort(([, left], [, right]) => left - right);
  const expected = Array.from({ length: 88 }, (_, i) => i + 1).filter(n => ![9, 22, 56, 57, 62].includes(n));
  if (numbered.length !== expected.length || numbered.some(([, n], i) => n !== expected[i])) {
    throw new Error("Gallery registry must retain its 83 stable specimen numbers uniquely");
  }
  if (registry["ai-inline-citation"] !== 53 || registry["split-review-pane"] !== 54) throw new Error("Gallery citation and split-pane numbers must stay stable");

  if (createHash("sha256").update(JSON.stringify(numbered)).digest("hex") !== stableIdentities) {
    throw new Error("Reassigned Gallery number or replaced specimen");
  }
  const legacyAssets = manifestAssets.filter(({ kind, canonicalId }) => kind !== "group" && Object.hasOwn(registry, canonicalId));
  const legacyById = new Map(legacyAssets.map((asset) => [asset.canonicalId, asset]));
  if (legacyAssets.length !== 31 || legacyById.size !== 31) {
    throw new Error("Gallery registry must preserve all 31 unique active legacy specimens");
  }

  const inventory = numbered.map(([canonicalId, number]) => {
    const legacy = legacyById.get(canonicalId);
    const auditAnchor = canonicalId === "prism-colors" ? "color-specimen"
      : legacy?.kind === "home" ? legacy.bareId : canonicalId;
    const child = Object.hasOwn(aliases, canonicalId) ? aliases[canonicalId] : undefined;
    return { ...legacy, canonicalId, number, level: child ? "nested" : "primary",
      parent: child?.parent ?? null, states: child?.states ?? null, kind: legacy?.kind ?? "home", auditAnchor, legacyUrl: legacy?.legacyUrl ?? null };
  });
  const nested = inventory.filter(row => row.level === "nested");
  if (inventory.length - nested.length !== 81 || Object.keys(aliases).length !== 2 ||
      nested[0]?.number !== 83 || nested[0].parent !== "ai-message" ||
      nested[1]?.number !== 85 || nested[1].parent !== "ai-plan") {
    throw new Error("Expected 81 primary specimens and only #83 → #49 and #85 → #84 as nested entries");
  }
  return inventory;
}

export function inspectInventory(expected, observed) {
  const expectedById = new Map(expected.map((asset) => [asset.canonicalId, asset]));
  const counts = new Map();
  for (const { id } of observed) counts.set(id, (counts.get(id) ?? 0) + 1);

  const missing = expected.filter(({ canonicalId }) => !counts.has(canonicalId)).map(({ canonicalId }) => canonicalId);
  const duplicates = [...counts].filter(([, count]) => count > 1).map(([id, count]) => ({ id, count }));
  const extras = [...counts.keys()].filter((id) => !expectedById.has(id));
  const wrongNumbers = observed.flatMap(({ id, number }) => {
    const asset = expectedById.get(id);
    return asset && String(asset.number) !== number ? [{ id, expected: asset.number, observed: number }] : [];
  });
  const valid = [missing, duplicates, extras, wrongNumbers].every((issues) => issues.length === 0);

  return { valid, expected: expected.length, observed: observed.length, missing, duplicates, extras, wrongNumbers };
}
