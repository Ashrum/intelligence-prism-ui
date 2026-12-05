// Adapted from COSS UI registry lib/composer-clipboard.ts at 106c20b698cad8f7a3f549fd55747a641c8cfd40 (MIT).
import { prepareComposerClipboard, resolveFixedReference, type ComposerPart, type ComposerReferenceKey, type ComposerReferenceResolver } from "../draft.js";
import { getPastedText, type ComposerTokenPart, type ComposerValue } from "./composer-document.js";

export const COMPOSER_CLIPBOARD_TYPE = "application/x-ole-composer-v1";

export interface ComposerClipboardPolicy {
  resolveReference: ComposerReferenceResolver;
  canCopyReference?: (key: ComposerReferenceKey) => boolean;
  unavailableReferenceLabel: string;
}

export function tokenReferenceKey(part: ComposerTokenPart): ComposerReferenceKey | null {
  return part.kind !== undefined && part.data !== undefined ? { id: part.kind, version: part.data } : null;
}

export function referenceToken(key: ComposerReferenceKey, policy: ComposerClipboardPolicy): ComposerTokenPart {
  const reference = resolveFixedReference(key, policy.resolveReference);
  return {
    type: "mention", trigger: "@", id: JSON.stringify([key.id, key.version]), kind: key.id, data: key.version,
    label: reference?.label ?? policy.unavailableReferenceLabel,
  };
}

export function normalizeComposerValue(value: ComposerValue, policy: ComposerClipboardPolicy): ComposerValue {
  return value.map((part) => {
    const key = part.type === "text" ? null : tokenReferenceKey(part);
    return key ? referenceToken(key, policy) : part;
  });
}

export function writeComposerClipboard(
  clipboard: DataTransfer,
  value: ComposerValue,
  policy: ComposerClipboardPolicy,
) {
  const parts = value.flatMap<ComposerPart>((part) => {
    if (part.type === "text") return [part];
    const key = tokenReferenceKey(part);
    return key ? [{ type: "reference", ...key }] : [{ type: "text", text: getPastedText(part) ?? "[引用]" }];
  });
  const prepared = prepareComposerClipboard(parts, policy.resolveReference, policy.canCopyReference);
  clipboard.setData("text/plain", prepared.text);
  clipboard.setData(COMPOSER_CLIPBOARD_TYPE, JSON.stringify(prepared.parts));
}

export function parseComposerClipboard(raw: string, policy: ComposerClipboardPolicy): ComposerValue | null {
  if (!raw || raw.length > 100_000) return null;
  try {
    const value: unknown = JSON.parse(raw);
    if (!Array.isArray(value) || value.length > 1_000) return null;
    const parts: ComposerValue[number][] = [];
    for (const part of value) {
      if (!part || typeof part !== "object") return null;
      if (part.type === "text" && typeof part.text === "string") {
        parts.push({ type: "text", text: part.text });
      } else if (part.type === "reference" && typeof part.id === "string" && typeof part.version === "string") {
        const key = { id: part.id, version: part.version };
        const reference = resolveFixedReference(key, policy.resolveReference);
        parts.push(reference
          ? referenceToken(reference, policy)
          : { type: "text", text: "[引用]" });
      } else {
        return null;
      }
    }
    return parts;
  } catch {
    return null;
  }
}
