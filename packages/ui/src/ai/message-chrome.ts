// One metric for message metadata, whether passive, annotated, or interactive.
export const messagePill = "inline-flex h-6 min-h-6 min-w-0 max-w-full items-center gap-1 rounded-full border border-transparent px-2 py-0 align-middle text-xs leading-none font-medium tabular-nums sm:h-6 sm:text-xs";
export const messagePillNeutral = "bg-secondary text-secondary-foreground hover:bg-accent";
export const messageSecondary = "text-[color:var(--ole-feedback-info-ui)]";
export const messageControl = messageSecondary + " hover:text-foreground focus-visible:text-foreground data-pressed:text-foreground transition-colors duration-[var(--ole-motion-duration-fast)] motion-reduce:transition-none";
export const messageIconAction = messageControl + " border-transparent bg-transparent not-aria-disabled:hover:bg-accent focus-visible:ring-inset focus-visible:ring-offset-0 aria-disabled:not-data-loading:border-transparent aria-disabled:not-data-loading:bg-transparent aria-disabled:not-data-loading:text-disabled-foreground";
