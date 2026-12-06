export function createInventory(registry, manifestAssets) {
  const numbered = Object.entries(registry).sort(([, left], [, right]) => left - right);
  if (numbered.length !== 97 || numbered.some(([, number], index) => number !== index + 1)) {
    throw new Error("Gallery registry must number its 97 specimens uniquely from 1 through 97");
  }
  if (registry["ai-stage-artifact-shell"] !== 94) throw new Error("Gallery number 94 must identify ai-stage-artifact-shell");

  const legacyAssets = manifestAssets.filter(({ kind }) => kind !== "group");
  const legacyById = new Map(legacyAssets.map((asset) => [asset.canonicalId, asset]));
  if (legacyAssets.length !== 65 || legacyById.size !== 65 || legacyAssets.some(({ canonicalId }) => !Object.hasOwn(registry, canonicalId))) {
    throw new Error("Gallery registry must preserve all 65 unique legacy specimens");
  }

  return numbered.map(([canonicalId, number]) => {
    const legacy = legacyById.get(canonicalId);
    const auditAnchor = canonicalId === "prism-colors" ? "color-specimen"
      : legacy?.kind === "home" ? legacy.bareId : canonicalId;
    return { ...legacy, canonicalId, number, kind: legacy?.kind ?? "home", auditAnchor, legacyUrl: legacy?.legacyUrl ?? null };
  });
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
