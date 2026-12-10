export function createInventory(registry, manifestAssets) {
  const numbered = Object.entries(registry).sort(([, left], [, right]) => left - right);
  const expected = Array.from({ length: 79 }, (_, i) => i + 1).filter(n => ![9, 22, 56, 57, 62].includes(n));
  if (numbered.length !== expected.length || numbered.some(([, n], i) => n !== expected[i])) {
    throw new Error("Gallery registry must retain its 74 stable specimen numbers uniquely");
  }
  if (registry["ai-inline-citation"] !== 53 || registry["split-review-pane"] !== 54) throw new Error("Gallery citation and split-pane numbers must stay stable");

  const legacyAssets = manifestAssets.filter(({ kind, canonicalId }) => kind !== "group" && Object.hasOwn(registry, canonicalId));
  const legacyById = new Map(legacyAssets.map((asset) => [asset.canonicalId, asset]));
  if (legacyAssets.length !== 31 || legacyById.size !== 31) {
    throw new Error("Gallery registry must preserve all 31 unique active legacy specimens");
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
