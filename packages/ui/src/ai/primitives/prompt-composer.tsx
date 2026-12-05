"use client";

import {
  createContext, useCallback, useContext, useId, useLayoutEffect, useRef, useState,
  type ComponentProps, type KeyboardEvent, type ReactNode, type RefObject,
} from "react";
import { cn } from "../../cn.js";
import { Button } from "../../coss/button.js";
import { Popover, PopoverPopup } from "../../coss/popover.js";
import { Textarea, type TextareaProps } from "../../coss/textarea.js";
import type { AgentAttemptIdentity } from "../agent-contract.js";
import type { ComposerSubmitKey } from "../coss/use-composer-editor.js";

export interface PromptComposerOption {
  readonly id: string;
  readonly label: string;
  readonly insertText?: string;
  readonly disabled?: boolean;
}

export type PromptComposerOptionKind = "mention" | "command";

export interface PromptComposerGeneration {
  attempt: AgentAttemptIdentity;
  onStop: (attempt: AgentAttemptIdentity) => void;
  onSteer?: (text: string, attempt: AgentAttemptIdentity) => void;
  stopPending?: boolean;
  steerPending?: boolean;
}

export interface PromptComposerProps {
  value: string;
  onValueChange: (value: string) => void;
  onSubmit: (text: string) => void | Promise<void>;
  mentions?: readonly PromptComposerOption[];
  commands?: readonly PromptComposerOption[];
  onPick?: (item: PromptComposerOption, kind: PromptComposerOptionKind) => void;
  generation?: PromptComposerGeneration;
  submitOnEnter?: ComposerSubmitKey;
  submitPending?: boolean;
  disabled?: boolean;
  readOnly?: boolean;
  children: ReactNode;
  className?: string;
}

export type PromptComposerInputProps = Omit<TextareaProps, "value" | "defaultValue">;
export type PromptComposerSlotProps = ComponentProps<"div">;
export type PromptComposerButtonProps = Omit<ComponentProps<typeof Button>, "type" | "onClick" | "render">;

type Selection = { value: string; start: number; end: number };
const boundary = /[\s()[\]{}，。！？；、：]/u;
const delimiter = /[\s@\/()[\]{}，。！？；、：]/u;

function queryAt({ value, start, end }: Selection) {
  if (start !== end) return null;
  let from = start;
  let to = start;
  while (from > 0 && !delimiter.test(value.charAt(from - 1))) from--;
  const marker = value.charAt(from - 1);
  if ((marker !== "@" && marker !== "/") || (from > 1 && !boundary.test(value.charAt(from - 2)))) return null;

  while (to < value.length && !delimiter.test(value.charAt(to))) to++;
  return { from: from - 1, to, text: value.slice(from, start), kind: marker === "@" ? "mention" : "command" } as const;
}

function textareaSelection(input: HTMLTextAreaElement): Selection {
  return { value: input.value, start: input.selectionStart, end: input.selectionEnd };
}

interface PromptState {
  value: string;
  field: RefObject<HTMLTextAreaElement | null>;
  composing: RefObject<boolean>;
  disabled?: boolean;
  readOnly?: boolean;
  canSend: boolean;
  canStop: boolean;
  canSteer: boolean;
  generation?: PromptComposerGeneration;
  listId: string;
  options: readonly PromptComposerOption[];
  active?: PromptComposerOption;
  menuOpen: boolean;
  record: (input: HTMLTextAreaElement) => void;
  change: (input: HTMLTextAreaElement) => void;
  dismiss: () => void;
  choose: (item: PromptComposerOption) => void;
  keyDown: (event: KeyboardEvent<HTMLTextAreaElement>) => void;
  stop: () => void;
  steer: () => void;
}

const PromptContext = createContext<PromptState | null>(null);

function usePrompt() {
  const state = useContext(PromptContext);
  if (!state) throw new Error("PromptComposer slots must be inside PromptComposer.");
  return state;
}

