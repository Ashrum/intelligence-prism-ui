import { readable, type ProjectionAccess } from "./access.js";

export interface SourceAccess extends ProjectionAccess {
  /** First surviving authorized control, required when the whole message can disappear. */
  restoreFocus?: () => HTMLElement | null;
}

export { readable as sourceReadable };

export interface SourceSelection {
  sourceId: string;
  /** Omitted when the source itself (rather than a particular anchor) was selected. */
  anchorId?: string;
}
export interface CitationSource extends ProjectionAccess {
  id: string;
  label: string;
  /** External sources use absolute HTTP(S) links instead of a material selection. */
  href?: string;
  anchors: readonly { id: string; label: string }[];
}

// Shared for transcript citations and provenance-list anchors. Use semantic surfaces in both themes.
export const sourcePill = "inline-flex min-h-6 min-w-0 max-w-full items-center gap-1 rounded-full border border-border bg-card px-2 py-0 align-middle text-xs leading-snug font-medium text-muted-foreground tabular-nums whitespace-normal wrap-anywhere before:rounded-full sm:text-xs hover:bg-muted hover:text-foreground aria-[current=true]:border-[color:var(--ole-accent-blue-ui)] aria-[current=true]:bg-(--ole-accent-blue-subtle-bg) aria-[current=true]:text-foreground focus-visible:ring-0 focus-visible:outline-solid focus-visible:outline-2 focus-visible:outline-ring focus-visible:outline-offset-2";

/** Base UI moves Tab through focus guards between the trigger and its portal. */
export function outsideCitation(target: Element, trigger: HTMLElement, popup: HTMLElement | null) {
  return !target.hasAttribute("data-base-ui-focus-guard") && !trigger.contains(target) && !popup?.contains(target);
}
