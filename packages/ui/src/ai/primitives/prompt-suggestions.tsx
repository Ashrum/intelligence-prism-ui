"use client";

import { cn } from "../../cn.js";
import { Button } from "../../coss/button.js";

export interface PromptSuggestion {
  readonly id: string;
  readonly label: string;
  readonly disabled?: boolean;
}

export interface PromptSuggestionsItemProps {
  item: PromptSuggestion;
  onSelect: (item: PromptSuggestion) => void;
  current?: boolean;
  disabled?: boolean;
}

export interface PromptSuggestionsProps {
  items: readonly PromptSuggestion[];
  onSelect: PromptSuggestionsItemProps["onSelect"];
  maxItems?: number;
  ariaLabel?: string;
  selectedId?: PromptSuggestion["id"];
  disabled?: boolean;
  className?: string;
}

function SuggestionItem({ item, onSelect, current, disabled }: PromptSuggestionsItemProps) {
  return <li data-slot="ai-prompt-suggestion" className="min-w-0 max-w-full">
    <Button type="button" variant="outline" size="sm" disabled={disabled || item.disabled}
      aria-current={current ? "true" : undefined}
      className={cn(
        "h-auto min-h-8 max-w-full rounded-full before:rounded-full py-1.5 text-start whitespace-normal wrap-anywhere focus-visible:ring-0 focus-visible:outline-solid focus-visible:outline-2 focus-visible:outline-ring",
        current && "border-[color:var(--ole-accent-blue-ui)]",
      )}
      onClick={() => onSelect(item)}>{item.label}</Button>
  </li>;
}

function Suggestions({
  items, onSelect, maxItems = 3, ariaLabel = "提问建议", selectedId, disabled, className,
}: PromptSuggestionsProps) {
  const visible = items.slice(0, Math.max(0, maxItems));
  if (!visible.length) return null;

  return <ul role="list" aria-label={ariaLabel} data-slot="ai-prompt-suggestions"
    className={cn("flex min-w-0 list-none flex-wrap gap-(--ole-spacing-8)", className)}>
    {visible.map((item) => <SuggestionItem key={item.id} item={item} current={item.id === selectedId}
      disabled={disabled} onSelect={onSelect} />)}
  </ul>;
}

export const PromptSuggestions = Object.assign(Suggestions, { Item: SuggestionItem });
