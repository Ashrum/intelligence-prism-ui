"use client";

import { X } from "lucide-react";
import { useId, useMemo, useRef, useState, type ReactElement } from "react";
import { cn } from "../cn.js";
import { Badge } from "../coss/badge.js";
import { Button } from "../coss/button.js";
import { InputGroup, InputGroupInput } from "../coss/input-group.js";

const defaultDelimiters = [","];
const emptyTags: readonly string[] = [];

/** Add trimmed, unique tags in input order, without truncating the current list. */
export function appendTags(current: readonly string[], candidates: readonly string[], maxTags = Infinity): string[] {
  const result = [...current];
  const seen = new Set(current);
  for (const candidate of candidates) {
    if (result.length >= maxTags) break;
    const tag = candidate.trim();
    if (!tag || seen.has(tag)) continue;
    seen.add(tag);
    result.push(tag);
  }
  return result;
}

export interface TagsInputProps {
  label: string;
  id?: string;
  placeholder?: string;
  value?: readonly string[];
  defaultValue?: readonly string[];
  onValueChange?: (value: string[]) => void;
  /** Literal delimiters for typed or pasted text. Enter always commits the draft. */
  delimiters?: readonly string[];
  maxTags?: number;
  removeLabel?: (tag: string) => string;
  disabled?: boolean;
  className?: string;
}

export function TagsInput({
  label, id, placeholder, value: controlledValue, defaultValue = emptyTags, onValueChange,
  delimiters = defaultDelimiters, maxTags, removeLabel = (tag) => `Remove ${tag}`, disabled, className,
}: TagsInputProps): ReactElement {
  const [value, setValue] = useState(() => appendTags([], defaultValue, maxTags));
  const [draft, setDraft] = useState("");
  const current = controlledValue ?? value;
  const tags = useMemo(() => appendTags([], current), [current]);
  const input = useRef<HTMLInputElement>(null);
  const composing = useRef(false);
  const compositionValue = useRef<string | null>(null);
  const countId = useId();
  const separator = useMemo(() => {
    const tokens = delimiters.filter(Boolean).sort((a, b) => b.length - a.length);
    return tokens.length ? new RegExp(tokens.map((token) => token.replace(/[.*+?^${}()|[\]\\]/g, "\\$&")).join("|")) : undefined;
  }, [delimiters]);

  function update(next: string[]) {
    if (controlledValue === undefined) setValue(next);
    onValueChange?.(next);
  }

  function add(candidates: string[]) {
    const next = appendTags(tags, candidates, maxTags);
    if (next.length !== tags.length) update(next);
  }

  function parse(text: string) {
    const parts = separator ? text.split(separator) : [text];
    setDraft(parts.pop() ?? "");
    if (parts.length) add(parts);
  }

  return (
    <div className={cn("grid min-w-0 gap-1.5", className)} data-slot="tags-input">
      <InputGroup className="min-h-9 flex-wrap gap-1.5 rounded-lg p-1.5 transition-shadow focus-within:shadow-(--ole-shadow-tooltip) sm:min-h-8 [&_input]:h-7 [&_input]:min-w-24 [&_input]:flex-1 [&_input]:px-1 sm:[&_input]:h-6">
        {tags.length > 0 && (
          <ul aria-label={label} role="list" className="flex min-w-0 max-w-full flex-wrap gap-1">
            {tags.map((tag) => (
              <Badge key={tag} render={<li />} variant="secondary"
                className="h-auto min-h-6 min-w-0 max-w-full justify-start rounded-md border border-border/80 bg-secondary ps-2.5 pe-0.5 text-xs font-medium text-secondary-foreground whitespace-normal">
                <span className="min-w-0 wrap-anywhere">{tag}</span>
                <span className="pointer-coarse:grid pointer-coarse:size-11 pointer-coarse:place-items-center">
                  <Button size="icon-xs" variant="ghost" aria-label={removeLabel(tag)} disabled={disabled}
                    className="size-5 rounded-sm text-muted-foreground hover:text-foreground"
                    onClick={() => { update(tags.filter((item) => item !== tag)); input.current?.focus(); }}>
                    <X aria-hidden="true" className="size-3" />
                  </Button>
                </span>
              </Badge>
            ))}
          </ul>
        )}
        <InputGroupInput
          ref={input}
          id={id}
          aria-label={label}
          aria-describedby={countId}
          disabled={disabled}
          placeholder={placeholder}
          value={draft}
          onChange={(event) => {
            const text = event.target.value;
            const finalCompositionValue = compositionValue.current;
            compositionValue.current = null;
            if (composing.current || ("isComposing" in event.nativeEvent && event.nativeEvent.isComposing)) setDraft(text);
            else if (text !== finalCompositionValue) parse(text);
          }}
          onCompositionStart={() => {
            composing.current = true;
            compositionValue.current = null;
          }}
          onCompositionEnd={(event) => {
            composing.current = false;
            compositionValue.current = event.currentTarget.value;
            parse(event.currentTarget.value);
          }}
          onKeyDown={(event) => {
            if (composing.current || event.nativeEvent.isComposing || event.keyCode === 229) return;
            if (event.key === "Enter") {
              event.preventDefault();
              add([draft]);
              setDraft("");
            } else if (event.key === "Backspace" && !draft && tags.length) {
              event.preventDefault();
              update(tags.slice(0, -1));
            }
          }}
        />
      </InputGroup>
      <output id={countId} className={cn("text-xs text-muted-foreground tabular-nums", maxTags === undefined && "sr-only")}>
        {maxTags === undefined ? tags.length : `${tags.length} / ${maxTags}`}
      </output>
    </div>
  );
}
