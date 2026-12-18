import type { ComposerQueuedMessage } from "./primitives/queue.js";

// The surface owns file paste. Leave text, references and IME to the editor.
export function captureFilePaste(event: {
  readonly defaultPrevented: boolean;
  readonly clipboardData: { files: ArrayLike<File> } | null;
  preventDefault(): void;
}, add?: (files: readonly File[]) => void) {
  if (!add || event.defaultPrevented || !event.clipboardData?.files.length) return;
  const files = Array.from(event.clipboardData.files);
  event.preventDefault();
  add(files);
}

export function queueActions(message: ComposerQueuedMessage, disabled: boolean, stopping: boolean) {
  const locked = disabled || message.disabled || message.status === "locked" || message.status === "sending";
  const readable = !message.scopeUnavailable;
  return {
    edit: !locked && readable,
    withdraw: !locked,
    send: !locked && readable && !stopping && (!message.status || message.status === "queued"),
    resume: !locked && readable && !stopping && message.status === "paused",
  };
}
