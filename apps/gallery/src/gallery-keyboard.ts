type ShortcutEvent = Pick<KeyboardEvent, "defaultPrevented" | "repeat" | "ctrlKey" | "metaKey" | "altKey" | "shiftKey" | "isComposing" | "key">;

export const gallerySearchRequest = "ole-gallery-search-request";
export const gallerySearchChord = navigator.platform.startsWith("Mac") ? "⌘ K" : "Ctrl K";

export function isSearchShortcut(event: ShortcutEvent) {
  return !event.defaultPrevented && !event.repeat && !event.isComposing && !event.altKey && !event.shiftKey &&
    (event.ctrlKey || event.metaKey) && event.key.toLowerCase() === "k";
}

export function hasOpenModal() {
  return !!document.querySelector(
    '[aria-modal="true"][data-open], [role="alertdialog"][data-open], ' +
    '[data-slot="command-dialog-popup"][data-open], [data-slot="sheet-popup"][data-open], [data-slot="dialog-popup"][data-open]',
  );
}

export function isGallerySearchAvailable(event: KeyboardEvent) {
  if (event.keyCode === 229 || hasOpenModal()) return false;
  if (isSearchShortcut(event)) return true;
  if (event.defaultPrevented || event.repeat || event.isComposing || event.key !== "/" ||
      event.altKey || event.ctrlKey || event.metaKey) return false;
  return !isEditableShortcutTarget(event);
}

export function isEditableShortcutTarget(event: KeyboardEvent) {
  const target = event.composedPath()[0];
  return target instanceof Element && !!target.closest("input, textarea, select, [contenteditable], [role=textbox], [role=combobox]");
}