function PromptComposerView({
  value, onValueChange, onSubmit, mentions = [], commands = [], onPick, generation,
  submitOnEnter = "desktop", submitPending, disabled, readOnly, children, className,
}: PromptComposerProps) {
  const field = useRef<HTMLTextAreaElement>(null);
  const composing = useRef(false);
  const restoreCaret = useRef<{ value: string; position: number }>(undefined);
  const [selection, setSelection] = useState<Selection | null>(null);
  const [dismissed, setDismissed] = useState<string>();
  const [highlight, setHighlight] = useState<{ key: string; id: string }>();
  const listId = useId();
  const query = selection?.value === value ? queryAt(selection) : null;
  const key = query ? JSON.stringify([query.from, query.to, query.kind, value, selection?.start]) : undefined;
  const candidates = query?.kind === "mention" ? mentions : commands;
  const search = query?.text.toLowerCase();
  const options = query && key !== dismissed && !composing.current && !disabled && !readOnly
    ? candidates.filter((item) => item.label.toLowerCase().includes(search ?? ""))
    : [];
  const enabled = options.filter((item) => !item.disabled);
  const active = enabled.find((item) => highlight?.key === key && item.id === highlight?.id) ?? enabled[0];
  const menuOpen = options.length > 0;
  const canSend = !generation && !submitPending && !disabled && !readOnly && !!value.trim();
  const canStop = !!generation && !generation.stopPending && !disabled;
  const canSteer = !!generation?.onSteer && !generation.steerPending && !disabled && !readOnly && !!value.trim();

  useLayoutEffect(() => {
    const pending = restoreCaret.current;
    if (!pending || pending.value !== value || field.current?.value !== value) return;
    restoreCaret.current = undefined;
    field.current.setSelectionRange(pending.position, pending.position);
  }, [value]);

  function record(input: HTMLTextAreaElement) {
    if (!composing.current) setSelection(textareaSelection(input));
  }

  function change(input: HTMLTextAreaElement) {
    restoreCaret.current = undefined;
    record(input);
    onValueChange(input.value);
  }

  function dismiss() {
    setDismissed(key);
  }

  function choose(item: PromptComposerOption) {
    const input = field.current;
    if (!input || input.value !== value || !query || !menuOpen || item.disabled || composing.current) return;
    const current = queryAt(textareaSelection(input));
    if (!current || current.from !== query.from || current.to !== query.to || current.text !== query.text || current.kind !== query.kind) return;

    const insertion = item.insertText ?? (query.kind === "mention" ? "@" : "/") + item.label;
    const suffix = value.slice(query.to);
    const applied = suffix.search(/^\s/u) === 0 ? insertion : insertion + " ";
    const next = value.slice(0, query.from) + applied + suffix;
    restoreCaret.current = { value: next, position: query.from + applied.length + (applied === insertion && suffix ? 1 : 0) };
    dismiss();
    onValueChange(next);
    onPick?.(item, query.kind);
  }

  function send() {
    if (canSend && !composing.current) void onSubmit(value);
  }

  function keyDown(event: KeyboardEvent<HTMLTextAreaElement>) {
    const native = event.nativeEvent;
    if (native.isComposing || composing.current || native.keyCode === 229) return;
    const pressed = event.key;
    if (menuOpen && pressed === "Escape") {
      event.preventDefault();
      event.stopPropagation();
      dismiss();
      return;
    }
    if (menuOpen && (pressed === "ArrowUp" || pressed === "ArrowDown")) {
      event.preventDefault();
      if (!enabled.length || !key) return;
      const index = active ? enabled.indexOf(active) : 0;
      const next = enabled[(index + (pressed === "ArrowDown" ? 1 : enabled.length - 1)) % enabled.length];
      if (next) setHighlight({ key, id: next.id });
      return;
    }
    if (pressed !== "Enter" || event.shiftKey) return;
    if (menuOpen) {
      event.preventDefault();
      if (active && !event.repeat) choose(active);
      return;
    }

    const modifier = event.metaKey || event.ctrlKey;
    const desktop = event.currentTarget.ownerDocument.defaultView?.matchMedia("(pointer: fine)").matches;
    const keyboardSubmit = submitOnEnter === "mod-enter" ? modifier
      : !modifier && (submitOnEnter === "always" || (submitOnEnter === "desktop" && desktop));
    if (!generation && keyboardSubmit && !event.altKey) {
      event.preventDefault();
      if (!event.repeat) send();
    }
  }

  const context: PromptState = {
    value, field, composing, disabled, readOnly, canSend, canStop, canSteer, generation,
    listId, options, active, menuOpen, record, change, dismiss, choose, keyDown,
    stop: () => { if (canStop && generation && !composing.current) generation.onStop(generation.attempt); },
    steer: () => { if (canSteer && generation && !composing.current) generation.onSteer?.(value, generation.attempt); },
  };
  return <PromptContext.Provider value={context}>
    <form data-slot="ai-prompt-composer" className={cn("relative grid min-w-0 gap-2 rounded-lg border border-border bg-card p-2", className)}
      onSubmit={(event) => { event.preventDefault(); if (!menuOpen) send(); }}>
      {children}
    </form>
  </PromptContext.Provider>;
}

