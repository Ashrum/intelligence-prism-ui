/** Extra space after the log, consumed as the reply grows. */
export function turnSpacer(viewport: number, tail: number, inset: number) {
  return Math.max(0, Math.ceil(viewport - inset - tail));
}

/** A saved reading position wins on mount. Revisions and prepends never re-arm a turn. */
export function nextTurnAnchor(previous: string | undefined, requested: string | undefined,
  mounted: boolean, restoreHistory: boolean) {
  return requested !== previous && (mounted || !restoreHistory) ? requested : undefined;
}

/** Keep enough padding to avoid a native scrollTop clamp. Never add padding in reading mode. */
export function remainingSpacer(height: number, viewportBottom: number, spacerTop: number) {
  return Math.min(height, Math.max(0, Math.ceil(viewportBottom - spacerTop)));
}
