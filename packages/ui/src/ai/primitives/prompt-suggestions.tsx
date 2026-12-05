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
}

export interface PromptSuggestionsProps {
  items: readonly PromptSuggestion[];
  onSelect: PromptSuggestionsItemProps["onSelect"];
  maxItems?: number;
  ariaLabel?: string;
  /** The suggestion applied to the controlled draft, if any. */
  selectedId?: PromptSuggestion["id"];
  className?: string;
}

function SuggestionItem({ item, onSelect, current = false }: PromptSuggestionsItemProps) {
  return <li data-slot="ai-prompt-suggestion" className="min-w-0 max-w-full">
    <Button type="button" variant={current ? "secondary" : "outline"} size="sm" disabled={item.disabled}
      aria-current={current ? "true" : undefined}
      className={cn("h-auto min-h-8 max-w-full whitespace-normal wrap-anywhere text-start",
        current && "border-[color:var(--ole-accent-blue-ui)] font-semibold")}
      onClick={() => onSelect(item)}>{item.label}</Button>
  </li>;
}

function Suggestions({ items, onSelect, maxItems = 3, ariaLabel = "提示建议", selectedId, className }: PromptSuggestionsProps) {
  const visible = items.slice(0, Math.max(0, maxItems));
  if (!visible.length) return null;

  return <ul role="list" aria-label={ariaLabel} data-slot="ai-prompt-suggestions"
    className={cn("flex min-w-0 list-none flex-wrap gap-(--ole-spacing-8)", className)}>
    {visible.map((item) => <SuggestionItem key={item.id} item={item} current={item.id === selectedId} onSelect={onSelect} />)}
  </ul>;
}

export const PromptSuggestions = Object.assign(Suggestions, { Item: SuggestionItem });