function PromptInput({
  ref, onChange, onSelect, onFocus, onBlur, onKeyDown, onCompositionStart, onCompositionEnd, disabled, readOnly,
  ...props
}: PromptComposerInputProps) {
  const composer = usePrompt();
  const field = composer.field;
  const attach = useCallback((node: HTMLTextAreaElement | null) => {
    field.current = node;
    if (typeof ref === "function") return ref(node);
    if (ref) ref.current = node;
  }, [field, ref]);
  const activeIndex = composer.active ? composer.options.indexOf(composer.active) : -1;

  return <Textarea {...props} ref={attach} data-slot="ai-prompt-composer-input"
    value={composer.value} disabled={composer.disabled || disabled} readOnly={composer.readOnly || readOnly}
    aria-autocomplete="list" aria-controls={composer.menuOpen ? composer.listId : undefined}
    aria-activedescendant={composer.menuOpen && activeIndex >= 0 ? composer.listId + "-" + activeIndex : undefined}
    onChange={(event) => { onChange?.(event); if (!event.defaultPrevented) composer.change(event.currentTarget); }}
    onSelect={(event) => { onSelect?.(event); if (!event.defaultPrevented) composer.record(event.currentTarget); }}
    onFocus={(event) => { onFocus?.(event); if (!event.defaultPrevented) composer.record(event.currentTarget); }}
    onBlur={(event) => { onBlur?.(event); composer.dismiss(); }}
    onKeyDown={(event) => { onKeyDown?.(event); if (!event.defaultPrevented) composer.keyDown(event); }}
    onCompositionStart={(event) => { composer.composing.current = true; composer.dismiss(); onCompositionStart?.(event); }}
    onCompositionEnd={(event) => {
      composer.composing.current = false;
      onCompositionEnd?.(event);
      composer.record(event.currentTarget);
    }}
  />;
}

function CommandMenu({ className }: { className?: string }) {
  const composer = usePrompt();
  return <Popover open={composer.menuOpen} onOpenChange={(open) => { if (!open) composer.dismiss(); }}>
    {composer.menuOpen && <PopoverPopup anchor={composer.field} side="top" align="start" initialFocus={false} finalFocus={false}
      className={cn("w-72 max-w-(--available-width) motion-reduce:transition-none", className)}>
      <div id={composer.listId} role="listbox" aria-label="输入候选" data-slot="ai-prompt-command-menu"
        className="grid min-w-0 gap-1 overflow-y-auto">
        {composer.options.map((item, index) => <Button
          key={item.id} id={composer.listId + "-" + index} type="button" role="option"
          aria-selected={item === composer.active} disabled={item.disabled} tabIndex={-1}
          size="sm" variant="ghost"
          className="h-auto min-h-8 w-full justify-start whitespace-normal text-start aria-selected:bg-accent"
          onMouseDown={(event) => event.preventDefault()} onClick={() => composer.choose(item)}>{item.label}</Button>)}
      </div>
    </PopoverPopup>}
  </Popover>;
}

function ScopeBar({ className, ...props }: PromptComposerSlotProps) {
  return <div data-slot="ai-prompt-scope-bar" className={cn("flex min-w-0 flex-wrap items-center gap-2", className)} {...props} />;
}

function Attachments({ className, ...props }: PromptComposerSlotProps) {
  return <div data-slot="ai-prompt-attachments" className={cn("grid min-w-0 gap-2", className)} {...props} />;
}

function Toolbar({ className, ...props }: PromptComposerSlotProps) {
  return <div data-slot="ai-prompt-toolbar" className={cn("flex min-w-0 flex-wrap items-center gap-2", className)} {...props} />;
}

function Submit({ children, disabled, ...props }: PromptComposerButtonProps) {
  const composer = usePrompt();
  if (composer.generation) return <Button size="sm" variant="outline" {...props} type="button"
    data-slot="ai-prompt-stop" disabled={disabled || !composer.canStop}
    onClick={(event) => {
      // The host may synchronously switch this button back to submit.
      event.preventDefault();
      composer.stop();
    }}>
    {children ?? "停止生成"}
  </Button>;
  return <Button size="sm" {...props} type="submit" data-slot="ai-prompt-submit" disabled={disabled || !composer.canSend}>
    {children ?? "发送"}
  </Button>;
}

function Steer({ children, disabled, ...props }: PromptComposerButtonProps) {
  const composer = usePrompt();
  if (!composer.generation?.onSteer) return null;
  return <Button size="sm" variant="outline" {...props} type="button"
    data-slot="ai-prompt-steer" disabled={disabled || !composer.canSteer} onClick={composer.steer}>{children ?? "追问"}</Button>;
}

export const PromptComposer = Object.assign(PromptComposerView, {
  ScopeBar, Input: PromptInput, Attachments, CommandMenu, Toolbar, Submit, Steer,
});
