export interface AgentBaseSlotDefinition {
  readonly slotKey: AgentBaseSlotKey;
  readonly schemaVersion: 1;
  readonly readableVersions: Readonly<{ min: 1; max: 1 }>;
  readonly layoutClass: "light" | "heavy";
  /** CSS pixels available to the work surface. */
  readonly minWorkWidth: number;
  readonly preferredMode: "split-ok" | "fullscreen-preferred" | "fullscreen-only";
  readonly fallback: "safe-summary-or-placeholder";
  readonly errorState: "unavailable";
  readonly fixtureIds: readonly string[];
}

export interface AgentSlotPayload {
  readonly "learning-summary": Readonly<{ title: string; summary: string }>;
  readonly "question-row": Readonly<{ label: string; questionId: string; version: string }>;
  readonly citation: Readonly<{ label: string; href: string; detail?: Readonly<{ excerpt: string }> }>;
  readonly artifact: Readonly<{ title: string; artifactId: string; version: string }>;
  readonly approval: Readonly<{ label: string; confirmationId: string; version: string }>;
}

export type AgentBaseSlotKey = keyof AgentSlotPayload;

export type AgentValidatedSlot = {
  [Key in AgentBaseSlotKey]: Readonly<{ slotKey: Key; schemaVersion: 1; payload: AgentSlotPayload[Key] }>;
}[AgentBaseSlotKey];

const readableVersions = Object.freeze({ min: 1, max: 1 } as const);

function baseSlot(
  slotKey: AgentBaseSlotKey,
  layoutClass: AgentBaseSlotDefinition["layoutClass"],
  minWorkWidth: number,
  preferredMode: AgentBaseSlotDefinition["preferredMode"],
  fixtureIds: readonly string[],
): AgentBaseSlotDefinition {
  return Object.freeze({
    slotKey, schemaVersion: 1, readableVersions, layoutClass, minWorkWidth, preferredMode,
    fallback: "safe-summary-or-placeholder", errorState: "unavailable", fixtureIds: Object.freeze(fixtureIds),
  });
}

export const agentBaseSlotCatalog: Readonly<Record<AgentBaseSlotKey, AgentBaseSlotDefinition>> = Object.freeze({
  "learning-summary": baseSlot("learning-summary", "light", 480, "split-ok", ["learning-summary-v1"]),
  "question-row": baseSlot("question-row", "light", 480, "split-ok", ["question-row-v1"]),
  citation: baseSlot("citation", "light", 480, "split-ok", ["citation-v1"]),
  artifact: baseSlot("artifact", "heavy", 560, "fullscreen-preferred", ["artifact-v1"]),
  approval: baseSlot("approval", "light", 480, "split-ok", ["approval-v1"]),
});

const fields = Object.freeze({
  envelope: Object.freeze(["slotKey", "schemaVersion", "payload"]),
  payload: Object.freeze({
    "learning-summary": Object.freeze({ title: "label", summary: "longText" }),
    "question-row": Object.freeze({ label: "label", questionId: "id", version: "id" }),
    citation: Object.freeze({ label: "label", href: "url", detail: "optionalCitationDetail" }),
    artifact: Object.freeze({ title: "label", artifactId: "id", version: "id" }),
    approval: Object.freeze({ label: "label", confirmationId: "id", version: "id" }),
  } as const),
  citationDetail: Object.freeze(["excerpt"]),
});

/** Byte limits use UTF-8. JSON depth counts the outer container as level 1. */
export const agentSlotFenceLimits = Object.freeze({
  payloadBytes: 4096,
  jsonDepth: 3,
  slotsPerMessage: 8,
  labelBytes: 256,
  longTextBytes: 1024,
  idBytes: 128,
  urlBytes: 2048,
  safeSummaryBytes: 1024,
  urlProtocols: Object.freeze(["https:"]),
  fields,
});

const encoder = new TextEncoder();

export function withinByteLimit(value: string, maxBytes: number): boolean {
  return value.length <= maxBytes && encoder.encode(value).byteLength <= maxBytes;
}

function isText(value: unknown, maxBytes: number): value is string {
  return typeof value === "string" && withinByteLimit(value, maxBytes) && value.trim().length > 0;
}

function isAllowedUrl(value: unknown): boolean {
  if (!isText(value, agentSlotFenceLimits.urlBytes) || /[\u0000-\u0020\u007f\\]/u.test(value)) return false;
  if (!/^https:\/\/[^/?#@]+(?=[/?#]|$)/i.test(value)) return false;
  try {
    return agentSlotFenceLimits.urlProtocols.includes(new URL(value).protocol);
  } catch {
    return false;
  }
}

function isObject(value: unknown): value is Record<string, unknown> {
  return typeof value === "object" && value !== null && !Array.isArray(value);
}

function hasExactFields(object: Record<string, unknown>, allowed: readonly string[]): boolean {
  return Object.keys(object).length === allowed.length && allowed.every((key) => Object.hasOwn(object, key));
}

function withinJsonDepth(value: unknown, depth = 1): boolean {
  if (typeof value !== "object" || value === null) return true;
  return depth <= agentSlotFenceLimits.jsonDepth && Object.values(value).every((child) => withinJsonDepth(child, depth + 1));
}

type FieldRule = "label" | "longText" | "id" | "url" | "optionalCitationDetail";

function matchesField(rule: FieldRule, value: unknown): boolean {
  switch (rule) {
    case "label": return isText(value, agentSlotFenceLimits.labelBytes);
    case "longText": return isText(value, agentSlotFenceLimits.longTextBytes);
    case "id": return isText(value, agentSlotFenceLimits.idBytes);
    case "url": return isAllowedUrl(value);
    case "optionalCitationDetail":
      return isObject(value) && hasExactFields(value, fields.citationDetail) &&
        isText(value.excerpt, agentSlotFenceLimits.longTextBytes);
  }
}

function isSlotKey(value: unknown): value is AgentBaseSlotKey {
  return typeof value === "string" && Object.hasOwn(agentBaseSlotCatalog, value);
}

export function validateAgentSlot(payloadText: string): AgentValidatedSlot | undefined {
  if (!withinByteLimit(payloadText, agentSlotFenceLimits.payloadBytes)) return;
  let envelope: unknown;
  try {
    envelope = JSON.parse(payloadText);
  } catch {
    return;
  }
  if (!isObject(envelope) || !hasExactFields(envelope, fields.envelope) || !withinJsonDepth(envelope)) return;
  const { slotKey, schemaVersion, payload } = envelope;
  if (!isSlotKey(slotKey) || !isObject(payload) || !Number.isInteger(schemaVersion)) return;
  const { min, max } = agentBaseSlotCatalog[slotKey].readableVersions;
  if (typeof schemaVersion !== "number" || schemaVersion < min || schemaVersion > max) return;
  const rules = fields.payload[slotKey];
  if (!Object.keys(payload).every((key) => Object.hasOwn(rules, key))) return;
  if (!Object.entries(rules).every(([key, rule]) => {
    if (!Object.hasOwn(payload, key)) return rule === "optionalCitationDetail";
    return matchesField(rule, payload[key]);
  })) return;
  return { slotKey, schemaVersion, payload } as AgentValidatedSlot;
}
