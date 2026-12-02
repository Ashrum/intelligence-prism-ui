type ShortcutEvent = Pick<KeyboardEvent, "defaultPrevented" | "repeat" | "ctrlKey" | "metaKey" | "altKey" | "shiftKey" | "isComposing" | "key">;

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
