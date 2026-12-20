"use client";

import { createContext } from "react";

// A Portal participates in the version that rendered it, even outside the message DOM.
export const VersionPortals = createContext<Set<HTMLElement> | null>(null);

export function ranges(doc: Document) {
  const selection = doc.getSelection();
  if (!selection || selection.isCollapsed) return [];
  return Array.from({ length: selection.rangeCount }, (_, i) => selection.getRangeAt(i));
}

export function clearRanges(node: HTMLElement) {
  const doc = node.ownerDocument;
  for (const range of ranges(doc)) {
    if (range.intersectsNode(node)) doc.getSelection()?.removeRange(range);
  }
}
